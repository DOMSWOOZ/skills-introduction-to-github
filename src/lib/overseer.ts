import crypto from "node:crypto";
import { hasPostgresConfigured } from "@/db";
import {
  createBugReport,
  getLastOverseerAuditJson,
  getSupporterConfig,
  listAllOrders,
  listArchiveMemories,
  listAtlasPins,
  listBugReports,
  listMarketItems,
  listAllMembers,
  saveLastOverseerAuditJson,
} from "./data-store";
import { MARKETPLACE_TIERS } from "./marketplace-tiers";
import { DAILY_STREAK_REWARDS, SLOT_LOOT_TABLE } from "./slot-engine";

export type AuditStatus = "PASS" | "WARN" | "FAIL";

export interface OverseerCheckResult {
  id: string;
  group: "INFRA" | "PAGES" | "MARKET" | "ECONOMY" | "PATREON" | "SUPPORT";
  label: string;
  status: AuditStatus;
  detail: string;
  latencyMs?: number;
  autoFixHint?: string;
}

export interface OverseerAuditReport {
  id: string;
  ranAt: string;
  trigger: "CRON" | "MANUAL" | "AGENT";
  baseUrl: string;
  overallStatus: AuditStatus;
  durationMs: number;
  passCount: number;
  warnCount: number;
  failCount: number;
  autoFiledBugs: string[];
  checks: OverseerCheckResult[];
}

async function timedFetch(
  url: string,
  method: "GET" | "HEAD" = "GET",
  timeoutMs = 7000
): Promise<{ ok: boolean; status: number; latencyMs: number; text?: string; error?: string }> {
  const started = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method,
      cache: "no-store",
      redirect: "follow",
      signal: controller.signal,
    });
    const text = method === "GET" ? await res.text().catch(() => "") : undefined;
    return {
      ok: res.ok,
      status: res.status,
      latencyMs: Date.now() - started,
      text,
    };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      latencyMs: Date.now() - started,
      error: err instanceof Error ? err.message : "Network error",
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function getLastOverseerAudit(): Promise<OverseerAuditReport | null> {
  try {
    const raw = await getLastOverseerAuditJson();
    if (!raw) return null;
    return JSON.parse(raw) as OverseerAuditReport;
  } catch {
    return null;
  }
}

export async function runOverseerAudit(params: {
  baseUrl: string;
  trigger: "CRON" | "MANUAL" | "AGENT";
}): Promise<OverseerAuditReport> {
  const startedAll = Date.now();
  const baseUrl = params.baseUrl.replace(/\/+$/, "");
  const checks: OverseerCheckResult[] = [];

  // 1. Database & Core Tables Connectivity
  const dbStart = Date.now();
  let itemsList: Awaited<ReturnType<typeof listMarketItems>> = [];
  let ordersList: Awaited<ReturnType<typeof listAllOrders>> = [];
  let existingBugs: Awaited<ReturnType<typeof listBugReports>> = [];
  let supporterCfg: Awaited<ReturnType<typeof getSupporterConfig>> | null = null;
  try {
    const [members, pins, memories, items, orders, bugs, supporter] = await Promise.all([
      listAllMembers(),
      listAtlasPins(),
      listArchiveMemories(),
      listMarketItems(true),
      listAllOrders(),
      listBugReports(),
      getSupporterConfig(),
    ]);
    itemsList = items;
    ordersList = orders;
    existingBugs = bugs;
    supporterCfg = supporter;
    const dbLatency = Date.now() - dbStart;
    checks.push({
      id: "db_connectivity",
      group: "INFRA",
      label: "Database & Domain Tables",
      status: dbLatency > 2000 ? "WARN" : "PASS",
      latencyMs: dbLatency,
      detail: `${hasPostgresConfigured() ? "Neon Postgres" : "Local Dev Store"} online (${dbLatency}ms) · ${members.length} crew, ${pins.length} pins, ${memories.length} archive, ${items.length} drops, ${orders.length} orders, ${bugs.length} bugs.`,
    });
  } catch (err) {
    checks.push({
      id: "db_connectivity",
      group: "INFRA",
      label: "Database & Domain Tables",
      status: "FAIL",
      latencyMs: Date.now() - dbStart,
      detail: `Database query failed: ${err instanceof Error ? err.message : "Unknown error"}`,
      autoFixHint: "Check DATABASE_URL env var and Neon Postgres status in Vercel Dashboard.",
    });
  }

  // 2. Production Environment & Auth Integrity
  if (process.env.NODE_ENV === "production" && process.env.CHIBI_ALLOW_LOCAL_DEV_STORE !== "1") {
    const requiredKeys = [
      "DATABASE_URL",
      "BETTER_AUTH_URL",
      "BETTER_AUTH_SECRET",
      "DISCORD_CLIENT_ID",
      "DISCORD_CLIENT_SECRET",
      "PATREON_WEBHOOK_SECRET",
      "BLOB_READ_WRITE_TOKEN",
    ];
    const missing = requiredKeys.filter((k) => !process.env[k]?.trim());
    const authUrl = (process.env.BETTER_AUTH_URL || "").trim();
    const wrongDomain = authUrl && !authUrl.startsWith("https://chibizonerealm.com");
    if (missing.length > 0 || wrongDomain) {
      checks.push({
        id: "env_auth_config",
        group: "INFRA",
        label: "Auth, OAuth & Env Vars",
        status: "FAIL",
        detail: [
          missing.length ? `Missing env vars: ${missing.join(", ")}` : "",
          wrongDomain ? `BETTER_AUTH_URL is "${authUrl}" (expected https://chibizonerealm.com)` : "",
        ]
          .filter(Boolean)
          .join(" · "),
        autoFixHint: "Set missing Vercel Production environment variables and redeploy.",
      });
    } else {
      checks.push({
        id: "env_auth_config",
        group: "INFRA",
        label: "Auth, OAuth & Env Vars",
        status: "PASS",
        detail: "All 7 critical Production secrets present; BETTER_AUTH_URL locked to https://chibizonerealm.com.",
      });
    }
  } else {
    checks.push({
      id: "env_auth_config",
      group: "INFRA",
      label: "Auth, OAuth & Env Vars",
      status: "PASS",
      detail: "Local preview mode active (production secret checks run automatically on Vercel).",
    });
  }

  // 3. Public Pages Sweep
  const publicRoutes = ["/", "/map", "/archive", "/play", "/market", "/about"];
  const pageResults = await Promise.all(
    publicRoutes.map(async (route) => {
      const r = await timedFetch(`${baseUrl}${route}`, "GET");
      return { route, ...r };
    })
  );
  const failedPages = pageResults.filter((r) => !r.ok);
  const avgPageMs = Math.round(
    pageResults.reduce((acc, r) => acc + r.latencyMs, 0) / Math.max(1, pageResults.length)
  );
  const homeResult = pageResults.find((r) => r.route === "/");
  const missingLogo = homeResult?.ok && homeResult.text && !homeResult.text.includes("chibizone-realm-logo");

  if (failedPages.length > 0 || missingLogo) {
    checks.push({
      id: "public_pages_sweep",
      group: "PAGES",
      label: "Core Public Routes (6 Pages)",
      status: "FAIL",
      latencyMs: avgPageMs,
      detail: [
        failedPages.length
          ? `Broken pages: ${failedPages.map((f) => `${f.route} (HTTP ${f.status || f.error})`).join(", ")}`
          : "",
        missingLogo ? "Home page HTML is missing the CHiBi ZONE REALM logo asset." : "",
      ]
        .filter(Boolean)
        .join(" · "),
      autoFixHint: "Inspect Vercel Runtime Logs for the failing route and redeploy if needed.",
    });
  } else {
    checks.push({
      id: "public_pages_sweep",
      group: "PAGES",
      label: "Core Public Routes (6 Pages)",
      status: avgPageMs > 2500 ? "WARN" : "PASS",
      latencyMs: avgPageMs,
      detail: `All 6 pages (/, /map, /archive, /play, /market, /about) returned HTTP 200 (avg ${avgPageMs}ms) with CHiBi ZONE REALM branding.`,
    });
  }

  // 4. Brand & Map Assets Sweep
  const coreAssets = [
    "/assets/chibizone-realm-logo-nav.svg",
    "/assets/chibizone-realm-logo-showcase.png",
    "/assets/favicon.png",
    "/assets/og-chibizone-realm.png",
    "/assets/map/overworld-day.webp",
  ];
  const assetResults = await Promise.all(
    coreAssets.map(async (asset) => {
      const r = await timedFetch(`${baseUrl}${asset}`, "HEAD");
      return { asset, ...r };
    })
  );
  const brokenCoreAssets = assetResults.filter((r) => !r.ok);
  checks.push({
    id: "brand_assets_sweep",
    group: "PAGES",
    label: "Logo, Favicon, OG & Atlas Map Assets",
    status: brokenCoreAssets.length > 0 ? "FAIL" : "PASS",
    detail:
      brokenCoreAssets.length > 0
        ? `Missing/broken core assets: ${brokenCoreAssets.map((a) => `${a.asset} (${a.status || a.error})`).join(", ")}`
        : `All ${coreAssets.length} core visual & Overworld map assets returned HTTP 200.`,
    autoFixHint:
      brokenCoreAssets.length > 0
        ? "Verify files exist in public/assets/ and are committed on main."
        : undefined,
  });

  // 5. Marketplace Catalog & Photo Integrity
  const activeItems = itemsList.filter((i) => i.active);
  const catalogIssues: string[] = [];
  const uniquePhotoUrls = new Set<string>();
  for (const item of activeItems) {
    if (!item.title.trim()) catalogIssues.push(`${item.id} has empty title`);
    if (item.priceEm <= 0) catalogIssues.push(`${item.title} has invalid price (${item.priceEm} EM)`);
    if (item.tier < 1 || item.tier > 4) catalogIssues.push(`${item.title} has invalid tier (${item.tier})`);
    if (item.imageUrl) uniquePhotoUrls.add(item.imageUrl);
    for (const g of item.galleryImages || []) {
      if (g) uniquePhotoUrls.add(g);
    }
  }
  const photoUrlsToCheck = Array.from(uniquePhotoUrls).slice(0, 40);
  const photoChecks = await Promise.all(
    photoUrlsToCheck.map(async (rawUrl) => {
      const target = rawUrl.startsWith("http") ? rawUrl : `${baseUrl}${rawUrl}`;
      const r = await timedFetch(target, "HEAD", 6000);
      return { rawUrl, ...r };
    })
  );
  const brokenPhotos = photoChecks.filter((p) => !p.ok);
  if (brokenPhotos.length > 0 || catalogIssues.length > 0) {
    checks.push({
      id: "market_catalog_integrity",
      group: "MARKET",
      label: "Marketplace Drops & Photo Links",
      status: "FAIL",
      detail: [
        catalogIssues.length ? `Catalog errors: ${catalogIssues.join("; ")}` : "",
        brokenPhotos.length
          ? `Broken drop photos (${brokenPhotos.length}): ${brokenPhotos.slice(0, 4).map((p) => `${p.rawUrl} (${p.status || p.error})`).join(", ")}`
          : "",
      ]
        .filter(Boolean)
        .join(" · "),
      autoFixHint: "Re-upload or remove broken thumbnails inside /admin -> Inventory.",
    });
  } else {
    checks.push({
      id: "market_catalog_integrity",
      group: "MARKET",
      label: "Marketplace Drops & Photo Links",
      status: activeItems.length === 0 ? "WARN" : "PASS",
      detail: `${activeItems.length} active drops validated; all ${photoChecks.length} product & gallery photos returned HTTP 200.`,
    });
  }

  // 6. Slot Probability & Tier Economy Math
  const oddsSum = SLOT_LOOT_TABLE.reduce((acc, row) => acc + row.odds, 0);
  const streakOk =
    DAILY_STREAK_REWARDS.length === 7 &&
    DAILY_STREAK_REWARDS.every((d, idx) => d.day === idx + 1 && d.emeralds > 0 && d.spinTokens > 0);
  const tiersOk =
    MARKETPLACE_TIERS.length === 4 &&
    MARKETPLACE_TIERS[0].minCheckIns === 0 &&
    MARKETPLACE_TIERS[3].minCheckIns === 30;
  const mathOk = Math.abs(oddsSum - 100) < 0.01 && streakOk && tiersOk;
  checks.push({
    id: "slot_economy_math",
    group: "ECONOMY",
    label: "Loot Reel RNG & 4-Tier Economy Math",
    status: mathOk ? "PASS" : "FAIL",
    detail: mathOk
      ? `Loot Reel probabilities sum to exactly ${oddsSum.toFixed(1)}% · 7-day check-in table & 4-tier ladder verified.`
      : `Math invariant failed: oddsSum=${oddsSum}, streakOk=${streakOk}, tiersOk=${tiersOk}`,
    autoFixHint: mathOk ? undefined : "Check SLOT_LOOT_TABLE in src/lib/slot-engine.ts.",
  });

  // 7. Patreon & Contact Config Sanity
  if (supporterCfg) {
    const email = supporterCfg.contactEmail || "";
    const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    const placeholderEmail = email.toLowerCase() === "support@chibizonerealm.com";
    const patreonOk = supporterCfg.patreonUrl.startsWith("https://www.patreon.com/");
    if (!emailValid || !patreonOk) {
      checks.push({
        id: "patreon_contact_config",
        group: "PATREON",
        label: "Patreon & Support Email Config",
        status: "FAIL",
        detail: `Patreon URL="${supporterCfg.patreonUrl || "empty"}" · Contact Email="${email || "empty"}"`,
        autoFixHint: "Update Patreon URL and Support Email inside /admin -> Patreon, Contact & Crew.",
      });
    } else if (placeholderEmail) {
      checks.push({
        id: "patreon_contact_config",
        group: "PATREON",
        label: "Patreon & Support Email Config",
        status: "WARN",
        detail: `Patreon live (${supporterCfg.activePaidCount} paid · $${supporterCfg.fundedUsd}/$${supporterCfg.goalUsd}), but Contact Email is still placeholder support@chibizonerealm.com.`,
      });
    } else {
      checks.push({
        id: "patreon_contact_config",
        group: "PATREON",
        label: "Patreon & Support Email Config",
        status: "PASS",
        detail: `Patreon linked (${supporterCfg.activePaidCount} active · $${supporterCfg.fundedUsd}/$${supporterCfg.goalUsd} goal · $${supporterCfg.tierPriceUsd}/mo) · Contact: ${email}.`,
      });
    }
  }

  // 8. Patron Support & Fulfillment Queue Watch (WARN only — never self-files recursive bug)
  const openUserBugs = existingBugs.filter(
    (b) => (b.status === "OPEN" || b.status === "IN_PROGRESS") && !b.title.startsWith("[OVERSEER]")
  );
  const openOverseerBugs = existingBugs.filter(
    (b) => (b.status === "OPEN" || b.status === "IN_PROGRESS") && b.title.startsWith("[OVERSEER]")
  );
  const pendingOrders = ordersList.filter((o) => o.status === "PENDING");
  const hasBacklog = openUserBugs.length > 0 || pendingOrders.length > 0 || openOverseerBugs.length > 0;
  checks.push({
    id: "patron_backlog_watch",
    group: "SUPPORT",
    label: "Patron Support & Order Queue",
    status: hasBacklog ? "WARN" : "PASS",
    detail: hasBacklog
      ? `${openUserBugs.length} open user bug(s), ${openOverseerBugs.length} open Overseer alert(s), ${pendingOrders.length} pending Marketplace order(s) awaiting Operator review.`
      : "Zero open bug reports and zero pending Marketplace orders.",
  });

  // Auto-file de-duplicated HIGH severity Bug Reports for any FAIL check
  const autoFiledBugs: string[] = [];
  const openBugTitles = new Set(
    existingBugs
      .filter((b) => b.status === "OPEN" || b.status === "IN_PROGRESS")
      .map((b) => b.title.trim().toLowerCase())
  );

  for (const chk of checks) {
    if (chk.status !== "FAIL") continue;
    const alertTitle = `[OVERSEER] ${chk.label}`;
    if (openBugTitles.has(alertTitle.toLowerCase())) continue;
    try {
      const created = await createBugReport({
        category: chk.group === "MARKET" ? "MARKET_ORDER" : "BUG",
        severity: "HIGH",
        pagePath: chk.group === "MARKET" ? "/market" : chk.group === "PAGES" ? "/" : "/admin",
        title: alertTitle,
        description: [
          `Automated Overseer audit (${params.trigger}) detected a failure on ${baseUrl}:`,
          "",
          `Check: ${chk.id} (${chk.group})`,
          `Details: ${chk.detail}`,
          chk.autoFixHint ? `Suggested Fix: ${chk.autoFixHint}` : "",
        ]
          .filter(Boolean)
          .join("\n"),
        reporterGamertag: "OVERSEER-BOT",
        reporterDiscord: "system",
        reporterEmail: supporterCfg?.contactEmail || "",
      });
      autoFiledBugs.push(created.id);
      openBugTitles.add(alertTitle.toLowerCase());
    } catch {
      // If DB itself failed, alert cannot be written to DB; report JSON still captures FAIL status
    }
  }

  const passCount = checks.filter((c) => c.status === "PASS").length;
  const warnCount = checks.filter((c) => c.status === "WARN").length;
  const failCount = checks.filter((c) => c.status === "FAIL").length;
  const overallStatus: AuditStatus = failCount > 0 ? "FAIL" : warnCount > 0 ? "WARN" : "PASS";

  const report: OverseerAuditReport = {
    id: `AUD-${crypto.randomBytes(3).toString("hex").toUpperCase()}`,
    ranAt: new Date().toISOString(),
    trigger: params.trigger,
    baseUrl,
    overallStatus,
    durationMs: Date.now() - startedAll,
    passCount,
    warnCount,
    failCount,
    autoFiledBugs,
    checks,
  };

  try {
    await saveLastOverseerAuditJson(JSON.stringify(report));
  } catch {
    // Non-fatal if DB is temporarily unreachable
  }

  return report;
}
