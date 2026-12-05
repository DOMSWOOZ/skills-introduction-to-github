import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentSession } from "@/lib/session";
import { completeOnboarding } from "@/lib/data-store";
import { attachDeviceCookie, extractClientSignals } from "@/lib/anti-alt";

const BodySchema = z.object({
  inviteCode: z.string().min(2).max(32),
  gamertag: z.string().min(2).max(24),
});

export async function POST(req: Request) {
  try {
    const signals = extractClientSignals(req);
    const sess = await getCurrentSession();
    if (!sess.authenticated || !sess.profile) {
      return NextResponse.json({ ok: false, error: "Sign in with Discord first." }, { status: 401 });
    }
    const body = await req.json().catch(() => null);
    const parsed = BodySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: "Enter both the Realm Invite Code and your Minecraft Gamertag." },
        { status: 400 }
      );
    }
    const profile = await completeOnboarding(sess.profile.userId, {
      ...parsed.data,
      ipHash: signals.ipHash,
      deviceHash: signals.deviceHash,
    });
    const res = NextResponse.json({ ok: true, profile });
    if (signals.needsSetDeviceCookie) {
      attachDeviceCookie(res, signals.deviceCookieValue);
    }
    return res;
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Onboarding failed." },
      { status: 400 }
    );
  }
}
