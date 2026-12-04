import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentSession } from "@/lib/session";
import { deleteMarketItem, updateMarketItem } from "@/lib/data-store";

const PatchItemSchema = z.object({
  title: z.string().min(2).max(100).optional(),
  description: z.string().max(2000).optional(),
  itemType: z.enum(["PHYSICAL", "DIGITAL", "REALM_PERK"]).optional(),
  tier: z.coerce.number().int().min(1).max(4).optional(),
  imageUrl: z.string().max(1000).optional(),
  galleryImages: z.array(z.string().max(1000)).max(8).optional(),
  priceEm: z.coerce.number().int().min(1).max(1000000).optional(),
  stock: z.coerce.number().int().min(-1).max(100000).optional(),
  variants: z.array(z.string().max(48)).optional(),
  active: z.boolean().optional(),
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
    const parsed = PatchItemSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ ok: false, error: "Invalid item update fields." }, { status: 400 });
    }
    const item = await updateMarketItem(id, parsed.data);
    if (!item) return NextResponse.json({ ok: false, error: "Item not found." }, { status: 404 });
    return NextResponse.json({ ok: true, item });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Update failed." },
      { status: 400 }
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
    const removed = await deleteMarketItem(id);
    if (!removed) return NextResponse.json({ ok: false, error: "Item not found." }, { status: 404 });
    return NextResponse.json({ ok: true, id });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Delete failed." },
      { status: 400 }
    );
  }
}
