import {
  pgTable,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
} from "drizzle-orm/pg-core";

// ==================== BETTER AUTH CORE TABLES ====================
export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const session = pgTable("session", {
  id: text("id").primaryKey(),
  expiresAt: timestamp("expires_at").notNull(),
  token: text("token").notNull().unique(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
});

export const account = pgTable("account", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: timestamp("access_token_expires_at"),
  refreshTokenExpiresAt: timestamp("refresh_token_expires_at"),
  scope: text("scope"),
  password: text("password"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// ==================== CHIBI~ZONE DOMAIN TABLES ====================
export const realmProfiles = pgTable("realm_profiles", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  discordId: text("discord_id"),
  discordUsername: text("discord_username").notNull().default(""),
  gamertag: text("gamertag").notNull().default(""),
  avatarUrl: text("avatar_url"),
  skinUrl: text("skin_url").notNull().default(""),
  savedSkins: jsonb("saved_skins")
    .$type<Array<{ id: string; label: string; url: string; addedAt: string }>>()
    .notNull()
    .default([]),
  role: text("role").notNull().default("MEMBER"), // 'OPERATOR' | 'MEMBER'
  inviteVerified: boolean("invite_verified").notNull().default(false),
  accountStatus: text("account_status").notNull().default("ACTIVE"), // 'ACTIVE' | 'FROZEN'
  frozenReason: text("frozen_reason").notNull().default(""),
  lastIpHash: text("last_ip_hash").notNull().default(""),
  lastDeviceHash: text("last_device_hash").notNull().default(""),
  inviteCodeUsed: text("invite_code_used").notNull().default(""),
  supporterStatus: text("supporter_status").notNull().default("INACTIVE"), // 'ACTIVE' | 'COMP' | 'INACTIVE'
  supporterTier: text("supporter_tier").notNull().default(""),
  patreonMemberId: text("patreon_member_id"),
  supporterSince: timestamp("supporter_since"),
  emeraldBalance: integer("emerald_balance").notNull().default(0),
  spaceCoins: integer("space_coins").notNull().default(0),
  spinTokens: integer("spin_tokens").notNull().default(0),
  streakDays: integer("streak_days").notNull().default(0),
  totalCheckIns: integer("total_check_ins").notNull().default(0),
  lastCheckInDate: text("last_check_in_date"), // 'YYYY-MM-DD'
  lastAtlasBonusDate: text("last_atlas_bonus_date"), // 'YYYY-MM-DD'
  lastArchiveBonusDate: text("last_archive_bonus_date"), // 'YYYY-MM-DD'
  totalSpins: integer("total_spins").notNull().default(0),
  allTimeNetEm: integer("all_time_net_em").notNull().default(0),
  bestPayoutEm: integer("best_payout_em").notNull().default(0),
  nonce: integer("nonce").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const atlasPins = pgTable("atlas_pins", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  category: text("category").notNull().default("BASE"), // 'BASE' | 'FARM' | 'PORTAL' | 'HUB' | 'POI'
  dimension: text("dimension").notNull().default("OVERWORLD"), // 'OVERWORLD' | 'NETHER' | 'END'
  x: integer("x").notNull(),
  y: integer("y").notNull().default(64),
  z: integer("z").notNull(),
  notes: text("notes").notNull().default(""),
  ownerGamertag: text("owner_gamertag").notNull(),
  createdByUserId: text("created_by_user_id"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const archiveMemories = pgTable("archive_memories", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  caption: text("caption").notNull().default(""),
  album: text("album").notNull().default("REALM"),
  imageUrl: text("image_url").notNull(),
  x: integer("x"),
  y: integer("y"),
  z: integer("z"),
  authorGamertag: text("author_gamertag").notNull(),
  createdByUserId: text("created_by_user_id"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const spinLedger = pgTable("spin_ledger", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  gamertag: text("gamertag").notNull(),
  mode: text("mode").notNull(), // 'TOKEN' | 'WAGER'
  wagerCost: integer("wager_cost").notNull().default(0),
  payoutEm: integer("payout_em").notNull().default(0),
  payoutCoins: integer("payout_coins").notNull().default(0),
  tier: text("tier").notNull(),
  matchType: text("match_type").notNull(), // 'MISS' | 'DOUBLE' | 'TRIPLE'
  reels: jsonb("reels").$type<string[]>().notNull(),
  matchedIndices: jsonb("matched_indices").$type<number[]>().notNull(),
  clientSeed: text("client_seed").notNull(),
  nonce: integer("nonce").notNull(),
  proofHash: text("proof_hash").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const marketItems = pgTable("market_items", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description").notNull().default(""),
  itemType: text("item_type").notNull().default("PHYSICAL"), // 'PHYSICAL' | 'DIGITAL' | 'REALM_PERK'
  tier: integer("tier").notNull().default(1), // 1 | 2 | 3 | 4
  imageUrl: text("image_url").notNull().default("/assets/chest.png"),
  galleryImages: jsonb("gallery_images").$type<string[]>().notNull().default([]),
  priceEm: integer("price_em").notNull(),
  stock: integer("stock").notNull().default(1), // -1 = unlimited
  variants: jsonb("variants").$type<string[]>().notNull().default([]),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const marketOrders = pgTable("market_orders", {
  id: text("id").primaryKey(),
  itemId: text("item_id").notNull(),
  itemTitle: text("item_title").notNull(),
  itemType: text("item_type").notNull().default("PHYSICAL"),
  tier: integer("tier").notNull().default(1),
  userId: text("user_id").notNull(),
  gamertag: text("gamertag").notNull(),
  discordHandle: text("discord_handle").notNull(),
  priceEm: integer("price_em").notNull(),
  variant: text("variant").notNull().default(""),
  deliveryMethod: text("delivery_method").notNull().default("SHIP"), // 'SHIP' | 'PICKUP' | 'DIGITAL'
  deliveryNotes: text("delivery_notes").notNull().default(""), // Private to buyer & Operators
  status: text("status").notNull().default("PENDING"), // 'PENDING' | 'FULFILLED' | 'COMPLETED' | 'REFUNDED'
  trackingNote: text("tracking_note").notNull().default(""),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const realmSettings = pgTable("realm_settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const bugReports = pgTable("bug_reports", {
  id: text("id").primaryKey(),
  category: text("category").notNull().default("BUG"), // 'BUG' | 'UI_VISUAL' | 'ACCOUNT_AUTH' | 'MARKET_ORDER' | 'OTHER'
  severity: text("severity").notNull().default("NORMAL"), // 'LOW' | 'NORMAL' | 'HIGH'
  pagePath: text("page_path").notNull().default("/"),
  title: text("title").notNull(),
  description: text("description").notNull(),
  reporterUserId: text("reporter_user_id"),
  reporterGamertag: text("reporter_gamertag").notNull().default(""),
  reporterDiscord: text("reporter_discord").notNull().default(""),
  reporterEmail: text("reporter_email").notNull().default(""),
  status: text("status").notNull().default("OPEN"), // 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'DISMISSED'
  adminNote: text("admin_note").notNull().default(""),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const inviteTokens = pgTable("invite_tokens", {
  code: text("code").primaryKey(),
  note: text("note").notNull().default(""),
  maxUses: integer("max_uses").notNull().default(1),
  usedCount: integer("used_count").notNull().default(0),
  createdBy: text("created_by").notNull().default("OPERATOR"),
  usedByGamertags: jsonb("used_by_gamertags").$type<string[]>().notNull().default([]),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  lastUsedAt: timestamp("last_used_at"),
});
