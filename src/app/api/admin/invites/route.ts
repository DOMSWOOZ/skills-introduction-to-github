import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentSession } from "@/lib/session";
import { createInviteToken, listInviteTokens } from "@/lib/data-store";

const CreateInviteSchema = z.object({
  note: z.string().trim().max(80).optional().default(""),
  maxUses: z.coerce.number().int().min(1).max(25).optional().default(1),
});

export async function GET() {
  try {
    const sess = await getCurrentSession();
    if (!sess.authenticated || sess.profile?.role !== "OPERATOR") {
      return NextResponse.json({ ok: false, error: "Operator access required." }, { status: 403 });
    }
    const invites = await listInviteTokens();
    return NextResponse.json({ ok: true, invites });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Failed to load invite codes." },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const sess = await getCurrentSession();
    if (!sess.authenticated || sess.profile?.role !== "OPERATOR") {
      return NextResponse.json({ ok: false, error: "Operator access required." }, { status: 403 });
    }
    const body = await req.json().catch(() => ({}));
    const parsed = CreateInviteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ ok: false, error: "Invalid invite code options." }, { status: 400 });
    }
    const invite = await createInviteToken({
      note: parsed.data.note,
      maxUses: parsed.data.maxUses,
      createdBy: sess.profile.gamertag || sess.profile.discordUsername || "OPERATOR",
    });
    return NextResponse.json({ ok: true, invite }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Could not generate invite code." },
      { status: 500 }
    );
  }
}
