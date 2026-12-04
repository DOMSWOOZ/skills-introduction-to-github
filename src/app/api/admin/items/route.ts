import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentSession } from "@/lib/session";
import { createMarketItem } from "@/lib/data-store";

const ItemSchema = z.object({
  title: z.string().min(2).max(100),
  description: z.string().max(2000).optional().default(""),
  itemType: z.enum(["PHYSICAL", "DIGITAL", "REALM_PERK"]).default("PHYSICAL"),
  tier: z.coerce.number().int().min(1).max(4).default(1),
  imageUrl: z.string().max(1000).optional().default("/assets/chest.png"),
  galleryImages: z.array(z.string().max(1000)).max(8).optional().default([]),
  priceEm: z.coerce.number().int().min(1).max(1000000),
  stock: z.coerce.number().int().min(-1).max(100000),
  variants: z.array(z.string().max(48)).optional().default([]),
  active: z.boolean().optional().default(true),
});

export async function POST(req: Request) {
  try {
    const sess = await getCurrentSession();
    if (!sess.authenticated || sess.profile?.role !== "OPERATOR") {
      return NextResponse.json({ ok: false, error: "Operator access required." }, { status: 403 });
    }
    const body = await req.json().catch(() => null);
    const parsed = ItemSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ ok: false, error: "Check item title, price, and stock quantity." }, { status: 400 });
    }
    const item = await createMarketItem(parsed.data);
    return NextResponse.json({ ok: true, item }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Failed to create item." },
      { status: 400 }
    );
  }
}
