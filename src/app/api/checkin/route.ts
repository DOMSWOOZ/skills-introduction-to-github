import { NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/session";
import { claimDailyCheckIn } from "@/lib/data-store";

export async function POST() {
  try {
    const sess = await getCurrentSession();
    if (!sess.authenticated || !sess.profile) {
      return NextResponse.json({ ok: false, error: "Sign in to claim your Daily Check-In." }, { status: 401 });
    }
    const result = await claimDailyCheckIn(sess.profile.userId);
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unable to claim daily check-in.";
    const status = msg.toLowerCase().includes("already claimed") ? 409 : 400;
    return NextResponse.json({ ok: false, error: msg }, { status });
  }
}
