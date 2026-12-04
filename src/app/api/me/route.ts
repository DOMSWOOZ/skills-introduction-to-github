import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentSession } from "@/lib/session";
import { getSupporterConfig, updateProfileGamertag } from "@/lib/data-store";
import { getUtcDayKey } from "@/lib/slot-engine";

const UpdateProfileSchema = z.object({
  gamertag: z.string().trim().min(2, "Gamertag must be at least 2 characters.").max(24),
});

export async function GET() {
  try {
    const [sess, supporterConfig] = await Promise.all([
      getCurrentSession(),
      getSupporterConfig(),
    ]);
    const todayKey = getUtcDayKey();
    const profile = sess.profile;
    return NextResponse.json({
      ok: true,
      authenticated: sess.authenticated,
      authMode: sess.authMode,
      profile,
      supporterConfig,
      todayKey,
      checkedInToday: profile ? profile.lastCheckInDate === todayKey : false,
      canClaimAtlasBonus: profile ? profile.lastAtlasBonusDate !== todayKey : false,
      canClaimArchiveBonus: profile ? profile.lastArchiveBonusDate !== todayKey : false,
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Failed to load session." },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request) {
  try {
    const sess = await getCurrentSession();
    if (!sess.authenticated || !sess.profile) {
      return NextResponse.json({ ok: false, error: "Sign in first." }, { status: 401 });
    }
    const body = await req.json().catch(() => null);
    const parsed = UpdateProfileSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: parsed.error.issues[0]?.message || "Invalid gamertag." },
        { status: 400 }
      );
    }
    const updated = await updateProfileGamertag(sess.profile.userId, parsed.data.gamertag);
    if (!updated) {
      return NextResponse.json({ ok: false, error: "Profile not found." }, { status: 404 });
    }
    return NextResponse.json({ ok: true, profile: updated });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Failed to update gamertag." },
      { status: 400 }
    );
  }
}
