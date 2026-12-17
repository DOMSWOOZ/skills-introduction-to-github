"use client";

import React, { useEffect, useMemo, useState } from "react";
import Script from "next/script";
import "@/styles/chibi-ore-ui.css";

export interface ChibiRelic {
  id: string;
  title: string;
  glbPath: string;
  scoreLabel: string;
  orbit: string;
  webmOverlayPath?: string;
}

export const CHIBI_RELICS: ChibiRelic[] = [
  {
    id: "crest",
    title: "NETHER STAR CREST",
    glbPath: "/models/chibi_nether_star_crest.glb",
    scoreLabel: "+200G",
    orbit: "28deg 72deg 2.8m",
  },
  {
    id: "title",
    title: "3D TITLE EMBLEM",
    glbPath: "/models/chibi_zone_3d_title.glb",
    scoreLabel: "HERO",
    orbit: "12deg 82deg 3.2m",
  },
  {
    id: "diamond",
    title: "DIAMOND CRYSTAL",
    glbPath: "/models/chibi_diamond_crystal.glb",
    scoreLabel: "+100G",
    orbit: "35deg 68deg 2.2m",
  },
  {
    id: "emerald",
    title: "EMERALD CRYSTAL",
    glbPath: "/models/chibi_emerald_crystal.glb",
    scoreLabel: "+150G",
    orbit: "35deg 68deg 2.2m",
  },
  {
    id: "gold",
    title: "GOLD VOXEL",
    glbPath: "/models/chibi_gold_voxel.glb",
    scoreLabel: "+50G",
    orbit: "30deg 70deg 2.1m",
  },
  {
    id: "shards",
    title: "SHARD BURST RING",
    glbPath: "/models/chibi_shard_burst_ring.glb",
    scoreLabel: "BURST",
    orbit: "18deg 74deg 3.6m",
  },
  {
    id: "vault",
    title: "VAULT TUNNEL STAGE",
    glbPath: "/models/chibi_vault_tunnel.glb",
    scoreLabel: "STAGE",
    orbit: "0deg 86deg 4.4m",
  },
];

export const ChibiZone3DStage: React.FC<{
  aeMotionWebmUrl?: string;
  initialRelicId?: string;
}> = ({ aeMotionWebmUrl, initialRelicId }) => {
  const initialIndex = useMemo(() => {
    if (!initialRelicId) return 0;
    const idx = CHIBI_RELICS.findIndex((r) => r.id === initialRelicId);
    return idx >= 0 ? idx : 0;
  }, [initialRelicId]);

  const [activeIndex, setActiveIndex] = useState(initialIndex);
  const [autoSpin, setAutoSpin] = useState(true);
  const [showVfxOverlay, setShowVfxOverlay] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const active = useMemo(() => CHIBI_RELICS[activeIndex], [activeIndex]);

  return (
    <section className="ore-shell w-full max-w-[960px] mx-auto">
      <Script
        id="google-model-viewer"
        type="module"
        src="https://ajax.googleapis.com/ajax/libs/model-viewer/4.0.0/model-viewer.min.js"
        strategy="afterInteractive"
      />

      {/* Plain-English Ore UI Header + Bone Keycap Counter */}
      <div className="ore-header-bar">
        <div className="flex items-center gap-3 min-w-0">
          <span
            className="inline-block w-3 h-3 shrink-0"
            style={{ background: "#6BC349", border: "2px solid #09090A" }}
          />
          <span
            className="font-mc-ten uppercase tracking-[0.05em]"
            style={{ fontWeight: 700, fontSize: 13 }}
          >
            COLLECTIBLE 3D VAULT VIEWER
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="ore-keycap font-mojangles">
            {activeIndex + 1} / {CHIBI_RELICS.length} RELICS
          </span>
          <span className="ore-keycap font-mojangles">{active.scoreLabel}</span>
        </div>
      </div>

      {/* 3D Interactive Stage + Optional Transparent AE Motion Pass Overlay */}
      <div
        className="relative w-full"
        style={{
          height: 440,
          background: "#0B0B0C",
          borderBottom: "2px solid #09090A",
        }}
      >
        {mounted ? (
          <model-viewer
            key={active.id}
            src={active.glbPath}
            alt={active.title}
            camera-controls=""
            auto-rotate={autoSpin ? "" : undefined}
            auto-rotate-delay="0"
            rotation-per-second="24deg"
            camera-orbit={active.orbit}
            exposure="1.2"
            shadow-intensity="0"
            interaction-prompt="none"
            style={{ width: "100%", height: "100%", backgroundColor: "transparent", display: "block" }}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center font-mojangles text-xs uppercase text-[#9CA3AF]">
            LOADING 3D STAGE...
          </div>
        )}

        {showVfxOverlay && aeMotionWebmUrl && (
          <video
            src={aeMotionWebmUrl}
            autoPlay
            loop
            muted
            playsInline
            style={{
              position: "absolute",
              inset: 0,
              width: "100%",
              height: "100%",
              objectFit: "contain",
              pointerEvents: "none",
            }}
          />
        )}
      </div>

      {/* Relic Slot Selector & Controls */}
      <div className="p-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          {CHIBI_RELICS.map((relic, idx) => (
            <button
              key={relic.id}
              type="button"
              onClick={() => setActiveIndex(idx)}
              className={`${idx === activeIndex ? "ore-emerald-btn" : "ore-stone-btn"} font-mojangles`}
            >
              {relic.title}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setAutoSpin((s) => !s)}
            className="ore-stone-btn font-mojangles"
          >
            {autoSpin ? "SPIN: ON" : "SPIN: OFF"}
          </button>

          {aeMotionWebmUrl && (
            <button
              type="button"
              onClick={() => setShowVfxOverlay((v) => !v)}
              className={`${showVfxOverlay ? "ore-emerald-btn" : "ore-stone-btn"} font-mojangles`}
            >
              {showVfxOverlay ? "VFX OVERLAY: ON" : "VFX OVERLAY: OFF"}
            </button>
          )}
        </div>
      </div>
    </section>
  );
};
