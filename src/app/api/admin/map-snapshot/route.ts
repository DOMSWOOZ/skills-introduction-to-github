import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { put } from "@vercel/blob";
import { getCurrentSession } from "@/lib/session";
import { getMapSnapshot, saveMapSnapshot } from "@/lib/data-store";

const ALLOWED_TYPES: Record<string, string> = {
  "image/webp": "webp",
  "image/png": "png",
  "image/jpeg": "jpg",
};
const MAX_BYTES = 10 * 1024 * 1024; // 10 MB for crisp 2560x2560 Overworld renders

function hasValidSyncBearer(req: Request): boolean {
  const expected = (process.env.MAP_SYNC_SECRET || "").trim();
  if (!expected) return false;
  const auth = req.headers.get("authorization") || "";
  if (!auth.toLowerCase().startsWith("bearer ")) return false;
  const supplied = auth.slice(7).trim();
  const a = Buffer.from(supplied, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function GET() {
  try {
    const snapshot = await getMapSnapshot();
    return NextResponse.json({ ok: true, snapshot });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Failed to load map snapshot." },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const viaBearer = hasValidSyncBearer(req);
    let sourceDefault = "Local Auto-Sync";

    if (!viaBearer) {
      const sess = await getCurrentSession();
      if (!sess.authenticated || !sess.profile || sess.profile.role !== "OPERATOR") {
        return NextResponse.json(
          { ok: false, error: "Operator access or valid MAP_SYNC_SECRET required." },
          { status: 403 }
        );
      }
      sourceDefault = `Admin Upload (${sess.profile.gamertag || sess.profile.discordUsername})`;
    }

    const formData = await req.formData();
    const file = formData.get("file");
    const rawLabel = String(formData.get("sourceLabel") || "").trim();
    const sourceLabel = rawLabel || sourceDefault;

    if (!(file instanceof File)) {
      return NextResponse.json({ ok: false, error: "Missing map image file." }, { status: 400 });
    }
    const ext = ALLOWED_TYPES[file.type];
    if (!ext) {
      return NextResponse.json(
        { ok: false, error: "Only WebP, PNG, and JPG map renders are supported." },
        { status: 400 }
      );
    }
    if (file.size > MAX_BYTES) {
      return NextResponse.json(
        { ok: false, error: "Map snapshot must be 10 MB or smaller." },
        { status: 400 }
      );
    }

    const filename = `overworld-day-${Date.now()}-${crypto.randomBytes(3).toString("hex")}.${ext}`;
    let imageUrl = "";
    let storage: "vercel-blob" | "local-dev" = "local-dev";

    if (process.env.BLOB_READ_WRITE_TOKEN) {
      const blob = await put(`chibi-zone/maps/${filename}`, file, {
        access: "public",
        contentType: file.type,
      });
      imageUrl = blob.url;
      storage = "vercel-blob";
    } else if (
      process.env.NODE_ENV === "production" &&
      process.env.CHIBI_ALLOW_LOCAL_DEV_STORE !== "1"
    ) {
      return NextResponse.json(
        { ok: false, error: "BLOB_READ_WRITE_TOKEN is not configured on Vercel." },
        { status: 503 }
      );
    } else {
      const uploadDir = path.join(process.cwd(), "public", "uploads");
      if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
      const bytes = Buffer.from(await file.arrayBuffer());
      fs.writeFileSync(path.join(uploadDir, filename), bytes);
      imageUrl = `/uploads/${filename}`;
      storage = "local-dev";
    }

    const snapshot = await saveMapSnapshot({ imageUrl, sourceLabel });
    return NextResponse.json({ ok: true, snapshot, storage }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Map snapshot upload failed." },
      { status: 500 }
    );
  }
}
