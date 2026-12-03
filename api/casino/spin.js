// /api/casino/spin.js
// Realm Loot Reel spin endpoint
import crypto from 'node:crypto';

const SERVER_SEED =
  process.env.CASINO_SERVER_SEED ||
  crypto.createHash('sha256').update('CHIBI_ZONE_REALM_PROVABLY_FAIR_SEED_V1').digest('hex');

export const SERVER_SEED_HASH = crypto
  .createHash('sha256')
  .update(SERVER_SEED)
  .digest('hex');

export const REEL_SYMBOLS = [
  'common_emerald_stack',
  'uncommon_lapis_gold',
  'rare_quest_multiplier',
  'epic_golden_apple',
  'legendary_nether_star',
  'mythic_woolong',
];

export const CASINO_LOOT_TABLE = [
  {
    id: 'no_match',
    tier: 'MISS',
    matchType: 'MISS',
    label: 'No Match',
    itemTitle: 'Empty Pull',
    odds: 42,
    min: 0.0,
    max: 0.42,
    emeralds: 0,
    woolongs: 0,
    multiplier: 1,
    badge: null,
    accent: '#9CA3AF',
    icon: '/assets/casino-kit/socket-common.svg',
    sprite: '/assets/casino-kit/loot-emerald.svg',
  },
  {
    id: 'double_match',
    tier: '2× MATCH',
    matchType: 'DOUBLE',
    label: '+65 (Any 2 Match)',
    itemTitle: '2-Reel Pair',
    odds: 36,
    min: 0.42,
    max: 0.78,
    emeralds: 65,
    woolongs: 0,
    multiplier: 1,
    badge: null,
    accent: '#94A3B8',
    icon: '/assets/casino-kit/socket-common.svg',
    sprite: '/assets/casino-kit/loot-emerald.svg',
  },
  {
    id: 'common_emerald_stack',
    tier: 'COMMON',
    matchType: 'TRIPLE',
    label: '+150',
    itemTitle: 'Emerald Stack',
    odds: 11,
    min: 0.78,
    max: 0.89,
    emeralds: 150,
    woolongs: 0,
    multiplier: 1,
    badge: null,
    accent: '#6BC349',
    icon: '/assets/casino-kit/socket-common.svg',
    sprite: '/assets/casino-kit/loot-emerald.svg',
  },
  {
    id: 'uncommon_lapis_gold',
    tier: 'UNCOMMON',
    matchType: 'TRIPLE',
    label: '+300',
    itemTitle: 'Lapis & Gold',
    odds: 5.5,
    min: 0.89,
    max: 0.945,
    emeralds: 300,
    woolongs: 0,
    multiplier: 1,
    badge: null,
    accent: '#38BDF8',
    icon: '/assets/casino-kit/socket-uncommon.svg',
    sprite: '/assets/casino-kit/loot-lapis-gold.svg',
  },
  {
    id: 'rare_quest_multiplier',
    tier: 'RARE',
    matchType: 'TRIPLE',
    label: '+200 + 2× Next Quest',
    itemTitle: 'Diamond Multiplier',
    odds: 3,
    min: 0.945,
    max: 0.975,
    emeralds: 200,
    woolongs: 0,
    multiplier: 2,
    badge: '2X_MULT',
    accent: '#22D3EE',
    icon: '/assets/casino-kit/socket-rare.svg',
    sprite: '/assets/casino-kit/loot-diamond.svg',
  },
  {
    id: 'epic_golden_apple',
    tier: 'EPIC',
    matchType: 'TRIPLE',
    label: '+650 + Gilded Frame',
    itemTitle: 'Enchanted Golden Apple',
    odds: 1.5,
    min: 0.975,
    max: 0.99,
    emeralds: 650,
    woolongs: 0,
    multiplier: 1,
    badge: 'GOLD_FRAME',
    accent: '#C084FC',
    icon: '/assets/casino-kit/socket-epic.svg',
    sprite: '/assets/casino-kit/loot-golden-apple.svg',
  },
  {
    id: 'legendary_nether_star',
    tier: 'LEGENDARY',
    matchType: 'TRIPLE',
    label: '+1,500 + Decree Token',
    itemTitle: 'Nether Star',
    odds: 0.7,
    min: 0.99,
    max: 0.997,
    emeralds: 1500,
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
    matchType: 'TRIPLE',
    label: '+1 Space Coin + 3,000',
    itemTitle: 'Space Woolong Coin',
    odds: 0.3,
    min: 0.997,
    max: 1.01,
    emeralds: 3000,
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

export function deriveThreeReelsFromHash(hmacHex, prize) {
  const byteA = parseInt(hmacHex.slice(8, 10), 16) || 0;
  const byteB = parseInt(hmacHex.slice(10, 12), 16) || 1;
  const byteC = parseInt(hmacHex.slice(12, 14), 16) || 2;
  const byteD = parseInt(hmacHex.slice(14, 16), 16) || 3;

  if (prize.matchType === 'TRIPLE') {
    return {
      reels: [prize.id, prize.id, prize.id],
      matchType: 'TRIPLE',
      matchedIndices: [0, 1, 2],
    };
  }

  if (prize.matchType === 'DOUBLE') {
    // Pick a common/mid pair symbol + 1 distinct non-matching symbol
    const pairPool = ['common_emerald_stack', 'uncommon_lapis_gold', 'rare_quest_multiplier', 'epic_golden_apple'];
    const pairIdx = byteA % pairPool.length;
    const pairSym = pairPool[pairIdx];
    const diffPool = REEL_SYMBOLS.filter((s) => s !== pairSym);
    const diffSym = diffPool[byteB % diffPool.length];
    const oddPos = byteC % 3; // 0 -> [1,2], 1 -> [0,2], 2 -> [0,1]
    const reels = [pairSym, pairSym, pairSym];
    reels[oddPos] = diffSym;
    const matchedIndices = [0, 1, 2].filter((idx) => idx !== oddPos);
    return { reels, matchType: 'DOUBLE', matchedIndices };
  }

  // MISS: 3 distinct symbols on center row
  const s0 = REEL_SYMBOLS[byteA % REEL_SYMBOLS.length];
  const rest1 = REEL_SYMBOLS.filter((s) => s !== s0);
  const s1 = rest1[byteB % rest1.length];
  const rest2 = rest1.filter((s) => s !== s1);
  const s2 = rest2[(byteC + byteD) % rest2.length];
  return { reels: [s0, s1, s2], matchType: 'MISS', matchedIndices: [] };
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
  const reason = ['daily', 'token', 'high_roller_pass', 'quest', 'backpacker', 'wager'].includes(spinReason) ? spinReason : 'daily';
  const now = Date.now();

  if (reason === 'daily') {
    const lastSpinAt = Number(existingPlayerLedger?.lastDailySpinAt || dailySpinLedger.get(cleanPlayer) || 0);
    if (lastSpinAt > 0 && now - lastSpinAt < DAY_MS) {
      return {
        ok: false,
        status: 429,
        error: 'Daily spin already used today. Use a Spin Token, 100 Emeralds, or come back tomorrow!',
        nextSpinAt: lastSpinAt + DAY_MS,
      };
    }
  } else if (reason === 'quest' || reason === 'backpacker') {
    const tokenKey = `${cleanPlayer}::${String(claimToken || '').trim()}`;
    if (!claimToken || String(claimToken).trim().length < 3) {
      return {
        ok: false,
        status: 400,
        error: 'Missing quest reward token.',
      };
    }
    const usedList = Array.isArray(existingPlayerLedger?.usedClaimTokens)
      ? existingPlayerLedger.usedClaimTokens
      : [];
    if (usedClaimTokens.has(tokenKey) || usedList.includes(tokenKey)) {
      return {
        ok: false,
        status: 409,
        error: 'This quest reward spin was already claimed.',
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
  }

  // Stake-style HMAC-SHA256 provably fair roll
  const hmac = crypto
    .createHmac('sha256', SERVER_SEED)
    .update(`${cleanPlayer}:${cleanClientSeed}:${finalNonce}`)
    .digest('hex');

  let rollValue = parseInt(hmac.slice(0, 8), 16) / 0xffffffff;
  // High-Roller Casino Pass eliminates Miss outcomes (guarantees >= 2-Match or Triple win)
  if (reason === 'high_roller_pass' && rollValue < 0.42) {
    rollValue = 0.42 + (rollValue / 0.42) * 0.57;
  }
  const prize = mapRollToPrize(rollValue);
  const { reels, matchType, matchedIndices } = deriveThreeReelsFromHash(hmac, prize);

  return {
    ok: true,
    status: 200,
    playerId: cleanPlayer,
    prize,
    reels,
    matchType,
    matchedIndices,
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
    reels: result.reels,
    matchType: result.matchType,
    matchedIndices: result.matchedIndices,
    rollValue: result.rollValue,
    proofHash: result.proofHash,
    serverSeedHash: result.serverSeedHash,
    clientSeed: result.clientSeed,
    nonce: result.nonce,
    spinReason: result.spinReason,
    timestamp: result.timestamp,
  });
}
