import { NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/session";
import { listMarketItems } from "@/lib/data-store";

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const wantsAll = url.searchParams.get("all") === "1";
    let includeInactive = false;
    if (wantsAll) {
      const sess = await getCurrentSession();
      includeInactive = sess.profile?.role === "OPERATOR";
    }
    const items = await listMarketItems(includeInactive);
    return NextResponse.json({ ok: true, items });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Failed to load Marketplace." },
      { status: 500 }
    );
  }
}
