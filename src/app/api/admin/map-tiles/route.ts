import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { put } from "@vercel/blob";
import { z } from "zod";
import { getCurrentSession } from "@/lib/session";
import { getMapSnapshot, saveMapSnapshot, type MapTileManifestDto } from "@/lib/data-store";

const MAX_TILE_BYTES = 4 * 1024 * 1024; // 4 MB safety limit under Vercel Serverless 4.5 MB cap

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

async function authorizeTileSync(req: Request): Promise<{ ok: boolean; actor: string }> {
  if (hasValidSyncBearer(req)) {
    return { ok: true, actor: "Local Tile Auto-Sync" };
  }
  const sess = await getCurrentSession();
  if (sess.authenticated && sess.profile && sess.profile.role === "OPERATOR") {
    return {
      ok: true,
      actor: `Admin Tile Sync (${sess.profile.gamertag || sess.profile.discordUsername})`,
    };
  }
  return { ok: false, actor: "" };
}

const ManifestSchema = z.object({
  version: z.string().min(1).max(64),
  tileBaseUrl: z.string().min(1).max(500),
  minZoom: z.number().int().min(-8).max(4),
  maxZoom: z.number().int().min(-8).max(4),
  tilePx: z.number().int().min(64).max(1024).default(256),
  gridByZoom: z.record(z.string(), z.number().int().min(1).max(16)),
  tiles: z.record(
    z.string(),
    z.array(z.tuple([z.number().int(), z.number().int(), z.string().min(1).max(32)]))
  ),
  bounds: z.object({
    minX: z.number().finite(),
    maxX: z.number().finite(),
    minZ: z.number().finite(),
    maxZ: z.number().finite(),
    coreMinX: z.number().finite(),
    coreMaxX: z.number().finite(),
    coreMinZ: z.number().finite(),
    coreMaxZ: z.number().finite(),
  }),
  totalChunks: z.number().int().nonnegative().optional(),
  worldName: z.string().max(120).optional(),
});

const CommitSchema = z.object({
  tileManifest: ManifestSchema,
  imageUrl: z.string().max(500).optional(),
  sourceLabel: z.string().max(80).optional(),
});

export async function GET() {
  try {
    const snapshot = await getMapSnapshot();
    return NextResponse.json({ ok: true, snapshot });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Failed to load tile manifest." },
      { status: 500 }
    );
  }
}

/**
 * POST /api/admin/map-tiles — Upload a single stitched super-tile WebP image.
 * Deterministic path allows incremental updates (only changed super-tiles are re-uploaded).
 */
export async function POST(req: Request) {
  try {
    const auth = await authorizeTileSync(req);
    if (!auth.ok) {
      return NextResponse.json(
        { ok: false, error: "Operator access or valid MAP_SYNC_SECRET required." },
        { status: 403 }
      );
    }

    const formData = await req.formData();
    const file = formData.get("file");
    const z = Number.parseInt(String(formData.get("z") ?? ""), 10);
    const sx = Number.parseInt(String(formData.get("sx") ?? ""), 10);
    const sz = Number.parseInt(String(formData.get("sz") ?? ""), 10);

    if (
      !Number.isInteger(z) ||
      z < -8 ||
      z > 4 ||
      !Number.isInteger(sx) ||
      Math.abs(sx) > 2000 ||
      !Number.isInteger(sz) ||
      Math.abs(sz) > 2000
    ) {
      return NextResponse.json({ ok: false, error: "Invalid tile coordinates." }, { status: 400 });
    }

    if (!(file instanceof File)) {
      return NextResponse.json({ ok: false, error: "Missing super-tile file." }, { status: 400 });
    }
    if (file.type && file.type !== "image/webp" && file.type !== "application/octet-stream") {
      return NextResponse.json({ ok: false, error: "Only WebP tiles are supported." }, { status: 400 });
    }
    if (file.size > MAX_TILE_BYTES) {
      return NextResponse.json(
        { ok: false, error: "Super-tile must be 4 MB or smaller." },
        { status: 400 }
      );
    }

    const relPath = `z${z}/st.${sx}.${sz}.webp`;
    let url = "";
    let tileBaseUrl = "";
    let storage: "vercel-blob" | "local-dev" = "local-dev";

    if (process.env.BLOB_READ_WRITE_TOKEN) {
      const blob = await put(`chibi-zone/map-tiles/${relPath}`, file, {
        access: "public",
        addRandomSuffix: false,
        allowOverwrite: true,
        contentType: "image/webp",
        cacheControlMaxAge: 31536000,
      });
      url = blob.url;
      const idx = blob.url.indexOf(`/z${z}/st.`);
      tileBaseUrl = idx > 0 ? blob.url.slice(0, idx) : blob.url.replace(/\/z-?\d+\/st\..+$/, "");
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
      const outFile = path.join(process.cwd(), "public", "uploads", "map-tiles", `z${z}`, `st.${sx}.${sz}.webp`);
      fs.mkdirSync(path.dirname(outFile), { recursive: true });
      const bytes = Buffer.from(await file.arrayBuffer());
      fs.writeFileSync(outFile, bytes);
      url = `/uploads/map-tiles/${relPath}`;
      tileBaseUrl = "/uploads/map-tiles";
      storage = "local-dev";
    }

    return NextResponse.json(
      { ok: true, url, tileBaseUrl, z, sx, sz, storage },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Map tile upload failed." },
      { status: 500 }
    );
  }
}

/**
 * PUT /api/admin/map-tiles — Commit the full multi-zoom tile manifest into realm_settings.
 */
export async function PUT(req: Request) {
  try {
    const auth = await authorizeTileSync(req);
    if (!auth.ok) {
      return NextResponse.json(
        { ok: false, error: "Operator access or valid MAP_SYNC_SECRET required." },
        { status: 403 }
      );
    }

    const body = await req.json().catch(() => null);
    const parsed = CommitSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: parsed.error.issues[0]?.message || "Invalid tile manifest payload." },
        { status: 400 }
      );
    }

    const manifest: MapTileManifestDto = {
      ...parsed.data.tileManifest,
      tileBaseUrl: parsed.data.tileManifest.tileBaseUrl.replace(/\/+$/, ""),
    };

    const snapshot = await saveMapSnapshot({
      imageUrl: parsed.data.imageUrl,
      sourceLabel: parsed.data.sourceLabel || auth.actor,
      tileManifest: manifest,
    });

    return NextResponse.json({ ok: true, snapshot }, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Failed to save tile manifest." },
      { status: 500 }
    );
  }
}
