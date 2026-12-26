import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { asc, desc, eq, and, gte, sql } from "drizzle-orm";
import { hasPostgresConfigured } from "@/db";
import { getReadyDb } from "@/db/bootstrap";
import {
  user as authUsers,
  realmProfiles,
  atlasPins,
  archiveMemories,
  spinLedger,
  marketItems,
  marketOrders,
  realmSettings,
  bugReports,
  inviteTokens,
} from "@/db/schema";
import { getDiscordAccountAgeDays } from "./anti-alt";
import {
  SEED_ATLAS_PINS,
  SEED_ARCHIVE_MEMORIES,
  SEED_MARKET_ITEMS,
} from "./seed-data";
import {
  getMarketplaceTier,
  isFreeAccountEligibleDrop,
  normalizeTier,
  type MarketTierNumber,
} from "./marketplace-tiers";
import {
  ACTIVITY_BONUS_EM,
  ACTIVITY_BONUS_TOKENS,
  DAILY_STREAK_REWARDS,
  formatCountdown,
  getCooldownStatus,
  getEffectiveStreakDays,
  rollDailyRewardReel,
} from "./slot-engine";

export type MemberRole = "OPERATOR" | "MEMBER";
export type AccountStatus = "ACTIVE" | "FROZEN";
export type SupporterStatus = "ACTIVE" | "COMP" | "INACTIVE";
export type PinCategory = "BASE" | "FARM" | "PORTAL" | "HUB" | "POI";
export type PinDimension = "OVERWORLD" | "NETHER" | "END";
export type MarketItemType = "PHYSICAL" | "DIGITAL" | "REALM_PERK";
export type DeliveryMethod = "SHIP" | "PICKUP" | "DIGITAL";
export type OrderStatus = "PENDING" | "FULFILLED" | "COMPLETED" | "REFUNDED";
export type BugCategory = "BUG" | "UI_VISUAL" | "ACCOUNT_AUTH" | "MARKET_ORDER" | "OTHER";
export type BugSeverity = "LOW" | "NORMAL" | "HIGH";
export type BugStatus = "OPEN" | "IN_PROGRESS" | "RESOLVED" | "DISMISSED";

export interface SupporterConfigDto {
  patreonUrl: string;
  discordUrl: string;
  realmUrl: string;
  requireVerifiedForRealmLink: boolean;
  contactEmail: string;
  tierPriceUsd: number;
  goalUsd: number;
  requireForMarket: boolean;
  requireSingleUseInvite: boolean;
  activePaidCount: number;
  activeTotalCount: number;
  fundedUsd: number;
}

export interface InviteTokenDto {
  code: string;
  note: string;
  maxUses: number;
  usedCount: number;
  createdBy: string;
  usedByGamertags: string[];
  active: boolean;
  createdAt: string;
  lastUsedAt: string | null;
}

export interface MemberSecuritySummary {
  sameDeviceWith: string[];
  sameNetworkWith: string[];
  discordAccountAgeDays: number | null;
  riskLevel: "NONE" | "NETWORK" | "ALT_LIKELY";
}

export interface BugReportDto {
  id: string;
  category: BugCategory;
  severity: BugSeverity;
  pagePath: string;
  title: string;
  description: string;
  reporterUserId: string | null;
  reporterGamertag: string;
  reporterDiscord: string;
  reporterEmail: string;
  status: BugStatus;
  adminNote: string;
  createdAt: string;
  updatedAt: string;
}

export interface PlayerSkinEntry {
  id: string;
  label: string;
  url: string;
  addedAt: string;
}

export interface RealmProfileDto {
  userId: string;
  discordId: string | null;
  discordUsername: string;
  email?: string | null;
  gamertag: string;
  avatarUrl: string | null;
  skinUrl?: string;
  savedSkins?: PlayerSkinEntry[];
  role: MemberRole;
  inviteVerified: boolean;
  accountStatus: AccountStatus;
  frozenReason: string;
  lastIpHash?: string;
  lastDeviceHash?: string;
  inviteCodeUsed?: string;
  security?: MemberSecuritySummary;
  supporterStatus: SupporterStatus;
  supporterTier: string;
  isSupporter: boolean;
  emeraldBalance: number;
  spinTokens: number;
  streakDays: number;
  totalCheckIns: number;
  lastCheckInDate: string | null;
  lastAtlasBonusDate: string | null;
  lastArchiveBonusDate: string | null;
  totalSpins: number;
  totalWonEm: number;
  bestPayoutEm: number;
}

export interface AtlasPinDto {
  id: string;
  title: string;
  category: PinCategory;
  dimension: PinDimension;
  x: number;
  y: number;
  z: number;
  notes: string;
  ownerGamertag: string;
  createdByUserId: string | null;
  createdAt: string;
}

export interface ArchiveMemoryDto {
  id: string;
  title: string;
  caption: string;
  album: string;
  imageUrl: string;
  x: number | null;
  y: number | null;
  z: number | null;
  authorGamertag: string;
  createdByUserId: string | null;
  createdAt: string;
}

export interface SpinRecordDto {
  id: string;
  userId: string;
  gamertag: string;
  payoutEm: number;
  tier: string;
  matchType: "MISS" | "DOUBLE" | "TRIPLE";
  reels: string[];
  matchedIndices: number[];
  createdAt: string;
}

export interface MarketItemDto {
  id: string;
  title: string;
  description: string;
  itemType: MarketItemType;
  tier: MarketTierNumber;
  imageUrl: string;
  galleryImages: string[];
  priceEm: number;
  stock: number;
  variants: string[];
  active: boolean;
  createdAt: string;
}

export interface MarketOrderDto {
  id: string;
  itemId: string;
  itemTitle: string;
  itemType: MarketItemType;
  tier: MarketTierNumber;
  userId: string;
  gamertag: string;
  discordHandle: string;
  priceEm: number;
  variant: string;
  deliveryMethod: DeliveryMethod;
  deliveryNotes: string;
  status: OrderStatus;
  trackingNote: string;
  createdAt: string;
  updatedAt: string;
}

interface DevStoreFile {
  inviteCode: string;
  patreonUrl: string;
  discordUrl?: string;
  realmUrl?: string;
  requireVerifiedForRealmLink?: boolean;
  contactEmail?: string;
  tierPriceUsd: number;
  goalUsd: number;
  requireForMarket: boolean;
  requireSingleUseInvite?: boolean;
  pendingPatreon: Record<string, string>;
  profiles: Record<string, RealmProfileDto>;
  pins: AtlasPinDto[];
  memories: ArchiveMemoryDto[];
  spins: SpinRecordDto[];
  items: MarketItemDto[];
  orders: MarketOrderDto[];
  bugReports?: BugReportDto[];
  inviteTokens?: InviteTokenDto[];
  lastOverseerAudit?: string;
  mapSnapshot?: MapSnapshotDto;
}

export interface MapTileBoundsDto {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  coreMinX: number;
  coreMaxX: number;
  coreMinZ: number;
  coreMaxZ: number;
}

export interface MapTileManifestDto {
  version: string;
  tileBaseUrl: string;
  minZoom: number;
  maxZoom: number;
  tilePx: number;
  gridByZoom: Record<string, number>;
  /** Map of zoom level string -> array of [superTileX, superTileZ, shortHash] */
  tiles: Record<string, Array<[number, number, string]>>;
  bounds: MapTileBoundsDto;
  totalChunks?: number;
  worldName?: string;
}

export interface MapSnapshotDto {
  imageUrl: string;
  updatedAt: string | null;
  sourceLabel: string;
  tileManifest?: MapTileManifestDto | null;
}

const DEV_DB_PATH = path.join(process.cwd(), ".dev-data", "db.json");

function isDevFallbackAllowed(): boolean {
  if (hasPostgresConfigured()) return false;
  if (process.env.NODE_ENV === "production" && process.env.CHIBI_ALLOW_LOCAL_DEV_STORE !== "1") {
    throw new Error(
      "DATABASE_URL is required in production. Provision Neon Postgres via Vercel Marketplace."
    );
  }
  return true;
}

function getDefaultInviteCode(): string {
  return (process.env.REALM_INVITE_CODE || "CHIBI2026").trim().toUpperCase();
}

export function isOperatorDiscordId(discordId?: string | null): boolean {
  if (!discordId) return false;
  const list = (process.env.ADMIN_DISCORD_IDS || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return list.includes(discordId);
}

function createInitialDevStore(): DevStoreFile {
  const nowIso = new Date().toISOString();
  return {
    inviteCode: getDefaultInviteCode(),
    patreonUrl: (process.env.PATREON_URL || "https://www.patreon.com/CHiBiZONE").trim(),
    contactEmail: (process.env.CONTACT_EMAIL || "chibizonerealm@gmail.com").trim(),
    tierPriceUsd: Math.max(1, Number(process.env.PATREON_TIER_PRICE_USD || 5) || 5),
    goalUsd: Math.max(5, Number(process.env.PATREON_GOAL_USD || 50) || 50),
    requireForMarket: true,
    requireSingleUseInvite: false,
    pendingPatreon: {},
    profiles: {
      "dev-domswooz": {
        userId: "dev-domswooz",
        discordId: "dev-discord-domswooz",
        discordUsername: "domswooz",
        gamertag: "DOMSWOOZ",
        avatarUrl: "/assets/avatar-domswooz.png",
        role: "OPERATOR",
        inviteVerified: true,
        accountStatus: "ACTIVE",
        frozenReason: "",
        supporterStatus: "COMP",
        supporterTier: "Operator",
        isSupporter: true,
        emeraldBalance: 1650,
        spinTokens: 2,
        streakDays: 2,
        totalCheckIns: 14,
        lastCheckInDate: new Date(Date.now() - 25 * 60 * 60 * 1000).toISOString(),
        lastAtlasBonusDate: null,
        lastArchiveBonusDate: null,
        totalSpins: 0,
        totalWonEm: 0,
        bestPayoutEm: 0,
      },
      "dev-member": {
        userId: "dev-member",
        discordId: "dev-discord-member",
        discordUsername: "bruthamand",
        gamertag: "BruthaManD",
        avatarUrl: "/assets/avatar-bruthamand.png",
        role: "MEMBER",
        inviteVerified: true,
        accountStatus: "ACTIVE",
        frozenReason: "",
        supporterStatus: "INACTIVE",
        supporterTier: "",
        isSupporter: false,
        emeraldBalance: 2000,
        spinTokens: 1,
        streakDays: 1,
        totalCheckIns: 3,
        lastCheckInDate: null,
        lastAtlasBonusDate: null,
        lastArchiveBonusDate: null,
        totalSpins: 0,
        totalWonEm: 0,
        bestPayoutEm: 0,
      },
      "dev-newcomer": {
        userId: "dev-newcomer",
        discordId: "dev-discord-newcomer",
        discordUsername: "newfriend",
        gamertag: "",
        avatarUrl: "/assets/creeper-128.png",
        role: "MEMBER",
        inviteVerified: false,
        accountStatus: "ACTIVE",
        frozenReason: "",
        supporterStatus: "INACTIVE",
        supporterTier: "",
        isSupporter: false,
        emeraldBalance: 0,
        spinTokens: 0,
        streakDays: 0,
        totalCheckIns: 0,
        lastCheckInDate: null,
        lastAtlasBonusDate: null,
        lastArchiveBonusDate: null,
        totalSpins: 0,
        totalWonEm: 0,
        bestPayoutEm: 0,
      },
    },
    pins: SEED_ATLAS_PINS.map((p) => ({ ...p, createdByUserId: "dev-domswooz", createdAt: nowIso })),
    memories: SEED_ARCHIVE_MEMORIES.map((m) => ({
      ...m,
      createdByUserId: "dev-domswooz",
      createdAt: nowIso,
    })),
    spins: [],
    items: SEED_MARKET_ITEMS.map((it) => ({ ...it, createdAt: nowIso })),
    orders: [],
    bugReports: [],
    inviteTokens: [],
  };
}

function readDevStore(): DevStoreFile {
  const dir = path.dirname(DEV_DB_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  if (!fs.existsSync(DEV_DB_PATH)) {
    const initial = createInitialDevStore();
    fs.writeFileSync(DEV_DB_PATH, JSON.stringify(initial, null, 2), "utf8");
    return initial;
  }
  try {
    return JSON.parse(fs.readFileSync(DEV_DB_PATH, "utf8")) as DevStoreFile;
  } catch {
    const initial = createInitialDevStore();
    fs.writeFileSync(DEV_DB_PATH, JSON.stringify(initial, null, 2), "utf8");
    return initial;
  }
}

function writeDevStore(data: DevStoreFile): void {
  const dir = path.dirname(DEV_DB_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(DEV_DB_PATH, JSON.stringify(data, null, 2), "utf8");
}

function normalizeSupporterStatus(s?: string | null): SupporterStatus {
  if (s === "ACTIVE" || s === "COMP") return s;
  return "INACTIVE";
}

function mapPgProfile(row: typeof realmProfiles.$inferSelect): RealmProfileDto {
  const supporterStatus = normalizeSupporterStatus(row.supporterStatus);
  return {
    userId: row.userId,
    discordId: row.discordId,
    discordUsername: row.discordUsername,
    gamertag: row.gamertag,
    avatarUrl: row.avatarUrl,
    skinUrl: row.skinUrl || "",
    savedSkins: Array.isArray(row.savedSkins) ? row.savedSkins : [],
    role: row.role === "OPERATOR" ? "OPERATOR" : "MEMBER",
    inviteVerified: row.inviteVerified,
    accountStatus: row.accountStatus === "FROZEN" ? "FROZEN" : "ACTIVE",
    frozenReason: row.frozenReason || "",
    lastIpHash: row.lastIpHash || "",
    lastDeviceHash: row.lastDeviceHash || "",
    inviteCodeUsed: row.inviteCodeUsed || "",
    supporterStatus,
    supporterTier: row.supporterTier || (supporterStatus === "COMP" ? "Operator" : supporterStatus === "ACTIVE" ? "Realm Supporter" : ""),
    isSupporter: supporterStatus === "ACTIVE" || supporterStatus === "COMP",
    emeraldBalance: row.emeraldBalance,
    spinTokens: row.spinTokens,
    streakDays: getEffectiveStreakDays(row.streakDays, row.lastCheckInDate),
    totalCheckIns: row.totalCheckIns,
    lastCheckInDate: row.lastCheckInDate,
    lastAtlasBonusDate: row.lastAtlasBonusDate,
    lastArchiveBonusDate: row.lastArchiveBonusDate,
    totalSpins: row.totalSpins,
    totalWonEm: Math.max(0, row.allTimeNetEm),
    bestPayoutEm: row.bestPayoutEm,
  };
}

// ==================== PROFILES & ONBOARDING ====================
export async function getOrCreateProfile(input: {
  userId: string;
  discordId?: string | null;
  discordUsername?: string;
  avatarUrl?: string | null;
  email?: string | null;
}): Promise<RealmProfileDto> {
  if (isDevFallbackAllowed()) {
    const store = readDevStore();
    const existing = store.profiles[input.userId];
    if (existing) {
      const s = normalizeSupporterStatus(existing.supporterStatus);
      existing.supporterStatus = s;
      existing.isSupporter = s === "ACTIVE" || s === "COMP";
      existing.accountStatus = existing.accountStatus === "FROZEN" ? "FROZEN" : "ACTIVE";
      existing.frozenReason = existing.frozenReason || "";
      return {
        ...existing,
        streakDays: getEffectiveStreakDays(existing.streakDays, existing.lastCheckInDate),
      };
    }
    const isOp = isOperatorDiscordId(input.discordId);
    const pendingKey = input.discordId ? `discord:${input.discordId}` : "";
    const pendingTier = pendingKey ? store.pendingPatreon?.[pendingKey] : undefined;
    const supporterStatus: SupporterStatus = isOp ? "COMP" : pendingTier ? "ACTIVE" : "INACTIVE";
    const created: RealmProfileDto = {
      userId: input.userId,
      discordId: input.discordId || null,
      discordUsername: input.discordUsername || input.userId,
      gamertag: "",
      avatarUrl: input.avatarUrl || "/assets/creeper-128.png",
      role: isOp ? "OPERATOR" : "MEMBER",
      inviteVerified: false,
      accountStatus: "ACTIVE",
      frozenReason: "",
      supporterStatus,
      supporterTier: isOp ? "Operator" : pendingTier || "",
      isSupporter: supporterStatus === "ACTIVE" || supporterStatus === "COMP",
      emeraldBalance: 0,
      spinTokens: 0,
      streakDays: 0,
      totalCheckIns: 0,
      lastCheckInDate: null,
      lastAtlasBonusDate: null,
      lastArchiveBonusDate: null,
      totalSpins: 0,
      totalWonEm: 0,
      bestPayoutEm: 0,
    };
    store.profiles[input.userId] = created;
    writeDevStore(store);
    return created;
  }

  const db = await getReadyDb();
  const [existing] = await db
    .select()
    .from(realmProfiles)
    .where(eq(realmProfiles.userId, input.userId))
    .limit(1);
  if (existing) {
    const resolvedDiscordId = input.discordId || existing.discordId;
    if (existing.role !== "OPERATOR" && isOperatorDiscordId(resolvedDiscordId)) {
      const [promoted] = await db
        .update(realmProfiles)
        .set({
          role: "OPERATOR",
          inviteVerified: true,
          supporterStatus: existing.supporterStatus === "ACTIVE" ? "ACTIVE" : "COMP",
          supporterTier: existing.supporterTier || "Community Founder",
          supporterSince: existing.supporterSince || new Date(),
          updatedAt: new Date(),
        })
        .where(eq(realmProfiles.userId, input.userId))
        .returning();
      return mapPgProfile(promoted || existing);
    }
    return mapPgProfile(existing);
  }

  const isOp = isOperatorDiscordId(input.discordId);
  let supporterStatus: SupporterStatus = isOp ? "COMP" : "INACTIVE";
  let supporterTier = isOp ? "Operator" : "";
  if (!isOp) {
    const lookupKeys: string[] = [];
    if (input.discordId) lookupKeys.push(`patreon_pending_discord:${input.discordId}`);
    if (input.email) lookupKeys.push(`patreon_pending_email:${input.email.trim().toLowerCase()}`);
    for (const k of lookupKeys) {
      const [pending] = await db
        .select()
        .from(realmSettings)
        .where(eq(realmSettings.key, k))
        .limit(1);
      if (pending?.value) {
        supporterStatus = "ACTIVE";
        supporterTier = pending.value;
        await db.delete(realmSettings).where(eq(realmSettings.key, k));
        break;
      }
    }
  }

  const [inserted] = await db
    .insert(realmProfiles)
    .values({
      userId: input.userId,
      discordId: input.discordId || null,
      discordUsername: input.discordUsername || "",
      avatarUrl: input.avatarUrl || null,
      role: isOp ? "OPERATOR" : "MEMBER",
      inviteVerified: isOp,
      supporterStatus,
      supporterTier,
      supporterSince: supporterStatus !== "INACTIVE" ? new Date() : null,
    })
    .returning();
  return mapPgProfile(inserted);
}

export async function getInviteCode(): Promise<string> {
  if (isDevFallbackAllowed()) {
    return readDevStore().inviteCode || getDefaultInviteCode();
  }
  const db = await getReadyDb();
  const [row] = await db
    .select()
    .from(realmSettings)
    .where(eq(realmSettings.key, "invite_code"))
    .limit(1);
  return row?.value || getDefaultInviteCode();
}

export async function setInviteCode(newCode: string): Promise<string> {
  const clean = newCode.trim().toUpperCase().slice(0, 32);
  if (clean.length < 4) throw new Error("Invite code must be at least 4 characters.");
  if (isDevFallbackAllowed()) {
    const store = readDevStore();
    store.inviteCode = clean;
    writeDevStore(store);
    return clean;
  }
  const db = await getReadyDb();
  await db
    .insert(realmSettings)
    .values({ key: "invite_code", value: clean, updatedAt: new Date() })
    .onConflictDoUpdate({
      target: realmSettings.key,
      set: { value: clean, updatedAt: new Date() },
    });
  return clean;
}

const FROZEN_ERROR =
  "This account is frozen by a Realm Operator (alt/duplicate review). Contact DOMSWOOZ in Discord if you believe this is a mistake.";

function assertNotFrozen(status?: string | null): void {
  if (status === "FROZEN") {
    throw new Error(FROZEN_ERROR);
  }
}

export async function completeOnboarding(
  userId: string,
  params: { inviteCode: string; gamertag: string; ipHash?: string; deviceHash?: string }
): Promise<RealmProfileDto> {
  const cleanTag = params.gamertag.trim().slice(0, 24);
  if (cleanTag.length < 2) throw new Error("Enter your Minecraft Gamertag (at least 2 characters).");

  const submitted = params.inviteCode.trim().toUpperCase();
  if (!submitted) throw new Error("Enter your Realm Invite Code.");

  const supporterCfg = await getSupporterConfig();
  const expectedMasterCode = await getInviteCode();

  if (isDevFallbackAllowed()) {
    const store = readDevStore();
    const prof = store.profiles[userId];
    if (!prof) throw new Error("Profile not found.");
    assertNotFrozen(prof.accountStatus);

    // Unique Gamertag check
    const dup = Object.values(store.profiles).find(
      (p) => p.userId !== userId && p.gamertag.trim().toLowerCase() === cleanTag.toLowerCase()
    );
    if (dup) {
      throw new Error("That Minecraft Gamertag is already linked to another Realm account.");
    }

    const tokens = store.inviteTokens || [];
    const matchedToken = tokens.find((t) => t.code === submitted);
    if (matchedToken) {
      if (!matchedToken.active || matchedToken.usedCount >= matchedToken.maxUses) {
        throw new Error("That single-use invite code has already been used or revoked.");
      }
      matchedToken.usedCount += 1;
      matchedToken.usedByGamertags = [...(matchedToken.usedByGamertags || []), cleanTag];
      matchedToken.lastUsedAt = new Date().toISOString();
      if (matchedToken.usedCount >= matchedToken.maxUses) matchedToken.active = false;
      store.inviteTokens = tokens;
    } else if (supporterCfg.requireSingleUseInvite) {
      throw new Error(
        "Single-use invite codes are required. Ask DOMSWOOZ or ChibiZANIMUS for a personal 1-time invite code."
      );
    } else if (submitted !== expectedMasterCode) {
      throw new Error("Invalid Realm Invite Code. Ask DOMSWOOZ or ChibiZANIMUS for the current code.");
    }

    prof.gamertag = cleanTag;
    prof.inviteVerified = true;
    prof.inviteCodeUsed = submitted;
    if (params.ipHash) prof.lastIpHash = params.ipHash;
    if (params.deviceHash) prof.lastDeviceHash = params.deviceHash;
    writeDevStore(store);
    return prof;
  }

  const db = await getReadyDb();
  return db.transaction(async (tx) => {
    const [existingSelf] = await tx
      .select()
      .from(realmProfiles)
      .where(eq(realmProfiles.userId, userId))
      .limit(1);
    if (!existingSelf) throw new Error("Profile not found.");
    assertNotFrozen(existingSelf.accountStatus);

    // Enforce unique Gamertag across accounts (case-insensitive)
    const [dup] = await tx
      .select({ userId: realmProfiles.userId })
      .from(realmProfiles)
      .where(
        and(
          sql`LOWER(${realmProfiles.gamertag}) = ${cleanTag.toLowerCase()}`,
          sql`${realmProfiles.userId} <> ${userId}`
        )
      )
      .limit(1);
    if (dup) {
      throw new Error("That Minecraft Gamertag is already linked to another Realm account.");
    }

    // Check single-use / limited-use invite_tokens first
    const [tok] = await tx
      .select()
      .from(inviteTokens)
      .where(eq(inviteTokens.code, submitted))
      .limit(1);

    if (tok) {
      if (!tok.active || tok.usedCount >= tok.maxUses) {
        throw new Error("That single-use invite code has already been used or revoked.");
      }
      const nextCount = tok.usedCount + 1;
      const nextUsedBy = [...(Array.isArray(tok.usedByGamertags) ? tok.usedByGamertags : []), cleanTag];
      const [claimed] = await tx
        .update(inviteTokens)
        .set({
          usedCount: nextCount,
          usedByGamertags: nextUsedBy,
          active: nextCount < tok.maxUses,
          lastUsedAt: new Date(),
        })
        .where(
          and(
            eq(inviteTokens.code, submitted),
            eq(inviteTokens.active, true),
            sql`${inviteTokens.usedCount} < ${inviteTokens.maxUses}`
          )
        )
        .returning();
      if (!claimed) {
        throw new Error("That single-use invite code was just claimed by someone else.");
      }
    } else if (supporterCfg.requireSingleUseInvite) {
      throw new Error(
        "Single-use invite codes are required. Ask DOMSWOOZ or ChibiZANIMUS for a personal 1-time invite code."
      );
    } else if (submitted !== expectedMasterCode) {
      throw new Error("Invalid Realm Invite Code. Ask DOMSWOOZ or ChibiZANIMUS for the current code.");
    }

    const [updated] = await tx
      .update(realmProfiles)
      .set({
        gamertag: cleanTag,
        inviteVerified: true,
        inviteCodeUsed: submitted,
        ...(params.ipHash ? { lastIpHash: params.ipHash } : {}),
        ...(params.deviceHash ? { lastDeviceHash: params.deviceHash } : {}),
        updatedAt: new Date(),
      })
      .where(eq(realmProfiles.userId, userId))
      .returning();
    if (!updated) throw new Error("Profile not found.");
    return mapPgProfile(updated);
  });
}

export async function updateProfileGamertag(
  userId: string,
  gamertag: string
): Promise<RealmProfileDto | null> {
  const cleanTag = gamertag.trim().slice(0, 24);
  if (cleanTag.length < 2) {
    throw new Error("Minecraft Gamertag must be at least 2 characters.");
  }

  if (isDevFallbackAllowed()) {
    const store = readDevStore();
    const prof = store.profiles[userId];
    if (!prof) return null;
    const dup = Object.values(store.profiles).find(
      (p) => p.userId !== userId && p.gamertag.trim().toLowerCase() === cleanTag.toLowerCase()
    );
    if (dup) {
      throw new Error("That Minecraft Gamertag is already linked to another Realm account.");
    }
    prof.gamertag = cleanTag;
    writeDevStore(store);
    return prof;
  }

  const db = await getReadyDb();
  const [dup] = await db
    .select({ userId: realmProfiles.userId })
    .from(realmProfiles)
    .where(
      and(
        sql`LOWER(${realmProfiles.gamertag}) = ${cleanTag.toLowerCase()}`,
        sql`${realmProfiles.userId} <> ${userId}`
      )
    )
    .limit(1);
  if (dup) {
    throw new Error("That Minecraft Gamertag is already linked to another Realm account.");
  }

  const updated = await db
    .update(realmProfiles)
    .set({
      gamertag: cleanTag,
      updatedAt: new Date(),
    })
    .where(eq(realmProfiles.userId, userId))
    .returning();
  return updated[0] ? mapPgProfile(updated[0]) : null;
}

export async function addPlayerSkin(
  userId: string,
  input: { label: string; url: string }
): Promise<RealmProfileDto | null> {
  const entry: PlayerSkinEntry = {
    id: `skin-${crypto.randomBytes(4).toString("hex")}`,
    label: input.label.trim().slice(0, 28) || "My Skin",
    url: input.url.trim(),
    addedAt: new Date().toISOString(),
  };

  if (isDevFallbackAllowed()) {
    const store = readDevStore();
    const prof = store.profiles[userId];
    if (!prof) return null;
    const prev = Array.isArray(prof.savedSkins) ? prof.savedSkins : [];
    prof.savedSkins = [entry, ...prev].slice(0, 8);
    prof.skinUrl = entry.url;
    writeDevStore(store);
    return prof;
  }

  const db = await getReadyDb();
  const [existing] = await db
    .select()
    .from(realmProfiles)
    .where(eq(realmProfiles.userId, userId))
    .limit(1);
  if (!existing) return null;
  const prev = Array.isArray(existing.savedSkins) ? existing.savedSkins : [];
  const next = [entry, ...prev].slice(0, 8);
  const [updated] = await db
    .update(realmProfiles)
    .set({
      skinUrl: entry.url,
      savedSkins: next,
      updatedAt: new Date(),
    })
    .where(eq(realmProfiles.userId, userId))
    .returning();
  return updated ? mapPgProfile(updated) : null;
}

export async function selectPlayerSkin(
  userId: string,
  skinUrl: string
): Promise<RealmProfileDto | null> {
  const cleanUrl = skinUrl.trim();
  if (isDevFallbackAllowed()) {
    const store = readDevStore();
    const prof = store.profiles[userId];
    if (!prof) return null;
    const owned = (prof.savedSkins || []).some((s) => s.url === cleanUrl);
    prof.skinUrl = cleanUrl && owned ? cleanUrl : "";
    writeDevStore(store);
    return prof;
  }

  const db = await getReadyDb();
  const [existing] = await db
    .select()
    .from(realmProfiles)
    .where(eq(realmProfiles.userId, userId))
    .limit(1);
  if (!existing) return null;
  const owned = (Array.isArray(existing.savedSkins) ? existing.savedSkins : []).some(
    (s) => s.url === cleanUrl
  );
  const [updated] = await db
    .update(realmProfiles)
    .set({
      skinUrl: cleanUrl && owned ? cleanUrl : "",
      updatedAt: new Date(),
    })
    .where(eq(realmProfiles.userId, userId))
    .returning();
  return updated ? mapPgProfile(updated) : null;
}

export async function removePlayerSkin(
  userId: string,
  skinId: string
): Promise<RealmProfileDto | null> {
  if (isDevFallbackAllowed()) {
    const store = readDevStore();
    const prof = store.profiles[userId];
    if (!prof) return null;
    const prev = Array.isArray(prof.savedSkins) ? prof.savedSkins : [];
    const target = prev.find((s) => s.id === skinId);
    const next = prev.filter((s) => s.id !== skinId);
    prof.savedSkins = next;
    if (target && prof.skinUrl === target.url) {
      prof.skinUrl = next[0]?.url || "";
    }
    writeDevStore(store);
    return prof;
  }

  const db = await getReadyDb();
  const [existing] = await db
    .select()
    .from(realmProfiles)
    .where(eq(realmProfiles.userId, userId))
    .limit(1);
  if (!existing) return null;
  const prev = Array.isArray(existing.savedSkins) ? existing.savedSkins : [];
  const target = prev.find((s) => s.id === skinId);
  const next = prev.filter((s) => s.id !== skinId);
  const nextActive = target && existing.skinUrl === target.url ? next[0]?.url || "" : existing.skinUrl;
  const [updated] = await db
    .update(realmProfiles)
    .set({
      skinUrl: nextActive,
      savedSkins: next,
      updatedAt: new Date(),
    })
    .where(eq(realmProfiles.userId, userId))
    .returning();
  return updated ? mapPgProfile(updated) : null;
}

export async function recordMemberSecuritySignals(
  userId: string,
  signals: { ipHash?: string; deviceHash?: string }
): Promise<void> {
  const ipHash = signals.ipHash?.trim() || "";
  const deviceHash = signals.deviceHash?.trim() || "";
  if (!ipHash && !deviceHash) return;

  if (isDevFallbackAllowed()) {
    const store = readDevStore();
    const prof = store.profiles[userId];
    if (!prof) return;
    let changed = false;
    if (ipHash && prof.lastIpHash !== ipHash) {
      prof.lastIpHash = ipHash;
      changed = true;
    }
    if (deviceHash && prof.lastDeviceHash !== deviceHash) {
      prof.lastDeviceHash = deviceHash;
      changed = true;
    }
    if (changed) writeDevStore(store);
    return;
  }

  const db = await getReadyDb();
  await db
    .update(realmProfiles)
    .set({
      ...(ipHash ? { lastIpHash: ipHash } : {}),
      ...(deviceHash ? { lastDeviceHash: deviceHash } : {}),
    })
    .where(eq(realmProfiles.userId, userId));
}

export async function setMemberAccountStatus(
  userId: string,
  accountStatus: AccountStatus,
  frozenReason = ""
): Promise<RealmProfileDto | null> {
  const cleanReason =
    accountStatus === "FROZEN"
      ? (frozenReason || "Flagged duplicate / alt account").trim().slice(0, 160)
      : "";

  if (isDevFallbackAllowed()) {
    const store = readDevStore();
    const prof = store.profiles[userId];
    if (!prof) return null;
    if (prof.role === "OPERATOR" && accountStatus === "FROZEN") {
      throw new Error("Cannot freeze an Operator account.");
    }
    prof.accountStatus = accountStatus;
    prof.frozenReason = cleanReason;
    writeDevStore(store);
    return prof;
  }

  const db = await getReadyDb();
  const [existing] = await db
    .select({ role: realmProfiles.role })
    .from(realmProfiles)
    .where(eq(realmProfiles.userId, userId))
    .limit(1);
  if (!existing) return null;
  if (existing.role === "OPERATOR" && accountStatus === "FROZEN") {
    throw new Error("Cannot freeze an Operator account.");
  }

  const [updated] = await db
    .update(realmProfiles)
    .set({
      accountStatus,
      frozenReason: cleanReason,
      updatedAt: new Date(),
    })
    .where(eq(realmProfiles.userId, userId))
    .returning();
  return updated ? mapPgProfile(updated) : null;
}

function attachMemberSecuritySummaries(members: RealmProfileDto[]): RealmProfileDto[] {
  const byDevice = new Map<string, RealmProfileDto[]>();
  const byIp = new Map<string, RealmProfileDto[]>();

  for (const m of members) {
    if (m.lastDeviceHash) {
      const list = byDevice.get(m.lastDeviceHash) || [];
      list.push(m);
      byDevice.set(m.lastDeviceHash, list);
    }
    if (m.lastIpHash) {
      const list = byIp.get(m.lastIpHash) || [];
      list.push(m);
      byIp.set(m.lastIpHash, list);
    }
  }

  return members.map((m) => {
    const labelOf = (other: RealmProfileDto) =>
      other.gamertag || `@${other.discordUsername || other.userId}`;
    const sameDeviceWith = m.lastDeviceHash
      ? (byDevice.get(m.lastDeviceHash) || [])
          .filter((o) => o.userId !== m.userId)
          .map(labelOf)
      : [];
    const sameNetworkWith = m.lastIpHash
      ? (byIp.get(m.lastIpHash) || [])
          .filter((o) => o.userId !== m.userId)
          .map(labelOf)
      : [];
    const discordAccountAgeDays = getDiscordAccountAgeDays(m.discordId);
    const isFreshDiscord = discordAccountAgeDays !== null && discordAccountAgeDays < 30;
    const riskLevel: MemberSecuritySummary["riskLevel"] =
      sameDeviceWith.length > 0 || (sameNetworkWith.length > 0 && isFreshDiscord)
        ? "ALT_LIKELY"
        : sameNetworkWith.length > 0
        ? "NETWORK"
        : "NONE";

    return {
      ...m,
      security: {
        sameDeviceWith,
        sameNetworkWith,
        discordAccountAgeDays,
        riskLevel,
      },
    };
  });
}

export async function listAllMembers(): Promise<RealmProfileDto[]> {
  if (isDevFallbackAllowed()) {
    const list = Object.values(readDevStore().profiles)
      .map((p) => ({
        ...p,
        accountStatus: (p.accountStatus === "FROZEN" ? "FROZEN" : "ACTIVE") as AccountStatus,
        frozenReason: p.frozenReason || "",
        streakDays: getEffectiveStreakDays(p.streakDays, p.lastCheckInDate),
      }))
      .sort((a, b) => b.emeraldBalance - a.emeraldBalance);
    return attachMemberSecuritySummaries(list);
  }
  const db = await getReadyDb();
  const rows = await db
    .select({
      profile: realmProfiles,
      email: authUsers.email,
    })
    .from(realmProfiles)
    .leftJoin(authUsers, eq(realmProfiles.userId, authUsers.id))
    .orderBy(desc(realmProfiles.emeraldBalance));
  return attachMemberSecuritySummaries(
    rows.map((r) => ({ ...mapPgProfile(r.profile), email: r.email ?? null }))
  );
}

// ==================== SINGLE-USE INVITE TOKENS ====================
function mapInviteRow(row: typeof inviteTokens.$inferSelect): InviteTokenDto {
  return {
    code: row.code,
    note: row.note,
    maxUses: row.maxUses,
    usedCount: row.usedCount,
    createdBy: row.createdBy,
    usedByGamertags: Array.isArray(row.usedByGamertags) ? row.usedByGamertags : [],
    active: row.active,
    createdAt: row.createdAt.toISOString(),
    lastUsedAt: row.lastUsedAt ? row.lastUsedAt.toISOString() : null,
  };
}

export async function listInviteTokens(): Promise<InviteTokenDto[]> {
  if (isDevFallbackAllowed()) {
    return [...(readDevStore().inviteTokens || [])].sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );
  }
  const db = await getReadyDb();
  const rows = await db.select().from(inviteTokens).orderBy(desc(inviteTokens.createdAt));
  return rows.map(mapInviteRow);
}

export async function createInviteToken(input: {
  note?: string;
  maxUses?: number;
  createdBy?: string;
}): Promise<InviteTokenDto> {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.randomBytes(6);
  let suffix = "";
  for (let i = 0; i < 6; i++) suffix += chars[bytes[i] % chars.length];
  const code = `CHIBI-${suffix}`;
  const maxUses = Math.max(1, Math.min(25, Math.round(Number(input.maxUses) || 1)));
  const note = (input.note || "").trim().slice(0, 80);
  const createdBy = (input.createdBy || "OPERATOR").trim().slice(0, 48);

  if (isDevFallbackAllowed()) {
    const store = readDevStore();
    const created: InviteTokenDto = {
      code,
      note,
      maxUses,
      usedCount: 0,
      createdBy,
      usedByGamertags: [],
      active: true,
      createdAt: new Date().toISOString(),
      lastUsedAt: null,
    };
    store.inviteTokens = [created, ...(store.inviteTokens || [])];
    writeDevStore(store);
    return created;
  }

  const db = await getReadyDb();
  const [inserted] = await db
    .insert(inviteTokens)
    .values({
      code,
      note,
      maxUses,
      usedCount: 0,
      createdBy,
      usedByGamertags: [],
      active: true,
    })
    .returning();
  return mapInviteRow(inserted);
}

export async function revokeInviteToken(code: string): Promise<boolean> {
  const clean = code.trim().toUpperCase();
  if (isDevFallbackAllowed()) {
    const store = readDevStore();
    const list = store.inviteTokens || [];
    const target = list.find((t) => t.code === clean);
    if (!target) return false;
    target.active = false;
    store.inviteTokens = list;
    writeDevStore(store);
    return true;
  }
  const db = await getReadyDb();
  const updated = await db
    .update(inviteTokens)
    .set({ active: false })
    .where(eq(inviteTokens.code, clean))
    .returning({ code: inviteTokens.code });
  return updated.length > 0;
}

// ==================== PATREON REALM SUPPORTER CONFIG & SYNC ====================
export async function getSupporterConfig(): Promise<SupporterConfigDto> {
  if (isDevFallbackAllowed()) {
    const store = readDevStore();
    const list = Object.values(store.profiles);
    const activePaidCount = list.filter((p) => p.supporterStatus === "ACTIVE").length;
    const activeTotalCount = list.filter(
      (p) => p.supporterStatus === "ACTIVE" || p.supporterStatus === "COMP"
    ).length;
    const tierPriceUsd = Math.max(1, Number(store.tierPriceUsd || 5));
    const goalUsd = Math.max(5, Number(store.goalUsd || 50));
    const contactEmail = (
      store.contactEmail ||
      process.env.CONTACT_EMAIL ||
      "chibizonerealm@gmail.com"
    ).trim();
    const discordUrl = (
      store.discordUrl ??
      process.env.DISCORD_INVITE_URL ??
      "https://discord.gg/7Zdreycu5"
    ).trim();
    const realmUrl = (
      store.realmUrl ??
      process.env.REALM_INVITE_URL ??
      "https://realms.gg/Y5KfXaobJ7g2zUc"
    ).trim();
    return {
      patreonUrl: store.patreonUrl || "",
      discordUrl,
      realmUrl,
      requireVerifiedForRealmLink: Boolean(store.requireVerifiedForRealmLink),
      contactEmail,
      tierPriceUsd,
      goalUsd,
      requireForMarket: store.requireForMarket !== false,
      requireSingleUseInvite: Boolean(store.requireSingleUseInvite),
      activePaidCount,
      activeTotalCount,
      fundedUsd: activePaidCount * tierPriceUsd,
    };
  }

  const db = await getReadyDb();
  const settingsRows = await db.select().from(realmSettings);
  const map = new Map(settingsRows.map((r) => [r.key, r.value]));

  const patreonUrl = (map.get("patreon_url") ?? process.env.PATREON_URL ?? "").trim();
  const discordUrl = (
    map.get("discord_url") ??
    process.env.DISCORD_INVITE_URL ??
    "https://discord.gg/7Zdreycu5"
  ).trim();
  const realmUrl = (
    map.get("realm_url") ??
    process.env.REALM_INVITE_URL ??
    "https://realms.gg/Y5KfXaobJ7g2zUc"
  ).trim();
  const requireVerifiedForRealmLink = map.get("require_verified_for_realm_link") === "true";
  const contactEmail = (
    map.get("contact_email") ??
    process.env.CONTACT_EMAIL ??
    "chibizonerealm@gmail.com"
  ).trim();
  const tierPriceUsd = Math.max(
    1,
    Math.round(Number(map.get("patreon_tier_price") ?? process.env.PATREON_TIER_PRICE_USD ?? 5) || 5)
  );
  const goalUsd = Math.max(
    5,
    Math.round(Number(map.get("patreon_goal_usd") ?? process.env.PATREON_GOAL_USD ?? 50) || 50)
  );
  const reqRaw = map.get("patreon_require_for_market");
  const requireForMarket = reqRaw === undefined ? true : reqRaw === "true";
  const requireSingleUseInvite = map.get("require_single_use_invite") === "true";

  const profiles = await db
    .select({ supporterStatus: realmProfiles.supporterStatus })
    .from(realmProfiles);
  const activePaidCount = profiles.filter((p) => p.supporterStatus === "ACTIVE").length;
  const activeTotalCount = profiles.filter(
    (p) => p.supporterStatus === "ACTIVE" || p.supporterStatus === "COMP"
  ).length;

  return {
    patreonUrl,
    discordUrl,
    realmUrl,
    requireVerifiedForRealmLink,
    contactEmail,
    tierPriceUsd,
    goalUsd,
    requireForMarket,
    requireSingleUseInvite,
    activePaidCount,
    activeTotalCount,
    fundedUsd: activePaidCount * tierPriceUsd,
  };
}

export async function updateSupporterConfig(patch: {
  patreonUrl?: string;
  discordUrl?: string;
  realmUrl?: string;
  requireVerifiedForRealmLink?: boolean;
  contactEmail?: string;
  tierPriceUsd?: number;
  goalUsd?: number;
  requireForMarket?: boolean;
  requireSingleUseInvite?: boolean;
}): Promise<SupporterConfigDto> {
  if (isDevFallbackAllowed()) {
    const store = readDevStore();
    if (patch.patreonUrl !== undefined) store.patreonUrl = patch.patreonUrl.trim().slice(0, 300);
    if (patch.discordUrl !== undefined) store.discordUrl = patch.discordUrl.trim().slice(0, 300);
    if (patch.realmUrl !== undefined) store.realmUrl = patch.realmUrl.trim().slice(0, 300);
    if (patch.requireVerifiedForRealmLink !== undefined) {
      store.requireVerifiedForRealmLink = Boolean(patch.requireVerifiedForRealmLink);
    }
    if (patch.contactEmail !== undefined) {
      store.contactEmail = patch.contactEmail.trim().slice(0, 160);
    }
    if (patch.tierPriceUsd !== undefined) {
      store.tierPriceUsd = Math.max(1, Math.min(500, Math.round(patch.tierPriceUsd)));
    }
    if (patch.goalUsd !== undefined) {
      store.goalUsd = Math.max(5, Math.min(10000, Math.round(patch.goalUsd)));
    }
    if (patch.requireForMarket !== undefined) {
      store.requireForMarket = Boolean(patch.requireForMarket);
    }
    if (patch.requireSingleUseInvite !== undefined) {
      store.requireSingleUseInvite = Boolean(patch.requireSingleUseInvite);
    }
    writeDevStore(store);
    return getSupporterConfig();
  }

  const db = await getReadyDb();
  const entries: Array<[string, string]> = [];
  if (patch.patreonUrl !== undefined) {
    entries.push(["patreon_url", patch.patreonUrl.trim().slice(0, 300)]);
  }
  if (patch.discordUrl !== undefined) {
    entries.push(["discord_url", patch.discordUrl.trim().slice(0, 300)]);
  }
  if (patch.realmUrl !== undefined) {
    entries.push(["realm_url", patch.realmUrl.trim().slice(0, 300)]);
  }
  if (patch.requireVerifiedForRealmLink !== undefined) {
    entries.push([
      "require_verified_for_realm_link",
      patch.requireVerifiedForRealmLink ? "true" : "false",
    ]);
  }
  if (patch.contactEmail !== undefined) {
    entries.push(["contact_email", patch.contactEmail.trim().slice(0, 160)]);
  }
  if (patch.tierPriceUsd !== undefined) {
    entries.push([
      "patreon_tier_price",
      String(Math.max(1, Math.min(500, Math.round(patch.tierPriceUsd)))),
    ]);
  }
  if (patch.goalUsd !== undefined) {
    entries.push([
      "patreon_goal_usd",
      String(Math.max(5, Math.min(10000, Math.round(patch.goalUsd)))),
    ]);
  }
  if (patch.requireForMarket !== undefined) {
    entries.push(["patreon_require_for_market", patch.requireForMarket ? "true" : "false"]);
  }
  if (patch.requireSingleUseInvite !== undefined) {
    entries.push(["require_single_use_invite", patch.requireSingleUseInvite ? "true" : "false"]);
  }

  for (const [key, value] of entries) {
    await db
      .insert(realmSettings)
      .values({ key, value, updatedAt: new Date() })
      .onConflictDoUpdate({
        target: realmSettings.key,
        set: { value, updatedAt: new Date() },
      });
  }
  return getSupporterConfig();
}

export async function setMemberSupporterStatus(
  userId: string,
  status: SupporterStatus,
  tierLabel?: string
): Promise<RealmProfileDto | null> {
  const cleanTier =
    tierLabel !== undefined
      ? tierLabel.trim().slice(0, 48)
      : status === "COMP"
      ? "Comp"
      : status === "ACTIVE"
      ? "Realm Supporter"
      : "";

  if (isDevFallbackAllowed()) {
    const store = readDevStore();
    const prof = store.profiles[userId];
    if (!prof) return null;
    prof.supporterStatus = status;
    prof.supporterTier = cleanTier;
    prof.isSupporter = status === "ACTIVE" || status === "COMP";
    writeDevStore(store);
    return prof;
  }

  const db = await getReadyDb();
  const [updated] = await db
    .update(realmProfiles)
    .set({
      supporterStatus: status,
      supporterTier: cleanTier,
      supporterSince: status !== "INACTIVE" ? new Date() : null,
      updatedAt: new Date(),
    })
    .where(eq(realmProfiles.userId, userId))
    .returning();
  return updated ? mapPgProfile(updated) : null;
}

export async function syncPatreonMembership(params: {
  active: boolean;
  patreonMemberId?: string | null;
  discordId?: string | null;
  email?: string | null;
  tierTitle?: string | null;
}): Promise<{ matched: boolean; userId: string | null; status: SupporterStatus }> {
  const nextStatus: SupporterStatus = params.active ? "ACTIVE" : "INACTIVE";
  const cleanTier = (params.tierTitle || "Realm Supporter").trim().slice(0, 48);
  const cleanDiscordId = params.discordId?.trim() || null;
  const cleanEmail = params.email?.trim().toLowerCase() || null;
  const cleanMemberId = params.patreonMemberId?.trim() || null;

  if (isDevFallbackAllowed()) {
    const store = readDevStore();
    const list = Object.values(store.profiles);
    const match =
      (cleanDiscordId && list.find((p) => p.discordId === cleanDiscordId)) ||
      (cleanEmail &&
        list.find((p) => p.discordUsername.toLowerCase() === cleanEmail.split("@")[0])) ||
      null;

    if (!match) {
      if (params.active && cleanDiscordId) {
        store.pendingPatreon = store.pendingPatreon || {};
        store.pendingPatreon[`discord:${cleanDiscordId}`] = cleanTier;
        writeDevStore(store);
      }
      return { matched: false, userId: null, status: nextStatus };
    }
    // Never downgrade COMP/Operator members via webhook
    if (match.supporterStatus === "COMP" && !params.active) {
      return { matched: true, userId: match.userId, status: "COMP" };
    }
    match.supporterStatus = nextStatus;
    match.supporterTier = params.active ? cleanTier : "";
    match.isSupporter = nextStatus === "ACTIVE";
    writeDevStore(store);
    return { matched: true, userId: match.userId, status: nextStatus };
  }

  const db = await getReadyDb();
  let matchedUserId: string | null = null;

  if (cleanDiscordId) {
    const [byDiscord] = await db
      .select()
      .from(realmProfiles)
      .where(eq(realmProfiles.discordId, cleanDiscordId))
      .limit(1);
    if (byDiscord) matchedUserId = byDiscord.userId;
  }

  if (!matchedUserId && cleanEmail) {
    const [byEmail] = await db
      .select({ id: authUsers.id })
      .from(authUsers)
      .where(sql`LOWER(${authUsers.email}) = ${cleanEmail}`)
      .limit(1);
    if (byEmail) matchedUserId = byEmail.id;
  }

  if (!matchedUserId && cleanMemberId) {
    const [byPatreonId] = await db
      .select()
      .from(realmProfiles)
      .where(eq(realmProfiles.patreonMemberId, cleanMemberId))
      .limit(1);
    if (byPatreonId) matchedUserId = byPatreonId.userId;
  }

  if (!matchedUserId) {
    // Store pending pledge so if they join Patreon before first Discord login, it activates immediately
    if (params.active) {
      if (cleanDiscordId) {
        await db
          .insert(realmSettings)
          .values({ key: `patreon_pending_discord:${cleanDiscordId}`, value: cleanTier, updatedAt: new Date() })
          .onConflictDoUpdate({
            target: realmSettings.key,
            set: { value: cleanTier, updatedAt: new Date() },
          });
      }
      if (cleanEmail) {
        await db
          .insert(realmSettings)
          .values({ key: `patreon_pending_email:${cleanEmail}`, value: cleanTier, updatedAt: new Date() })
          .onConflictDoUpdate({
            target: realmSettings.key,
            set: { value: cleanTier, updatedAt: new Date() },
          });
      }
    }
    return { matched: false, userId: null, status: nextStatus };
  }

  const [existing] = await db
    .select()
    .from(realmProfiles)
    .where(eq(realmProfiles.userId, matchedUserId))
    .limit(1);

  if (existing && (existing.supporterStatus === "COMP" || existing.role === "OPERATOR") && !params.active) {
    return { matched: true, userId: matchedUserId, status: "COMP" };
  }

  // Enforce 1-to-1 Patreon pledge lock: a single patreonMemberId can never unlock two accounts
  if (params.active && cleanMemberId) {
    await db
      .update(realmProfiles)
      .set({
        supporterStatus: "INACTIVE",
        supporterTier: "",
        patreonMemberId: null,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(realmProfiles.patreonMemberId, cleanMemberId),
          sql`${realmProfiles.userId} <> ${matchedUserId}`,
          sql`${realmProfiles.role} <> 'OPERATOR'`
        )
      );
  }

  await db
    .update(realmProfiles)
    .set({
      supporterStatus: nextStatus,
      supporterTier: params.active ? cleanTier : "",
      ...(cleanMemberId ? { patreonMemberId: cleanMemberId } : {}),
      supporterSince: params.active ? existing?.supporterSince || new Date() : null,
      updatedAt: new Date(),
    })
    .where(eq(realmProfiles.userId, matchedUserId));

  return { matched: true, userId: matchedUserId, status: nextStatus };
}

// ==================== DAILY CHECK-IN STREAK ====================
export async function claimDailyCheckIn(userId: string): Promise<{
  profile: RealmProfileDto;
  dayClaimed: number;
  emeraldsAwarded: number;
  spinTokensAwarded: number;
}> {
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();

  if (isDevFallbackAllowed()) {
    const store = readDevStore();
    const prof = store.profiles[userId];
    if (!prof) throw new Error("Profile not found.");
    assertNotFrozen(prof.accountStatus);
    if (!prof.inviteVerified) throw new Error("Complete Realm onboarding first.");
    const cd = getCooldownStatus(prof.lastCheckInDate, nowMs);
    if (!cd.ready) {
      throw new Error(`Daily check-in resets in ${formatCountdown(cd.remainingMs)} (24-hour timer).`);
    }
    const prevStreak = getEffectiveStreakDays(prof.streakDays, prof.lastCheckInDate, nowMs);
    const nextStreak = prevStreak + 1;
    const cycleDay = ((nextStreak - 1) % 7) + 1;
    const reward = DAILY_STREAK_REWARDS[cycleDay - 1] || DAILY_STREAK_REWARDS[0];

    prof.streakDays = nextStreak;
    prof.totalCheckIns += 1;
    prof.lastCheckInDate = nowIso;
    prof.emeraldBalance += reward.emeralds;
    prof.spinTokens += reward.spinTokens;
    writeDevStore(store);
    return {
      profile: prof,
      dayClaimed: cycleDay,
      emeraldsAwarded: reward.emeralds,
      spinTokensAwarded: reward.spinTokens,
    };
  }

  const db = await getReadyDb();
  return db.transaction(async (tx) => {
    const [prof] = await tx
      .select()
      .from(realmProfiles)
      .where(eq(realmProfiles.userId, userId))
      .limit(1);
    if (!prof) throw new Error("Profile not found.");
    assertNotFrozen(prof.accountStatus);
    if (!prof.inviteVerified) throw new Error("Complete Realm onboarding first.");
    const cd = getCooldownStatus(prof.lastCheckInDate, nowMs);
    if (!cd.ready) {
      throw new Error(`Daily check-in resets in ${formatCountdown(cd.remainingMs)} (24-hour timer).`);
    }
    const prevStreak = getEffectiveStreakDays(prof.streakDays, prof.lastCheckInDate, nowMs);
    const nextStreak = prevStreak + 1;
    const cycleDay = ((nextStreak - 1) % 7) + 1;
    const reward = DAILY_STREAK_REWARDS[cycleDay - 1] || DAILY_STREAK_REWARDS[0];
    const prevLast = prof.lastCheckInDate;

    const [updated] = await tx
      .update(realmProfiles)
      .set({
        streakDays: nextStreak,
        totalCheckIns: sql`${realmProfiles.totalCheckIns} + 1`,
        lastCheckInDate: nowIso,
        emeraldBalance: sql`${realmProfiles.emeraldBalance} + ${reward.emeralds}`,
        spinTokens: sql`${realmProfiles.spinTokens} + ${reward.spinTokens}`,
        updatedAt: new Date(nowMs),
      })
      .where(
        and(
          eq(realmProfiles.userId, userId),
          prevLast === null
            ? sql`${realmProfiles.lastCheckInDate} IS NULL`
            : eq(realmProfiles.lastCheckInDate, prevLast)
        )
      )
      .returning();

    if (!updated) throw new Error("Daily check-in already claimed. Your 24-hour timer is running.");
    return {
      profile: mapPgProfile(updated),
      dayClaimed: cycleDay,
      emeraldsAwarded: reward.emeralds,
      spinTokensAwarded: reward.spinTokens,
    };
  });
}

// ==================== WORLD ATLAS PINS ====================
export async function listAtlasPins(): Promise<AtlasPinDto[]> {
  if (isDevFallbackAllowed()) {
    return readDevStore().pins;
  }
  const db = await getReadyDb();
  const rows = await db.select().from(atlasPins).orderBy(desc(atlasPins.createdAt));
  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    category: r.category as PinCategory,
    dimension: r.dimension as PinDimension,
    x: r.x,
    y: r.y,
    z: r.z,
    notes: r.notes,
    ownerGamertag: r.ownerGamertag,
    createdByUserId: r.createdByUserId,
    createdAt: r.createdAt.toISOString(),
  }));
}

export async function createAtlasPin(
  userId: string,
  input: {
    title: string;
    category: PinCategory;
    dimension: PinDimension;
    x: number;
    y: number;
    z: number;
    notes: string;
  }
): Promise<{ pin: AtlasPinDto; bonusAwarded: boolean; profile: RealmProfileDto }> {
  const id = `pin-${crypto.randomBytes(6).toString("hex")}`;
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();

  if (isDevFallbackAllowed()) {
    const store = readDevStore();
    const prof = store.profiles[userId];
    if (!prof || !prof.inviteVerified) throw new Error("Verified Realm profile required.");
    assertNotFrozen(prof.accountStatus);
    const pin: AtlasPinDto = {
      id,
      title: input.title.trim().slice(0, 120),
      category: input.category,
      dimension: input.dimension,
      x: Math.round(input.x),
      y: Math.round(input.y),
      z: Math.round(input.z),
      notes: input.notes.trim().slice(0, 600),
      ownerGamertag: prof.gamertag || prof.discordUsername,
      createdByUserId: userId,
      createdAt: nowIso,
    };
    store.pins.unshift(pin);
    let bonusAwarded = false;
    if (getCooldownStatus(prof.lastAtlasBonusDate, nowMs).ready) {
      prof.lastAtlasBonusDate = nowIso;
      prof.emeraldBalance += ACTIVITY_BONUS_EM;
      prof.spinTokens += ACTIVITY_BONUS_TOKENS;
      bonusAwarded = true;
    }
    writeDevStore(store);
    return { pin, bonusAwarded, profile: prof };
  }

  const db = await getReadyDb();
  return db.transaction(async (tx) => {
    const [prof] = await tx
      .select()
      .from(realmProfiles)
      .where(eq(realmProfiles.userId, userId))
      .limit(1);
    if (!prof || !prof.inviteVerified) throw new Error("Verified Realm profile required.");
    assertNotFrozen(prof.accountStatus);

    const [inserted] = await tx
      .insert(atlasPins)
      .values({
        id,
        title: input.title.trim().slice(0, 120),
        category: input.category,
        dimension: input.dimension,
        x: Math.round(input.x),
        y: Math.round(input.y),
        z: Math.round(input.z),
        notes: input.notes.trim().slice(0, 600),
        ownerGamertag: prof.gamertag || prof.discordUsername,
        createdByUserId: userId,
      })
      .returning();

    let bonusAwarded = false;
    let updatedProf = prof;
    if (getCooldownStatus(prof.lastAtlasBonusDate, nowMs).ready) {
      const prevAtlas = prof.lastAtlasBonusDate;
      const [u] = await tx
        .update(realmProfiles)
        .set({
          lastAtlasBonusDate: nowIso,
          emeraldBalance: sql`${realmProfiles.emeraldBalance} + ${ACTIVITY_BONUS_EM}`,
          spinTokens: sql`${realmProfiles.spinTokens} + ${ACTIVITY_BONUS_TOKENS}`,
          updatedAt: new Date(nowMs),
        })
        .where(
          and(
            eq(realmProfiles.userId, userId),
            prevAtlas === null
              ? sql`${realmProfiles.lastAtlasBonusDate} IS NULL`
              : eq(realmProfiles.lastAtlasBonusDate, prevAtlas)
          )
        )
        .returning();
      if (u) {
        updatedProf = u;
        bonusAwarded = true;
      }
    }

    return {
      pin: {
        id: inserted.id,
        title: inserted.title,
        category: inserted.category as PinCategory,
        dimension: inserted.dimension as PinDimension,
        x: inserted.x,
        y: inserted.y,
        z: inserted.z,
        notes: inserted.notes,
        ownerGamertag: inserted.ownerGamertag,
        createdByUserId: inserted.createdByUserId,
        createdAt: inserted.createdAt.toISOString(),
      },
      bonusAwarded,
      profile: mapPgProfile(updatedProf),
    };
  });
}

export async function createCombinedAtlasAndArchive(
  userId: string,
  input: {
    title: string;
    x: number;
    y: number;
    z: number;
    category: PinCategory;
    dimension: PinDimension;
    notes: string;
    imageUrl: string;
    album: string;
    caption: string;
  }
): Promise<{
  pin: AtlasPinDto;
  memory: ArchiveMemoryDto;
  atlasBonusAwarded: boolean;
  archiveBonusAwarded: boolean;
  bonusAwarded: boolean;
  emeraldsAwarded: number;
  spinTokensAwarded: number;
  profile: RealmProfileDto;
}> {
  const pinId = `pin-${crypto.randomBytes(6).toString("hex")}`;
  const memId = `mem-${crypto.randomBytes(6).toString("hex")}`;
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();

  // Single normalized coordinate tuple shared identically across Atlas Pin and Archive Memory
  const normX = Math.round(input.x);
  const normY = Math.round(input.y);
  const normZ = Math.round(input.z);
  const cleanTitle = input.title.trim().slice(0, 120);
  const cleanNotes = input.notes.trim().slice(0, 600);
  const cleanCaption = input.caption.trim().slice(0, 800);
  const cleanAlbum = (input.album.trim().replace(/\s+/g, " ").toUpperCase() || "REALM").slice(0, 64);
  const cleanImageUrl = input.imageUrl.trim();

  if (isDevFallbackAllowed()) {
    const store = readDevStore();
    const prof = store.profiles[userId];
    if (!prof || !prof.inviteVerified) throw new Error("Verified Realm profile required.");
    assertNotFrozen(prof.accountStatus);
    const authorTag = prof.gamertag || prof.discordUsername;

    const pin: AtlasPinDto = {
      id: pinId,
      title: cleanTitle,
      category: input.category,
      dimension: input.dimension,
      x: normX,
      y: normY,
      z: normZ,
      notes: cleanNotes,
      ownerGamertag: authorTag,
      createdByUserId: userId,
      createdAt: nowIso,
    };
    const memory: ArchiveMemoryDto = {
      id: memId,
      title: cleanTitle,
      caption: cleanCaption,
      album: cleanAlbum,
      imageUrl: cleanImageUrl,
      x: normX,
      y: normY,
      z: normZ,
      authorGamertag: authorTag,
      createdByUserId: userId,
      createdAt: nowIso,
    };

    store.pins.unshift(pin);
    store.memories.unshift(memory);

    let atlasBonusAwarded = false;
    if (getCooldownStatus(prof.lastAtlasBonusDate, nowMs).ready) {
      prof.lastAtlasBonusDate = nowIso;
      prof.emeraldBalance += ACTIVITY_BONUS_EM;
      prof.spinTokens += ACTIVITY_BONUS_TOKENS;
      atlasBonusAwarded = true;
    }

    let archiveBonusAwarded = false;
    if (getCooldownStatus(prof.lastArchiveBonusDate, nowMs).ready) {
      prof.lastArchiveBonusDate = nowIso;
      prof.emeraldBalance += ACTIVITY_BONUS_EM;
      prof.spinTokens += ACTIVITY_BONUS_TOKENS;
      archiveBonusAwarded = true;
    }

    writeDevStore(store);
    const bonusCount = (atlasBonusAwarded ? 1 : 0) + (archiveBonusAwarded ? 1 : 0);
    return {
      pin,
      memory,
      atlasBonusAwarded,
      archiveBonusAwarded,
      bonusAwarded: bonusCount > 0,
      emeraldsAwarded: bonusCount * ACTIVITY_BONUS_EM,
      spinTokensAwarded: bonusCount * ACTIVITY_BONUS_TOKENS,
      profile: prof,
    };
  }

  const db = await getReadyDb();
  return db.transaction(async (tx) => {
    const [prof] = await tx
      .select()
      .from(realmProfiles)
      .where(eq(realmProfiles.userId, userId))
      .limit(1);
    if (!prof || !prof.inviteVerified) throw new Error("Verified Realm profile required.");
    assertNotFrozen(prof.accountStatus);
    const authorTag = prof.gamertag || prof.discordUsername;

    const [insertedPin] = await tx
      .insert(atlasPins)
      .values({
        id: pinId,
        title: cleanTitle,
        category: input.category,
        dimension: input.dimension,
        x: normX,
        y: normY,
        z: normZ,
        notes: cleanNotes,
        ownerGamertag: authorTag,
        createdByUserId: userId,
      })
      .returning();

    const [insertedMemory] = await tx
      .insert(archiveMemories)
      .values({
        id: memId,
        title: cleanTitle,
        caption: cleanCaption,
        album: cleanAlbum,
        imageUrl: cleanImageUrl,
        x: normX,
        y: normY,
        z: normZ,
        authorGamertag: authorTag,
        createdByUserId: userId,
      })
      .returning();

    let atlasBonusAwarded = false;
    let updatedProf = prof;
    if (getCooldownStatus(prof.lastAtlasBonusDate, nowMs).ready) {
      const prevAtlas = prof.lastAtlasBonusDate;
      const [u] = await tx
        .update(realmProfiles)
        .set({
          lastAtlasBonusDate: nowIso,
          emeraldBalance: sql`${realmProfiles.emeraldBalance} + ${ACTIVITY_BONUS_EM}`,
          spinTokens: sql`${realmProfiles.spinTokens} + ${ACTIVITY_BONUS_TOKENS}`,
          updatedAt: new Date(nowMs),
        })
        .where(
          and(
            eq(realmProfiles.userId, userId),
            prevAtlas === null
              ? sql`${realmProfiles.lastAtlasBonusDate} IS NULL`
              : eq(realmProfiles.lastAtlasBonusDate, prevAtlas)
          )
        )
        .returning();
      if (u) {
        updatedProf = u;
        atlasBonusAwarded = true;
      }
    }

    let archiveBonusAwarded = false;
    if (getCooldownStatus(updatedProf.lastArchiveBonusDate, nowMs).ready) {
      const prevArchive = updatedProf.lastArchiveBonusDate;
      const [u] = await tx
        .update(realmProfiles)
        .set({
          lastArchiveBonusDate: nowIso,
          emeraldBalance: sql`${realmProfiles.emeraldBalance} + ${ACTIVITY_BONUS_EM}`,
          spinTokens: sql`${realmProfiles.spinTokens} + ${ACTIVITY_BONUS_TOKENS}`,
          updatedAt: new Date(nowMs),
        })
        .where(
          and(
            eq(realmProfiles.userId, userId),
            prevArchive === null
              ? sql`${realmProfiles.lastArchiveBonusDate} IS NULL`
              : eq(realmProfiles.lastArchiveBonusDate, prevArchive)
          )
        )
        .returning();
      if (u) {
        updatedProf = u;
        archiveBonusAwarded = true;
      }
    }

    const bonusCount = (atlasBonusAwarded ? 1 : 0) + (archiveBonusAwarded ? 1 : 0);
    return {
      pin: {
        id: insertedPin.id,
        title: insertedPin.title,
        category: insertedPin.category as PinCategory,
        dimension: insertedPin.dimension as PinDimension,
        x: insertedPin.x,
        y: insertedPin.y,
        z: insertedPin.z,
        notes: insertedPin.notes,
        ownerGamertag: insertedPin.ownerGamertag,
        createdByUserId: insertedPin.createdByUserId,
        createdAt: insertedPin.createdAt.toISOString(),
      },
      memory: {
        id: insertedMemory.id,
        title: insertedMemory.title,
        caption: insertedMemory.caption,
        album: insertedMemory.album,
        imageUrl: insertedMemory.imageUrl,
        x: insertedMemory.x,
        y: insertedMemory.y,
        z: insertedMemory.z,
        authorGamertag: insertedMemory.authorGamertag,
        createdByUserId: insertedMemory.createdByUserId,
        createdAt: insertedMemory.createdAt.toISOString(),
      },
      atlasBonusAwarded,
      archiveBonusAwarded,
      bonusAwarded: bonusCount > 0,
      emeraldsAwarded: bonusCount * ACTIVITY_BONUS_EM,
      spinTokensAwarded: bonusCount * ACTIVITY_BONUS_TOKENS,
      profile: mapPgProfile(updatedProf),
    };
  });
}

export async function deleteAtlasPin(
  userId: string,
  pinId: string,
  isOperator: boolean
): Promise<boolean> {
  if (isDevFallbackAllowed()) {
    const store = readDevStore();
    const idx = store.pins.findIndex((p) => p.id === pinId);
    if (idx === -1) return false;
    if (!isOperator && store.pins[idx].createdByUserId !== userId) {
      throw new Error("Only the pin owner or an Operator can remove this pin.");
    }
    store.pins.splice(idx, 1);
    writeDevStore(store);
    return true;
  }

  const db = await getReadyDb();
  const [pin] = await db.select().from(atlasPins).where(eq(atlasPins.id, pinId)).limit(1);
  if (!pin) return false;
  if (!isOperator && pin.createdByUserId !== userId) {
    throw new Error("Only the pin owner or an Operator can remove this pin.");
  }
  await db.delete(atlasPins).where(eq(atlasPins.id, pinId));
  return true;
}

// ==================== REALM ARCHIVE MEMORIES ====================
export async function listArchiveMemories(): Promise<ArchiveMemoryDto[]> {
  if (isDevFallbackAllowed()) {
    return readDevStore().memories;
  }
  const db = await getReadyDb();
  const rows = await db.select().from(archiveMemories).orderBy(desc(archiveMemories.createdAt));
  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    caption: r.caption,
    album: r.album,
    imageUrl: r.imageUrl,
    x: r.x,
    y: r.y,
    z: r.z,
    authorGamertag: r.authorGamertag,
    createdByUserId: r.createdByUserId,
    createdAt: r.createdAt.toISOString(),
  }));
}

export async function createArchiveMemory(
  userId: string,
  input: {
    title: string;
    caption: string;
    album: string;
    imageUrl: string;
    x: number | null;
    y: number | null;
    z: number | null;
  }
): Promise<{ memory: ArchiveMemoryDto; bonusAwarded: boolean; profile: RealmProfileDto }> {
  const id = `mem-${crypto.randomBytes(6).toString("hex")}`;
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();

  if (isDevFallbackAllowed()) {
    const store = readDevStore();
    const prof = store.profiles[userId];
    if (!prof || !prof.inviteVerified) throw new Error("Verified Realm profile required.");
    assertNotFrozen(prof.accountStatus);
    const memory: ArchiveMemoryDto = {
      id,
      title: input.title.trim().slice(0, 120),
      caption: input.caption.trim().slice(0, 800),
      album: (input.album.trim().toUpperCase() || "REALM").slice(0, 64),
      imageUrl: input.imageUrl.trim(),
      x: input.x !== null ? Math.round(input.x) : null,
      y: input.y !== null ? Math.round(input.y) : null,
      z: input.z !== null ? Math.round(input.z) : null,
      authorGamertag: prof.gamertag || prof.discordUsername,
      createdByUserId: userId,
      createdAt: nowIso,
    };
    store.memories.unshift(memory);
    let bonusAwarded = false;
    if (getCooldownStatus(prof.lastArchiveBonusDate, nowMs).ready) {
      prof.lastArchiveBonusDate = nowIso;
      prof.emeraldBalance += ACTIVITY_BONUS_EM;
      prof.spinTokens += ACTIVITY_BONUS_TOKENS;
      bonusAwarded = true;
    }
    writeDevStore(store);
    return { memory, bonusAwarded, profile: prof };
  }

  const db = await getReadyDb();
  return db.transaction(async (tx) => {
    const [prof] = await tx
      .select()
      .from(realmProfiles)
      .where(eq(realmProfiles.userId, userId))
      .limit(1);
    if (!prof || !prof.inviteVerified) throw new Error("Verified Realm profile required.");
    assertNotFrozen(prof.accountStatus);

    const [inserted] = await tx
      .insert(archiveMemories)
      .values({
        id,
        title: input.title.trim().slice(0, 120),
        caption: input.caption.trim().slice(0, 800),
        album: (input.album.trim().toUpperCase() || "REALM").slice(0, 64),
        imageUrl: input.imageUrl.trim(),
        x: input.x !== null ? Math.round(input.x) : null,
        y: input.y !== null ? Math.round(input.y) : null,
        z: input.z !== null ? Math.round(input.z) : null,
        authorGamertag: prof.gamertag || prof.discordUsername,
        createdByUserId: userId,
      })
      .returning();

    let bonusAwarded = false;
    let updatedProf = prof;
    if (getCooldownStatus(prof.lastArchiveBonusDate, nowMs).ready) {
      const prevArchive = prof.lastArchiveBonusDate;
      const [u] = await tx
        .update(realmProfiles)
        .set({
          lastArchiveBonusDate: nowIso,
          emeraldBalance: sql`${realmProfiles.emeraldBalance} + ${ACTIVITY_BONUS_EM}`,
          spinTokens: sql`${realmProfiles.spinTokens} + ${ACTIVITY_BONUS_TOKENS}`,
          updatedAt: new Date(nowMs),
        })
        .where(
          and(
            eq(realmProfiles.userId, userId),
            prevArchive === null
              ? sql`${realmProfiles.lastArchiveBonusDate} IS NULL`
              : eq(realmProfiles.lastArchiveBonusDate, prevArchive)
          )
        )
        .returning();
      if (u) {
        updatedProf = u;
        bonusAwarded = true;
      }
    }

    return {
      memory: {
        id: inserted.id,
        title: inserted.title,
        caption: inserted.caption,
        album: inserted.album,
        imageUrl: inserted.imageUrl,
        x: inserted.x,
        y: inserted.y,
        z: inserted.z,
        authorGamertag: inserted.authorGamertag,
        createdByUserId: inserted.createdByUserId,
        createdAt: inserted.createdAt.toISOString(),
      },
      bonusAwarded,
      profile: mapPgProfile(updatedProf),
    };
  });
}

export async function updateArchiveMemoryRegion(
  userId: string,
  memoryId: string,
  regionName: string,
  isOperator: boolean
): Promise<ArchiveMemoryDto | null> {
  const cleanRegion = regionName.trim().replace(/\s+/g, " ").toUpperCase().slice(0, 64);
  if (cleanRegion.length < 2) {
    throw new Error("Region name must be at least 2 characters.");
  }

  if (isDevFallbackAllowed()) {
    const store = readDevStore();
    const prof = store.profiles[userId];
    if (prof) assertNotFrozen(prof.accountStatus);
    const mem = store.memories.find((m) => m.id === memoryId);
    if (!mem) return null;
    if (!isOperator && mem.createdByUserId !== userId) {
      throw new Error("Only the author or an Operator can rename this photo's region.");
    }
    mem.album = cleanRegion;
    writeDevStore(store);
    return mem;
  }

  const db = await getReadyDb();
  const [prof] = await db
    .select()
    .from(realmProfiles)
    .where(eq(realmProfiles.userId, userId))
    .limit(1);
  if (prof) assertNotFrozen(prof.accountStatus);

  const [mem] = await db
    .select()
    .from(archiveMemories)
    .where(eq(archiveMemories.id, memoryId))
    .limit(1);
  if (!mem) return null;
  if (!isOperator && mem.createdByUserId !== userId) {
    throw new Error("Only the author or an Operator can rename this photo's region.");
  }

  const [updated] = await db
    .update(archiveMemories)
    .set({ album: cleanRegion })
    .where(eq(archiveMemories.id, memoryId))
    .returning();
  if (!updated) return null;
  return {
    id: updated.id,
    title: updated.title,
    caption: updated.caption,
    album: updated.album,
    imageUrl: updated.imageUrl,
    x: updated.x,
    y: updated.y,
    z: updated.z,
    authorGamertag: updated.authorGamertag,
    createdByUserId: updated.createdByUserId,
    createdAt: updated.createdAt.toISOString(),
  };
}

export async function deleteArchiveMemory(
  userId: string,
  memoryId: string,
  isOperator: boolean
): Promise<boolean> {
  if (isDevFallbackAllowed()) {
    const store = readDevStore();
    const idx = store.memories.findIndex((m) => m.id === memoryId);
    if (idx === -1) return false;
    if (!isOperator && store.memories[idx].createdByUserId !== userId) {
      throw new Error("Only the author or an Operator can remove this memory.");
    }
    store.memories.splice(idx, 1);
    writeDevStore(store);
    return true;
  }

  const db = await getReadyDb();
  const [mem] = await db
    .select()
    .from(archiveMemories)
    .where(eq(archiveMemories.id, memoryId))
    .limit(1);
  if (!mem) return false;
  if (!isOperator && mem.createdByUserId !== userId) {
    throw new Error("Only the author or an Operator can remove this memory.");
  }
  await db.delete(archiveMemories).where(eq(archiveMemories.id, memoryId));
  return true;
}

// ==================== TOKEN-ONLY DAILY REWARD REEL ====================
export async function listRecentSpins(limit = 20): Promise<SpinRecordDto[]> {
  if (isDevFallbackAllowed()) {
    return readDevStore().spins.slice(0, limit);
  }
  const db = await getReadyDb();
  const rows = await db
    .select()
    .from(spinLedger)
    .orderBy(desc(spinLedger.createdAt))
    .limit(limit);
  return rows.map((r) => ({
    id: r.id,
    userId: r.userId,
    gamertag: r.gamertag,
    payoutEm: r.payoutEm,
    tier: r.tier,
    matchType: r.matchType as "MISS" | "DOUBLE" | "TRIPLE",
    reels: r.reels,
    matchedIndices: r.matchedIndices,
    createdAt: r.createdAt.toISOString(),
  }));
}

export async function executeAtomicSlotSpin(userId: string): Promise<{
  spin: SpinRecordDto;
  itemTitle: string;
  accent: string;
  odds: number;
  profile: RealmProfileDto;
}> {
  if (isDevFallbackAllowed()) {
    const store = readDevStore();
    const prof = store.profiles[userId];
    if (!prof || !prof.inviteVerified) throw new Error("Complete Realm onboarding to spin.");
    assertNotFrozen(prof.accountStatus);
    if (prof.spinTokens < 1) {
      throw new Error("No Spin Tokens left. Check in daily or earn an Atlas/Archive bonus!");
    }

    const roll = rollDailyRewardReel();
    prof.spinTokens -= 1;
    prof.emeraldBalance += roll.prize.emeralds;
    prof.totalSpins += 1;
    prof.totalWonEm += roll.prize.emeralds;
    prof.bestPayoutEm = Math.max(prof.bestPayoutEm, roll.prize.emeralds);

    const spin: SpinRecordDto = {
      id: `spin-${crypto.randomBytes(6).toString("hex")}`,
      userId,
      gamertag: prof.gamertag || prof.discordUsername,
      payoutEm: roll.prize.emeralds,
      tier: roll.prize.tier,
      matchType: roll.matchType,
      reels: roll.reels,
      matchedIndices: roll.matchedIndices,
      createdAt: new Date().toISOString(),
    };
    store.spins.unshift(spin);
    if (store.spins.length > 100) store.spins.length = 100;
    writeDevStore(store);

    return {
      spin,
      itemTitle: roll.prize.itemTitle,
      accent: roll.prize.accent,
      odds: roll.prize.odds,
      profile: prof,
    };
  }

  const db = await getReadyDb();
  return db.transaction(async (tx) => {
    const [prof] = await tx
      .select()
      .from(realmProfiles)
      .where(eq(realmProfiles.userId, userId))
      .limit(1);
    if (!prof || !prof.inviteVerified) throw new Error("Complete Realm onboarding to spin.");
    assertNotFrozen(prof.accountStatus);
    if (prof.spinTokens < 1) {
      throw new Error("No Spin Tokens left. Check in daily or earn an Atlas/Archive bonus!");
    }

    const roll = rollDailyRewardReel();
    const nextNonce = prof.nonce + 1;

    const [updated] = await tx
      .update(realmProfiles)
      .set({
        spinTokens: sql`${realmProfiles.spinTokens} - 1`,
        emeraldBalance: sql`${realmProfiles.emeraldBalance} + ${roll.prize.emeralds}`,
        nonce: nextNonce,
        totalSpins: sql`${realmProfiles.totalSpins} + 1`,
        allTimeNetEm: sql`${realmProfiles.allTimeNetEm} + ${roll.prize.emeralds}`,
        bestPayoutEm: sql`GREATEST(${realmProfiles.bestPayoutEm}, ${roll.prize.emeralds})`,
        updatedAt: new Date(),
      })
      .where(and(eq(realmProfiles.userId, userId), gte(realmProfiles.spinTokens, 1)))
      .returning();

    if (!updated) throw new Error("No Spin Tokens available.");

    const spinId = `spin-${crypto.randomBytes(6).toString("hex")}`;
    const [insertedSpin] = await tx
      .insert(spinLedger)
      .values({
        id: spinId,
        userId,
        gamertag: updated.gamertag || updated.discordUsername,
        mode: "TOKEN",
        wagerCost: 0,
        payoutEm: roll.prize.emeralds,
        payoutCoins: 0,
        tier: roll.prize.tier,
        matchType: roll.matchType,
        reels: roll.reels,
        matchedIndices: roll.matchedIndices,
        clientSeed: "daily-token",
        nonce: nextNonce,
        proofHash: roll.spinTokenId,
      })
      .returning();

    return {
      spin: {
        id: insertedSpin.id,
        userId: insertedSpin.userId,
        gamertag: insertedSpin.gamertag,
        payoutEm: insertedSpin.payoutEm,
        tier: insertedSpin.tier,
        matchType: insertedSpin.matchType as "MISS" | "DOUBLE" | "TRIPLE",
        reels: insertedSpin.reels,
        matchedIndices: insertedSpin.matchedIndices,
        createdAt: insertedSpin.createdAt.toISOString(),
      },
      itemTitle: roll.prize.itemTitle,
      accent: roll.prize.accent,
      odds: roll.prize.odds,
      profile: mapPgProfile(updated),
    };
  });
}

// ==================== 4-TIER MARKETPLACE ITEMS & ATOMIC ORDERS ====================
function normalizeGalleryImages(primaryUrl: string, gallery?: unknown): string[] {
  const primary = primaryUrl.trim() || "/assets/chest.png";
  const extras = Array.isArray(gallery)
    ? gallery
        .filter((u): u is string => typeof u === "string")
        .map((u) => u.trim())
        .filter(Boolean)
    : [];
  const unique: string[] = [];
  for (const url of [primary, ...extras]) {
    if (!unique.includes(url)) unique.push(url);
    if (unique.length >= 8) break;
  }
  return unique;
}

export async function listMarketItems(includeInactive = false): Promise<MarketItemDto[]> {
  if (isDevFallbackAllowed()) {
    const items = readDevStore().items.map((it) => ({
      ...it,
      galleryImages: normalizeGalleryImages(it.imageUrl, it.galleryImages),
    }));
    const list = includeInactive ? items : items.filter((i) => i.active);
    return [...list].sort((a, b) => a.tier - b.tier || a.priceEm - b.priceEm);
  }
  const db = await getReadyDb();
  const rows = includeInactive
    ? await db
        .select()
        .from(marketItems)
        .orderBy(asc(marketItems.tier), asc(marketItems.priceEm))
    : await db
        .select()
        .from(marketItems)
        .where(eq(marketItems.active, true))
        .orderBy(asc(marketItems.tier), asc(marketItems.priceEm));

  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    description: r.description,
    itemType: r.itemType as MarketItemType,
    tier: normalizeTier(r.tier),
    imageUrl: r.imageUrl,
    galleryImages: normalizeGalleryImages(r.imageUrl, r.galleryImages),
    priceEm: r.priceEm,
    stock: r.stock,
    variants: Array.isArray(r.variants) ? r.variants : [],
    active: r.active,
    createdAt: r.createdAt.toISOString(),
  }));
}

export async function createMarketItem(input: {
  title: string;
  description: string;
  itemType: MarketItemType;
  tier?: number;
  imageUrl: string;
  galleryImages?: string[];
  priceEm: number;
  stock: number;
  variants: string[];
  active: boolean;
}): Promise<MarketItemDto> {
  const id = `item-${crypto.randomBytes(6).toString("hex")}`;
  const primaryImage = input.imageUrl.trim() || "/assets/chest.png";
  const cleanItem = {
    id,
    title: input.title.trim().slice(0, 100),
    description: input.description.trim().slice(0, 2000),
    itemType: input.itemType,
    tier: normalizeTier(input.tier ?? 1),
    imageUrl: primaryImage,
    galleryImages: normalizeGalleryImages(primaryImage, input.galleryImages),
    priceEm: Math.max(1, Math.round(input.priceEm)),
    stock: Math.round(input.stock),
    variants: input.variants.map((v) => v.trim()).filter(Boolean).slice(0, 12),
    active: Boolean(input.active),
  };

  if (isDevFallbackAllowed()) {
    const store = readDevStore();
    const dto: MarketItemDto = { ...cleanItem, createdAt: new Date().toISOString() };
    store.items.unshift(dto);
    writeDevStore(store);
    return dto;
  }

  const db = await getReadyDb();
  const [inserted] = await db.insert(marketItems).values(cleanItem).returning();
  return {
    ...cleanItem,
    createdAt: inserted.createdAt.toISOString(),
  };
}

export async function updateMarketItem(
  id: string,
  patch: Partial<{
    title: string;
    description: string;
    itemType: MarketItemType;
    tier: number;
    imageUrl: string;
    galleryImages: string[];
    priceEm: number;
    stock: number;
    variants: string[];
    active: boolean;
  }>
): Promise<MarketItemDto | null> {
  if (isDevFallbackAllowed()) {
    const store = readDevStore();
    const item = store.items.find((i) => i.id === id);
    if (!item) return null;
    if (patch.title !== undefined) item.title = patch.title.trim().slice(0, 100);
    if (patch.description !== undefined) item.description = patch.description.trim().slice(0, 2000);
    if (patch.itemType !== undefined) item.itemType = patch.itemType;
    if (patch.tier !== undefined) item.tier = normalizeTier(patch.tier);
    if (patch.imageUrl !== undefined) item.imageUrl = patch.imageUrl.trim() || "/assets/chest.png";
    if (patch.galleryImages !== undefined || patch.imageUrl !== undefined) {
      item.galleryImages = normalizeGalleryImages(
        item.imageUrl,
        patch.galleryImages ?? item.galleryImages
      );
    }
    if (patch.priceEm !== undefined) item.priceEm = Math.max(1, Math.round(patch.priceEm));
    if (patch.stock !== undefined) item.stock = Math.round(patch.stock);
    if (patch.variants !== undefined) item.variants = patch.variants.map((v) => v.trim()).filter(Boolean);
    if (patch.active !== undefined) item.active = Boolean(patch.active);
    writeDevStore(store);
    return item;
  }

  const db = await getReadyDb();
  const [existing] = await db.select().from(marketItems).where(eq(marketItems.id, id)).limit(1);
  if (!existing) return null;
  const nextPrimary =
    patch.imageUrl !== undefined ? patch.imageUrl.trim() || "/assets/chest.png" : existing.imageUrl;
  const nextGallery =
    patch.galleryImages !== undefined || patch.imageUrl !== undefined
      ? normalizeGalleryImages(nextPrimary, patch.galleryImages ?? existing.galleryImages)
      : undefined;

  const [updated] = await db
    .update(marketItems)
    .set({
      ...(patch.title !== undefined ? { title: patch.title.trim().slice(0, 100) } : {}),
      ...(patch.description !== undefined ? { description: patch.description.trim().slice(0, 2000) } : {}),
      ...(patch.itemType !== undefined ? { itemType: patch.itemType } : {}),
      ...(patch.tier !== undefined ? { tier: normalizeTier(patch.tier) } : {}),
      ...(patch.imageUrl !== undefined ? { imageUrl: nextPrimary } : {}),
      ...(nextGallery !== undefined ? { galleryImages: nextGallery } : {}),
      ...(patch.priceEm !== undefined ? { priceEm: Math.max(1, Math.round(patch.priceEm)) } : {}),
      ...(patch.stock !== undefined ? { stock: Math.round(patch.stock) } : {}),
      ...(patch.variants !== undefined ? { variants: patch.variants.map((v) => v.trim()).filter(Boolean) } : {}),
      ...(patch.active !== undefined ? { active: Boolean(patch.active) } : {}),
      updatedAt: new Date(),
    })
    .where(eq(marketItems.id, id))
    .returning();
  if (!updated) return null;
  return {
    id: updated.id,
    title: updated.title,
    description: updated.description,
    itemType: updated.itemType as MarketItemType,
    tier: normalizeTier(updated.tier),
    imageUrl: updated.imageUrl,
    galleryImages: normalizeGalleryImages(updated.imageUrl, updated.galleryImages),
    priceEm: updated.priceEm,
    stock: updated.stock,
    variants: Array.isArray(updated.variants) ? updated.variants : [],
    active: updated.active,
    createdAt: updated.createdAt.toISOString(),
  };
}

export async function deleteMarketItem(id: string): Promise<boolean> {
  if (isDevFallbackAllowed()) {
    const store = readDevStore();
    const idx = store.items.findIndex((i) => i.id === id);
    if (idx === -1) return false;
    store.items.splice(idx, 1);
    writeDevStore(store);
    return true;
  }
  const db = await getReadyDb();
  const deleted = await db.delete(marketItems).where(eq(marketItems.id, id)).returning();
  return deleted.length > 0;
}

export async function redeemMarketItem(
  userId: string,
  input: {
    itemId: string;
    variant: string;
    discordHandle: string;
    deliveryMethod: DeliveryMethod;
    deliveryNotes: string;
  }
): Promise<{ order: MarketOrderDto; profile: RealmProfileDto }> {
  const orderId = `ord-${crypto.randomBytes(5).toString("hex").toUpperCase()}`;

  if (isDevFallbackAllowed()) {
    const supporterCfg = await getSupporterConfig();
    const store = readDevStore();
    const prof = store.profiles[userId];
    if (!prof || !prof.inviteVerified) throw new Error("Verified Realm profile required.");
    assertNotFrozen(prof.accountStatus);
    const isSupporter = prof.supporterStatus === "ACTIVE" || prof.supporterStatus === "COMP";
    const item = store.items.find((i) => i.id === input.itemId && i.active);
    if (!item) throw new Error("Marketplace item not found or no longer active.");
    if (supporterCfg.requireForMarket && !isSupporter && !isFreeAccountEligibleDrop(item.id)) {
      throw new Error(
        `Join our Realm Supporter Patreon ($${supporterCfg.tierPriceUsd}/mo) — or redeem the 1-Month Patreon Pass (5,000 EM) — to unlock real-world Marketplace drops.`
      );
    }
    const tierMeta = getMarketplaceTier(item.tier);
    const liveStreak = getEffectiveStreakDays(prof.streakDays, prof.lastCheckInDate);
    if (liveStreak < tierMeta.minCheckIns) {
      throw new Error(
        `Tier ${tierMeta.roman} (${tierMeta.name}) requires a ${tierMeta.minCheckIns}-day check-in streak (your current streak is ${liveStreak}d).`
      );
    }
    if (item.stock === 0) throw new Error("This drop is currently sold out.");
    if (prof.emeraldBalance < item.priceEm) {
      throw new Error(`Need ${item.priceEm - prof.emeraldBalance} more Emeralds to redeem this item.`);
    }

    prof.emeraldBalance -= item.priceEm;
    if (item.stock > 0) item.stock -= 1;

    const nowIso = new Date().toISOString();
    const order: MarketOrderDto = {
      id: orderId,
      itemId: item.id,
      itemTitle: item.title,
      itemType: item.itemType,
      tier: normalizeTier(item.tier),
      userId,
      gamertag: prof.gamertag || prof.discordUsername,
      discordHandle: input.discordHandle.trim().slice(0, 64) || prof.discordUsername,
      priceEm: item.priceEm,
      variant: input.variant.trim().slice(0, 48),
      deliveryMethod: input.deliveryMethod,
      deliveryNotes: input.deliveryNotes.trim().slice(0, 400),
      status: "PENDING",
      trackingNote: "",
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    store.orders.unshift(order);
    writeDevStore(store);
    return { order, profile: prof };
  }

  const supporterCfg = await getSupporterConfig();
  const db = await getReadyDb();
  return db.transaction(async (tx) => {
    const [prof] = await tx
      .select()
      .from(realmProfiles)
      .where(eq(realmProfiles.userId, userId))
      .limit(1);
    if (!prof || !prof.inviteVerified) throw new Error("Verified Realm profile required.");
    assertNotFrozen(prof.accountStatus);
    const isSupporter = prof.supporterStatus === "ACTIVE" || prof.supporterStatus === "COMP";

    const [item] = await tx
      .select()
      .from(marketItems)
      .where(and(eq(marketItems.id, input.itemId), eq(marketItems.active, true)))
      .limit(1);
    if (!item) throw new Error("Marketplace item not found or inactive.");

    if (supporterCfg.requireForMarket && !isSupporter && !isFreeAccountEligibleDrop(item.id)) {
      throw new Error(
        `Join our Realm Supporter Patreon ($${supporterCfg.tierPriceUsd}/mo) — or redeem the 1-Month Patreon Pass (5,000 EM) — to unlock real-world Marketplace drops.`
      );
    }

    const tierMeta = getMarketplaceTier(item.tier);
    const liveStreak = getEffectiveStreakDays(prof.streakDays, prof.lastCheckInDate);
    if (liveStreak < tierMeta.minCheckIns) {
      throw new Error(
        `Tier ${tierMeta.roman} (${tierMeta.name}) requires a ${tierMeta.minCheckIns}-day check-in streak (your current streak is ${liveStreak}d).`
      );
    }

    // Atomic stock decrement (only if stock > 0; -1 means unlimited)
    if (item.stock !== -1) {
      const [stockUpdated] = await tx
        .update(marketItems)
        .set({ stock: sql`${marketItems.stock} - 1`, updatedAt: new Date() })
        .where(and(eq(marketItems.id, item.id), gte(marketItems.stock, 1)))
        .returning();
      if (!stockUpdated) throw new Error("This drop just sold out.");
    }

    // Atomic balance deduction
    const [updatedProf] = await tx
      .update(realmProfiles)
      .set({
        emeraldBalance: sql`${realmProfiles.emeraldBalance} - ${item.priceEm}`,
        updatedAt: new Date(),
      })
      .where(and(eq(realmProfiles.userId, userId), gte(realmProfiles.emeraldBalance, item.priceEm)))
      .returning();

    if (!updatedProf) {
      throw new Error(`Insufficient Emeralds. Need ${item.priceEm} Emeralds.`);
    }

    const [insertedOrder] = await tx
      .insert(marketOrders)
      .values({
        id: orderId,
        itemId: item.id,
        itemTitle: item.title,
        itemType: item.itemType,
        tier: normalizeTier(item.tier),
        userId,
        gamertag: updatedProf.gamertag || updatedProf.discordUsername,
        discordHandle: input.discordHandle.trim().slice(0, 64) || updatedProf.discordUsername,
        priceEm: item.priceEm,
        variant: input.variant.trim().slice(0, 48),
        deliveryMethod: input.deliveryMethod,
        deliveryNotes: input.deliveryNotes.trim().slice(0, 400),
        status: "PENDING",
        trackingNote: "",
      })
      .returning();

    return {
      order: {
        id: insertedOrder.id,
        itemId: insertedOrder.itemId,
        itemTitle: insertedOrder.itemTitle,
        itemType: insertedOrder.itemType as MarketItemType,
        tier: normalizeTier(insertedOrder.tier),
        userId: insertedOrder.userId,
        gamertag: insertedOrder.gamertag,
        discordHandle: insertedOrder.discordHandle,
        priceEm: insertedOrder.priceEm,
        variant: insertedOrder.variant,
        deliveryMethod: insertedOrder.deliveryMethod as DeliveryMethod,
        deliveryNotes: insertedOrder.deliveryNotes,
        status: insertedOrder.status as OrderStatus,
        trackingNote: insertedOrder.trackingNote,
        createdAt: insertedOrder.createdAt.toISOString(),
        updatedAt: insertedOrder.updatedAt.toISOString(),
      },
      profile: mapPgProfile(updatedProf),
    };
  });
}

export async function listOrdersForUser(userId: string): Promise<MarketOrderDto[]> {
  if (isDevFallbackAllowed()) {
    return readDevStore().orders.filter((o) => o.userId === userId);
  }
  const db = await getReadyDb();
  const rows = await db
    .select()
    .from(marketOrders)
    .where(eq(marketOrders.userId, userId))
    .orderBy(desc(marketOrders.createdAt));
  return rows.map((r) => ({
    id: r.id,
    itemId: r.itemId,
    itemTitle: r.itemTitle,
    itemType: r.itemType as MarketItemType,
    tier: normalizeTier(r.tier),
    userId: r.userId,
    gamertag: r.gamertag,
    discordHandle: r.discordHandle,
    priceEm: r.priceEm,
    variant: r.variant,
    deliveryMethod: r.deliveryMethod as DeliveryMethod,
    deliveryNotes: r.deliveryNotes,
    status: r.status as OrderStatus,
    trackingNote: r.trackingNote,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  }));
}

export async function listAllOrders(): Promise<MarketOrderDto[]> {
  if (isDevFallbackAllowed()) {
    return readDevStore().orders;
  }
  const db = await getReadyDb();
  const rows = await db.select().from(marketOrders).orderBy(desc(marketOrders.createdAt));
  return rows.map((r) => ({
    id: r.id,
    itemId: r.itemId,
    itemTitle: r.itemTitle,
    itemType: r.itemType as MarketItemType,
    tier: normalizeTier(r.tier),
    userId: r.userId,
    gamertag: r.gamertag,
    discordHandle: r.discordHandle,
    priceEm: r.priceEm,
    variant: r.variant,
    deliveryMethod: r.deliveryMethod as DeliveryMethod,
    deliveryNotes: r.deliveryNotes,
    status: r.status as OrderStatus,
    trackingNote: r.trackingNote,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  }));
}

export async function updateOrderStatus(
  orderId: string,
  params: { status: OrderStatus; trackingNote?: string }
): Promise<MarketOrderDto | null> {
  if (isDevFallbackAllowed()) {
    const store = readDevStore();
    const order = store.orders.find((o) => o.id === orderId);
    if (!order) return null;
    const wasRefunded = order.status === "REFUNDED";
    const becomingRefunded = params.status === "REFUNDED" && !wasRefunded;

    order.status = params.status;
    if (params.trackingNote !== undefined) {
      order.trackingNote = params.trackingNote.trim().slice(0, 240);
    }
    order.updatedAt = new Date().toISOString();

    if (becomingRefunded) {
      const buyer = store.profiles[order.userId];
      if (buyer) buyer.emeraldBalance += order.priceEm;
      const item = store.items.find((i) => i.id === order.itemId);
      if (item && item.stock >= 0) item.stock += 1;
    }
    writeDevStore(store);
    return order;
  }

  const db = await getReadyDb();
  return db.transaction(async (tx) => {
    const [existing] = await tx
      .select()
      .from(marketOrders)
      .where(eq(marketOrders.id, orderId))
      .limit(1);
    if (!existing) return null;

    const becomingRefunded = params.status === "REFUNDED" && existing.status !== "REFUNDED";

    const [updated] = await tx
      .update(marketOrders)
      .set({
        status: params.status,
        ...(params.trackingNote !== undefined
          ? { trackingNote: params.trackingNote.trim().slice(0, 240) }
          : {}),
        updatedAt: new Date(),
      })
      .where(eq(marketOrders.id, orderId))
      .returning();

    if (becomingRefunded) {
      await tx
        .update(realmProfiles)
        .set({
          emeraldBalance: sql`${realmProfiles.emeraldBalance} + ${existing.priceEm}`,
          updatedAt: new Date(),
        })
        .where(eq(realmProfiles.userId, existing.userId));

      await tx
        .update(marketItems)
        .set({
          stock: sql`CASE WHEN ${marketItems.stock} >= 0 THEN ${marketItems.stock} + 1 ELSE ${marketItems.stock} END`,
          updatedAt: new Date(),
        })
        .where(eq(marketItems.id, existing.itemId));
    }

    return {
      id: updated.id,
      itemId: updated.itemId,
      itemTitle: updated.itemTitle,
      itemType: updated.itemType as MarketItemType,
      tier: normalizeTier(updated.tier),
      userId: updated.userId,
      gamertag: updated.gamertag,
      discordHandle: updated.discordHandle,
      priceEm: updated.priceEm,
      variant: updated.variant,
      deliveryMethod: updated.deliveryMethod as DeliveryMethod,
      deliveryNotes: updated.deliveryNotes,
      status: updated.status as OrderStatus,
      trackingNote: updated.trackingNote,
      createdAt: updated.createdAt.toISOString(),
      updatedAt: updated.updatedAt.toISOString(),
    };
  });
}

// ==================== BUG REPORTS ====================
function mapBugRow(row: typeof bugReports.$inferSelect): BugReportDto {
  return {
    id: row.id,
    category: row.category as BugCategory,
    severity: row.severity as BugSeverity,
    pagePath: row.pagePath,
    title: row.title,
    description: row.description,
    reporterUserId: row.reporterUserId,
    reporterGamertag: row.reporterGamertag,
    reporterDiscord: row.reporterDiscord,
    reporterEmail: row.reporterEmail,
    status: row.status as BugStatus,
    adminNote: row.adminNote,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function listBugReports(): Promise<BugReportDto[]> {
  if (isDevFallbackAllowed()) {
    const store = readDevStore();
    return [...(store.bugReports || [])].sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );
  }
  const db = await getReadyDb();
  const rows = await db
    .select()
    .from(bugReports)
    .orderBy(desc(bugReports.createdAt));
  return rows.map(mapBugRow);
}

export async function createBugReport(input: {
  category: BugCategory;
  severity: BugSeverity;
  pagePath: string;
  title: string;
  description: string;
  reporterUserId?: string | null;
  reporterGamertag?: string;
  reporterDiscord?: string;
  reporterEmail?: string;
}): Promise<BugReportDto> {
  const id = `BUG-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
  const now = new Date();
  const clean = {
    id,
    category: input.category,
    severity: input.severity,
    pagePath: input.pagePath.trim().slice(0, 80) || "/",
    title: input.title.trim().slice(0, 120),
    description: input.description.trim().slice(0, 2000),
    reporterUserId: input.reporterUserId || null,
    reporterGamertag: (input.reporterGamertag || "").trim().slice(0, 48),
    reporterDiscord: (input.reporterDiscord || "").trim().slice(0, 64),
    reporterEmail: (input.reporterEmail || "").trim().slice(0, 160),
    status: "OPEN" as BugStatus,
    adminNote: "",
  };

  if (isDevFallbackAllowed()) {
    const store = readDevStore();
    const entry: BugReportDto = {
      ...clean,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };
    store.bugReports = [entry, ...(store.bugReports || [])];
    writeDevStore(store);
    return entry;
  }

  const db = await getReadyDb();
  const [inserted] = await db
    .insert(bugReports)
    .values({
      ...clean,
      createdAt: now,
      updatedAt: now,
    })
    .returning();
  return mapBugRow(inserted);
}

export async function updateBugReport(
  bugId: string,
  patch: { status?: BugStatus; adminNote?: string }
): Promise<BugReportDto | null> {
  if (isDevFallbackAllowed()) {
    const store = readDevStore();
    const list = store.bugReports || [];
    const target = list.find((b) => b.id === bugId);
    if (!target) return null;
    if (patch.status !== undefined) target.status = patch.status;
    if (patch.adminNote !== undefined) {
      target.adminNote = patch.adminNote.trim().slice(0, 500);
    }
    target.updatedAt = new Date().toISOString();
    store.bugReports = list;
    writeDevStore(store);
    return target;
  }

  const db = await getReadyDb();
  const [updated] = await db
    .update(bugReports)
    .set({
      ...(patch.status !== undefined ? { status: patch.status } : {}),
      ...(patch.adminNote !== undefined
        ? { adminNote: patch.adminNote.trim().slice(0, 500) }
        : {}),
      updatedAt: new Date(),
    })
    .where(eq(bugReports.id, bugId))
    .returning();
  return updated ? mapBugRow(updated) : null;
}

export async function deleteBugReport(bugId: string): Promise<boolean> {
  if (isDevFallbackAllowed()) {
    const store = readDevStore();
    const before = (store.bugReports || []).length;
    store.bugReports = (store.bugReports || []).filter((b) => b.id !== bugId);
    if (store.bugReports.length === before) return false;
    writeDevStore(store);
    return true;
  }

  const db = await getReadyDb();
  const deleted = await db
    .delete(bugReports)
    .where(eq(bugReports.id, bugId))
    .returning({ id: bugReports.id });
  return deleted.length > 0;
}

// ==================== OVERSEER AUDIT SNAPSHOT ====================
export async function getLastOverseerAuditJson(): Promise<string | null> {
  if (isDevFallbackAllowed()) {
    const store = readDevStore();
    return store.lastOverseerAudit || null;
  }
  const db = await getReadyDb();
  const [row] = await db
    .select()
    .from(realmSettings)
    .where(eq(realmSettings.key, "overseer_last_audit"))
    .limit(1);
  return row?.value || null;
}

export async function saveLastOverseerAuditJson(payloadJson: string): Promise<void> {
  if (isDevFallbackAllowed()) {
    const store = readDevStore();
    store.lastOverseerAudit = payloadJson;
    writeDevStore(store);
    return;
  }
  const db = await getReadyDb();
  await db
    .insert(realmSettings)
    .values({
      key: "overseer_last_audit",
      value: payloadJson,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: realmSettings.key,
      set: { value: payloadJson, updatedAt: new Date() },
    });
}

// ==================== LIVE WORLD ATLAS MAP SNAPSHOT ====================
const DEFAULT_MAP_SNAPSHOT: MapSnapshotDto = {
  imageUrl: "/assets/map/overworld-day.webp",
  updatedAt: null,
  sourceLabel: "Bundled Snapshot",
};

function parseTileManifest(raw: unknown): MapTileManifestDto | null {
  if (!raw || typeof raw !== "object") return null;
  const m = raw as Partial<MapTileManifestDto>;
  if (
    typeof m.version !== "string" ||
    typeof m.tileBaseUrl !== "string" ||
    !m.tileBaseUrl.trim() ||
    typeof m.minZoom !== "number" ||
    typeof m.maxZoom !== "number" ||
    typeof m.tilePx !== "number" ||
    !m.gridByZoom ||
    typeof m.gridByZoom !== "object" ||
    !m.tiles ||
    typeof m.tiles !== "object" ||
    !m.bounds ||
    typeof m.bounds !== "object"
  ) {
    return null;
  }
  return {
    version: m.version,
    tileBaseUrl: m.tileBaseUrl.trim().replace(/\/+$/, ""),
    minZoom: m.minZoom,
    maxZoom: m.maxZoom,
    tilePx: m.tilePx,
    gridByZoom: m.gridByZoom,
    tiles: m.tiles,
    bounds: m.bounds,
    totalChunks: typeof m.totalChunks === "number" ? m.totalChunks : undefined,
    worldName: typeof m.worldName === "string" ? m.worldName : undefined,
  };
}

export async function getMapSnapshot(): Promise<MapSnapshotDto> {
  if (isDevFallbackAllowed()) {
    const store = readDevStore();
    return store.mapSnapshot || DEFAULT_MAP_SNAPSHOT;
  }
  const db = await getReadyDb();
  const [row] = await db
    .select()
    .from(realmSettings)
    .where(eq(realmSettings.key, "map_snapshot_json"))
    .limit(1);
  if (!row?.value) return DEFAULT_MAP_SNAPSHOT;
  try {
    const parsed = JSON.parse(row.value) as Partial<MapSnapshotDto>;
    if (typeof parsed.imageUrl === "string" && parsed.imageUrl.trim().length > 0) {
      return {
        imageUrl: parsed.imageUrl.trim(),
        updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : null,
        sourceLabel:
          typeof parsed.sourceLabel === "string" && parsed.sourceLabel.trim()
            ? parsed.sourceLabel.trim()
            : "Live Snapshot",
        tileManifest: parseTileManifest(parsed.tileManifest),
      };
    }
  } catch {
    // Fallback cleanly to bundled snapshot
  }
  return DEFAULT_MAP_SNAPSHOT;
}

export async function saveMapSnapshot(input: {
  imageUrl?: string;
  sourceLabel?: string;
  tileManifest?: MapTileManifestDto | null;
}): Promise<MapSnapshotDto> {
  const existing = await getMapSnapshot();
  const snapshot: MapSnapshotDto = {
    imageUrl: (input.imageUrl?.trim() || existing.imageUrl || DEFAULT_MAP_SNAPSHOT.imageUrl).trim(),
    updatedAt: new Date().toISOString(),
    sourceLabel: (input.sourceLabel || existing.sourceLabel || "Live Snapshot").trim().slice(0, 80),
    tileManifest:
      input.tileManifest !== undefined ? input.tileManifest : (existing.tileManifest ?? null),
  };

  if (isDevFallbackAllowed()) {
    const store = readDevStore();
    store.mapSnapshot = snapshot;
    writeDevStore(store);
    return snapshot;
  }

  const db = await getReadyDb();
  await db
    .insert(realmSettings)
    .values({
      key: "map_snapshot_json",
      value: JSON.stringify(snapshot),
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: realmSettings.key,
      set: { value: JSON.stringify(snapshot), updatedAt: new Date() },
    });
  return snapshot;
}
