import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentSession } from "@/lib/session";
import {
  createAtlasPin,
  createCombinedAtlasAndArchive,
  getMapSnapshot,
  listAtlasPins,
} from "@/lib/data-store";

const CreatePinSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, "Pin title must be at least 2 characters.")
    .max(120, "Pin title must be 120 characters or fewer."),
  category: z.enum(["BASE", "FARM", "PORTAL", "HUB", "POI"]),
  dimension: z.enum(["OVERWORLD", "NETHER", "END"]).default("OVERWORLD"),
  x: z.coerce.number().finite().min(-30000000).max(30000000).transform((n) => Math.round(n)),
  y: z.coerce.number().finite().min(-64).max(320).default(64).transform((n) => Math.round(n)),
  z: z.coerce.number().finite().min(-30000000).max(30000000).transform((n) => Math.round(n)),
  notes: z.string().trim().max(600, "Notes must be 600 characters or fewer.").optional().default(""),
  alsoArchive: z
    .object({
      imageUrl: z.string().trim().min(1, "Please upload a screenshot first.").max(1000),
      album: z
        .string()
        .trim()
        .min(2, "Region name must be at least 2 characters.")
        .max(64, "Region name must be 64 characters or fewer.")
        .transform((val) => val.replace(/\s+/g, " ").toUpperCase()),
      caption: z.string().trim().max(800, "Story / caption must be 800 characters or fewer.").optional(),
    })
    .optional(),
});

export async function GET() {
  try {
    const [pins, mapSnapshot] = await Promise.all([listAtlasPins(), getMapSnapshot()]);
    return NextResponse.json({ ok: true, pins, mapSnapshot });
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
      const firstIssue = parsed.error.issues[0];
      return NextResponse.json(
        { ok: false, error: firstIssue?.message || "Please enter a valid title and X/Y/Z coordinates." },
        { status: 400 }
      );
    }

    if (parsed.data.alsoArchive) {
      const url = parsed.data.alsoArchive.imageUrl.trim();
      if (!url.startsWith("/") && !url.startsWith("https://")) {
        return NextResponse.json({ ok: false, error: "Image URL must be an uploaded asset or HTTPS link." }, { status: 400 });
      }
      const result = await createCombinedAtlasAndArchive(sess.profile.userId, {
        title: parsed.data.title,
        category: parsed.data.category,
        dimension: parsed.data.dimension,
        x: parsed.data.x,
        y: parsed.data.y,
        z: parsed.data.z,
        notes: parsed.data.notes,
        imageUrl: url,
        album: parsed.data.alsoArchive.album,
        caption: parsed.data.alsoArchive.caption ?? parsed.data.notes,
      });
      return NextResponse.json({ ok: true, ...result }, { status: 201 });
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
