import { NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/session";
import { listAllMembers } from "@/lib/data-store";

export async function GET() {
  try {
    const sess = await getCurrentSession();
    if (!sess.authenticated || sess.profile?.role !== "OPERATOR") {
      return NextResponse.json({ ok: false, error: "Operator access required." }, { status: 403 });
    }
    const members = await listAllMembers();
    return NextResponse.json({ ok: true, members });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Failed to load members." },
      { status: 500 }
    );
  }
}
