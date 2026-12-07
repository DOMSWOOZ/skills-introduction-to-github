import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentSession } from "@/lib/session";
import {
  getSupporterConfig,
  recordMemberSecuritySignals,
  updateProfileGamertag,
} from "@/lib/data-store";
import { getCooldownStatus, getUtcDayKey } from "@/lib/slot-engine";
import { attachDeviceCookie, extractClientSignals } from "@/lib/anti-alt";

const UpdateProfileSchema = z.object({
  gamertag: z.string().trim().min(2, "Gamertag must be at least 2 characters.").max(24),
});

export async function GET(req: Request) {
  try {
    const signals = extractClientSignals(req);
    const [sess, supporterConfig] = await Promise.all([
      getCurrentSession(),
      getSupporterConfig(),
    ]);
    const nowMs = Date.now();
    const todayKey = getUtcDayKey(new Date(nowMs));
    const profile = sess.profile;
    if (sess.authenticated && profile) {
      await recordMemberSecuritySignals(profile.userId, {
        ipHash: signals.ipHash,
        deviceHash: signals.deviceHash,
      }).catch(() => {});
    }
    const checkInCd = profile ? getCooldownStatus(profile.lastCheckInDate, nowMs) : null;
    const atlasCd = profile ? getCooldownStatus(profile.lastAtlasBonusDate, nowMs) : null;
    const archiveCd = profile ? getCooldownStatus(profile.lastArchiveBonusDate, nowMs) : null;

    const publicSafeConfig =
      supporterConfig.requireVerifiedForRealmLink && !profile?.inviteVerified
        ? { ...supporterConfig, realmUrl: "" }
        : supporterConfig;

    const res = NextResponse.json({
      ok: true,
      authenticated: sess.authenticated,
      authMode: sess.authMode,
      profile,
      supporterConfig: publicSafeConfig,
      todayKey,
      checkedInToday: checkInCd ? !checkInCd.ready : false,
      canClaimAtlasBonus: atlasCd ? atlasCd.ready : false,
      canClaimArchiveBonus: archiveCd ? archiveCd.ready : false,
      checkInNextAt: checkInCd?.nextAvailableAt ?? null,
      atlasBonusNextAt: atlasCd?.nextAvailableAt ?? null,
      archiveBonusNextAt: archiveCd?.nextAvailableAt ?? null,
    });
    if (signals.needsSetDeviceCookie) {
      attachDeviceCookie(res, signals.deviceCookieValue);
    }
    return res;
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
