import { NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/session";
import { claimDailyCheckIn, recordMemberSecuritySignals } from "@/lib/data-store";
import { attachDeviceCookie, extractClientSignals } from "@/lib/anti-alt";

export async function POST(req: Request) {
  try {
    const signals = extractClientSignals(req);
    const sess = await getCurrentSession();
    if (!sess.authenticated || !sess.profile) {
      return NextResponse.json({ ok: false, error: "Sign in to claim your Daily Check-In." }, { status: 401 });
    }
    const result = await claimDailyCheckIn(sess.profile.userId);
    await recordMemberSecuritySignals(sess.profile.userId, {
      ipHash: signals.ipHash,
      deviceHash: signals.deviceHash,
    }).catch(() => {});
    const res = NextResponse.json({ ok: true, ...result });
    if (signals.needsSetDeviceCookie) {
      attachDeviceCookie(res, signals.deviceCookieValue);
    }
    return res;
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unable to claim daily check-in.";
    const status = msg.toLowerCase().includes("already claimed") ? 409 : 400;
    return NextResponse.json({ ok: false, error: msg }, { status });
  }
}
