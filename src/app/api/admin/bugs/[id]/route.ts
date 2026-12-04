import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentSession } from "@/lib/session";
import { deleteBugReport, updateBugReport } from "@/lib/data-store";

const PatchBugSchema = z.object({
  status: z.enum(["OPEN", "IN_PROGRESS", "RESOLVED", "DISMISSED"]).optional(),
  adminNote: z.string().max(500).optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const sess = await getCurrentSession();
    if (!sess.authenticated || sess.profile?.role !== "OPERATOR") {
      return NextResponse.json({ ok: false, error: "Operator access required." }, { status: 403 });
    }
    const { id } = await context.params;
    const body = await req.json().catch(() => null);
    const parsed = PatchBugSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ ok: false, error: "Invalid bug update." }, { status: 400 });
    }

    const updated = await updateBugReport(id, parsed.data);
    if (!updated) {
      return NextResponse.json({ ok: false, error: "Bug report not found." }, { status: 404 });
    }
    return NextResponse.json({ ok: true, report: updated });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Failed to update bug report." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const sess = await getCurrentSession();
    if (!sess.authenticated || sess.profile?.role !== "OPERATOR") {
      return NextResponse.json({ ok: false, error: "Operator access required." }, { status: 403 });
    }
    const { id } = await context.params;
    const removed = await deleteBugReport(id);
    if (!removed) {
      return NextResponse.json({ ok: false, error: "Bug report not found." }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Failed to delete bug report." },
      { status: 500 }
    );
  }
}
