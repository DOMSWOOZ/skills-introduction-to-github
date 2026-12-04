import crypto from "node:crypto";

export type SlotMatchType = "MISS" | "DOUBLE" | "TRIPLE";

export interface SlotPrizeTier {
  id: string;
  tier: string;
  matchType: SlotMatchType;
  itemTitle: string;
  odds: number;
  min: number;
  max: number;
  emeralds: number;
  spaceCoins: number;
  accent: string;
  sprite: string;
}

export const PAID_SPIN_COST_EM = 100;

export const SLOT_LOOT_TABLE: SlotPrizeTier[] = [
  {
    id: "no_match",
    tier: "MISS",
    matchType: "MISS",
    itemTitle: "No Match",
    odds: 44,
    min: 0.0,
    max: 0.44,
    emeralds: 0,
    spaceCoins: 0,
    accent: "#DF4601",
    sprite: "/assets/casino-kit/loot-emerald.svg",
  },
  {
    id: "double_match",
    tier: "DOUBLE",
    matchType: "DOUBLE",
    itemTitle: "2-Reel Pair",
    odds: 35,
    min: 0.44,
    max: 0.79,
    emeralds: 60,
    spaceCoins: 0,
    accent: "#EDEBE4",
    sprite: "/assets/casino-kit/loot-emerald.svg",
  },
  {
    id: "common_emerald_stack",
    tier: "COMMON",
    matchType: "TRIPLE",
    itemTitle: "Emerald Stack",
    odds: 10.5,
    min: 0.79,
    max: 0.895,
    emeralds: 150,
    spaceCoins: 0,
    accent: "#6BC349",
    sprite: "/assets/casino-kit/loot-emerald.svg",
  },
  {
    id: "uncommon_lapis_gold",
    tier: "UNCOMMON",
    matchType: "TRIPLE",
    itemTitle: "Lapis & Gold",
    odds: 5.0,
    min: 0.895,
    max: 0.945,
    emeralds: 275,
    spaceCoins: 0,
    accent: "#38BDF8",
    sprite: "/assets/casino-kit/loot-lapis-gold.svg",
  },
  {
    id: "rare_diamond",
    tier: "RARE",
    matchType: "TRIPLE",
    itemTitle: "Diamond Cache",
    odds: 3.0,
    min: 0.945,
    max: 0.975,
    emeralds: 400,
    spaceCoins: 0,
    accent: "#22D3EE",
    sprite: "/assets/casino-kit/loot-diamond.svg",
  },
  {
    id: "epic_golden_apple",
    tier: "EPIC",
    matchType: "TRIPLE",
    itemTitle: "Enchanted Apple",
    odds: 1.5,
    min: 0.975,
    max: 0.99,
    emeralds: 600,
    spaceCoins: 0,
    accent: "#C084FC",
    sprite: "/assets/casino-kit/loot-golden-apple.svg",
  },
  {
    id: "legendary_nether_star",
    tier: "LEGENDARY",
    matchType: "TRIPLE",
    itemTitle: "Nether Star",
    odds: 0.7,
    min: 0.99,
    max: 0.997,
    emeralds: 1100,
    spaceCoins: 0,
    accent: "#E2FD52",
    sprite: "/assets/casino-kit/loot-nether-star.svg",
  },
  {
    id: "mythic_woolong",
    tier: "MYTHIC",
    matchType: "TRIPLE",
    itemTitle: "Space Coin Jackpot",
    odds: 0.3,
    min: 0.997,
    max: 1.01,
    emeralds: 2000,
    spaceCoins: 1,
    accent: "#FDE047",
    sprite: "/assets/casino-kit/loot-woolong.svg",
  },
];

export const REEL_SYMBOLS = SLOT_LOOT_TABLE.filter((e) => e.matchType === "TRIPLE");
export const REEL_SYMBOL_IDS = REEL_SYMBOLS.map((s) => s.id);

export const DAILY_STREAK_REWARDS = [
  { day: 1, emeralds: 50, spinTokens: 1 },
  { day: 2, emeralds: 60, spinTokens: 1 },
  { day: 3, emeralds: 75, spinTokens: 2 },
  { day: 4, emeralds: 90, spinTokens: 1 },
  { day: 5, emeralds: 110, spinTokens: 2 },
  { day: 6, emeralds: 130, spinTokens: 1 },
  { day: 7, emeralds: 200, spinTokens: 3 },
] as const;

export const ACTIVITY_BONUS_EM = 25;
export const ACTIVITY_BONUS_TOKENS = 1;

function getServerSeed(): string {
  return (
    process.env.CASINO_SERVER_SEED ||
    crypto.createHash("sha256").update("CHIBI_ZONE_V2_PROVABLY_FAIR_SEED").digest("hex")
  );
}

export function getServerSeedHash(): string {
  return crypto.createHash("sha256").update(getServerSeed()).digest("hex").slice(0, 16);
}

export function mapRollToPrize(rollValue: number): SlotPrizeTier {
  const clamped = Math.max(0, Math.min(0.999999999, Number(rollValue)));
  for (const entry of SLOT_LOOT_TABLE) {
    if (clamped >= entry.min && clamped < entry.max) {
      return entry;
    }
  }
  return SLOT_LOOT_TABLE[0];
}

export function deriveThreeReelsFromHash(hmacHex: string, prize: SlotPrizeTier): {
  reels: string[];
  matchType: SlotMatchType;
  matchedIndices: number[];
} {
  const byteA = parseInt(hmacHex.slice(8, 10), 16) || 0;
  const byteB = parseInt(hmacHex.slice(10, 12), 16) || 1;
  const byteC = parseInt(hmacHex.slice(12, 14), 16) || 2;
  const byteD = parseInt(hmacHex.slice(14, 16), 16) || 3;

  if (prize.matchType === "TRIPLE") {
    return {
      reels: [prize.id, prize.id, prize.id],
      matchType: "TRIPLE",
      matchedIndices: [0, 1, 2],
    };
  }

  if (prize.matchType === "DOUBLE") {
    const pairPool = REEL_SYMBOL_IDS.slice(0, 4);
    const pairSym = pairPool[byteA % pairPool.length];
    const diffPool = REEL_SYMBOL_IDS.filter((s) => s !== pairSym);
    const diffSym = diffPool[byteB % diffPool.length];
    const oddPos = byteC % 3;
    const reels = [pairSym, pairSym, pairSym];
    reels[oddPos] = diffSym;
    const matchedIndices = [0, 1, 2].filter((idx) => idx !== oddPos);
    return { reels, matchType: "DOUBLE", matchedIndices };
  }

  const s0 = REEL_SYMBOL_IDS[byteA % REEL_SYMBOL_IDS.length];
  const rest1 = REEL_SYMBOL_IDS.filter((s) => s !== s0);
  const s1 = rest1[byteB % rest1.length];
  const rest2 = rest1.filter((s) => s !== s1);
  const s2 = rest2[(byteC + byteD) % rest2.length];
  return { reels: [s0, s1, s2], matchType: "MISS", matchedIndices: [] };
}

export function rollProvablyFairThreeReel(params: {
  userId: string;
  clientSeed: string;
  nonce: number;
}) {
  const cleanSeed = String(params.clientSeed || "chibi-lucky").trim().slice(0, 48) || "chibi-lucky";
  const proofHash = crypto
    .createHmac("sha256", getServerSeed())
    .update(`${params.userId}:${cleanSeed}:${params.nonce}`)
    .digest("hex");

  const rollValue = parseInt(proofHash.slice(0, 8), 16) / 0xffffffff;
  const prize = mapRollToPrize(rollValue);
  const { reels, matchType, matchedIndices } = deriveThreeReelsFromHash(proofHash, prize);

  return {
    prize,
    reels,
    matchType,
    matchedIndices,
    rollValue,
    proofHash,
    serverSeedHash: getServerSeedHash(),
    clientSeed: cleanSeed,
    nonce: params.nonce,
  };
}

export function getUtcDayKey(d: Date = new Date()): string {
  return d.toISOString().slice(0, 10);
}

export function getYesterdayUtcDayKey(now: Date = new Date()): string {
  const prev = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  return getUtcDayKey(prev);
}
