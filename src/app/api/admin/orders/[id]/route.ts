import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentSession } from "@/lib/session";
import { updateOrderStatus } from "@/lib/data-store";

const PatchOrderSchema = z.object({
  status: z.enum(["PENDING", "FULFILLED", "COMPLETED", "REFUNDED"]),
  trackingNote: z.string().max(240).optional(),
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
    const parsed = PatchOrderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ ok: false, error: "Invalid order status update." }, { status: 400 });
    }
    const order = await updateOrderStatus(id, parsed.data);
    if (!order) return NextResponse.json({ ok: false, error: "Order not found." }, { status: 404 });
    return NextResponse.json({ ok: true, order });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Order update failed." },
      { status: 400 }
    );
  }
}
