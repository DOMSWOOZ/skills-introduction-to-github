import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentSession } from "@/lib/session";
import { deleteArchiveMemory, updateArchiveMemoryRegion } from "@/lib/data-store";

const PatchMemorySchema = z.object({
  album: z
    .string()
    .trim()
    .min(2, "Region name must be at least 2 characters.")
    .max(64, "Region name must be 64 characters or fewer."),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const sess = await getCurrentSession();
    if (!sess.authenticated || !sess.profile || !sess.profile.inviteVerified) {
      return NextResponse.json({ ok: false, error: "Unauthorized." }, { status: 401 });
    }
    const body = await req.json().catch(() => null);
    const parsed = PatchMemorySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: parsed.error.issues[0]?.message || "Enter a valid region name." },
        { status: 400 }
      );
    }
    const { id } = await context.params;
    const memory = await updateArchiveMemoryRegion(
      sess.profile.userId,
      id,
      parsed.data.album,
      sess.profile.role === "OPERATOR"
    );
    if (!memory) {
      return NextResponse.json({ ok: false, error: "Memory not found." }, { status: 404 });
    }
    return NextResponse.json({ ok: true, memory });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Could not rename region." },
      { status: 403 }
    );
  }
}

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
