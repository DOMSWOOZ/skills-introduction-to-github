import { getDb, hasPostgresConfigured } from "../src/db";
import { atlasPins, archiveMemories, marketItems, realmSettings } from "../src/db/schema";
import {
  SEED_ATLAS_PINS,
  SEED_ARCHIVE_MEMORIES,
  SEED_MARKET_ITEMS,
} from "../src/lib/seed-data";

async function main() {
  if (!hasPostgresConfigured()) {
    console.error("DATABASE_URL is missing. Set DATABASE_URL in .env.local before running db:seed.");
    process.exit(1);
  }
  const db = getDb();

  await db
    .insert(realmSettings)
    .values({
      key: "invite_code",
      value: (process.env.REALM_INVITE_CODE || "CHIBI2026").trim().toUpperCase(),
    })
    .onConflictDoNothing();

  for (const pin of SEED_ATLAS_PINS) {
    await db
      .insert(atlasPins)
      .values({
        ...pin,
        createdByUserId: null,
      })
      .onConflictDoNothing();
  }

  for (const mem of SEED_ARCHIVE_MEMORIES) {
    await db
      .insert(archiveMemories)
      .values({
        ...mem,
        createdByUserId: null,
      })
      .onConflictDoNothing();
  }

  for (const item of SEED_MARKET_ITEMS) {
    await db.insert(marketItems).values(item).onConflictDoNothing();
  }

  console.log("Seeded CHiBi~ZONE v2 Neon Postgres database cleanly.");
  process.exit(0);
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
