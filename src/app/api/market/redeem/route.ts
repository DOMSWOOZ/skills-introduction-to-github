import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentSession } from "@/lib/session";
import { redeemMarketItem } from "@/lib/data-store";

const RedeemSchema = z.object({
  itemId: z.string().min(2).max(64),
  variant: z.string().max(48).optional().default(""),
  discordHandle: z.string().min(2).max(64),
  deliveryMethod: z.enum(["SHIP", "PICKUP", "DIGITAL"]),
  deliveryNotes: z.string().max(400).optional().default(""),
});

export async function POST(req: Request) {
  try {
    const sess = await getCurrentSession();
    if (!sess.authenticated || !sess.profile || !sess.profile.inviteVerified) {
      return NextResponse.json({ ok: false, error: "Sign in and complete Realm onboarding first." }, { status: 401 });
    }
    const body = await req.json().catch(() => null);
    const parsed = RedeemSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: "Enter your Discord handle and preferred delivery method." },
        { status: 400 }
      );
    }
    const result = await redeemMarketItem(sess.profile.userId, parsed.data);
    return NextResponse.json({ ok: true, ...result }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Redemption failed." },
      { status: 400 }
    );
  }
}
