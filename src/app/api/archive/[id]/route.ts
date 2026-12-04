import { NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/session";
import { deleteArchiveMemory } from "@/lib/data-store";

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const sess = await getCurrentSession();
    if (!sess.authenticated || !sess.profile || !sess.profile.inviteVerified) {
      return NextResponse.json({ ok: false, error: "Unauthorized." }, { status: 401 });
    }
    const { id } = await context.params;
    const deleted = await deleteArchiveMemory(
      sess.profile.userId,
      id,
      sess.profile.role === "OPERATOR"
    );
    if (!deleted) {
      return NextResponse.json({ ok: false, error: "Memory not found." }, { status: 404 });
    }
    return NextResponse.json({ ok: true, id });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Delete failed." },
      { status: 403 }
    );
  }
}
