import { NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/session";
import { revokeInviteToken } from "@/lib/data-store";

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const sess = await getCurrentSession();
    if (!sess.authenticated || sess.profile?.role !== "OPERATOR") {
      return NextResponse.json({ ok: false, error: "Operator access required." }, { status: 403 });
    }
    const { code } = await context.params;
    const revoked = await revokeInviteToken(decodeURIComponent(code));
    if (!revoked) {
      return NextResponse.json({ ok: false, error: "Invite code not found." }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Could not revoke invite code." },
      { status: 500 }
    );
  }
}
