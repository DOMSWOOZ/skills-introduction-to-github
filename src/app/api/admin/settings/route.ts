import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentSession } from "@/lib/session";
import { getInviteCode, setInviteCode } from "@/lib/data-store";

const PatchSettingsSchema = z.object({
  inviteCode: z.string().min(4).max(32),
});

export async function GET() {
  try {
    const sess = await getCurrentSession();
    if (!sess.authenticated || sess.profile?.role !== "OPERATOR") {
      return NextResponse.json({ ok: false, error: "Operator access required." }, { status: 403 });
    }
    const inviteCode = await getInviteCode();
    return NextResponse.json({ ok: true, inviteCode });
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
        { ok: false, error: "Invite code must be between 4 and 32 characters." },
        { status: 400 }
      );
    }
    const inviteCode = await setInviteCode(parsed.data.inviteCode);
    return NextResponse.json({ ok: true, inviteCode });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Could not update invite code." },
      { status: 400 }
    );
  }
}
