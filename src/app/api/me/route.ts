import { NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/session";
import { getSupporterConfig } from "@/lib/data-store";
import { getUtcDayKey } from "@/lib/slot-engine";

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
