import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentSession } from "@/lib/session";
import { executeAtomicSlotSpin, listRecentSpins } from "@/lib/data-store";
import { getServerSeedHash } from "@/lib/slot-engine";

const SpinSchema = z.object({
  mode: z.enum(["AUTO", "TOKEN", "WAGER"]).optional().default("AUTO"),
  clientSeed: z.string().max(48).optional().default("chibi-lucky"),
});

export async function GET() {
  try {
    const recent = await listRecentSpins(20);
    return NextResponse.json({
      ok: true,
      serverSeedHash: getServerSeedHash(),
      recent,
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Failed to load spin feed." },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const sess = await getCurrentSession();
    if (!sess.authenticated || !sess.profile || !sess.profile.inviteVerified) {
      return NextResponse.json(
        { ok: false, error: "Sign in and complete Realm onboarding to pull the lever." },
        { status: 401 }
      );
    }
    const body = await req.json().catch(() => ({}));
    const parsed = SpinSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ ok: false, error: "Invalid spin parameters." }, { status: 400 });
    }
    const result = await executeAtomicSlotSpin(sess.profile.userId, parsed.data);
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Spin failed." },
      { status: 400 }
    );
  }
}
