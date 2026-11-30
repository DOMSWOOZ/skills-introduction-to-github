// /api/casino/spin.js
// Server-authoritative Stake-style Provably Fair Minecraft Casino Loot Reel endpoint
import crypto from 'node:crypto';

const SERVER_SEED =
  process.env.CASINO_SERVER_SEED ||
  crypto.createHash('sha256').update('CHIBI_ZONE_REALM_PROVABLY_FAIR_SEED_V1').digest('hex');

export const SERVER_SEED_HASH = crypto
  .createHash('sha256')
  .update(SERVER_SEED)
  .digest('hex');

export const CASINO_LOOT_TABLE = [
  {
    id: 'common_emerald_stack',
    tier: 'COMMON',
    label: '+75 EM',
    itemTitle: 'Emerald Stack',
    odds: 50,
    min: 0.0,
    max: 0.50,
    emeralds: 75,
    multiplier: 1,
    badge: null,
    accent: '#6BC349',
    icon: '/assets/casino-kit/socket-common.svg',
    sprite: '/assets/first-diamond.png',
  },
  {
    id: 'uncommon_lapis_gold',
    tier: 'UNCOMMON',
    label: '+175 EM',
    itemTitle: 'Lapis & Gold Cache',
    odds: 25,
    min: 0.50,
    max: 0.75,
    emeralds: 175,
    multiplier: 1,
    badge: null,
    accent: '#38BDF8',
    icon: '/assets/casino-kit/socket-uncommon.svg',
    sprite: '/assets/container-barrel.png',
  },
  {
    id: 'rare_quest_multiplier',
    tier: 'RARE',
    label: '2x Next Quest Multiplier',
    itemTitle: 'Diamond Multiplier',
    odds: 15,
    min: 0.75,
    max: 0.90,
    emeralds: 0,
    multiplier: 2,
    badge: '2X_MULT',
    accent: '#22D3EE',
    icon: '/assets/casino-kit/socket-rare.svg',
    sprite: '/assets/conduit-128.png',
  },
  {
    id: 'epic_golden_apple',
    tier: 'EPIC',
    label: '+500 EM + Gold Roster Frame',
    itemTitle: 'Enchanted Golden Apple',
    odds: 8,
    min: 0.90,
    max: 0.98,
    emeralds: 500,
    multiplier: 1,
    badge: 'GOLD_FRAME',
    accent: '#C084FC',
    icon: '/assets/casino-kit/socket-epic.svg',
    sprite: '/assets/enchanted-book.png',
  },
  {
    id: 'legendary_nether_star',
    tier: 'LEGENDARY',
    label: '+1,250 EM + Realm Decree Token',
    itemTitle: 'Nether Star',
    odds: 1.5,
    min: 0.98,
    max: 0.995,
    emeralds: 1250,
    woolongs: 0,
    multiplier: 1,
    badge: 'DECREE_TOKEN',
    accent: '#E2FD52',
    icon: '/assets/casino-kit/socket-legendary.svg',
    sprite: '/assets/casino-kit/loot-nether-star.svg',
  },
  {
    id: 'mythic_woolong',
    tier: 'MYTHIC',
    label: '+1 WOOLONG (₩) + 2,500 EM',
    itemTitle: 'Space Woolong Coin',
    odds: 0.5,
    min: 0.995,
    max: 1.01,
    emeralds: 2500,
    woolongs: 1,
    multiplier: 1,
    badge: 'WOOLONG_VIP',
    accent: '#FDE047',
    icon: '/assets/casino-kit/loot-woolong.svg',
    sprite: '/assets/casino-kit/loot-woolong.svg',
  },
];

// Ephemeral in-memory ledger for warm Vercel serverless instances
const dailySpinLedger = new Map();
const demoSpinLedger = new Map();
const usedClaimTokens = new Set();
const playerNonces = new Map();

const DAY_MS = 24 * 60 * 60 * 1000;

export function mapRollToPrize(r) {
  const clamped = Math.max(0, Math.min(0.999999999, Number(r)));
  for (const entry of CASINO_LOOT_TABLE) {
    if (clamped >= entry.min && clamped < entry.max) {
      return entry;
    }
  }
  return CASINO_LOOT_TABLE[0];
}

export function executeProvablyFairRoll({
  playerId = 'DOMSWOOZ',
  clientSeed = 'chibi-realm-default',
  nonce,
  spinReason = 'daily',
  claimToken = '',
  existingPlayerLedger = null,
}) {
  const cleanPlayer = String(playerId || 'DOMSWOOZ').trim().slice(0, 32);
  const cleanClientSeed = String(clientSeed || 'chibi-realm-default').trim().slice(0, 64);
  const reason = ['daily', 'quest', 'backpacker', 'wager', 'practice'].includes(spinReason) ? spinReason : 'daily';
  const now = Date.now();

  // Eligibility check (daily: 24h cooldown; practice/free demo: strictly 1 spin per player)
  if (reason === 'daily') {
    const lastSpinAt = Number(existingPlayerLedger?.lastDailySpinAt || dailySpinLedger.get(cleanPlayer) || 0);
    if (lastSpinAt > 0 && now - lastSpinAt < DAY_MS) {
      return {
        ok: false,
        status: 429,
        error: 'Daily spin already used today. Come back tomorrow!',
        nextSpinAt: lastSpinAt + DAY_MS,
      };
    }
  } else if (reason === 'practice') {
    const usedDemo = Number(existingPlayerLedger?.demoSpinsUsed || demoSpinLedger.get(cleanPlayer) || 0);
    if (usedDemo >= 10) {
      return {
        ok: false,
        status: 429,
        demoUsed: true,
        error: 'Free spins used up. Earn Emeralds from quests or come back tomorrow!',
      };
    }
  } else if (reason === 'quest' || reason === 'backpacker') {
    const tokenKey = `${cleanPlayer}::${String(claimToken || '').trim()}`;
    if (!claimToken || String(claimToken).trim().length < 3) {
      return {
        ok: false,
        status: 400,
        error: 'Missing valid quest or backpacker completion claimToken.',
      };
    }
    const usedList = Array.isArray(existingPlayerLedger?.usedClaimTokens)
      ? existingPlayerLedger.usedClaimTokens
      : [];
    if (usedClaimTokens.has(tokenKey) || usedList.includes(tokenKey)) {
      return {
        ok: false,
        status: 409,
        error: 'Completion spin token has already been claimed.',
      };
    }
    usedClaimTokens.add(tokenKey);
  }

  // Deterministic nonce increment
  const prevNonce = Number(existingPlayerLedger?.nonce ?? playerNonces.get(cleanPlayer) ?? 0);
  const finalNonce = Number.isFinite(Number(nonce)) && Number(nonce) > prevNonce
    ? Math.floor(Number(nonce))
    : prevNonce + 1;
  playerNonces.set(cleanPlayer, finalNonce);

  if (reason === 'daily') {
    dailySpinLedger.set(cleanPlayer, now);
  } else if (reason === 'practice') {
    demoSpinLedger.set(cleanPlayer, Number(demoSpinLedger.get(cleanPlayer) || 0) + 1);
  }

  // Stake-style HMAC-SHA256 provably fair roll
  const hmac = crypto
    .createHmac('sha256', SERVER_SEED)
    .update(`${cleanPlayer}:${cleanClientSeed}:${finalNonce}`)
    .digest('hex');

  const rollValue = parseInt(hmac.slice(0, 8), 16) / 0xffffffff;
  const prize = mapRollToPrize(rollValue);

  return {
    ok: true,
    status: 200,
    playerId: cleanPlayer,
    prize,
    rollValue,
    proofHash: hmac,
    serverSeedHash: SERVER_SEED_HASH.slice(0, 16),
    clientSeed: cleanClientSeed,
    nonce: finalNonce,
    spinReason: reason,
    claimToken: claimToken ? `${cleanPlayer}::${String(claimToken).trim()}` : null,
    timestamp: now,
  };
}

export default function handler(req, res) {
  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed. Use POST.' });
  }

  let body = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      body = {};
    }
  }

  const result = executeProvablyFairRoll({
    playerId: body?.playerId || 'DOMSWOOZ',
    clientSeed: body?.clientSeed || 'chibi-realm-default',
    nonce: body?.nonce,
    spinReason: body?.spinReason || 'daily',
    claimToken: body?.claimToken || '',
  });

  if (!result.ok) {
    return res.status(result.status || 400).json(result);
  }

  return res.status(200).json({
    ok: true,
    playerId: result.playerId,
    prize: result.prize,
    rollValue: result.rollValue,
    proofHash: result.proofHash,
    serverSeedHash: result.serverSeedHash,
    clientSeed: result.clientSeed,
    nonce: result.nonce,
    spinReason: result.spinReason,
    timestamp: result.timestamp,
  });
}
