import { NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/session";
import { executeAtomicSlotSpin, listRecentSpins } from "@/lib/data-store";

export async function GET() {
  try {
    const recent = await listRecentSpins(20);
    return NextResponse.json({
      ok: true,
      recent,
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Failed to load spin feed." },
      { status: 500 }
    );
  }
}

export async function POST() {
  try {
    const sess = await getCurrentSession();
    if (!sess.authenticated || !sess.profile || !sess.profile.inviteVerified) {
      return NextResponse.json(
        { ok: false, error: "Sign in and complete Realm onboarding to pull the lever." },
        { status: 401 }
      );
    }
    const result = await executeAtomicSlotSpin(sess.profile.userId);
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Spin failed." },
      { status: 400 }
    );
  }
}
