export type MarketTierNumber = 1 | 2 | 3 | 4;

export interface MarketplaceTierDef {
  tier: MarketTierNumber;
  roman: "I" | "II" | "III" | "IV";
  name: string;
  minCheckIns: number;
  accent: string;
  bg: string;
  border: string;
  summary: string;
}

export const EMERALDS_PER_USD = 1000;

export const MARKETPLACE_TIERS: readonly MarketplaceTierDef[] = [
  {
    tier: 1,
    roman: "I",
    name: "Common",
    minCheckIns: 0,
    accent: "#6BC349",
    bg: "#122013",
    border: "#6BC349",
    summary: "Day 1 · Stickers, pins & small perks (~$2–$6)",
  },
  {
    tier: 2,
    roman: "II",
    name: "Rare",
    minCheckIns: 7,
    accent: "#38BDF8",
    bg: "#0F1C26",
    border: "#38BDF8",
    summary: "7 check-ins · $10 gift cards & mid-tier drops (~$8–$14)",
  },
  {
    tier: 3,
    roman: "III",
    name: "Epic",
    minCheckIns: 14,
    accent: "#C084FC",
    bg: "#1D1426",
    border: "#C084FC",
    summary: "14 check-ins · Official plushies, standard magazines & collectibles (~$15–$20)",
  },
  {
    tier: 4,
    roman: "IV",
    name: "Legendary",
    minCheckIns: 30,
    accent: "#E2FD52",
    bg: "#1E2110",
    border: "#E2FD52",
    summary: "30 check-ins · Magazine + Tool/Weapon bundles & grails ($22+)",
  },
] as const;

export function normalizeTier(input: unknown): MarketTierNumber {
  const n = Math.round(Number(input));
  if (n === 2 || n === 3 || n === 4) return n;
  return 1;
}

export function getMarketplaceTier(tier: number): MarketplaceTierDef {
  return MARKETPLACE_TIERS[normalizeTier(tier) - 1];
}

export function getUnlockedTier(totalCheckIns: number): MarketplaceTierDef {
  const count = Math.max(0, Math.floor(Number(totalCheckIns) || 0));
  let unlocked: MarketplaceTierDef = MARKETPLACE_TIERS[0];
  for (const def of MARKETPLACE_TIERS) {
    if (count >= def.minCheckIns) unlocked = def;
  }
  return unlocked;
}

export function getNextTierDef(totalCheckIns: number): MarketplaceTierDef | null {
  const count = Math.max(0, Math.floor(Number(totalCheckIns) || 0));
  for (const def of MARKETPLACE_TIERS) {
    if (count < def.minCheckIns) return def;
  }
  return null;
}
