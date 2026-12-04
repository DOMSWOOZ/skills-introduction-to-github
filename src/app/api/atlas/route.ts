import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentSession } from "@/lib/session";
import { createAtlasPin, listAtlasPins } from "@/lib/data-store";

const CreatePinSchema = z.object({
  title: z.string().min(2).max(80),
  category: z.enum(["BASE", "FARM", "PORTAL", "HUB", "POI"]),
  dimension: z.enum(["OVERWORLD", "NETHER", "END"]).default("OVERWORLD"),
  x: z.coerce.number().int().min(-30000000).max(30000000),
  y: z.coerce.number().int().min(-64).max(320).default(64),
  z: z.coerce.number().int().min(-30000000).max(30000000),
  notes: z.string().max(300).optional().default(""),
});

export async function GET() {
  try {
    const pins = await listAtlasPins();
    return NextResponse.json({ ok: true, pins });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Failed to load Atlas pins." },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const sess = await getCurrentSession();
    if (!sess.authenticated || !sess.profile || !sess.profile.inviteVerified) {
      return NextResponse.json({ ok: false, error: "Sign in and complete Realm onboarding first." }, { status: 401 });
    }
    const body = await req.json().catch(() => null);
    const parsed = CreatePinSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ ok: false, error: "Please enter a valid title and X/Y/Z coordinates." }, { status: 400 });
    }
    const result = await createAtlasPin(sess.profile.userId, parsed.data);
    return NextResponse.json({ ok: true, ...result }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Could not save Atlas pin." },
      { status: 400 }
    );
  }
}
