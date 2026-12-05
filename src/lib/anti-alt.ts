import crypto from "node:crypto";
import type { NextResponse } from "next/server";

export const DEVICE_COOKIE_NAME = "chibi_did";
const DISCORD_EPOCH_MS = 1420070400000n;

function getSalt(): string {
  return (
    process.env.BETTER_AUTH_SECRET ||
    process.env.CRON_SECRET ||
    "chibi-zone-device-salt-v1"
  );
}

function shortHash(value: string): string {
  if (!value) return "";
  return crypto
    .createHmac("sha256", getSalt())
    .update(value)
    .digest("hex")
    .slice(0, 16);
}

function parseCookieHeader(cookieHeader: string | null): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) out[k] = decodeURIComponent(v);
  }
  return out;
}

export function extractClientSignals(req: Request): {
  ipHash: string;
  deviceHash: string;
  deviceCookieValue: string;
  needsSetDeviceCookie: boolean;
} {
  const fwd = req.headers.get("x-forwarded-for") || "";
  const firstIp = fwd.split(",")[0]?.trim() || req.headers.get("x-real-ip")?.trim() || "";
  const ipHash = firstIp && firstIp !== "::1" && firstIp !== "127.0.0.1" ? shortHash(`ip:${firstIp}`) : "";

  const cookies = parseCookieHeader(req.headers.get("cookie"));
  const existing = cookies[DEVICE_COOKIE_NAME];
  const validExisting = existing && /^[a-f0-9]{24,64}$/i.test(existing) ? existing : "";
  const deviceCookieValue = validExisting || crypto.randomBytes(16).toString("hex");
  const needsSetDeviceCookie = !validExisting;

  const deviceHash = shortHash(`dev:${deviceCookieValue}`);
  return { ipHash, deviceHash, deviceCookieValue, needsSetDeviceCookie };
}

export function attachDeviceCookie(res: NextResponse, deviceCookieValue: string): void {
  res.cookies.set(DEVICE_COOKIE_NAME, deviceCookieValue, {
    httpOnly: true,
    sameSite: "lax",
    secure:
      process.env.NODE_ENV === "production" &&
      process.env.CHIBI_ALLOW_LOCAL_DEV_STORE !== "1",
    path: "/",
    maxAge: 60 * 60 * 24 * 365, // 1 year
  });
}

/**
 * Decodes Discord Snowflake ID into account age in days.
 * Returns null if discordId is not a valid numeric Discord snowflake.
 */
export function getDiscordAccountAgeDays(discordId?: string | null): number | null {
  if (!discordId || !/^\d{17,20}$/.test(discordId.trim())) return null;
  try {
    const id = BigInt(discordId.trim());
    const createdMs = Number((id >> 22n) + DISCORD_EPOCH_MS);
    if (!Number.isFinite(createdMs) || createdMs <= 0) return null;
    const ageDays = Math.floor((Date.now() - createdMs) / (1000 * 60 * 60 * 24));
    return Math.max(0, ageDays);
  } catch {
    return null;
  }
}
