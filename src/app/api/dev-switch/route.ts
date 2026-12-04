import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";
import { DEV_USER_COOKIE, isDevPreviewAuthActive } from "@/lib/session";

const BodySchema = z.object({
  userId: z.enum(["dev-domswooz", "dev-member", "dev-newcomer", "signed-out"]),
});

export async function POST(req: Request) {
  if (!isDevPreviewAuthActive()) {
    return NextResponse.json({ ok: false, error: "Dev switcher is disabled in production." }, { status: 403 });
  }
  const body = await req.json().catch(() => null);
  const parsed = BodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Invalid preview profile." }, { status: 400 });
  }
  const cookieStore = await cookies();
  cookieStore.set(DEV_USER_COOKIE, parsed.data.userId, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
  return NextResponse.json({ ok: true, userId: parsed.data.userId });
}
