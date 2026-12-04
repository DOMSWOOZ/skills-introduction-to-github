import { NextResponse } from "next/server";
import { toNextJsHandler } from "better-auth/next-js";
import { getAuth, hasDiscordAuthConfigured } from "@/lib/auth";

export async function GET(req: Request) {
  if (!hasDiscordAuthConfigured()) {
    return NextResponse.json(
      { ok: false, error: "Discord OAuth is not configured yet (set DATABASE_URL, DISCORD_CLIENT_ID, DISCORD_CLIENT_SECRET)." },
      { status: 503 }
    );
  }
  const handler = toNextJsHandler(getAuth());
  return handler.GET(req);
}

export async function POST(req: Request) {
  if (!hasDiscordAuthConfigured()) {
    return NextResponse.json(
      { ok: false, error: "Discord OAuth is not configured yet (set DATABASE_URL, DISCORD_CLIENT_ID, DISCORD_CLIENT_SECRET)." },
      { status: 503 }
    );
  }
  const handler = toNextJsHandler(getAuth());
  return handler.POST(req);
}
