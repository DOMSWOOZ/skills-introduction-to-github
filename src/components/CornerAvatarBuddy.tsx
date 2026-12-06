"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { ChevronDown, ChevronUp, Plus, Trash2, Upload } from "lucide-react";
import { useRealm } from "./RealmProvider";

interface FaceMap {
  front: string;
  back: string;
  right: string;
  left: string;
  top: string;
  bottom: string;
}

interface SkinTextureSet {
  head: FaceMap;
  hat: FaceMap | null;
  torso: FaceMap;
  rArm: FaceMap;
  lArm: FaceMap;
  rLeg: FaceMap;
  lLeg: FaceMap;
  headPreview: string;
}

function makeCanvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d")!;
  ctx.imageSmoothingEnabled = false;
  return { c, ctx };
}

function fillRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

/** Faithful 64x64 Bedrock skin for DOMSWOOZ (used automatically if no custom PNG uploaded yet) */
function buildDomswoozSkinCanvas(): HTMLCanvasElement {
  const { c, ctx } = makeCanvas(64, 64);
  // Jet-black messy parted hair wrap
  fillRect(ctx, 0, 0, 32, 16, "#16161C");
  fillRect(ctx, 2, 2, 3, 2, "#24242E");
  fillRect(ctx, 10, 1, 4, 2, "#22222C");
  fillRect(ctx, 25, 3, 4, 3, "#22222C");
  // Pale anime mask face + bangs + glowing crimson left eye
  fillRect(ctx, 8, 10, 8, 6, "#EBE8EE");
  fillRect(ctx, 8, 10, 2, 4, "#16161C");
  fillRect(ctx, 14, 10, 2, 3, "#16161C");
  fillRect(ctx, 9, 10, 3, 1, "#16161C");
  fillRect(ctx, 12, 11, 2, 1, "#16161C");
  fillRect(ctx, 9, 12, 2, 1, "#2A2A34");
  fillRect(ctx, 10, 12, 1, 1, "#09090C");
  fillRect(ctx, 13, 12, 2, 1, "#FFFFFF");
  fillRect(ctx, 13, 12, 1, 1, "#EF4444");
  fillRect(ctx, 11, 14, 2, 1, "#CFCAD6");
  // Black tuxedo + crisp white V-front + crimson vest
  fillRect(ctx, 16, 16, 24, 16, "#16161D");
  fillRect(ctx, 22, 20, 4, 4, "#F5F5F7");
  fillRect(ctx, 23, 24, 2, 2, "#F5F5F7");
  fillRect(ctx, 21, 25, 6, 6, "#DC2626");
  fillRect(ctx, 22, 25, 4, 2, "#EF4444");
  fillRect(ctx, 21, 31, 6, 1, "#991B1B");
  fillRect(ctx, 20, 20, 2, 12, "#1F1F28");
  fillRect(ctx, 26, 20, 2, 12, "#1F1F28");
  fillRect(ctx, 23, 21, 2, 1, "#111116");
  // Tuxedo sleeves + white cuffs + pale hands
  fillRect(ctx, 40, 16, 16, 16, "#181820");
  fillRect(ctx, 32, 48, 16, 16, "#181820");
  fillRect(ctx, 40, 29, 16, 1, "#EDEBE4");
  fillRect(ctx, 40, 30, 16, 2, "#DFD8D5");
  fillRect(ctx, 32, 61, 16, 1, "#EDEBE4");
  fillRect(ctx, 32, 62, 16, 2, "#DFD8D5");
  // Dark dress trousers + shoes
  fillRect(ctx, 0, 16, 16, 16, "#191922");
  fillRect(ctx, 16, 48, 16, 16, "#191922");
  fillRect(ctx, 0, 29, 16, 3, "#0E0E13");
  fillRect(ctx, 16, 61, 16, 3, "#0E0E13");
  return c;
}

/** Neutral dark-stone Ore UI starter skin shown only when a Bedrock player has no cached skin & hasn't uploaded one yet */
function buildNeutralStarterSkinCanvas(): HTMLCanvasElement {
  const { c, ctx } = makeCanvas(64, 64);
  fillRect(ctx, 0, 0, 32, 16, "#2C2E35");
  fillRect(ctx, 8, 8, 8, 8, "#3B3E47");
  fillRect(ctx, 8, 8, 8, 2, "#1D1E23");
  fillRect(ctx, 9, 11, 2, 2, "#6BC349");
  fillRect(ctx, 13, 11, 2, 2, "#6BC349");
  fillRect(ctx, 11, 14, 2, 1, "#22242A");
  fillRect(ctx, 16, 16, 24, 16, "#25272D");
  fillRect(ctx, 21, 22, 6, 4, "#3C8527");
  fillRect(ctx, 22, 23, 4, 2, "#6BC349");
  fillRect(ctx, 40, 16, 16, 16, "#2D3038");
  fillRect(ctx, 32, 48, 16, 16, "#2D3038");
  fillRect(ctx, 0, 16, 16, 16, "#1D1F24");
  fillRect(ctx, 16, 48, 16, 16, "#1D1F24");
  fillRect(ctx, 0, 29, 16, 3, "#111216");
  fillRect(ctx, 16, 61, 16, 3, "#111216");
  return c;
}

function cropRegion(
  skin: HTMLCanvasElement,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  uScale: number
): { url: string; hasOpaquePixels: boolean } {
  const pxW = sw * uScale;
  const pxH = sh * uScale;
  const { c, ctx } = makeCanvas(pxW, pxH);
  ctx.drawImage(skin, sx * uScale, sy * uScale, pxW, pxH, 0, 0, pxW, pxH);
  const data = ctx.getImageData(0, 0, pxW, pxH).data;
  let hasOpaque = false;
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] > 20) {
      hasOpaque = true;
      break;
    }
  }
  return { url: c.toDataURL("image/png"), hasOpaquePixels: hasOpaque };
}

function extractTextureSet(skin: HTMLCanvasElement): SkinTextureSet {
  const uScale = Math.max(1, Math.round(skin.width / 64));
  const isLegacy64x32 = skin.height / uScale < 48;
  const f = (x: number, y: number, w: number, h: number) => cropRegion(skin, x, y, w, h, uScale).url;

  const head: FaceMap = {
    front: f(8, 8, 8, 8),
    back: f(24, 8, 8, 8),
    right: f(0, 8, 8, 8),
    left: f(16, 8, 8, 8),
    top: f(8, 0, 8, 8),
    bottom: f(16, 0, 8, 8),
  };

  // Second-layer 3D Hat/Hair overlay (only attach if the skin actually has non-empty overlay pixels)
  const hatFront = cropRegion(skin, 40, 8, 8, 8, uScale);
  const hatBack = cropRegion(skin, 56, 8, 8, 8, uScale);
  const hatRight = cropRegion(skin, 32, 8, 8, 8, uScale);
  const hatLeft = cropRegion(skin, 48, 8, 8, 8, uScale);
  const hatTop = cropRegion(skin, 40, 0, 8, 8, uScale);
  const hatBottom = cropRegion(skin, 48, 0, 8, 8, uScale);
  const hasHat =
    hatFront.hasOpaquePixels ||
    hatBack.hasOpaquePixels ||
    hatRight.hasOpaquePixels ||
    hatLeft.hasOpaquePixels ||
    hatTop.hasOpaquePixels;

  const hat: FaceMap | null = hasHat
    ? {
        front: hatFront.url,
        back: hatBack.url,
        right: hatRight.url,
        left: hatLeft.url,
        top: hatTop.url,
        bottom: hatBottom.url,
      }
    : null;

  // Composite head + hat for crisp mini icon preview
  const { c: headPrev, ctx: hpCtx } = makeCanvas(8 * uScale, 8 * uScale);
  hpCtx.drawImage(skin, 8 * uScale, 8 * uScale, 8 * uScale, 8 * uScale, 0, 0, 8 * uScale, 8 * uScale);
  if (hasHat) {
    hpCtx.drawImage(skin, 40 * uScale, 8 * uScale, 8 * uScale, 8 * uScale, 0, 0, 8 * uScale, 8 * uScale);
  }

  const rArm: FaceMap = {
    front: f(44, 20, 4, 12),
    back: f(52, 20, 4, 12),
    right: f(40, 20, 4, 12),
    left: f(48, 20, 4, 12),
    top: f(44, 16, 4, 4),
    bottom: f(48, 16, 4, 4),
  };
  const lArm: FaceMap = isLegacy64x32
    ? rArm
    : {
        front: f(36, 52, 4, 12),
        back: f(44, 52, 4, 12),
        right: f(32, 52, 4, 12),
        left: f(40, 52, 4, 12),
        top: f(36, 48, 4, 4),
        bottom: f(40, 48, 4, 4),
      };

  const rLeg: FaceMap = {
    front: f(4, 20, 4, 12),
    back: f(12, 20, 4, 12),
    right: f(0, 20, 4, 12),
    left: f(8, 20, 4, 12),
    top: f(4, 16, 4, 4),
    bottom: f(8, 16, 4, 4),
  };
  const lLeg: FaceMap = isLegacy64x32
    ? rLeg
    : {
        front: f(20, 52, 4, 12),
        back: f(28, 52, 4, 12),
        right: f(16, 52, 4, 12),
        left: f(24, 52, 4, 12),
        top: f(20, 48, 4, 4),
        bottom: f(24, 48, 4, 4),
      };

  return {
    head,
    hat,
    torso: {
      front: f(20, 20, 8, 12),
      back: f(32, 20, 8, 12),
      right: f(16, 20, 4, 12),
      left: f(28, 20, 4, 12),
      top: f(20, 16, 8, 4),
      bottom: f(28, 16, 8, 4),
    },
    rArm,
    lArm,
    rLeg,
    lLeg,
    headPreview: headPrev.toDataURL("image/png"),
  };
}

function loadImageToCanvas(url: string): Promise<HTMLCanvasElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const w = img.naturalWidth >= 128 ? 128 : 64;
      const h = img.naturalHeight < img.naturalWidth * 0.75 ? w / 2 : w;
      const { c, ctx } = makeCanvas(w, h);
      ctx.drawImage(img, 0, 0, w, h);
      resolve(c);
    };
    img.onerror = () => reject(new Error("Could not load skin PNG."));
    img.src = url;
  });
}

function CubePart({
  w,
  h,
  d,
  scale,
  faces,
  transparent = false,
  className = "",
  style,
}: {
  w: number;
  h: number;
  d: number;
  scale: number;
  faces: FaceMap;
  transparent?: boolean;
  className?: string;
  style?: React.CSSProperties;
}) {
  const W = w * scale;
  const H = h * scale;
  const D = d * scale;
  const specs: Array<{
    key: keyof FaceMap;
    fw: number;
    fh: number;
    tf: string;
    shade: number;
    ox?: number;
    oy?: number;
  }> = [
    { key: "front", fw: W, fh: H, tf: `translateZ(${D / 2}px)`, shade: 1.0 },
    { key: "back", fw: W, fh: H, tf: `rotateY(180deg) translateZ(${D / 2}px)`, shade: 0.78 },
    { key: "right", fw: D, fh: H, tf: `rotateY(-90deg) translateZ(${W / 2}px)`, shade: 0.86, ox: (W - D) / 2 },
    { key: "left", fw: D, fh: H, tf: `rotateY(90deg) translateZ(${W / 2}px)`, shade: 0.9, ox: (W - D) / 2 },
    { key: "top", fw: W, fh: D, tf: `rotateX(90deg) translateZ(${H / 2}px)`, shade: 1.08, oy: (H - D) / 2 },
    { key: "bottom", fw: W, fh: D, tf: `rotateX(-90deg) translateZ(${H / 2}px)`, shade: 0.65, oy: (H - D) / 2 },
  ];

  return (
    <div
      className={className}
      style={{
        position: "absolute",
        width: `${W}px`,
        height: `${H}px`,
        transformStyle: "preserve-3d",
        ...style,
      }}
    >
      {specs.map((s) => (
        <div
          key={s.key}
          style={{
            position: "absolute",
            width: `${s.fw}px`,
            height: `${s.fh}px`,
            left: s.ox ? `${s.ox}px` : undefined,
            top: s.oy ? `${s.oy}px` : undefined,
            transform: s.tf,
            backgroundImage: `url(${faces[s.key]})`,
            backgroundSize: "100% 100%",
            imageRendering: "pixelated",
            backfaceVisibility: transparent ? "visible" : "hidden",
            filter: `brightness(${s.shade})`,
          }}
        />
      ))}
    </div>
  );
}

export function CornerAvatarBuddy() {
  const pathname = usePathname();
  const { me, refreshMe, notify } = useRealm();
  const profile = me?.profile || null;

  const [collapsed, setCollapsed] = useState(false);
  const [wardrobeOpen, setWardrobeOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [textures, setTextures] = useState<SkinTextureSet | null>(null);
  const [skinSourceNote, setSkinSourceNote] = useState<string>("");

  const mountRef = useRef<HTMLDivElement>(null);
  const rigRef = useRef<HTMLDivElement>(null);
  const headRef = useRef<HTMLDivElement>(null);
  const rArmRef = useRef<HTMLDivElement>(null);
  const lArmRef = useRef<HTMLDivElement>(null);
  const rLegRef = useRef<HTMLDivElement>(null);
  const lLegRef = useRef<HTMLDivElement>(null);
  const pointerRef = useRef({ x: 300, y: 260 });
  const animStateRef = useRef({ yaw: -12, pitch: -4, celebrateUntil: 0 });

  // Respect desktop vs mobile default collapse state + saved user preference
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("chibi_corner_buddy_collapsed");
      if (saved === "1") setCollapsed(true);
      else if (saved === "0") setCollapsed(false);
      else if (window.innerWidth < 1024) setCollapsed(true);
    } catch {
      // Ignore storage restrictions
    }
  }, []);

  const toggleCollapsed = useCallback(() => {
    setCollapsed((prev) => {
      const next = !prev;
      if (next) setWardrobeOpen(false);
      try {
        window.localStorage.setItem("chibi_corner_buddy_collapsed", next ? "1" : "0");
      } catch {
        // Ignore
      }
      return next;
    });
  }, []);

  const gamertag = profile?.gamertag?.trim() || "";
  const activeSkinUrl = profile?.skinUrl?.trim() || "";
  const savedSkins = useMemo(
    () => (Array.isArray(profile?.savedSkins) ? profile.savedSkins : []),
    [profile?.savedSkins]
  );

  // Resolve ONLY this player's own real skin (uploaded skin -> live Geyser/Mojang lookup -> DOMSWOOZ exact skin or neutral starter)
  useEffect(() => {
    if (!profile || !profile.inviteVerified) return;
    let cancelled = false;

    async function loadPlayerSkin() {
      // 1. Player's own active uploaded skin
      if (activeSkinUrl) {
        try {
          const proxyUrl = activeSkinUrl.startsWith("https://")
            ? `/api/skin?url=${encodeURIComponent(activeSkinUrl)}`
            : activeSkinUrl;
          const canvas = await loadImageToCanvas(proxyUrl);
          if (!cancelled) {
            setTextures(extractTextureSet(canvas));
            setSkinSourceNote("MY UPLOADED SKIN");
          }
          return;
        } catch {
          // Fall through to live lookup
        }
      }

      // 2. Live official Minecraft Bedrock (GeyserMC) / Mojang lookup for this player's Gamertag
      if (gamertag) {
        try {
          const canvas = await loadImageToCanvas(`/api/skin?gamertag=${encodeURIComponent(gamertag)}`);
          if (!cancelled) {
            setTextures(extractTextureSet(canvas));
            setSkinSourceNote("LIVE MINECRAFT SKIN");
          }
          return;
        } catch {
          // Not cached in public registries yet
        }
      }

      // 3. Player-specific fallback (DOMSWOOZ exact Bedrock tuxedo skin, or neutral stone starter awaiting upload)
      if (!cancelled) {
        const isDomswooz = gamertag.toLowerCase() === "domswooz";
        const canvas = isDomswooz ? buildDomswoozSkinCanvas() : buildNeutralStarterSkinCanvas();
        setTextures(extractTextureSet(canvas));
        setSkinSourceNote(isDomswooz ? "DOMSWOOZ SKIN" : "UPLOAD YOUR .PNG SKIN");
      }
    }

    void loadPlayerSkin();
    return () => {
      cancelled = true;
    };
  }, [profile, activeSkinUrl, gamertag]);

  // Cursor tracking + idle breathing + celebration wave animation loop
  useEffect(() => {
    if (collapsed || !textures) return;

    const onPointerMove = (e: PointerEvent) => {
      pointerRef.current.x = e.clientX;
      pointerRef.current.y = e.clientY;
    };
    const onCelebrate = () => {
      animStateRef.current.celebrateUntil = performance.now() + 1250;
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("chibi:celebrate", onCelebrate);

    let rafId = 0;
    const tick = (now: number) => {
      const mount = mountRef.current;
      const rig = rigRef.current;
      const head = headRef.current;
      const rArm = rArmRef.current;
      const lArm = lArmRef.current;
      const rLeg = rLegRef.current;
      const lLeg = lLegRef.current;

      if (mount && rig && head && rArm && lArm && rLeg && lLeg) {
        const rect = mount.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          const headCx = rect.left + rect.width * 0.5;
          const headCy = rect.top + rect.height * 0.25;
          const dx = (pointerRef.current.x - headCx) / Math.max(260, window.innerWidth * 0.42);
          const dy = (pointerRef.current.y - headCy) / Math.max(220, window.innerHeight * 0.42);

          const targetYaw = Math.max(-40, Math.min(40, dx * 44));
          const targetPitch = Math.max(-24, Math.min(22, -dy * 26));

          const st = animStateRef.current;
          st.yaw += (targetYaw - st.yaw) * 0.14;
          st.pitch += (targetPitch - st.pitch) * 0.14;

          const t = now * 0.001;
          const celebrating = now < st.celebrateUntil;
          const celPhase = celebrating ? 1 - (st.celebrateUntil - now) / 1250 : 0;

          const bodyYaw = -12 + st.yaw * 0.2;
          const jumpY = celebrating
            ? -Math.abs(Math.sin(celPhase * Math.PI * 2)) * 18
            : Math.sin(t * 2.1) * 1.4;

          rig.style.transform = `translateY(${jumpY.toFixed(1)}px) rotateY(${bodyYaw.toFixed(2)}deg) rotateX(-3deg)`;
          head.style.transform = `rotateY(${(st.yaw * 0.8).toFixed(2)}deg) rotateX(${st.pitch.toFixed(2)}deg)`;

          const idleSwing = Math.sin(t * 2.1) * 4.2;
          const idleZ = 2.8 + Math.sin(t * 1.6) * 1.8;

          if (celebrating) {
            const wave = 148 + Math.sin(celPhase * Math.PI * 6) * 26;
            rArm.style.transform = `rotateX(${wave.toFixed(1)}deg) rotateZ(-14deg)`;
            lArm.style.transform = `rotateX(${(-18 + idleSwing).toFixed(1)}deg) rotateZ(12deg)`;
            rLeg.style.transform = `rotateX(${(Math.sin(celPhase * Math.PI * 2) * 14).toFixed(1)}deg)`;
            lLeg.style.transform = `rotateX(${(-Math.sin(celPhase * Math.PI * 2) * 14).toFixed(1)}deg)`;
          } else {
            rArm.style.transform = `rotateX(${idleSwing.toFixed(2)}deg) rotateZ(${(-idleZ).toFixed(2)}deg)`;
            lArm.style.transform = `rotateX(${(-idleSwing).toFixed(2)}deg) rotateZ(${idleZ.toFixed(2)}deg)`;
            rLeg.style.transform = "rotateX(0deg)";
            lLeg.style.transform = "rotateX(0deg)";
          }
        }
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("chibi:celebrate", onCelebrate);
    };
  }, [collapsed, textures]);

  async function handleUploadSkin(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/me/skin", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || "Skin upload failed.", "error");
        return;
      }
      await refreshMe();
      animStateRef.current.celebrateUntil = performance.now() + 1250;
      notify("Your Minecraft skin is live on your Corner Buddy!", "emerald");
    } finally {
      setUploading(false);
    }
  }

  async function handleSelectSkin(skinUrl: string) {
    const res = await fetch("/api/me/skin", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ skinUrl }),
    });
    if (res.ok) {
      await refreshMe();
      animStateRef.current.celebrateUntil = performance.now() + 900;
      notify(skinUrl ? "Switched to your saved skin!" : "Switched to your default live skin!", "emerald");
    }
  }

  async function handleRemoveSkin(id: string) {
    const res = await fetch(`/api/me/skin?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (res.ok) {
      await refreshMe();
      notify("Removed saved skin.", "emerald");
    }
  }

  // Only render for verified signed-in members, and stay clear of /admin
  if (!me?.authenticated || !profile || !profile.inviteVerified || pathname?.startsWith("/admin")) {
    return null;
  }

  const displayName = gamertag || profile.discordUsername;
  const scale = 4.35; // Crisp compact Corner Buddy (70px wide x 140px tall 3D rig)

  // MINIMIZED STEPPED-VOXEL ORE UI PILL
  if (collapsed) {
    return (
      <div className="fixed bottom-16 md:bottom-4 right-4 z-30 select-none">
        <button
          type="button"
          onClick={toggleCollapsed}
          title="Open 3D Corner Buddy"
          className="group relative flex items-center gap-2.5 bg-[#141518] border-2 border-[#09090A] outline outline-2 outline-[#3C8527] hover:outline-[#6BC349] px-2.5 py-2 cursor-pointer transition-all"
          style={{
            boxShadow: "inset 0 2px 0 #2E2F34, inset 0 -3px 0 #09090A",
          }}
        >
          <span className="w-7 h-7 bg-[#0B0B0D] border-2 border-[#6BC349] overflow-hidden shrink-0 flex items-center justify-center">
            {textures?.headPreview ? (
              <img src={textures.headPreview} alt="" className="w-full h-full pixel-art object-cover" />
            ) : (
              <img src={profile.avatarUrl || "/assets/creeper-128.png"} alt="" className="w-full h-full pixel-art object-cover" />
            )}
          </span>
          <div className="text-left leading-none">
            <div className="font-mojangles text-[11px] text-[#EDEBE4] uppercase">{displayName}</div>
            <div className="font-mono text-[10px] text-[#6BC349] tabular-nums mt-0.5">
              {profile.emeraldBalance.toLocaleString()} EM
            </div>
          </div>
          <ChevronUp className="w-3.5 h-3.5 text-[#6BC349]" />
        </button>
      </div>
    );
  }

  return (
    <aside
      aria-label="3D Player Corner Buddy"
      className="fixed bottom-16 md:bottom-4 right-4 z-30 w-[212px] select-none"
    >
      {/* Layer 1: Corner UMI Registration Crop Brackets */}
      <span className="pointer-events-none absolute -top-1.5 -left-1.5 w-3 h-3 border-t-2 border-l-2 border-[#6BC349]" />
      <span className="pointer-events-none absolute -top-1.5 -right-1.5 w-3 h-3 border-t-2 border-r-2 border-[#6BC349]" />
      <span className="pointer-events-none absolute -bottom-1.5 -left-1.5 w-3 h-3 border-b-2 border-l-2 border-[#6BC349]" />
      <span className="pointer-events-none absolute -bottom-1.5 -right-1.5 w-3 h-3 border-b-2 border-r-2 border-[#6BC349]" />

      {/* Layer 2: Stepped-Voxel Ore UI Notched Outer Chassis */}
      <div
        className="bg-[#09090A] p-[3px]"
        style={{
          clipPath:
            "polygon(6px 0, calc(100% - 6px) 0, calc(100% - 6px) 3px, calc(100% - 3px) 3px, calc(100% - 3px) 6px, 100% 6px, 100% calc(100% - 6px), calc(100% - 3px) calc(100% - 6px), calc(100% - 3px) calc(100% - 3px), calc(100% - 6px) calc(100% - 3px), calc(100% - 6px) 100%, 6px 100%, 6px calc(100% - 3px), 3px calc(100% - 3px), 3px calc(100% - 6px), 0 calc(100% - 6px), 0 6px, 3px 6px, 3px 3px, 6px 3px)",
        }}
      >
        {/* Emerald Armor Bevel Shell */}
        <div
          className="p-[3px]"
          style={{
            background: "linear-gradient(180deg, #6BC349 0%, #3C8527 52%, #1D4D13 100%)",
            borderTop: "2px solid #A3E4B7",
          }}
        >
          {/* Warm Dark-Stone Ore UI Inner Core */}
          <div
            className="border-2 border-[#09090A] flex flex-col"
            style={{
              background: "linear-gradient(180deg, #1E1E20 0%, #161619 54%, #0E0E10 100%)",
              boxShadow: "inset 2px 2px 0 #2E2F33, inset -2px -2px 0 #09090A",
            }}
          >
            {/* Layer 4: Plain-English Telemetry Header + UMI Bone-Cream Emerald Keycap */}
            <div className="px-2.5 py-1.5 bg-[#121215] border-b-2 border-[#09090A] flex items-center justify-between gap-1.5">
              <span className="font-mojangles text-[11px] text-[#EDEBE4] uppercase truncate max-w-[92px]">
                {displayName}
              </span>
              <div className="flex items-center gap-1 shrink-0">
                <span
                  className="px-1.5 py-0.5 bg-[#EDEBE4] text-[#09090A] font-mojangles text-[10px] font-bold tabular-nums border border-[#09090A]"
                  style={{ boxShadow: "inset 0 1px 0 #FFFFFF, inset 0 -2px 0 #8C8D90" }}
                >
                  {profile.emeraldBalance.toLocaleString()} EM
                </span>
                <button
                  type="button"
                  onClick={toggleCollapsed}
                  aria-label="Minimize Corner Buddy"
                  className="p-0.5 bg-[#1B1C20] border border-[#09090A] text-[#9CA3AF] hover:text-[#6BC349] cursor-pointer"
                >
                  <ChevronDown className="w-3 h-3" />
                </button>
              </div>
            </div>

            {/* Layer 3 & 5: Recessed Dark-Stone Character Stage with Redstone Traces + 3D Cursor Rig */}
            <div
              className="relative mx-2 mt-2 border-2 border-[#09090A] overflow-hidden flex flex-col items-center pt-1.5 pb-2"
              style={{
                background:
                  "radial-gradient(circle at 50% 42%, rgba(107,195,73,0.14) 0%, #0D0D10 72%)",
                boxShadow: "inset 2px 2px 0 #26272C, inset -2px -2px 0 #09090A",
              }}
            >
              {/* Stepped 90°/45° Redstone & Emerald Circuit Traces */}
              <svg
                className="pointer-events-none absolute inset-0 w-full h-full opacity-55"
                viewBox="0 0 184 176"
                fill="none"
                shapeRendering="crispEdges"
              >
                <path d="M8 22 H30 V42 H44" stroke="#2A2B30" strokeWidth="2" />
                <rect x="42" y="40" width="4" height="4" fill="#EF4444" />
                <path d="M176 28 H152 V52 H138" stroke="#2A2B30" strokeWidth="2" />
                <rect x="136" y="50" width="4" height="4" fill="#6BC349" />
                <path d="M10 144 H36 V130" stroke="#2A2B30" strokeWidth="2" />
                <rect x="34" y="128" width="4" height="4" fill="#6BC349" />
                <path d="M174 148 H148 V134" stroke="#2A2B30" strokeWidth="2" />
                <rect x="146" y="132" width="4" height="4" fill="#EF4444" />
              </svg>

              {/* 3D Cursor-Tracking Articulated Voxel Character */}
              <div
                ref={mountRef}
                onClick={() => {
                  animStateRef.current.celebrateUntil = performance.now() + 1250;
                }}
                title="Click to wave! Move mouse to look around."
                className="relative w-[156px] h-[152px] flex items-center justify-center cursor-pointer"
                style={{ perspective: "760px" }}
              >
                {textures && (
                  <div
                    ref={rigRef}
                    style={{
                      position: "relative",
                      width: `${16 * scale}px`,
                      height: `${32 * scale}px`,
                      transformStyle: "preserve-3d",
                      willChange: "transform",
                    }}
                  >
                    {/* Head + Optional 3D Second-Layer Hat/Hair Overlay */}
                    <div
                      ref={headRef}
                      style={{
                        position: "absolute",
                        left: `${4 * scale}px`,
                        top: "0px",
                        width: `${8 * scale}px`,
                        height: `${8 * scale}px`,
                        transformOrigin: `50% ${8 * scale}px 0px`,
                        transformStyle: "preserve-3d",
                        willChange: "transform",
                      }}
                    >
                      <CubePart w={8} h={8} d={8} scale={scale} faces={textures.head} />
                      {textures.hat && (
                        <CubePart
                          w={8}
                          h={8}
                          d={8}
                          scale={scale * 1.07}
                          faces={textures.hat}
                          transparent
                          style={{
                            left: `${-0.28 * scale}px`,
                            top: `${-0.28 * scale}px`,
                          }}
                        />
                      )}
                    </div>

                    {/* Torso */}
                    <CubePart
                      w={8}
                      h={12}
                      d={4}
                      scale={scale}
                      faces={textures.torso}
                      style={{ left: `${4 * scale}px`, top: `${8 * scale}px` }}
                    />

                    {/* Right Arm */}
                    <div
                      ref={rArmRef}
                      style={{
                        position: "absolute",
                        left: "0px",
                        top: `${8 * scale}px`,
                        width: `${4 * scale}px`,
                        height: `${12 * scale}px`,
                        transformOrigin: `50% ${2 * scale}px 0px`,
                        transformStyle: "preserve-3d",
                        willChange: "transform",
                      }}
                    >
                      <CubePart w={4} h={12} d={4} scale={scale} faces={textures.rArm} />
                    </div>

                    {/* Left Arm */}
                    <div
                      ref={lArmRef}
                      style={{
                        position: "absolute",
                        left: `${12 * scale}px`,
                        top: `${8 * scale}px`,
                        width: `${4 * scale}px`,
                        height: `${12 * scale}px`,
                        transformOrigin: `50% ${2 * scale}px 0px`,
                        transformStyle: "preserve-3d",
                        willChange: "transform",
                      }}
                    >
                      <CubePart w={4} h={12} d={4} scale={scale} faces={textures.lArm} />
                    </div>

                    {/* Right Leg */}
                    <div
                      ref={rLegRef}
                      style={{
                        position: "absolute",
                        left: `${4 * scale}px`,
                        top: `${20 * scale}px`,
                        width: `${4 * scale}px`,
                        height: `${12 * scale}px`,
                        transformOrigin: "50% 0px 0px",
                        transformStyle: "preserve-3d",
                        willChange: "transform",
                      }}
                    >
                      <CubePart w={4} h={12} d={4} scale={scale} faces={textures.rLeg} />
                    </div>

                    {/* Left Leg */}
                    <div
                      ref={lLegRef}
                      style={{
                        position: "absolute",
                        left: `${8 * scale}px`,
                        top: `${20 * scale}px`,
                        width: `${4 * scale}px`,
                        height: `${12 * scale}px`,
                        transformOrigin: "50% 0px 0px",
                        transformStyle: "preserve-3d",
                        willChange: "transform",
                      }}
                    >
                      <CubePart w={4} h={12} d={4} scale={scale} faces={textures.lLeg} />
                    </div>
                  </div>
                )}
              </div>

              {/* Layer 6: Mini Stepped-Voxel Official_SWOOZ_logo Razor Swoosh Pedestal */}
              <svg width="136" height="10" viewBox="0 0 136 10" fill="none" shapeRendering="crispEdges">
                <rect x="0" y="6" width="16" height="4" fill="#1D4D13" />
                <rect x="12" y="4" width="44" height="4" fill="#3C8527" />
                <rect x="34" y="2" width="66" height="4" fill="#6BC349" />
                <rect x="94" y="0" width="32" height="3" fill="#A3E4B7" />
                <rect x="124" y="0" width="8" height="2" fill="#EDEBE4" />
              </svg>

              <div className="font-mono text-[9px] text-[#9CA3AF] tracking-wider uppercase mt-1">
                {skinSourceNote}
              </div>
            </div>

            {/* Player's Personal Skin Wardrobe Drawer (ONLY this player's own skins) */}
            {wardrobeOpen && (
              <div className="mx-2 mt-2 p-2 bg-[#0B0B0E] border-2 border-[#09090A] flex flex-col gap-1.5 max-h-36 overflow-y-auto ore-scroll">
                <button
                  type="button"
                  onClick={() => handleSelectSkin("")}
                  className={`w-full px-2 py-1 text-left font-mono text-[10px] uppercase border flex items-center justify-between cursor-pointer ${
                    !activeSkinUrl
                      ? "bg-[#152416] border-[#6BC349] text-[#6BC349] font-bold"
                      : "bg-[#141518] border-[#26262E] text-[#9CA3AF] hover:text-[#EDEBE4]"
                  }`}
                >
                  <span className="truncate">Default ({displayName})</span>
                  {!activeSkinUrl && <span>ACTIVE</span>}
                </button>

                {savedSkins.map((s) => {
                  const isAct = activeSkinUrl === s.url;
                  return (
                    <div key={s.id} className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleSelectSkin(s.url)}
                        className={`flex-1 min-w-0 px-2 py-1 text-left font-mono text-[10px] uppercase border flex items-center justify-between cursor-pointer ${
                          isAct
                            ? "bg-[#152416] border-[#6BC349] text-[#6BC349] font-bold"
                            : "bg-[#141518] border-[#26262E] text-[#9CA3AF] hover:text-[#EDEBE4]"
                        }`}
                      >
                        <span className="truncate">{s.label}</span>
                        {isAct && <span className="shrink-0 ml-1">✓</span>}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveSkin(s.id)}
                        aria-label={`Remove ${s.label}`}
                        className="p-1 bg-[#141518] border border-[#26262E] text-[#9CA3AF] hover:text-[#DF4601] cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Bottom Controls + SWOOZ Hardware Signatures (1/4" Gold TRS Amp Plug + Cooling Louvers) */}
            <div className="p-2 flex flex-col gap-1.5">
              <div className="flex items-center gap-1.5">
                {savedSkins.length > 0 ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setWardrobeOpen((o) => !o)}
                      className="flex-1 py-1.5 px-2 font-mojangles text-[10px] uppercase tracking-wider text-[#EDEBE4] bg-[#24252B] hover:bg-[#2E3038] border-2 border-[#09090A] cursor-pointer transition-colors"
                      style={{ boxShadow: "inset 0 2px 0 #3A3C45, inset 0 -2px 0 #09090A" }}
                    >
                      {wardrobeOpen ? "Close Skins" : `My Skins (${savedSkins.length + 1})`}
                    </button>
                    <label
                      title="Upload your own 64×64 or 128×128 Minecraft .PNG skin"
                      className="py-1.5 px-2 bg-[#3C8527] hover:bg-[#499E30] border-2 border-[#09090A] text-white cursor-pointer flex items-center justify-center"
                      style={{ boxShadow: "inset 0 2px 0 #A3E4B7, inset 0 -2px 0 #1D4D13" }}
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <input type="file" accept="image/png" onChange={handleUploadSkin} className="hidden" />
                    </label>
                  </>
                ) : (
                  <label
                    className="w-full py-1.5 px-2 font-mojangles text-[10px] uppercase tracking-wider text-white bg-[#3C8527] hover:bg-[#499E30] border-2 border-[#09090A] cursor-pointer flex items-center justify-center gap-1.5 transition-colors"
                    style={{ boxShadow: "inset 0 2px 0 #A3E4B7, inset 0 -2px 0 #1D4D13" }}
                  >
                    <Upload className="w-3 h-3" />
                    <span>{uploading ? "Uploading..." : "Upload My Skin (.png)"}</span>
                    <input type="file" accept="image/png" onChange={handleUploadSkin} className="hidden" />
                  </label>
                )}
              </div>

              {/* Signature SWOOZ Pixel 1/4" Gold TRS Amp Plug + Recessed UMI Louvers */}
              <div className="flex items-center justify-between pt-0.5 px-0.5">
                <svg width="42" height="12" viewBox="0 0 42 12" fill="none" shapeRendering="crispEdges">
                  <rect x="0" y="4" width="6" height="4" fill="#262729" />
                  <rect x="6" y="2" width="14" height="8" fill="#D97706" />
                  <rect x="6" y="2" width="14" height="2" fill="#FDE047" />
                  <rect x="6" y="8" width="14" height="2" fill="#92400E" />
                  <rect x="20" y="4" width="16" height="4" fill="#D0D1D4" />
                  <rect x="26" y="4" width="2" height="4" fill="#09090A" />
                  <rect x="32" y="4" width="2" height="4" fill="#09090A" />
                  <rect x="36" y="4" width="6" height="4" fill="#EDEBE4" />
                </svg>
                <div className="flex items-center gap-1">
                  <span className="w-4 h-1 bg-[#09090A] border-b border-[#2E2F33]" />
                  <span className="w-4 h-1 bg-[#09090A] border-b border-[#2E2F33]" />
                  <span className="w-4 h-1 bg-[#09090A] border-b border-[#2E2F33]" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
}
