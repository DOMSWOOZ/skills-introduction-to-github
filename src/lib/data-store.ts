import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { desc, eq, and, gte, sql } from "drizzle-orm";
import { hasPostgresConfigured } from "@/db";
import { getReadyDb } from "@/db/bootstrap";
import {
  realmProfiles,
  atlasPins,
  archiveMemories,
  spinLedger,
  marketItems,
  marketOrders,
  realmSettings,
} from "@/db/schema";
import {
  SEED_ATLAS_PINS,
  SEED_ARCHIVE_MEMORIES,
  SEED_MARKET_ITEMS,
} from "./seed-data";
import {
  ACTIVITY_BONUS_EM,
  ACTIVITY_BONUS_TOKENS,
  DAILY_STREAK_REWARDS,
  PAID_SPIN_COST_EM,
  getUtcDayKey,
  getYesterdayUtcDayKey,
  rollProvablyFairThreeReel,
} from "./slot-engine";

export type MemberRole = "OPERATOR" | "MEMBER";
export type PinCategory = "BASE" | "FARM" | "PORTAL" | "HUB" | "POI";
export type PinDimension = "OVERWORLD" | "NETHER" | "END";
export type MarketItemType = "PHYSICAL" | "DIGITAL" | "REALM_PERK";
export type DeliveryMethod = "SHIP" | "PICKUP" | "DIGITAL";
export type OrderStatus = "PENDING" | "FULFILLED" | "COMPLETED" | "REFUNDED";

export interface RealmProfileDto {
  userId: string;
  discordId: string | null;
  discordUsername: string;
  gamertag: string;
  avatarUrl: string | null;
  role: MemberRole;
  inviteVerified: boolean;
  emeraldBalance: number;
  spaceCoins: number;
  spinTokens: number;
  streakDays: number;
  lastCheckInDate: string | null;
  lastAtlasBonusDate: string | null;
  lastArchiveBonusDate: string | null;
  totalSpins: number;
  allTimeNetEm: number;
  bestPayoutEm: number;
  nonce: number;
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
  mode: "TOKEN" | "WAGER";
  wagerCost: number;
  payoutEm: number;
  payoutCoins: number;
  tier: string;
  matchType: "MISS" | "DOUBLE" | "TRIPLE";
  reels: string[];
  matchedIndices: number[];
  clientSeed: string;
  nonce: number;
  proofHash: string;
  createdAt: string;
}

export interface MarketItemDto {
  id: string;
  title: string;
  description: string;
  itemType: MarketItemType;
  imageUrl: string;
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
  profiles: Record<string, RealmProfileDto>;
  pins: AtlasPinDto[];
  memories: ArchiveMemoryDto[];
  spins: SpinRecordDto[];
  items: MarketItemDto[];
  orders: MarketOrderDto[];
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
    profiles: {
      "dev-domswooz": {
        userId: "dev-domswooz",
        discordId: "dev-discord-domswooz",
        discordUsername: "domswooz",
        gamertag: "DOMSWOOZ",
        avatarUrl: "/assets/avatar-domswooz.png",
        role: "OPERATOR",
        inviteVerified: true,
        emeraldBalance: 1650,
        spaceCoins: 1,
        spinTokens: 2,
        streakDays: 2,
        lastCheckInDate: getYesterdayUtcDayKey(),
        lastAtlasBonusDate: null,
        lastArchiveBonusDate: null,
        totalSpins: 0,
        allTimeNetEm: 0,
        bestPayoutEm: 0,
        nonce: 0,
      },
      "dev-member": {
        userId: "dev-member",
        discordId: "dev-discord-member",
        discordUsername: "bruthamand",
        gamertag: "BruthaManD",
        avatarUrl: "/assets/avatar-bruthamand.png",
        role: "MEMBER",
        inviteVerified: true,
        emeraldBalance: 400,
        spaceCoins: 0,
        spinTokens: 1,
        streakDays: 1,
        lastCheckInDate: null,
        lastAtlasBonusDate: null,
        lastArchiveBonusDate: null,
        totalSpins: 0,
        allTimeNetEm: 0,
        bestPayoutEm: 0,
        nonce: 0,
      },
      "dev-newcomer": {
        userId: "dev-newcomer",
        discordId: "dev-discord-newcomer",
        discordUsername: "newfriend",
        gamertag: "",
        avatarUrl: "/assets/creeper-128.png",
        role: "MEMBER",
        inviteVerified: false,
        emeraldBalance: 0,
        spaceCoins: 0,
        spinTokens: 0,
        streakDays: 0,
        lastCheckInDate: null,
        lastAtlasBonusDate: null,
        lastArchiveBonusDate: null,
        totalSpins: 0,
        allTimeNetEm: 0,
        bestPayoutEm: 0,
        nonce: 0,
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

function mapPgProfile(row: typeof realmProfiles.$inferSelect): RealmProfileDto {
  return {
    userId: row.userId,
    discordId: row.discordId,
    discordUsername: row.discordUsername,
    gamertag: row.gamertag,
    avatarUrl: row.avatarUrl,
    role: row.role === "OPERATOR" ? "OPERATOR" : "MEMBER",
    inviteVerified: row.inviteVerified,
    emeraldBalance: row.emeraldBalance,
    spaceCoins: row.spaceCoins,
    spinTokens: row.spinTokens,
    streakDays: row.streakDays,
    lastCheckInDate: row.lastCheckInDate,
    lastAtlasBonusDate: row.lastAtlasBonusDate,
    lastArchiveBonusDate: row.lastArchiveBonusDate,
    totalSpins: row.totalSpins,
    allTimeNetEm: row.allTimeNetEm,
    bestPayoutEm: row.bestPayoutEm,
    nonce: row.nonce,
  };
}

// ==================== PROFILES & ONBOARDING ====================
export async function getOrCreateProfile(input: {
  userId: string;
  discordId?: string | null;
  discordUsername?: string;
  avatarUrl?: string | null;
}): Promise<RealmProfileDto> {
  if (isDevFallbackAllowed()) {
    const store = readDevStore();
    const existing = store.profiles[input.userId];
    if (existing) return existing;
    const created: RealmProfileDto = {
      userId: input.userId,
      discordId: input.discordId || null,
      discordUsername: input.discordUsername || input.userId,
      gamertag: "",
      avatarUrl: input.avatarUrl || "/assets/creeper-128.png",
      role: isOperatorDiscordId(input.discordId) ? "OPERATOR" : "MEMBER",
      inviteVerified: false,
      emeraldBalance: 0,
      spaceCoins: 0,
      spinTokens: 0,
      streakDays: 0,
      lastCheckInDate: null,
      lastAtlasBonusDate: null,
      lastArchiveBonusDate: null,
      totalSpins: 0,
      allTimeNetEm: 0,
      bestPayoutEm: 0,
      nonce: 0,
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
  if (existing) return mapPgProfile(existing);

  const isOp = isOperatorDiscordId(input.discordId);
  const [inserted] = await db
    .insert(realmProfiles)
    .values({
      userId: input.userId,
      discordId: input.discordId || null,
      discordUsername: input.discordUsername || "",
      avatarUrl: input.avatarUrl || null,
      role: isOp ? "OPERATOR" : "MEMBER",
      inviteVerified: isOp,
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

export async function completeOnboarding(
  userId: string,
  params: { inviteCode: string; gamertag: string }
): Promise<RealmProfileDto> {
  const cleanTag = params.gamertag.trim().slice(0, 24);
  if (cleanTag.length < 2) throw new Error("Enter your Minecraft Gamertag (at least 2 characters).");

  const expectedCode = await getInviteCode();
  const submitted = params.inviteCode.trim().toUpperCase();
  if (submitted !== expectedCode) {
    throw new Error("Invalid Realm Invite Code. Ask DOMSWOOZ or ChibiZANIMUS for the current code.");
  }

  if (isDevFallbackAllowed()) {
    const store = readDevStore();
    const prof = store.profiles[userId];
    if (!prof) throw new Error("Profile not found.");
    prof.gamertag = cleanTag;
    prof.inviteVerified = true;
    writeDevStore(store);
    return prof;
  }

  const db = await getReadyDb();
  const [updated] = await db
    .update(realmProfiles)
    .set({
      gamertag: cleanTag,
      inviteVerified: true,
      updatedAt: new Date(),
    })
    .where(eq(realmProfiles.userId, userId))
    .returning();
  if (!updated) throw new Error("Profile not found.");
  return mapPgProfile(updated);
}

export async function listAllMembers(): Promise<RealmProfileDto[]> {
  if (isDevFallbackAllowed()) {
    return Object.values(readDevStore().profiles).sort(
      (a, b) => b.emeraldBalance - a.emeraldBalance
    );
  }
  const db = await getReadyDb();
  const rows = await db
    .select()
    .from(realmProfiles)
    .orderBy(desc(realmProfiles.emeraldBalance));
  return rows.map(mapPgProfile);
}

// ==================== DAILY CHECK-IN STREAK ====================
export async function claimDailyCheckIn(userId: string): Promise<{
  profile: RealmProfileDto;
  dayClaimed: number;
  emeraldsAwarded: number;
  spinTokensAwarded: number;
}> {
  const today = getUtcDayKey();
  const yesterday = getYesterdayUtcDayKey();

  if (isDevFallbackAllowed()) {
    const store = readDevStore();
    const prof = store.profiles[userId];
    if (!prof) throw new Error("Profile not found.");
    if (!prof.inviteVerified) throw new Error("Complete Realm onboarding first.");
    if (prof.lastCheckInDate === today) {
      throw new Error("Daily check-in already claimed today. Come back tomorrow!");
    }
    const prevStreak = prof.lastCheckInDate === yesterday ? prof.streakDays : 0;
    const nextDay = (prevStreak % 7) + 1;
    const reward = DAILY_STREAK_REWARDS[nextDay - 1] || DAILY_STREAK_REWARDS[0];

    prof.streakDays = nextDay;
    prof.lastCheckInDate = today;
    prof.emeraldBalance += reward.emeralds;
    prof.spinTokens += reward.spinTokens;
    writeDevStore(store);
    return {
      profile: prof,
      dayClaimed: nextDay,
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
    if (!prof.inviteVerified) throw new Error("Complete Realm onboarding first.");
    if (prof.lastCheckInDate === today) {
      throw new Error("Daily check-in already claimed today. Come back tomorrow!");
    }
    const prevStreak = prof.lastCheckInDate === yesterday ? prof.streakDays : 0;
    const nextDay = (prevStreak % 7) + 1;
    const reward = DAILY_STREAK_REWARDS[nextDay - 1] || DAILY_STREAK_REWARDS[0];

    const [updated] = await tx
      .update(realmProfiles)
      .set({
        streakDays: nextDay,
        lastCheckInDate: today,
        emeraldBalance: sql`${realmProfiles.emeraldBalance} + ${reward.emeralds}`,
        spinTokens: sql`${realmProfiles.spinTokens} + ${reward.spinTokens}`,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(realmProfiles.userId, userId),
          sql`(${realmProfiles.lastCheckInDate} IS NULL OR ${realmProfiles.lastCheckInDate} <> ${today})`
        )
      )
      .returning();

    if (!updated) throw new Error("Daily check-in already claimed today.");
    return {
      profile: mapPgProfile(updated),
      dayClaimed: nextDay,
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
  const today = getUtcDayKey();

  if (isDevFallbackAllowed()) {
    const store = readDevStore();
    const prof = store.profiles[userId];
    if (!prof || !prof.inviteVerified) throw new Error("Verified Realm profile required.");
    const pin: AtlasPinDto = {
      id,
      title: input.title.trim().slice(0, 80),
      category: input.category,
      dimension: input.dimension,
      x: Math.round(input.x),
      y: Math.round(input.y),
      z: Math.round(input.z),
      notes: input.notes.trim().slice(0, 300),
      ownerGamertag: prof.gamertag || prof.discordUsername,
      createdByUserId: userId,
      createdAt: new Date().toISOString(),
    };
    store.pins.unshift(pin);
    let bonusAwarded = false;
    if (prof.lastAtlasBonusDate !== today) {
      prof.lastAtlasBonusDate = today;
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

    const [inserted] = await tx
      .insert(atlasPins)
      .values({
        id,
        title: input.title.trim().slice(0, 80),
        category: input.category,
        dimension: input.dimension,
        x: Math.round(input.x),
        y: Math.round(input.y),
        z: Math.round(input.z),
        notes: input.notes.trim().slice(0, 300),
        ownerGamertag: prof.gamertag || prof.discordUsername,
        createdByUserId: userId,
      })
      .returning();

    let bonusAwarded = false;
    let updatedProf = prof;
    if (prof.lastAtlasBonusDate !== today) {
      const [u] = await tx
        .update(realmProfiles)
        .set({
          lastAtlasBonusDate: today,
          emeraldBalance: sql`${realmProfiles.emeraldBalance} + ${ACTIVITY_BONUS_EM}`,
          spinTokens: sql`${realmProfiles.spinTokens} + ${ACTIVITY_BONUS_TOKENS}`,
          updatedAt: new Date(),
        })
        .where(eq(realmProfiles.userId, userId))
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
  const today = getUtcDayKey();

  if (isDevFallbackAllowed()) {
    const store = readDevStore();
    const prof = store.profiles[userId];
    if (!prof || !prof.inviteVerified) throw new Error("Verified Realm profile required.");
    const memory: ArchiveMemoryDto = {
      id,
      title: input.title.trim().slice(0, 90),
      caption: input.caption.trim().slice(0, 400),
      album: (input.album.trim().toUpperCase() || "REALM").slice(0, 28),
      imageUrl: input.imageUrl.trim(),
      x: input.x !== null ? Math.round(input.x) : null,
      y: input.y !== null ? Math.round(input.y) : null,
      z: input.z !== null ? Math.round(input.z) : null,
      authorGamertag: prof.gamertag || prof.discordUsername,
      createdByUserId: userId,
      createdAt: new Date().toISOString(),
    };
    store.memories.unshift(memory);
    let bonusAwarded = false;
    if (prof.lastArchiveBonusDate !== today) {
      prof.lastArchiveBonusDate = today;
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

    const [inserted] = await tx
      .insert(archiveMemories)
      .values({
        id,
        title: input.title.trim().slice(0, 90),
        caption: input.caption.trim().slice(0, 400),
        album: (input.album.trim().toUpperCase() || "REALM").slice(0, 28),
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
    if (prof.lastArchiveBonusDate !== today) {
      const [u] = await tx
        .update(realmProfiles)
        .set({
          lastArchiveBonusDate: today,
          emeraldBalance: sql`${realmProfiles.emeraldBalance} + ${ACTIVITY_BONUS_EM}`,
          spinTokens: sql`${realmProfiles.spinTokens} + ${ACTIVITY_BONUS_TOKENS}`,
          updatedAt: new Date(),
        })
        .where(eq(realmProfiles.userId, userId))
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

// ==================== ATOMIC 3-REEL SLOT MACHINE ====================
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
    mode: r.mode === "WAGER" ? "WAGER" : "TOKEN",
    wagerCost: r.wagerCost,
    payoutEm: r.payoutEm,
    payoutCoins: r.payoutCoins,
    tier: r.tier,
    matchType: r.matchType as "MISS" | "DOUBLE" | "TRIPLE",
    reels: r.reels,
    matchedIndices: r.matchedIndices,
    clientSeed: r.clientSeed,
    nonce: r.nonce,
    proofHash: r.proofHash,
    createdAt: r.createdAt.toISOString(),
  }));
}

export async function executeAtomicSlotSpin(
  userId: string,
  params: { mode?: "AUTO" | "TOKEN" | "WAGER"; clientSeed?: string }
): Promise<{
  spin: SpinRecordDto;
  serverSeedHash: string;
  rollValue: number;
  itemTitle: string;
  accent: string;
  odds: number;
  profile: RealmProfileDto;
}> {
  const requested = params.mode || "AUTO";
  const clientSeed = String(params.clientSeed || "chibi-lucky").trim().slice(0, 48) || "chibi-lucky";

  if (isDevFallbackAllowed()) {
    const store = readDevStore();
    const prof = store.profiles[userId];
    if (!prof || !prof.inviteVerified) throw new Error("Complete Realm onboarding to spin.");

    let activeMode: "TOKEN" | "WAGER";
    if (requested === "TOKEN") {
      if (prof.spinTokens < 1) throw new Error("No Spin Tokens left. Check in daily or earn an Atlas/Archive bonus!");
      activeMode = "TOKEN";
    } else if (requested === "WAGER") {
      if (prof.emeraldBalance < PAID_SPIN_COST_EM) {
        throw new Error(`Need at least ${PAID_SPIN_COST_EM} Emeralds for a paid re-spin.`);
      }
      activeMode = "WAGER";
    } else {
      if (prof.spinTokens >= 1) activeMode = "TOKEN";
      else if (prof.emeraldBalance >= PAID_SPIN_COST_EM) activeMode = "WAGER";
      else throw new Error("No Spin Tokens or Emeralds available. Claim your Daily Check-In!");
    }

    const wagerCost = activeMode === "WAGER" ? PAID_SPIN_COST_EM : 0;
    const nextNonce = prof.nonce + 1;
    const roll = rollProvablyFairThreeReel({ userId, clientSeed, nonce: nextNonce });

    if (activeMode === "TOKEN") prof.spinTokens -= 1;
    if (wagerCost > 0) prof.emeraldBalance -= wagerCost;

    prof.emeraldBalance += roll.prize.emeralds;
    prof.spaceCoins += roll.prize.spaceCoins;
    prof.nonce = nextNonce;
    prof.totalSpins += 1;
    prof.allTimeNetEm += roll.prize.emeralds - wagerCost;
    prof.bestPayoutEm = Math.max(prof.bestPayoutEm, roll.prize.emeralds);

    const spin: SpinRecordDto = {
      id: `spin-${crypto.randomBytes(6).toString("hex")}`,
      userId,
      gamertag: prof.gamertag || prof.discordUsername,
      mode: activeMode,
      wagerCost,
      payoutEm: roll.prize.emeralds,
      payoutCoins: roll.prize.spaceCoins,
      tier: roll.prize.tier,
      matchType: roll.matchType,
      reels: roll.reels,
      matchedIndices: roll.matchedIndices,
      clientSeed: roll.clientSeed,
      nonce: nextNonce,
      proofHash: roll.proofHash,
      createdAt: new Date().toISOString(),
    };
    store.spins.unshift(spin);
    if (store.spins.length > 100) store.spins.length = 100;
    writeDevStore(store);

    return {
      spin,
      serverSeedHash: roll.serverSeedHash,
      rollValue: roll.rollValue,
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

    let activeMode: "TOKEN" | "WAGER";
    if (requested === "TOKEN") {
      if (prof.spinTokens < 1) throw new Error("No Spin Tokens left.");
      activeMode = "TOKEN";
    } else if (requested === "WAGER") {
      if (prof.emeraldBalance < PAID_SPIN_COST_EM) {
        throw new Error(`Need at least ${PAID_SPIN_COST_EM} Emeralds for a paid re-spin.`);
      }
      activeMode = "WAGER";
    } else {
      if (prof.spinTokens >= 1) activeMode = "TOKEN";
      else if (prof.emeraldBalance >= PAID_SPIN_COST_EM) activeMode = "WAGER";
      else throw new Error("No Spin Tokens or Emeralds available. Claim your Daily Check-In!");
    }

    const wagerCost = activeMode === "WAGER" ? PAID_SPIN_COST_EM : 0;
    const nextNonce = prof.nonce + 1;
    const roll = rollProvablyFairThreeReel({ userId, clientSeed, nonce: nextNonce });
    const netDelta = roll.prize.emeralds - wagerCost;

    const whereClause =
      activeMode === "TOKEN"
        ? and(eq(realmProfiles.userId, userId), gte(realmProfiles.spinTokens, 1))
        : and(eq(realmProfiles.userId, userId), gte(realmProfiles.emeraldBalance, PAID_SPIN_COST_EM));

    const [updated] = await tx
      .update(realmProfiles)
      .set({
        spinTokens:
          activeMode === "TOKEN"
            ? sql`${realmProfiles.spinTokens} - 1`
            : realmProfiles.spinTokens,
        emeraldBalance: sql`${realmProfiles.emeraldBalance} + ${netDelta}`,
        spaceCoins: sql`${realmProfiles.spaceCoins} + ${roll.prize.spaceCoins}`,
        nonce: nextNonce,
        totalSpins: sql`${realmProfiles.totalSpins} + 1`,
        allTimeNetEm: sql`${realmProfiles.allTimeNetEm} + ${netDelta}`,
        bestPayoutEm: sql`GREATEST(${realmProfiles.bestPayoutEm}, ${roll.prize.emeralds})`,
        updatedAt: new Date(),
      })
      .where(whereClause)
      .returning();

    if (!updated) throw new Error("Insufficient Spin Tokens or Emeralds.");

    const spinId = `spin-${crypto.randomBytes(6).toString("hex")}`;
    const [insertedSpin] = await tx
      .insert(spinLedger)
      .values({
        id: spinId,
        userId,
        gamertag: updated.gamertag || updated.discordUsername,
        mode: activeMode,
        wagerCost,
        payoutEm: roll.prize.emeralds,
        payoutCoins: roll.prize.spaceCoins,
        tier: roll.prize.tier,
        matchType: roll.matchType,
        reels: roll.reels,
        matchedIndices: roll.matchedIndices,
        clientSeed: roll.clientSeed,
        nonce: nextNonce,
        proofHash: roll.proofHash,
      })
      .returning();

    return {
      spin: {
        id: insertedSpin.id,
        userId: insertedSpin.userId,
        gamertag: insertedSpin.gamertag,
        mode: activeMode,
        wagerCost: insertedSpin.wagerCost,
        payoutEm: insertedSpin.payoutEm,
        payoutCoins: insertedSpin.payoutCoins,
        tier: insertedSpin.tier,
        matchType: insertedSpin.matchType as "MISS" | "DOUBLE" | "TRIPLE",
        reels: insertedSpin.reels,
        matchedIndices: insertedSpin.matchedIndices,
        clientSeed: insertedSpin.clientSeed,
        nonce: insertedSpin.nonce,
        proofHash: insertedSpin.proofHash,
        createdAt: insertedSpin.createdAt.toISOString(),
      },
      serverSeedHash: roll.serverSeedHash,
      rollValue: roll.rollValue,
      itemTitle: roll.prize.itemTitle,
      accent: roll.prize.accent,
      odds: roll.prize.odds,
      profile: mapPgProfile(updated),
    };
  });
}

// ==================== MARKETPLACE ITEMS & ATOMIC ORDERS ====================
export async function listMarketItems(includeInactive = false): Promise<MarketItemDto[]> {
  if (isDevFallbackAllowed()) {
    const items = readDevStore().items;
    return includeInactive ? items : items.filter((i) => i.active);
  }
  const db = await getReadyDb();
  const rows = includeInactive
    ? await db.select().from(marketItems).orderBy(desc(marketItems.createdAt))
    : await db
        .select()
        .from(marketItems)
        .where(eq(marketItems.active, true))
        .orderBy(desc(marketItems.createdAt));

  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    description: r.description,
    itemType: r.itemType as MarketItemType,
    imageUrl: r.imageUrl,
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
  imageUrl: string;
  priceEm: number;
  stock: number;
  variants: string[];
  active: boolean;
}): Promise<MarketItemDto> {
  const id = `item-${crypto.randomBytes(6).toString("hex")}`;
  const cleanItem = {
    id,
    title: input.title.trim().slice(0, 80),
    description: input.description.trim().slice(0, 400),
    itemType: input.itemType,
    imageUrl: input.imageUrl.trim() || "/assets/chest.png",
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
    imageUrl: string;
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
    if (patch.title !== undefined) item.title = patch.title.trim().slice(0, 80);
    if (patch.description !== undefined) item.description = patch.description.trim().slice(0, 400);
    if (patch.itemType !== undefined) item.itemType = patch.itemType;
    if (patch.imageUrl !== undefined) item.imageUrl = patch.imageUrl.trim() || "/assets/chest.png";
    if (patch.priceEm !== undefined) item.priceEm = Math.max(1, Math.round(patch.priceEm));
    if (patch.stock !== undefined) item.stock = Math.round(patch.stock);
    if (patch.variants !== undefined) item.variants = patch.variants.map((v) => v.trim()).filter(Boolean);
    if (patch.active !== undefined) item.active = Boolean(patch.active);
    writeDevStore(store);
    return item;
  }

  const db = await getReadyDb();
  const [updated] = await db
    .update(marketItems)
    .set({
      ...(patch.title !== undefined ? { title: patch.title.trim().slice(0, 80) } : {}),
      ...(patch.description !== undefined ? { description: patch.description.trim().slice(0, 400) } : {}),
      ...(patch.itemType !== undefined ? { itemType: patch.itemType } : {}),
      ...(patch.imageUrl !== undefined ? { imageUrl: patch.imageUrl.trim() || "/assets/chest.png" } : {}),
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
    imageUrl: updated.imageUrl,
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
    const store = readDevStore();
    const prof = store.profiles[userId];
    if (!prof || !prof.inviteVerified) throw new Error("Verified Realm profile required.");
    const item = store.items.find((i) => i.id === input.itemId && i.active);
    if (!item) throw new Error("Marketplace item not found or no longer active.");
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

  const db = await getReadyDb();
  return db.transaction(async (tx) => {
    const [prof] = await tx
      .select()
      .from(realmProfiles)
      .where(eq(realmProfiles.userId, userId))
      .limit(1);
    if (!prof || !prof.inviteVerified) throw new Error("Verified Realm profile required.");

    const [item] = await tx
      .select()
      .from(marketItems)
      .where(and(eq(marketItems.id, input.itemId), eq(marketItems.active, true)))
      .limit(1);
    if (!item) throw new Error("Marketplace item not found or inactive.");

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
