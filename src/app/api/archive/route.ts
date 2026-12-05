import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentSession } from "@/lib/session";
import { createArchiveMemory, listArchiveMemories } from "@/lib/data-store";

const OptionalCoord = z
  .union([z.coerce.number().finite(), z.null()])
  .optional()
  .default(null)
  .transform((val) => (val === null ? null : Math.round(val)));

const CreateMemorySchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, "Title must be at least 2 characters.")
    .max(120, "Title must be 120 characters or fewer."),
  caption: z
    .string()
    .trim()
    .max(800, "Story / caption must be 800 characters or fewer.")
    .optional()
    .default(""),
  album: z
    .string()
    .trim()
    .min(2, "Region name must be at least 2 characters.")
    .max(64, "Region name must be 64 characters or fewer.")
    .transform((val) => val.replace(/\s+/g, " ").toUpperCase()),
  imageUrl: z.string().trim().min(1, "Please upload a screenshot first.").max(1000),
  x: OptionalCoord,
  y: OptionalCoord,
  z: OptionalCoord,
});

export async function GET() {
  try {
    const memories = await listArchiveMemories();
    return NextResponse.json({ ok: true, memories });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Failed to load Archive." },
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
    const parsed = CreateMemorySchema.safeParse(body);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      return NextResponse.json(
        { ok: false, error: firstIssue?.message || "Check your memory details and uploaded screenshot." },
        { status: 400 }
      );
    }
    const url = parsed.data.imageUrl.trim();
    if (!url.startsWith("/") && !url.startsWith("https://")) {
      return NextResponse.json({ ok: false, error: "Image URL must be an uploaded asset or HTTPS link." }, { status: 400 });
    }
    const result = await createArchiveMemory(sess.profile.userId, parsed.data);
    return NextResponse.json({ ok: true, ...result }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Could not post memory." },
      { status: 400 }
    );
  }
}
