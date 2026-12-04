import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentSession } from "@/lib/session";
import { createArchiveMemory, listArchiveMemories } from "@/lib/data-store";

const CreateMemorySchema = z.object({
  title: z.string().min(2).max(90),
  caption: z.string().max(400).optional().default(""),
  album: z.string().min(1).max(28).optional().default("REALM"),
  imageUrl: z.string().min(1).max(1000),
  x: z.union([z.coerce.number().int(), z.null()]).optional().default(null),
  y: z.union([z.coerce.number().int(), z.null()]).optional().default(null),
  z: z.union([z.coerce.number().int(), z.null()]).optional().default(null),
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
      return NextResponse.json({ ok: false, error: "Provide a memory title and uploaded image." }, { status: 400 });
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
