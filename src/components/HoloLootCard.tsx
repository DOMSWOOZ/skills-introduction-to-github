"use client";

import React, { useEffect, useState } from "react";
import { X, RotateCw } from "lucide-react";

export interface HoloCardData {
  id: string;
  tier: string;
  matchType: "MISS" | "DOUBLE" | "TRIPLE";
  itemTitle: string;
  odds: number;
  emeralds: number;
  accent: string;
  sprite3d: string;
}

const RARITY_PIPS: Record<string, number> = {
  DOUBLE: 1,
  COMMON: 1,
  UNCOMMON: 2,
  RARE: 3,
  EPIC: 4,
  LEGENDARY: 5,
};

interface HoloLootCardProps {
  card: HoloCardData;
  isModal?: boolean;
  onClose?: () => void;
}

export function HoloLootCard({ card, isModal = true, onClose }: HoloLootCardProps) {
  const [flippedToBack, setFlippedToBack] = useState(false);
  const [hasLanded, setHasLanded] = useState(false);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, mx: 50, my: 50, active: false });

  const pipCount = RARITY_PIPS[card.tier] || 1;
  const holoAngle = 115 + (tilt.ry * 3.2 - tilt.rx * 1.8);

  useEffect(() => {
    setFlippedToBack(false);
    setHasLanded(false);
    const id = window.setTimeout(() => setHasLanded(true), 540);
    return () => window.clearTimeout(id);
  }, [card.id, card.tier]);

  useEffect(() => {
    if (!isModal || !onClose) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isModal, onClose]);

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    const ry = (nx - 0.5) * 40; // -20deg .. +20deg
    const rx = (0.5 - ny) * 28; // -14deg .. +14deg
    setTilt({ rx, ry, mx: nx * 100, my: ny * 100, active: true });
  }

  function handlePointerLeave() {
    setTilt({ rx: 0, ry: 0, mx: 50, my: 50, active: false });
  }

  const cardInner = (
    <div className="flex flex-col items-center gap-4 select-none">
      {/* Top Action Bar in Modal */}
      {isModal && (
        <div className="w-full max-w-[330px] flex items-center justify-between gap-2 text-xs font-mono">
          <span className="text-[11px] uppercase tracking-[0.1em] text-[#9CA3AF]">
            TILT TO SHINE · TAP TO FLIP
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setFlippedToBack((b) => !b)}
              className="ore-btn px-2 py-1 text-[10px] font-mojangles uppercase"
              title="Flip card"
            >
              <RotateCw className="w-3 h-3" />
              <span>Flip</span>
            </button>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="ore-btn px-2 py-1 text-[10px] font-mojangles uppercase"
                aria-label="Close card preview"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* 3D Perspective Card Stage + Reveal Corner Starburst Flares */}
      <div
        className={`relative w-[290px] sm:w-[320px] aspect-[5/7] [perspective:1100px] ${
          hasLanded ? "holo-card-landed" : ""
        }`}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        onClick={() => setFlippedToBack((b) => !b)}
      >
        {/* TCGP-Style 4-Point Corner Lens Starburst Flares on Flip Landing */}
        {hasLanded && !flippedToBack && (
          <>
            <span className="holo-corner-flare holo-flare-tr" aria-hidden="true" />
            <span className="holo-corner-flare holo-flare-bl" aria-hidden="true" />
          </>
        )}

        {/* Outer Flip Entrance + Interactive Pointer Tilt Wrapper */}
        <div
          className={`relative w-full h-full cursor-pointer ${
            !tilt.active && !flippedToBack ? "holo-idle-sway" : ""
          } ${flippedToBack ? "" : "holo-flip-enter"}`}
          style={
            {
              transformStyle: "preserve-3d",
              transition: tilt.active
                ? "transform 90ms linear"
                : "transform 520ms cubic-bezier(0.22, 1, 0.36, 1)",
              transform: `rotateX(${tilt.rx.toFixed(2)}deg) rotateY(${(
                tilt.ry + (flippedToBack ? 180 : 0)
              ).toFixed(2)}deg)`,
              "--mx": `${tilt.mx.toFixed(1)}%`,
              "--my": `${tilt.my.toFixed(1)}%`,
              "--holo-angle": `${holoAngle.toFixed(1)}deg`,
              "--tier-accent": card.accent,
            } as React.CSSProperties
          }
        >
          {/* Metallic Holographic Slab Edge Thickness Stack */}
          <div className="holo-slab-edge holo-slab-1" aria-hidden="true" />
          <div className="holo-slab-edge holo-slab-2" aria-hidden="true" />
          <div className="holo-slab-edge holo-slab-3" aria-hidden="true" />

          {/* ==================== CARD FRONT FACE ==================== */}
          <div
            className="holo-card-face holo-card-front absolute inset-0 p-[7px]"
            style={{ backfaceVisibility: "hidden" }}
          >
            {/* Inner Dark-Stone Ore Card Plate */}
            <div className="relative w-full h-full bg-[#111216] border border-[#09090A] flex flex-col justify-between p-3 overflow-hidden">
              {/* Interactive Prismatic Glare & Rainbow Foil Sheen Overlay */}
              <div className="holo-foil-overlay pointer-events-none" aria-hidden="true" />
              <div className="holo-glare-overlay pointer-events-none" aria-hidden="true" />

              {/* Top Card Header Bar */}
              <div className="relative z-10 flex items-center justify-between gap-2 border-b border-[#26262E] pb-2">
                <span
                  className="px-1.5 py-0.5 border font-mojangles text-[10px] font-bold uppercase tracking-wider"
                  style={{
                    borderColor: card.accent,
                    color: card.accent,
                    backgroundColor: "rgba(9, 9, 10, 0.85)",
                  }}
                >
                  {card.tier}
                </span>
                <span className="font-mc-ten text-sm text-[#E2FD52] tabular-nums">
                  +{card.emeralds.toLocaleString()} EM
                </span>
              </div>

              {/* Center 3D Parallax Gem Artwork Vault */}
              <div
                className="relative z-10 my-2.5 flex-1 border-2 border-[#26262E] bg-[#090A0D] flex items-center justify-center overflow-hidden"
                style={{ transformStyle: "preserve-3d" }}
              >
                {/* Radial crystalline backdrop glow */}
                <div
                  className="absolute inset-0 pointer-events-none opacity-45"
                  style={{
                    background: `radial-gradient(circle at var(--mx, 50%) var(--my, 50%), ${card.accent}55 0%, rgba(16,18,22,0) 68%)`,
                  }}
                />
                {/* Voxel grid lines inside art chamber */}
                <div
                  className="absolute inset-0 pointer-events-none opacity-25"
                  style={{
                    backgroundImage:
                      "linear-gradient(to right, #26262E 1px, transparent 1px), linear-gradient(to bottom, #26262E 1px, transparent 1px)",
                    backgroundSize: "24px 24px",
                  }}
                />
                {/* Live Rotating 3D Blender WebP Sprite with Depth Parallax */}
                <img
                  src={card.sprite3d}
                  alt={card.itemTitle}
                  className="relative z-10 w-36 h-36 object-contain pointer-events-none"
                  style={{
                    transform: "translateZ(26px)",
                    filter: `drop-shadow(0 0 18px ${card.accent}66)`,
                  }}
                />
              </div>

              {/* Prize Title & Match Telemetry */}
              <div className="relative z-10 flex flex-col gap-2">
                <div className="font-mc-ten text-lg uppercase text-[#EDEBE4] leading-tight tracking-wide">
                  {card.itemTitle}
                </div>

                <div className="grid grid-cols-2 gap-1.5 font-mono text-[10px] tabular-nums">
                  <div className="bg-[#0B0C0F] border border-[#26262E] px-2 py-1">
                    <div className="text-[#6B7280] uppercase text-[9px]">HOW TO WIN</div>
                    <div className="text-[#F3F4F6] font-semibold">
                      {card.matchType === "TRIPLE" ? "3 IN A ROW" : "ANY 2 MATCH"}
                    </div>
                  </div>
                  <div className="bg-[#0B0C0F] border border-[#26262E] px-2 py-1 text-right">
                    <div className="text-[#6B7280] uppercase text-[9px]">WIN CHANCE</div>
                    <div className="font-bold" style={{ color: card.accent }}>
                      {card.odds}%
                    </div>
                  </div>
                </div>

                <div className="pt-1.5 border-t border-[#26262E] flex items-center justify-between font-mojangles text-[9px] text-[#9CA3AF] uppercase tracking-wider">
                  <span>CHiBi ZONE REALM</span>
                  <span className="text-[#6BC349]">CHIBIZONEREALM.COM</span>
                </div>
              </div>
            </div>
          </div>

          {/* ==================== CARD BACK FACE ==================== */}
          <div
            className="holo-card-face holo-card-back absolute inset-0 p-[7px] bg-[#0B0C10]"
            style={{
              backfaceVisibility: "hidden",
              transform: "rotateY(180deg)",
            }}
          >
            <div className="relative w-full h-full bg-[#101216] border-2 border-[#3C8527] flex flex-col items-center justify-between p-4 overflow-hidden">
              <div className="holo-glare-overlay pointer-events-none" aria-hidden="true" />
              <div className="w-full flex items-center justify-between font-mojangles text-[9px] text-[#6BC349] uppercase">
                <span>SWOOZY WORLD ORDER</span>
                <span>LOOT REEL</span>
              </div>
              <img
                src="/assets/chibizone-realm-logo-showcase.png"
                alt="CHiBi ZONE REALM"
                className="w-48 h-auto object-contain"
              />
              <div className="w-full border-t border-[#26262E] pt-2 text-center font-mojangles text-[10px] text-[#EDEBE4] uppercase tracking-[0.14em]">
                PRIZE CARD
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Popping Rarity Diamond Pips Underneath Card (TCGP Style) */}
      <div className="flex flex-col items-center gap-1.5">
        <div className="flex items-center gap-2" aria-label={`Rarity ${pipCount} out of 5`}>
          {Array.from({ length: 5 }).map((_, idx) => {
            const active = idx < pipCount;
            return (
              <span
                key={idx}
                className={`inline-block w-3.5 h-3.5 border transition-all ${
                  active && hasLanded ? "holo-pip-pop" : "rotate-45"
                }`}
                style={{
                  animationDelay: `${idx * 80}ms`,
                  borderColor: active ? card.accent : "#2E3038",
                  backgroundColor: active ? card.accent : "#101216",
                  opacity: active ? 1 : 0.35,
                }}
              />
            );
          })}
        </div>
        {isModal && onClose && (
          <button
            type="button"
            onClick={onClose}
            className="mt-1 ore-btn ore-btn-primary px-5 py-2 pb-2.5 font-mc-ten text-xs uppercase"
          >
            Back to Loot Reel
          </button>
        )}
      </div>
    </div>
  );

  if (!isModal) return cardInner;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#070709]/88 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`${card.itemTitle} Collectible Loot Card`}
    >
      <div onClick={(e) => e.stopPropagation()}>{cardInner}</div>
    </div>
  );
}
