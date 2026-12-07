import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentSession } from "@/lib/session";
import {
  getInviteCode,
  getSupporterConfig,
  setInviteCode,
  updateSupporterConfig,
} from "@/lib/data-store";

const PatchSettingsSchema = z.object({
  inviteCode: z.string().min(4).max(32).optional(),
  patreonUrl: z.string().max(300).optional(),
  discordUrl: z.string().max(300).optional(),
  realmUrl: z.string().max(300).optional(),
  requireVerifiedForRealmLink: z.boolean().optional(),
  contactEmail: z
    .string()
    .trim()
    .max(160)
    .refine((v) => v === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), "Invalid email address")
    .optional(),
  tierPriceUsd: z.coerce.number().int().min(1).max(500).optional(),
  goalUsd: z.coerce.number().int().min(5).max(10000).optional(),
  requireForMarket: z.boolean().optional(),
  requireSingleUseInvite: z.boolean().optional(),
});

export async function GET() {
  try {
    const sess = await getCurrentSession();
    if (!sess.authenticated || sess.profile?.role !== "OPERATOR") {
      return NextResponse.json({ ok: false, error: "Operator access required." }, { status: 403 });
    }
    const [inviteCode, supporterConfig] = await Promise.all([
      getInviteCode(),
      getSupporterConfig(),
    ]);
    return NextResponse.json({ ok: true, inviteCode, supporterConfig });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Failed to load settings." },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request) {
  try {
    const sess = await getCurrentSession();
    if (!sess.authenticated || sess.profile?.role !== "OPERATOR") {
      return NextResponse.json({ ok: false, error: "Operator access required." }, { status: 403 });
    }
    const body = await req.json().catch(() => null);
    const parsed = PatchSettingsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: "Invalid settings values." },
        { status: 400 }
      );
    }

    let inviteCode = await getInviteCode();
    if (parsed.data.inviteCode !== undefined) {
      inviteCode = await setInviteCode(parsed.data.inviteCode);
    }

    let supporterConfig = await getSupporterConfig();
    if (
      parsed.data.patreonUrl !== undefined ||
      parsed.data.discordUrl !== undefined ||
      parsed.data.realmUrl !== undefined ||
      parsed.data.requireVerifiedForRealmLink !== undefined ||
      parsed.data.contactEmail !== undefined ||
      parsed.data.tierPriceUsd !== undefined ||
      parsed.data.goalUsd !== undefined ||
      parsed.data.requireForMarket !== undefined ||
      parsed.data.requireSingleUseInvite !== undefined
    ) {
      supporterConfig = await updateSupporterConfig({
        patreonUrl: parsed.data.patreonUrl,
        discordUrl: parsed.data.discordUrl,
        realmUrl: parsed.data.realmUrl,
        requireVerifiedForRealmLink: parsed.data.requireVerifiedForRealmLink,
        contactEmail: parsed.data.contactEmail,
        tierPriceUsd: parsed.data.tierPriceUsd,
        goalUsd: parsed.data.goalUsd,
        requireForMarket: parsed.data.requireForMarket,
        requireSingleUseInvite: parsed.data.requireSingleUseInvite,
      });
    }

    return NextResponse.json({ ok: true, inviteCode, supporterConfig });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Could not update settings." },
      { status: 400 }
    );
  }
}
