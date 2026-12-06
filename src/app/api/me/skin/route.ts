import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { put } from "@vercel/blob";
import { getCurrentSession } from "@/lib/session";
import { addPlayerSkin, removePlayerSkin, selectPlayerSkin } from "@/lib/data-store";

const MAX_SKIN_BYTES = 512 * 1024; // 512 KB (plenty for 64x64 or 128x128 HD Bedrock PNGs)
const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

export async function POST(req: Request) {
  try {
    const sess = await getCurrentSession();
    if (!sess.authenticated || !sess.profile || !sess.profile.inviteVerified) {
      return NextResponse.json({ ok: false, error: "Sign in as a verified Realm member first." }, { status: 401 });
    }

    const form = await req.formData();
    const file = form.get("file");
    const rawLabel = String(form.get("label") || "").trim();

    if (!(file instanceof File)) {
      return NextResponse.json({ ok: false, error: "Attach a Minecraft .png skin file." }, { status: 400 });
    }
    if (file.size <= 0 || file.size > MAX_SKIN_BYTES) {
      return NextResponse.json({ ok: false, error: "Skin file must be a PNG under 512 KB." }, { status: 400 });
    }

    const bytes = Buffer.from(await file.arrayBuffer());
    if (bytes.length < 24 || !bytes.subarray(0, 8).equals(PNG_MAGIC)) {
      return NextResponse.json({ ok: false, error: "File must be a valid .PNG Minecraft skin." }, { status: 400 });
    }

    // Validate PNG IHDR dimensions (standard 64x64, legacy 64x32, or HD Bedrock 128x128)
    const width = bytes.readUInt32BE(16);
    const height = bytes.readUInt32BE(20);
    const validDims =
      (width === 64 && (height === 64 || height === 32)) ||
      (width === 128 && (height === 128 || height === 64));
    if (!validDims) {
      return NextResponse.json(
        {
          ok: false,
          error: `Expected a 64×64, 64×32, or 128×128 Minecraft skin PNG (got ${width}×${height}).`,
        },
        { status: 400 }
      );
    }

    const safeTag = (sess.profile.gamertag || sess.profile.userId)
      .replace(/[^a-zA-Z0-9_-]/g, "")
      .slice(0, 20) || "player";
    const filename = `${safeTag}-${Date.now()}-${crypto.randomBytes(3).toString("hex")}.png`;

    let url = "";
    if (process.env.BLOB_READ_WRITE_TOKEN) {
      const blob = await put(`chibi-zone/skins/${filename}`, bytes, {
        access: "public",
        contentType: "image/png",
      });
      url = blob.url;
    } else {
      const outDir = path.join(process.cwd(), "public", "uploads", "skins");
      fs.mkdirSync(outDir, { recursive: true });
      fs.writeFileSync(path.join(outDir, filename), bytes);
      url = `/uploads/skins/${filename}`;
    }

    const cleanName =
      rawLabel ||
      file.name.replace(/\.png$/i, "").replace(/[_-]+/g, " ").trim().slice(0, 24) ||
      "Custom Skin";

    const profile = await addPlayerSkin(sess.profile.userId, { label: cleanName, url });
    return NextResponse.json({ ok: true, profile });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Skin upload failed." },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request) {
  try {
    const sess = await getCurrentSession();
    if (!sess.authenticated || !sess.profile) {
      return NextResponse.json({ ok: false, error: "Sign in first." }, { status: 401 });
    }
    const body = (await req.json().catch(() => ({}))) as { skinUrl?: string };
    const profile = await selectPlayerSkin(sess.profile.userId, String(body.skinUrl || ""));
    return NextResponse.json({ ok: true, profile });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Could not select skin." },
      { status: 400 }
    );
  }
}

export async function DELETE(req: Request) {
  try {
    const sess = await getCurrentSession();
    if (!sess.authenticated || !sess.profile) {
      return NextResponse.json({ ok: false, error: "Sign in first." }, { status: 401 });
    }
    const { searchParams } = new URL(req.url);
    const id = (searchParams.get("id") || "").trim();
    if (!id) {
      return NextResponse.json({ ok: false, error: "Missing skin id." }, { status: 400 });
    }
    const profile = await removePlayerSkin(sess.profile.userId, id);
    return NextResponse.json({ ok: true, profile });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Could not remove skin." },
      { status: 400 }
    );
  }
}
