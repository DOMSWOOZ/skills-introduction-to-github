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
  accent: string;
  sprite: string;
}

// Token-only Daily Reward Reel — 20% miss chance, 80% win rate, pure Emeralds (no paid re-spins)
export const SLOT_LOOT_TABLE: SlotPrizeTier[] = [
  {
    id: "no_match",
    tier: "MISS",
    matchType: "MISS",
    itemTitle: "No Match",
    odds: 20,
    min: 0.0,
    max: 0.2,
    emeralds: 0,
    accent: "#DF4601",
    sprite: "/assets/casino-kit/loot-emerald.svg",
  },
  {
    id: "double_match",
    tier: "DOUBLE",
    matchType: "DOUBLE",
    itemTitle: "2-Reel Pair",
    odds: 45,
    min: 0.2,
    max: 0.65,
    emeralds: 45,
    accent: "#EDEBE4",
    sprite: "/assets/casino-kit/loot-emerald.svg",
  },
  {
    id: "common_emerald_stack",
    tier: "COMMON",
    matchType: "TRIPLE",
    itemTitle: "Emerald Stack",
    odds: 18,
    min: 0.65,
    max: 0.83,
    emeralds: 100,
    accent: "#6BC349",
    sprite: "/assets/casino-kit/loot-emerald.svg",
  },
  {
    id: "uncommon_lapis_gold",
    tier: "UNCOMMON",
    matchType: "TRIPLE",
    itemTitle: "Lapis & Gold",
    odds: 8,
    min: 0.83,
    max: 0.91,
    emeralds: 175,
    accent: "#38BDF8",
    sprite: "/assets/casino-kit/loot-lapis-gold.svg",
  },
  {
    id: "rare_diamond",
    tier: "RARE",
    matchType: "TRIPLE",
    itemTitle: "Diamond Cache",
    odds: 5,
    min: 0.91,
    max: 0.96,
    emeralds: 275,
    accent: "#22D3EE",
    sprite: "/assets/casino-kit/loot-diamond.svg",
  },
  {
    id: "epic_golden_apple",
    tier: "EPIC",
    matchType: "TRIPLE",
    itemTitle: "Golden Apple",
    odds: 2.8,
    min: 0.96,
    max: 0.988,
    emeralds: 450,
    accent: "#C084FC",
    sprite: "/assets/casino-kit/loot-golden-apple.svg",
  },
  {
    id: "legendary_nether_star",
    tier: "LEGENDARY",
    matchType: "TRIPLE",
    itemTitle: "Nether Star Jackpot",
    odds: 1.2,
    min: 0.988,
    max: 1.01,
    emeralds: 850,
    accent: "#E2FD52",
    sprite: "/assets/casino-kit/loot-nether-star.svg",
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

export function mapRollToPrize(rollValue: number): SlotPrizeTier {
  const clamped = Math.max(0, Math.min(0.999999999, Number(rollValue)));
  for (const entry of SLOT_LOOT_TABLE) {
    if (clamped >= entry.min && clamped < entry.max) {
      return entry;
    }
  }
  return SLOT_LOOT_TABLE[0];
}

export function deriveThreeReels(entropyHex: string, prize: SlotPrizeTier): {
  reels: string[];
  matchType: SlotMatchType;
  matchedIndices: number[];
} {
  const byteA = parseInt(entropyHex.slice(8, 10), 16) || 0;
  const byteB = parseInt(entropyHex.slice(10, 12), 16) || 1;
  const byteC = parseInt(entropyHex.slice(12, 14), 16) || 2;
  const byteD = parseInt(entropyHex.slice(14, 16), 16) || 3;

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

export function rollDailyRewardReel() {
  const entropyHex = crypto.randomBytes(16).toString("hex");
  const rollValue = parseInt(entropyHex.slice(0, 8), 16) / 0xffffffff;
  const prize = mapRollToPrize(rollValue);
  const { reels, matchType, matchedIndices } = deriveThreeReels(entropyHex, prize);

  return {
    prize,
    reels,
    matchType,
    matchedIndices,
    rollValue,
    spinTokenId: entropyHex.slice(0, 16),
  };
}

export const DAILY_RESET_MS = 24 * 60 * 60 * 1000;
export const STREAK_GRACE_MS = 48 * 60 * 60 * 1000;

export function getUtcDayKey(d: Date = new Date()): string {
  return d.toISOString().slice(0, 10);
}

export function getYesterdayUtcDayKey(now: Date = new Date()): string {
  const prev = new Date(now.getTime() - DAILY_RESET_MS);
  return getUtcDayKey(prev);
}

/**
 * Parses either a full ISO-8601 timestamp ("2026-12-05T23:55:00.000Z") or a
 * legacy UTC date-only string ("2026-12-05") into epoch milliseconds.
 */
export function parseClaimTimestampMs(value?: string | null): number | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const ms = Date.parse(`${trimmed}T00:00:00.000Z`);
    return Number.isFinite(ms) ? ms : null;
  }
  const ms = Date.parse(trimmed);
  return Number.isFinite(ms) ? ms : null;
}

export interface CooldownStatus {
  ready: boolean;
  nextAvailableAt: string | null;
  remainingMs: number;
}

/**
 * Evaluates a player-activated 24-hour rolling cooldown timer.
 */
export function getCooldownStatus(
  lastClaimValue?: string | null,
  nowMs: number = Date.now(),
  cooldownMs: number = DAILY_RESET_MS
): CooldownStatus {
  const lastMs = parseClaimTimestampMs(lastClaimValue);
  if (lastMs === null) {
    return { ready: true, nextAvailableAt: null, remainingMs: 0 };
  }
  const nextMs = lastMs + cooldownMs;
  if (nowMs >= nextMs) {
    return { ready: true, nextAvailableAt: null, remainingMs: 0 };
  }
  return {
    ready: false,
    nextAvailableAt: new Date(nextMs).toISOString(),
    remainingMs: Math.max(0, nextMs - nowMs),
  };
}

export function formatCountdown(remainingMs: number): string {
  const totalSec = Math.max(0, Math.ceil(remainingMs / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return `${String(hrs).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

/**
 * Consecutive daily check-in streak: stays active as long as the player checks
 * in within 48 hours of their previous check-in (24h cooldown + full 24h claim window).
 * Missing that window resets effective streak to 0 (Emeralds & Spin Tokens stay safe).
 */
export function getEffectiveStreakDays(
  streakDays: number,
  lastCheckInDate?: string | null,
  nowMs: number = Date.now()
): number {
  const lastMs = parseClaimTimestampMs(lastCheckInDate);
  if (lastMs === null) return 0;
  if (nowMs - lastMs <= STREAK_GRACE_MS) {
    return Math.max(0, Math.floor(Number(streakDays) || 0));
  }
  return 0;
}
