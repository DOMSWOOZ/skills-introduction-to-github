import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentSession } from "@/lib/session";
import {
  listAllMembers,
  setMemberAccountStatus,
  setMemberSupporterStatus,
  updateProfileGamertag,
} from "@/lib/data-store";

const PatchMemberSchema = z.object({
  userId: z.string().min(2).max(128),
  supporterStatus: z.enum(["ACTIVE", "COMP", "INACTIVE"]).optional(),
  supporterTier: z.string().max(48).optional(),
  gamertag: z.string().trim().min(2).max(24).optional(),
  accountStatus: z.enum(["ACTIVE", "FROZEN"]).optional(),
  frozenReason: z.string().trim().max(160).optional(),
});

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

export async function PATCH(req: Request) {
  try {
    const sess = await getCurrentSession();
    if (!sess.authenticated || sess.profile?.role !== "OPERATOR") {
      return NextResponse.json({ ok: false, error: "Operator access required." }, { status: 403 });
    }
    const body = await req.json().catch(() => null);
    const parsed = PatchMemberSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ ok: false, error: "Invalid member update." }, { status: 400 });
    }
    let member = null;
    if (parsed.data.gamertag !== undefined) {
      member = await updateProfileGamertag(parsed.data.userId, parsed.data.gamertag);
    }
    if (parsed.data.accountStatus !== undefined) {
      member = await setMemberAccountStatus(
        parsed.data.userId,
        parsed.data.accountStatus,
        parsed.data.frozenReason
      );
    }
    if (parsed.data.supporterStatus !== undefined) {
      member = await setMemberSupporterStatus(
        parsed.data.userId,
        parsed.data.supporterStatus,
        parsed.data.supporterTier
      );
    }
    if (!member) {
      return NextResponse.json({ ok: false, error: "Member not found." }, { status: 404 });
    }
    return NextResponse.json({ ok: true, member });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Could not update member." },
      { status: 400 }
    );
  }
}
