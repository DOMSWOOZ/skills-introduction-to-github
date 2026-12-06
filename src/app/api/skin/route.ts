import { NextResponse } from "next/server";

const ALLOWED_BLOB_HOST_RE = /^https:\/\/[a-z0-9-]+\.public\.blob\.vercel-storage\.com\//i;
const ALLOWED_MOJANG_TEX_RE = /^https?:\/\/textures\.minecraft\.net\/texture\/[a-f0-9]+$/i;

async function fetchTexturePng(url: string): Promise<ArrayBuffer | null> {
  const safeUrl = url.replace(/^http:\/\//i, "https://");
  try {
    const res = await fetch(safeUrl, {
      headers: { "User-Agent": "ChibiZoneRealm/1.0" },
      next: { revalidate: 3600 },
    });
    if (!res.ok) return null;
    const buf = await res.arrayBuffer();
    if (buf.byteLength < 64 || buf.byteLength > 2 * 1024 * 1024) return null;
    return buf;
  } catch {
    return null;
  }
}

async function resolveGeyserSkinUrl(gamertag: string): Promise<string | null> {
  try {
    const xRes = await fetch(
      `https://api.geysermc.org/v2/xbox/xuid/${encodeURIComponent(gamertag)}`,
      { headers: { "User-Agent": "ChibiZoneRealm/1.0" }, next: { revalidate: 3600 } }
    );
    if (!xRes.ok) return null;
    const xData = (await xRes.json().catch(() => null)) as { xuid?: number | string } | null;
    if (!xData?.xuid) return null;

    const sRes = await fetch(
      `https://api.geysermc.org/v2/skin/${encodeURIComponent(String(xData.xuid))}`,
      { headers: { "User-Agent": "ChibiZoneRealm/1.0" }, next: { revalidate: 3600 } }
    );
    if (!sRes.ok) return null;
    const sData = (await sRes.json().catch(() => null)) as { texture_id?: string } | null;
    if (!sData?.texture_id) return null;
    return `https://textures.minecraft.net/texture/${sData.texture_id}`;
  } catch {
    return null;
  }
}

async function resolveMojangSkinUrl(gamertag: string): Promise<string | null> {
  try {
    const pRes = await fetch(
      `https://api.mojang.com/users/profiles/minecraft/${encodeURIComponent(gamertag)}`,
      { headers: { "User-Agent": "ChibiZoneRealm/1.0" }, next: { revalidate: 3600 } }
    );
    if (!pRes.ok) return null;
    const pData = (await pRes.json().catch(() => null)) as { id?: string } | null;
    if (!pData?.id) return null;

    const sRes = await fetch(
      `https://sessionserver.mojang.com/session/minecraft/profile/${encodeURIComponent(pData.id)}`,
      { headers: { "User-Agent": "ChibiZoneRealm/1.0" }, next: { revalidate: 3600 } }
    );
    if (!sRes.ok) return null;
    const sData = (await sRes.json().catch(() => null)) as {
      properties?: Array<{ name?: string; value?: string }>;
    } | null;
    const texProp = sData?.properties?.find((p) => p.name === "textures" && p.value);
    if (!texProp?.value) return null;
    const decoded = JSON.parse(Buffer.from(texProp.value, "base64").toString("utf8")) as {
      textures?: { SKIN?: { url?: string } };
    };
    const url = decoded?.textures?.SKIN?.url;
    return url && ALLOWED_MOJANG_TEX_RE.test(url) ? url.replace(/^http:\/\//i, "https://") : null;
  } catch {
    return null;
  }
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const blobUrl = (searchParams.get("url") || "").trim();
  const gamertag = (searchParams.get("gamertag") || "").trim();

  // Mode 1: CORS-safe proxy for player's own uploaded Vercel Blob skin PNG
  if (blobUrl) {
    if (!ALLOWED_BLOB_HOST_RE.test(blobUrl)) {
      return NextResponse.json({ ok: false, error: "Invalid skin URL." }, { status: 400 });
    }
    const png = await fetchTexturePng(blobUrl);
    if (!png) {
      return NextResponse.json({ ok: false, error: "Skin not found." }, { status: 404 });
    }
    return new NextResponse(png, {
      status: 200,
      headers: {
        "Content-Type": "image/png",
        "Cache-Control": "public, max-age=86400, s-maxage=86400",
      },
    });
  }

  // Mode 2: Live official Bedrock (GeyserMC) -> Mojang lookup for player's own Gamertag
  if (!gamertag || !/^[a-zA-Z0-9_ .-]{2,24}$/.test(gamertag)) {
    return NextResponse.json({ ok: false, error: "Invalid gamertag." }, { status: 400 });
  }

  const texUrl =
    (await resolveGeyserSkinUrl(gamertag)) || (await resolveMojangSkinUrl(gamertag));
  if (!texUrl) {
    return NextResponse.json({ ok: false, error: "No public skin cached for gamertag." }, { status: 404 });
  }

  const png = await fetchTexturePng(texUrl);
  if (!png) {
    return NextResponse.json({ ok: false, error: "Could not download skin texture." }, { status: 404 });
  }

  return new NextResponse(png, {
    status: 200,
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "public, max-age=3600, s-maxage=3600",
    },
  });
}
