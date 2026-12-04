import { NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/session";
import { listAllOrders, listOrdersForUser } from "@/lib/data-store";

export async function GET(req: Request) {
  try {
    const sess = await getCurrentSession();
    if (!sess.authenticated || !sess.profile) {
      return NextResponse.json({ ok: false, error: "Sign in to view orders." }, { status: 401 });
    }
    const url = new URL(req.url);
    const scope = url.searchParams.get("scope");
    if (scope === "all") {
      if (sess.profile.role !== "OPERATOR") {
        return NextResponse.json({ ok: false, error: "Operator access required." }, { status: 403 });
      }
      const orders = await listAllOrders();
      return NextResponse.json({ ok: true, orders });
    }
    const orders = await listOrdersForUser(sess.profile.userId);
    return NextResponse.json({ ok: true, orders });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Failed to load orders." },
      { status: 500 }
    );
  }
}
