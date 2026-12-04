import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { put } from "@vercel/blob";
import { getCurrentSession } from "@/lib/session";

const ALLOWED_TYPES: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
};
const MAX_BYTES = 5 * 1024 * 1024; // 5 MB

export async function POST(req: Request) {
  try {
    const sess = await getCurrentSession();
    if (!sess.authenticated || !sess.profile || !sess.profile.inviteVerified) {
      return NextResponse.json({ ok: false, error: "Verified Realm member session required." }, { status: 401 });
    }

    const formData = await req.formData();
    const file = formData.get("file");
    const scope = String(formData.get("scope") || "archive");

    if (scope === "market" && sess.profile.role !== "OPERATOR") {
      return NextResponse.json({ ok: false, error: "Operator access required for Marketplace uploads." }, { status: 403 });
    }

    if (!(file instanceof File)) {
      return NextResponse.json({ ok: false, error: "Missing image file." }, { status: 400 });
    }
    const ext = ALLOWED_TYPES[file.type];
    if (!ext) {
      return NextResponse.json({ ok: false, error: "Only PNG, JPG, and WebP images are supported." }, { status: 400 });
    }
    if (file.size > MAX_BYTES) {
      return NextResponse.json({ ok: false, error: "Image must be 5 MB or smaller." }, { status: 400 });
    }

    const safePrefix = scope === "market" ? "market" : "archive";
    const filename = `${safePrefix}-${Date.now()}-${crypto.randomBytes(4).toString("hex")}.${ext}`;

    if (process.env.BLOB_READ_WRITE_TOKEN) {
      const blob = await put(`chibi-zone/${filename}`, file, {
        access: "public",
        contentType: file.type,
      });
      return NextResponse.json({ ok: true, url: blob.url, storage: "vercel-blob" });
    }

    if (process.env.NODE_ENV === "production" && process.env.CHIBI_ALLOW_LOCAL_DEV_STORE !== "1") {
      return NextResponse.json(
        { ok: false, error: "BLOB_READ_WRITE_TOKEN is not configured on Vercel yet." },
        { status: 503 }
      );
    }

    const uploadDir = path.join(process.cwd(), "public", "uploads");
    if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
    const bytes = Buffer.from(await file.arrayBuffer());
    fs.writeFileSync(path.join(uploadDir, filename), bytes);
    return NextResponse.json({ ok: true, url: `/uploads/${filename}`, storage: "local-dev" });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Upload failed." },
      { status: 500 }
    );
  }
}
