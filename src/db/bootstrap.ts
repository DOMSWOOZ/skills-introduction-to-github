import { eq } from "drizzle-orm";
import type { NeonDatabase } from "drizzle-orm/neon-serverless";
import { getDb, getPool, hasPostgresConfigured } from "./index";
import * as schema from "./schema";
import {
  SEED_ATLAS_PINS,
  SEED_ARCHIVE_MEMORIES,
  SEED_MARKET_ITEMS,
} from "@/lib/seed-data";

const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS "user" (
    "id" text PRIMARY KEY NOT NULL,
    "name" text NOT NULL,
    "email" text NOT NULL UNIQUE,
    "email_verified" boolean DEFAULT false NOT NULL,
    "image" text,
    "created_at" timestamp DEFAULT now() NOT NULL,
    "updated_at" timestamp DEFAULT now() NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS "session" (
    "id" text PRIMARY KEY NOT NULL,
    "expires_at" timestamp NOT NULL,
    "token" text NOT NULL UNIQUE,
    "created_at" timestamp DEFAULT now() NOT NULL,
    "updated_at" timestamp DEFAULT now() NOT NULL,
    "ip_address" text,
    "user_agent" text,
    "user_id" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS "account" (
    "id" text PRIMARY KEY NOT NULL,
    "account_id" text NOT NULL,
    "provider_id" text NOT NULL,
    "user_id" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
    "access_token" text,
    "refresh_token" text,
    "id_token" text,
    "access_token_expires_at" timestamp,
    "refresh_token_expires_at" timestamp,
    "scope" text,
    "password" text,
    "created_at" timestamp DEFAULT now() NOT NULL,
    "updated_at" timestamp DEFAULT now() NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS "verification" (
    "id" text PRIMARY KEY NOT NULL,
    "identifier" text NOT NULL,
    "value" text NOT NULL,
    "expires_at" timestamp NOT NULL,
    "created_at" timestamp DEFAULT now(),
    "updated_at" timestamp DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS "realm_profiles" (
    "user_id" text PRIMARY KEY NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
    "discord_id" text,
    "discord_username" text DEFAULT '' NOT NULL,
    "gamertag" text DEFAULT '' NOT NULL,
    "avatar_url" text,
    "role" text DEFAULT 'MEMBER' NOT NULL,
    "invite_verified" boolean DEFAULT false NOT NULL,
    "account_status" text DEFAULT 'ACTIVE' NOT NULL,
    "frozen_reason" text DEFAULT '' NOT NULL,
    "last_ip_hash" text DEFAULT '' NOT NULL,
    "last_device_hash" text DEFAULT '' NOT NULL,
    "invite_code_used" text DEFAULT '' NOT NULL,
    "supporter_status" text DEFAULT 'INACTIVE' NOT NULL,
    "supporter_tier" text DEFAULT '' NOT NULL,
    "patreon_member_id" text,
    "supporter_since" timestamp,
    "emerald_balance" integer DEFAULT 0 NOT NULL,
    "space_coins" integer DEFAULT 0 NOT NULL,
    "spin_tokens" integer DEFAULT 0 NOT NULL,
    "streak_days" integer DEFAULT 0 NOT NULL,
    "total_check_ins" integer DEFAULT 0 NOT NULL,
    "last_check_in_date" text,
    "last_atlas_bonus_date" text,
    "last_archive_bonus_date" text,
    "total_spins" integer DEFAULT 0 NOT NULL,
    "all_time_net_em" integer DEFAULT 0 NOT NULL,
    "best_payout_em" integer DEFAULT 0 NOT NULL,
    "nonce" integer DEFAULT 0 NOT NULL,
    "created_at" timestamp DEFAULT now() NOT NULL,
    "updated_at" timestamp DEFAULT now() NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS "atlas_pins" (
    "id" text PRIMARY KEY NOT NULL,
    "title" text NOT NULL,
    "category" text DEFAULT 'BASE' NOT NULL,
    "dimension" text DEFAULT 'OVERWORLD' NOT NULL,
    "x" integer NOT NULL,
    "y" integer DEFAULT 64 NOT NULL,
    "z" integer NOT NULL,
    "notes" text DEFAULT '' NOT NULL,
    "owner_gamertag" text NOT NULL,
    "created_by_user_id" text,
    "created_at" timestamp DEFAULT now() NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS "archive_memories" (
    "id" text PRIMARY KEY NOT NULL,
    "title" text NOT NULL,
    "caption" text DEFAULT '' NOT NULL,
    "album" text DEFAULT 'REALM' NOT NULL,
    "image_url" text NOT NULL,
    "x" integer,
    "y" integer,
    "z" integer,
    "author_gamertag" text NOT NULL,
    "created_by_user_id" text,
    "created_at" timestamp DEFAULT now() NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS "spin_ledger" (
    "id" text PRIMARY KEY NOT NULL,
    "user_id" text NOT NULL,
    "gamertag" text NOT NULL,
    "mode" text NOT NULL,
    "wager_cost" integer DEFAULT 0 NOT NULL,
    "payout_em" integer DEFAULT 0 NOT NULL,
    "payout_coins" integer DEFAULT 0 NOT NULL,
    "tier" text NOT NULL,
    "match_type" text NOT NULL,
    "reels" jsonb NOT NULL,
    "matched_indices" jsonb NOT NULL,
    "client_seed" text NOT NULL,
    "nonce" integer NOT NULL,
    "proof_hash" text NOT NULL,
    "created_at" timestamp DEFAULT now() NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS "market_items" (
    "id" text PRIMARY KEY NOT NULL,
    "title" text NOT NULL,
    "description" text DEFAULT '' NOT NULL,
    "item_type" text DEFAULT 'PHYSICAL' NOT NULL,
    "tier" integer DEFAULT 1 NOT NULL,
    "image_url" text DEFAULT '/assets/chest.png' NOT NULL,
    "gallery_images" jsonb DEFAULT '[]'::jsonb NOT NULL,
    "price_em" integer NOT NULL,
    "stock" integer DEFAULT 1 NOT NULL,
    "variants" jsonb DEFAULT '[]'::jsonb NOT NULL,
    "active" boolean DEFAULT true NOT NULL,
    "created_at" timestamp DEFAULT now() NOT NULL,
    "updated_at" timestamp DEFAULT now() NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS "market_orders" (
    "id" text PRIMARY KEY NOT NULL,
    "item_id" text NOT NULL,
    "item_title" text NOT NULL,
    "item_type" text DEFAULT 'PHYSICAL' NOT NULL,
    "tier" integer DEFAULT 1 NOT NULL,
    "user_id" text NOT NULL,
    "gamertag" text NOT NULL,
    "discord_handle" text NOT NULL,
    "price_em" integer NOT NULL,
    "variant" text DEFAULT '' NOT NULL,
    "delivery_method" text DEFAULT 'SHIP' NOT NULL,
    "delivery_notes" text DEFAULT '' NOT NULL,
    "status" text DEFAULT 'PENDING' NOT NULL,
    "tracking_note" text DEFAULT '' NOT NULL,
    "created_at" timestamp DEFAULT now() NOT NULL,
    "updated_at" timestamp DEFAULT now() NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS "realm_settings" (
    "key" text PRIMARY KEY NOT NULL,
    "value" text NOT NULL,
    "updated_at" timestamp DEFAULT now() NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS "bug_reports" (
    "id" text PRIMARY KEY NOT NULL,
    "category" text DEFAULT 'BUG' NOT NULL,
    "severity" text DEFAULT 'NORMAL' NOT NULL,
    "page_path" text DEFAULT '/' NOT NULL,
    "title" text NOT NULL,
    "description" text NOT NULL,
    "reporter_user_id" text,
    "reporter_gamertag" text DEFAULT '' NOT NULL,
    "reporter_discord" text DEFAULT '' NOT NULL,
    "reporter_email" text DEFAULT '' NOT NULL,
    "status" text DEFAULT 'OPEN' NOT NULL,
    "admin_note" text DEFAULT '' NOT NULL,
    "created_at" timestamp DEFAULT now() NOT NULL,
    "updated_at" timestamp DEFAULT now() NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS "invite_tokens" (
    "code" text PRIMARY KEY NOT NULL,
    "note" text DEFAULT '' NOT NULL,
    "max_uses" integer DEFAULT 1 NOT NULL,
    "used_count" integer DEFAULT 0 NOT NULL,
    "created_by" text DEFAULT 'OPERATOR' NOT NULL,
    "used_by_gamertags" jsonb DEFAULT '[]'::jsonb NOT NULL,
    "active" boolean DEFAULT true NOT NULL,
    "created_at" timestamp DEFAULT now() NOT NULL,
    "last_used_at" timestamp
  )`,
];

let _readyPromise: Promise<void> | null = null;

async function runBootstrap(): Promise<void> {
  if (!hasPostgresConfigured()) return;
  const pool = getPool();
  for (const stmt of SCHEMA_STATEMENTS) {
    await pool.query(stmt);
  }

  // Safe idempotent column migrations for existing live Neon Postgres databases
  await pool.query(`ALTER TABLE "realm_profiles" ADD COLUMN IF NOT EXISTS "total_check_ins" integer DEFAULT 0 NOT NULL`);
  await pool.query(`ALTER TABLE "realm_profiles" ADD COLUMN IF NOT EXISTS "supporter_status" text DEFAULT 'INACTIVE' NOT NULL`);
  await pool.query(`ALTER TABLE "realm_profiles" ADD COLUMN IF NOT EXISTS "supporter_tier" text DEFAULT '' NOT NULL`);
  await pool.query(`ALTER TABLE "realm_profiles" ADD COLUMN IF NOT EXISTS "patreon_member_id" text`);
  await pool.query(`ALTER TABLE "realm_profiles" ADD COLUMN IF NOT EXISTS "supporter_since" timestamp`);
  await pool.query(`ALTER TABLE "realm_profiles" ADD COLUMN IF NOT EXISTS "account_status" text DEFAULT 'ACTIVE' NOT NULL`);
  await pool.query(`ALTER TABLE "realm_profiles" ADD COLUMN IF NOT EXISTS "frozen_reason" text DEFAULT '' NOT NULL`);
  await pool.query(`ALTER TABLE "realm_profiles" ADD COLUMN IF NOT EXISTS "last_ip_hash" text DEFAULT '' NOT NULL`);
  await pool.query(`ALTER TABLE "realm_profiles" ADD COLUMN IF NOT EXISTS "last_device_hash" text DEFAULT '' NOT NULL`);
  await pool.query(`ALTER TABLE "realm_profiles" ADD COLUMN IF NOT EXISTS "invite_code_used" text DEFAULT '' NOT NULL`);
  await pool.query(`ALTER TABLE "realm_profiles" ADD COLUMN IF NOT EXISTS "skin_url" text DEFAULT '' NOT NULL`);
  await pool.query(`ALTER TABLE "realm_profiles" ADD COLUMN IF NOT EXISTS "saved_skins" jsonb DEFAULT '[]'::jsonb NOT NULL`);
  await pool.query(`ALTER TABLE "market_items" ADD COLUMN IF NOT EXISTS "tier" integer DEFAULT 1 NOT NULL`);
  await pool.query(`ALTER TABLE "market_items" ADD COLUMN IF NOT EXISTS "gallery_images" jsonb DEFAULT '[]'::jsonb NOT NULL`);
  await pool.query(`ALTER TABLE "market_orders" ADD COLUMN IF NOT EXISTS "tier" integer DEFAULT 1 NOT NULL`);

  const db = getDb();
  const [seededFlag] = await db
    .select()
    .from(schema.realmSettings)
    .where(eq(schema.realmSettings.key, "bootstrap_seeded"))
    .limit(1);

  if (!seededFlag) {
    const defaultInvite = (process.env.REALM_INVITE_CODE || "CHIBI2026").trim().toUpperCase();
    await db
      .insert(schema.realmSettings)
      .values({ key: "invite_code", value: defaultInvite })
      .onConflictDoNothing();

    for (const pin of SEED_ATLAS_PINS) {
      await db
        .insert(schema.atlasPins)
        .values({
          id: pin.id,
          title: pin.title,
          category: pin.category,
          dimension: pin.dimension,
          x: pin.x,
          y: pin.y,
          z: pin.z,
          notes: pin.notes,
          ownerGamertag: pin.ownerGamertag,
          createdByUserId: null,
        })
        .onConflictDoNothing();
    }

    for (const mem of SEED_ARCHIVE_MEMORIES) {
      await db
        .insert(schema.archiveMemories)
        .values({
          id: mem.id,
          title: mem.title,
          caption: mem.caption,
          album: mem.album,
          imageUrl: mem.imageUrl,
          x: mem.x,
          y: mem.y,
          z: mem.z,
          authorGamertag: mem.authorGamertag,
          createdByUserId: null,
        })
        .onConflictDoNothing();
    }

    for (const item of SEED_MARKET_ITEMS) {
      await db
        .insert(schema.marketItems)
        .values({
          id: item.id,
          title: item.title,
          description: item.description,
          itemType: item.itemType,
          tier: item.tier,
          imageUrl: item.imageUrl,
          galleryImages: item.galleryImages,
          priceEm: item.priceEm,
          stock: item.stock,
          variants: item.variants,
          active: item.active,
        })
        .onConflictDoNothing();
    }

    await db
      .insert(schema.realmSettings)
      .values({ key: "bootstrap_seeded", value: "1" })
      .onConflictDoNothing();
  }

  // One-time upgrade for live databases provisioned before the 4-Tier Marketplace ladder
  const [tierMigrated] = await db
    .select()
    .from(schema.realmSettings)
    .where(eq(schema.realmSettings.key, "tiers_v2_migrated"))
    .limit(1);

  if (!tierMigrated) {
    await pool.query(
      `UPDATE "realm_profiles" SET "total_check_ins" = GREATEST("total_check_ins", "streak_days")`
    );
    await pool.query(`UPDATE "market_items" SET "tier" = 2 WHERE "id" = 'item-xbox-gift-card'`);
    await pool.query(`UPDATE "market_items" SET "tier" = 3 WHERE "id" = 'item-swooz-heavy-tee'`);
    const tierOneStarter = SEED_MARKET_ITEMS.find((i) => i.id === "item-sticker-pack");
    if (tierOneStarter) {
      await db
        .insert(schema.marketItems)
        .values({
          id: tierOneStarter.id,
          title: tierOneStarter.title,
          description: tierOneStarter.description,
          itemType: tierOneStarter.itemType,
          tier: tierOneStarter.tier,
          imageUrl: tierOneStarter.imageUrl,
          galleryImages: tierOneStarter.galleryImages,
          priceEm: tierOneStarter.priceEm,
          stock: tierOneStarter.stock,
          variants: tierOneStarter.variants,
          active: tierOneStarter.active,
        })
        .onConflictDoNothing();
    }
    await db
      .insert(schema.realmSettings)
      .values({ key: "tiers_v2_migrated", value: "1" })
      .onConflictDoNothing();
  }

  // One-time upgrade: grant automatic COMP supporter status to Realm Operators
  const [supporterMigrated] = await db
    .select()
    .from(schema.realmSettings)
    .where(eq(schema.realmSettings.key, "supporter_v1_migrated"))
    .limit(1);

  if (!supporterMigrated) {
    await pool.query(
      `UPDATE "realm_profiles" SET "supporter_status" = 'COMP', "supporter_tier" = 'Operator', "supporter_since" = COALESCE("supporter_since", now()) WHERE "role" = 'OPERATOR' AND "supporter_status" = 'INACTIVE'`
    );
    await db
      .insert(schema.realmSettings)
      .values({ key: "supporter_v1_migrated", value: "1" })
      .onConflictDoNothing();
  }

  // One-time addition: Minecraft Official Magazine + Glitter Gold Axe real-world drop
  const [magAdded] = await db
    .select()
    .from(schema.realmSettings)
    .where(eq(schema.realmSettings.key, "magazine_drop_v1_added"))
    .limit(1);

  if (!magAdded) {
    const magItem = SEED_MARKET_ITEMS.find((i) => i.id === "item-minecraft-magazine");
    if (magItem) {
      await db
        .insert(schema.marketItems)
        .values({
          id: magItem.id,
          title: magItem.title,
          description: magItem.description,
          itemType: magItem.itemType,
          tier: magItem.tier,
          imageUrl: magItem.imageUrl,
          galleryImages: magItem.galleryImages,
          priceEm: magItem.priceEm,
          stock: magItem.stock,
          variants: magItem.variants,
          active: magItem.active,
        })
        .onConflictDoNothing();
    }
    await db
      .insert(schema.realmSettings)
      .values({ key: "magazine_drop_v1_added", value: "1" })
      .onConflictDoNothing();
  }

  // One-time cleanup: remove placeholder SWOOZ apparel drop per Operator request
  const [swoozRemoved] = await db
    .select()
    .from(schema.realmSettings)
    .where(eq(schema.realmSettings.key, "swooz_apparel_cleanup_v1"))
    .limit(1);

  if (!swoozRemoved) {
    await pool.query(`DELETE FROM "market_items" WHERE "id" = 'item-swooz-heavy-tee'`);
    await db
      .insert(schema.realmSettings)
      .values({ key: "swooz_apparel_cleanup_v1", value: "1" })
      .onConflictDoNothing();
  }

  // One-time upgrade: move Tool/Weapon Magazine collector bundle to Tier IV (Legendary)
  const [magTier4] = await db
    .select()
    .from(schema.realmSettings)
    .where(eq(schema.realmSettings.key, "magazine_tier4_v1"))
    .limit(1);

  if (!magTier4) {
    await pool.query(
      `UPDATE "market_items" SET "tier" = 4, "price_em" = 5500, "description" = 'Tier IV collector bundle: factory-sealed Minecraft Official Magazine (Deep Dark / Warden issue with posters) + Glitter Gold Pixel Axe weapon accessory.' WHERE "id" = 'item-minecraft-magazine'`
    );
    await db
      .insert(schema.realmSettings)
      .values({ key: "magazine_tier4_v1", value: "1" })
      .onConflictDoNothing();
  }

  // One-time upgrade: attach back cover postcards + interior spread gallery to Tier IV Magazine listing
  const [magGallery] = await db
    .select()
    .from(schema.realmSettings)
    .where(eq(schema.realmSettings.key, "magazine_gallery_v1"))
    .limit(1);

  if (!magGallery) {
    const galleryJson = JSON.stringify([
      "/assets/market-minecraft-magazine.jpg",
      "/assets/market-minecraft-magazine-back.jpg",
      "/assets/market-minecraft-magazine-inside.jpg",
    ]);
    await pool.query(
      `UPDATE "market_items" SET "gallery_images" = $1::jsonb, "description" = 'Tier IV collector bundle: factory-sealed Minecraft Official Magazine (with posters, Lexicon & 2 Fun Postcards) + Glitter Gold Pixel Axe weapon accessory.' WHERE "id" = 'item-minecraft-magazine'`,
      [galleryJson]
    );
    await db
      .insert(schema.realmSettings)
      .values({ key: "magazine_gallery_v1", value: "1" })
      .onConflictDoNothing();
  }

  // One-time upgrade: add 9" Mattel Creeper Plush (Tier III) + calibrate prices to 1,000 EM = $1 USD
  const [econCalibrated] = await db
    .select()
    .from(schema.realmSettings)
    .where(eq(schema.realmSettings.key, "economy_rebalance_and_creeper_v1"))
    .limit(1);

  if (!econCalibrated) {
    const creeperItem = SEED_MARKET_ITEMS.find((i) => i.id === "item-creeper-plush-9in");
    if (creeperItem) {
      await db
        .insert(schema.marketItems)
        .values({
          id: creeperItem.id,
          title: creeperItem.title,
          description: creeperItem.description,
          itemType: creeperItem.itemType,
          tier: creeperItem.tier,
          imageUrl: creeperItem.imageUrl,
          galleryImages: creeperItem.galleryImages,
          priceEm: creeperItem.priceEm,
          stock: creeperItem.stock,
          variants: creeperItem.variants,
          active: creeperItem.active,
        })
        .onConflictDoNothing();
    }
    await pool.query(
      `UPDATE "market_items" SET "price_em" = 3000, "description" = 'Starter Tier I real-world drop (~$3 value) — replace or edit price, tier, stock, and photos anytime in /admin.' WHERE "id" = 'item-sticker-pack'`
    );
    await pool.query(
      `UPDATE "market_items" SET "price_em" = 10000, "description" = 'Tier II real $10 digital code delivered via Discord DM once your redemption is marked Fulfilled in /admin.' WHERE "id" = 'item-xbox-gift-card'`
    );
    await pool.query(
      `UPDATE "market_items" SET "tier" = 4, "price_em" = 25000, "description" = 'Tier IV collector bundle (~$25 import value): factory-sealed Minecraft Official Magazine (with posters, Lexicon & 2 Fun Postcards) + Glitter Gold Pixel Axe weapon accessory.' WHERE "id" = 'item-minecraft-magazine'`
    );
    await db
      .insert(schema.realmSettings)
      .values({ key: "economy_rebalance_and_creeper_v1", value: "1" })
      .onConflictDoNothing();
  }

  // One-time upgrade: calibrate tiers & Emerald prices to true landed USD costs (incl. UK import shipping)
  const [landedV2] = await db
    .select()
    .from(schema.realmSettings)
    .where(eq(schema.realmSettings.key, "economy_landed_pricing_v2"))
    .limit(1);

  if (!landedV2) {
    await pool.query(
      `UPDATE "market_items" SET "tier" = 2, "price_em" = 16000, "description" = 'Tier II official collectible (~$16 shipped): Brand new with tags (NWT) 9" Minecraft Green Creeper plush by Mattel / Mojang.' WHERE "id" = 'item-creeper-plush-9in'`
    );
    await pool.query(
      `UPDATE "market_items" SET "tier" = 4, "price_em" = 35000, "title" = 'Minecraft Official Magazine Issue 15 + Glitter Gold Axe', "description" = 'Tier IV UK-import collector bundle (~$35 landed): factory-sealed Minecraft Official Magazine Issue 15 (posters, Lexicon & 2 Fun Postcards) + Glitter Gold Pixel Axe weapon accessory.' WHERE "id" = 'item-minecraft-magazine'`
    );
    await db
      .insert(schema.realmSettings)
      .values({ key: "economy_landed_pricing_v2", value: "1" })
      .onConflictDoNothing();
  }

  // One-time addition: Tier III Complete Handbook Box Set + Tier IV Numskull Storage Chair
  const [newDrops] = await db
    .select()
    .from(schema.realmSettings)
    .where(eq(schema.realmSettings.key, "handbook_and_chair_drops_v1"))
    .limit(1);

  if (!newDrops) {
    for (const targetId of ["item-handbook-box-set", "item-storage-chair"]) {
      const drop = SEED_MARKET_ITEMS.find((i) => i.id === targetId);
      if (drop) {
        await db
          .insert(schema.marketItems)
          .values({
            id: drop.id,
            title: drop.title,
            description: drop.description,
            itemType: drop.itemType,
            tier: drop.tier,
            imageUrl: drop.imageUrl,
            galleryImages: drop.galleryImages,
            priceEm: drop.priceEm,
            stock: drop.stock,
            variants: drop.variants,
            active: drop.active,
          })
          .onConflictDoNothing();
      }
    }
    await db
      .insert(schema.realmSettings)
      .values({ key: "handbook_and_chair_drops_v1", value: "1" })
      .onConflictDoNothing();
  }

  // One-time addition: Tier III Official Mobspotter's Collection Gift Box (stock: 1)
  const [mobspotterAdded] = await db
    .select()
    .from(schema.realmSettings)
    .where(eq(schema.realmSettings.key, "mobspotter_box_drop_v1"))
    .limit(1);

  if (!mobspotterAdded) {
    const drop = SEED_MARKET_ITEMS.find((i) => i.id === "item-mobspotter-box");
    if (drop) {
      await db
        .insert(schema.marketItems)
        .values({
          id: drop.id,
          title: drop.title,
          description: drop.description,
          itemType: drop.itemType,
          tier: drop.tier,
          imageUrl: drop.imageUrl,
          galleryImages: drop.galleryImages,
          priceEm: drop.priceEm,
          stock: drop.stock,
          variants: drop.variants,
          active: drop.active,
        })
        .onConflictDoNothing();
    }
    await db
      .insert(schema.realmSettings)
      .values({ key: "mobspotter_box_drop_v1", value: "1" })
      .onConflictDoNothing();
  }

  // One-time cleanup: remove low-res 6th thumbnail from Storage Chair gallery
  const [chairCleaned] = await db
    .select()
    .from(schema.realmSettings)
    .where(eq(schema.realmSettings.key, "storage_chair_remove_thumb6_v1"))
    .limit(1);

  if (!chairCleaned) {
    const cleanGallery = JSON.stringify([
      "/assets/market-storage-chair-1.png",
      "/assets/market-storage-chair-2.png",
      "/assets/market-storage-chair-3.jpg",
      "/assets/market-storage-chair-4.jpg",
      "/assets/market-storage-chair-5.jpg",
      "/assets/market-storage-chair-7.jpg",
    ]);
    await pool.query(
      `UPDATE "market_items" SET "gallery_images" = $1::jsonb WHERE "id" = 'item-storage-chair'`,
      [cleanGallery]
    );
    await db
      .insert(schema.realmSettings)
      .values({ key: "storage_chair_remove_thumb6_v1", value: "1" })
      .onConflictDoNothing();
  }

  // One-time lore update: rename CITADEL & Y=96 SUMMIT to SWOOZ-MAHAL in existing live DB rows
  const [swoozMahalRenamed] = await db
    .select()
    .from(schema.realmSettings)
    .where(eq(schema.realmSettings.key, "swooz_mahal_region_rename_v1"))
    .limit(1);

  if (!swoozMahalRenamed) {
    await pool.query(
      `UPDATE "archive_memories" SET "album" = 'SWOOZ-MAHAL' WHERE UPPER(TRIM("album")) IN ('CITADEL', 'Y=96 SUMMIT')`
    );
    await pool.query(
      `UPDATE "archive_memories" SET "caption" = 'The landmark lava flow that inspired the SWOOZ-MAHAL site, paired with the oxidized copper door entrance and overhanging tree terrace.' WHERE "id" = 'mem-night-lava'`
    );
    await pool.query(
      `UPDATE "archive_memories" SET "caption" = 'Carved directly into the twin mountain spires of SWOOZ-MAHAL overlooking the turquoise river lagoon and natural lava cascade.' WHERE "id" = 'mem-rose-window'`
    );
    await pool.query(
      `UPDATE "archive_memories" SET "caption" = 'Looking down from the SWOOZ-MAHAL rooftop landing across the crop peninsula toward the lit village settlement.' WHERE "id" = 'mem-summit-night'`
    );
    await pool.query(
      `UPDATE "archive_memories" SET "caption" = 'Flush gallery wall installation inside SWOOZ-MAHAL overlooking the 4x4 glass skylight and Deepslate rooftop terrace.' WHERE "id" = 'mem-vault-art'`
    );
    await pool.query(
      `UPDATE "atlas_pins" SET "title" = 'SWOOZ-MAHAL (Main Base)', "notes" = '4-story excavated cliffside SWOOZ-MAHAL, glass water-level entrance, cathedral circular window, and rooftop terrace.' WHERE "id" = 'pin-lakeside-fortress'`
    );
    await pool.query(
      `UPDATE "atlas_pins" SET "title" = 'SWOOZ-MAHAL Rooftop Overlook & Elevator Top', "notes" = 'Top landing of the SWOOZ-MAHAL glass water elevator overlooking the torch-lit highway to the horizon village.' WHERE "id" = 'pin-summit-overlook'`
    );
    await db
      .insert(schema.realmSettings)
      .values({ key: "swooz_mahal_region_rename_v1", value: "1" })
      .onConflictDoNothing();
  }

  // One-time addition: Tier I $5 Starbucks Digital eGift Card + 500 EM In-Game Survival Care Package
  const [starbucksDropsAdded] = await db
    .select()
    .from(schema.realmSettings)
    .where(eq(schema.realmSettings.key, "starbucks_and_care_package_v1"))
    .limit(1);

  if (!starbucksDropsAdded) {
    const newIds = ["item-starbucks-5-egift", "item-realm-care-package"];
    for (const itemId of newIds) {
      const drop = SEED_MARKET_ITEMS.find((i) => i.id === itemId);
      if (drop) {
        await db
          .insert(schema.marketItems)
          .values({
            id: drop.id,
            title: drop.title,
            description: drop.description,
            itemType: drop.itemType,
            tier: drop.tier,
            imageUrl: drop.imageUrl,
            galleryImages: drop.galleryImages,
            priceEm: drop.priceEm,
            stock: drop.stock,
            variants: drop.variants,
            active: drop.active,
          })
          .onConflictDoNothing();
      }
    }
    await db
      .insert(schema.realmSettings)
      .values({ key: "starbucks_and_care_package_v1", value: "1" })
      .onConflictDoNothing();
  }

  // One-time addition: Tier II $10 Waymo Ride Digital Gift Card
  const [waymoDropAdded] = await db
    .select()
    .from(schema.realmSettings)
    .where(eq(schema.realmSettings.key, "waymo_10_egift_drop_v1"))
    .limit(1);

  if (!waymoDropAdded) {
    const drop = SEED_MARKET_ITEMS.find((i) => i.id === "item-waymo-10-egift");
    if (drop) {
      await db
        .insert(schema.marketItems)
        .values({
          id: drop.id,
          title: drop.title,
          description: drop.description,
          itemType: drop.itemType,
          tier: drop.tier,
          imageUrl: drop.imageUrl,
          galleryImages: drop.galleryImages,
          priceEm: drop.priceEm,
          stock: drop.stock,
          variants: drop.variants,
          active: drop.active,
        })
        .onConflictDoNothing();
    }
    await db
      .insert(schema.realmSettings)
      .values({ key: "waymo_10_egift_drop_v1", value: "1" })
      .onConflictDoNothing();
  }

  // One-time addition: Staged Uber, Uber Eats & DoorDash Digital eGift Cards (default hidden — toggle on in /admin)
  const [deliveryDropsAdded] = await db
    .select()
    .from(schema.realmSettings)
    .where(eq(schema.realmSettings.key, "uber_ubereats_doordash_egifts_v1"))
    .limit(1);

  if (!deliveryDropsAdded) {
    const newIds = ["item-uber-egift", "item-ubereats-egift", "item-doordash-egift"];
    for (const itemId of newIds) {
      const drop = SEED_MARKET_ITEMS.find((i) => i.id === itemId);
      if (drop) {
        await db
          .insert(schema.marketItems)
          .values({
            id: drop.id,
            title: drop.title,
            description: drop.description,
            itemType: drop.itemType,
            tier: drop.tier,
            imageUrl: drop.imageUrl,
            galleryImages: drop.galleryImages,
            priceEm: drop.priceEm,
            stock: drop.stock,
            variants: drop.variants,
            active: drop.active,
          })
          .onConflictDoNothing();
      }
    }
    await db
      .insert(schema.realmSettings)
      .values({ key: "uber_ubereats_doordash_egifts_v1", value: "1" })
      .onConflictDoNothing();
  }

  // One-time addition: Tier I 1-Month Patreon Realm Supporter Pass (5,000 EM · Open to Free Accounts)
  const [patreonFreeAdded] = await db
    .select()
    .from(schema.realmSettings)
    .where(eq(schema.realmSettings.key, "patreon_1mo_free_promo_v1"))
    .limit(1);

  if (!patreonFreeAdded) {
    const drop = SEED_MARKET_ITEMS.find((i) => i.id === "item-patreon-1mo-free");
    if (drop) {
      await db
        .insert(schema.marketItems)
        .values({
          id: drop.id,
          title: drop.title,
          description: drop.description,
          itemType: drop.itemType,
          tier: drop.tier,
          imageUrl: drop.imageUrl,
          galleryImages: drop.galleryImages,
          priceEm: drop.priceEm,
          stock: drop.stock,
          variants: drop.variants,
          active: drop.active,
        })
        .onConflictDoNothing();
    }
    await db
      .insert(schema.realmSettings)
      .values({ key: "patreon_1mo_free_promo_v1", value: "1" })
      .onConflictDoNothing();
  }

  // One-time cap: set 1-Month Patreon Free Claim promo to 3 spots
  const [patreonStock3] = await db
    .select()
    .from(schema.realmSettings)
    .where(eq(schema.realmSettings.key, "patreon_1mo_stock_3_v1"))
    .limit(1);

  if (!patreonStock3) {
    await pool.query(
      `UPDATE "market_items" SET "stock" = 3, "description" = 'PROMO · OPEN TO FREE ACCOUNTS (3 SPOTS)! Trade 5,000 Emeralds ($5 value) for 1 full month of CHiBi ZONE Patreon Realm Supporter access — unlocking ALL real-world Marketplace prize redemptions (Starbucks, Waymo, plushies, books & collector gear) for 30 days. Fulfilled via Discord DM / COMP Supporter pass in /admin.', "updated_at" = now() WHERE "id" = 'item-patreon-1mo-free'`
    );
    await db
      .insert(schema.realmSettings)
      .values({ key: "patreon_1mo_stock_3_v1", value: "1" })
      .onConflictDoNothing();
  }
}

export async function ensurePostgresReady(): Promise<void> {
  if (!hasPostgresConfigured()) return;
  if (!_readyPromise) {
    _readyPromise = runBootstrap().catch((err) => {
      _readyPromise = null;
      throw err;
    });
  }
  await _readyPromise;
}

export async function getReadyDb(): Promise<NeonDatabase<typeof schema>> {
  await ensurePostgresReady();
  return getDb();
}
