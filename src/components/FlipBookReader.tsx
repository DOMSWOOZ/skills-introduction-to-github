"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Download,
  RotateCcw,
  Volume2,
  VolumeX,
} from "lucide-react";
import type { DevBookVolume } from "@/lib/dev-books";

interface BookLeaf {
  index: number;
  frontSrc: string;
  frontAlt: string;
  backSrc: string;
  backAlt: string;
}

export function FlipBookReader({
  volume,
  initialPage = 0,
}: {
  volume: DevBookVolume;
  initialPage?: number;
}) {
  const leaves: BookLeaf[] = useMemo(() => {
    const ch = volume.chapters;
    if (ch.length === 0) return [];
    const list: BookLeaf[] = [];
    // Leaf 0: Front Cover -> Chapter 1 Left
    list.push({
      index: 0,
      frontSrc: volume.coverFront,
      frontAlt: `${volume.title} Front Cover`,
      backSrc: ch[0].leftImage,
      backAlt: `Chapter 1 Illustration — ${ch[0].title}`,
    });
    // Interior leaves: Chapter i Right -> Chapter i+1 Left
    for (let i = 0; i < ch.length - 1; i++) {
      list.push({
        index: i + 1,
        frontSrc: ch[i].rightImage,
        frontAlt: `Chapter ${ch[i].number} Story — ${ch[i].title}`,
        backSrc: ch[i + 1].leftImage,
        backAlt: `Chapter ${ch[i + 1].number} Illustration — ${ch[i + 1].title}`,
      });
    }
    // Final leaf: Last Chapter Right -> Back Cover
    const last = ch[ch.length - 1];
    list.push({
      index: ch.length,
      frontSrc: last.rightImage,
      frontAlt: `Chapter ${last.number} Story — ${last.title}`,
      backSrc: volume.coverBack,
      backAlt: `${volume.title} Back Cover`,
    });
    return list;
  }, [volume]);

  const totalLeaves = leaves.length; // 7 leaves for a 6-chapter book (states 0..7)
  const clampedInit = Math.max(0, Math.min(totalLeaves, Math.floor(initialPage || 0)));
  const [flippedCount, setFlippedCount] = useState(clampedInit);
  const [activeLeaf, setActiveLeaf] = useState<number | null>(null);
  const [soundOn, setSoundOn] = useState(true);
  const flipTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const touchStartXRef = useRef<number | null>(null);

  const playFlipSound = useCallback(() => {
    if (!soundOn) return;
    try {
      if (!audioRef.current) {
        audioRef.current = new Audio("/assets/sfx-drawmap.mp3");
        audioRef.current.volume = 0.42;
      }
      audioRef.current.currentTime = 0;
      void audioRef.current.play().catch(() => {});
    } catch {
      // Ignore autoplay restrictions
    }
  }, [soundOn]);

  const flipTo = useCallback(
    (target: number) => {
      const clamped = Math.max(0, Math.min(totalLeaves, target));
      if (clamped === flippedCount) return;

      const movingLeaf = clamped > flippedCount ? clamped - 1 : flippedCount - 1;
      setActiveLeaf(movingLeaf);
      setFlippedCount(clamped);
      playFlipSound();

      if (flipTimerRef.current) clearTimeout(flipTimerRef.current);
      flipTimerRef.current = setTimeout(() => {
        setActiveLeaf(null);
      }, 760);
    },
    [flippedCount, totalLeaves, playFlipSound]
  );

  const next = useCallback(() => flipTo(flippedCount + 1), [flipTo, flippedCount]);
  const prev = useCallback(() => flipTo(flippedCount - 1), [flipTo, flippedCount]);

  // Keyboard navigation
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === "ArrowRight" || e.key === " ") {
        e.preventDefault();
        next();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        prev();
      } else if (e.key === "Home") {
        flipTo(0);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [next, prev, flipTo]);

  useEffect(() => {
    return () => {
      if (flipTimerRef.current) clearTimeout(flipTimerRef.current);
    };
  }, []);

  // Preload adjacent pages for instant flip smoothness
  useEffect(() => {
    const urls: string[] = [];
    for (const idx of [flippedCount - 1, flippedCount, flippedCount + 1]) {
      const lf = leaves[idx];
      if (lf) {
        urls.push(lf.frontSrc, lf.backSrc);
      }
    }
    urls.forEach((src) => {
      const img = new Image();
      img.src = src;
    });
  }, [flippedCount, leaves]);

  const isClosedFront = flippedCount === 0;
  const isClosedBack = flippedCount === totalLeaves;
  const currentChapter =
    flippedCount >= 1 && flippedCount <= volume.chapters.length
      ? volume.chapters[flippedCount - 1]
      : null;

  const statusLabel = isClosedFront
    ? `${volume.volumeLabel} · FRONT COVER`
    : isClosedBack
      ? `${volume.volumeLabel} · BACK COVER`
      : `CHAPTER ${currentChapter?.number} / ${volume.chapters.length} · ${currentChapter?.title.toUpperCase()}`;

  // Center the closed front/back hardcover on desktop; center the spine when open!
  const stageShift = isClosedFront
    ? "translateX(-25%)"
    : isClosedBack
      ? "translateX(25%)"
      : "translateX(0%)";

  return (
    <div className="flex flex-col gap-4">
      {/* Top Reader Controls Strip */}
      <div className="ore-panel px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src="/assets/mc-icons/book_portfolio.png"
            alt=""
            className="w-5 h-5 shrink-0 object-contain"
            style={{ imageRendering: "pixelated" }}
          />
          <span className="px-2 py-0.5 bg-[#E2FD52] text-[#09090A] font-mojangles text-[11px] font-bold tracking-wider shrink-0">
            {volume.volumeLabel}
          </span>
          <span className="font-mojangles text-xs sm:text-sm text-[#EDEBE4] truncate">
            {statusLabel}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSoundOn((s) => !s)}
            className="ore-btn px-2.5 py-1.5 text-[11px] font-mono text-[#9CA3AF] hover:text-[#F3F4F6] flex items-center gap-1.5 cursor-pointer"
            title={soundOn ? "Mute page-turn sound" : "Enable page-turn sound"}
          >
            {soundOn ? <Volume2 className="w-3.5 h-3.5 text-[#6BC349]" /> : <VolumeX className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{soundOn ? "SFX ON" : "SFX OFF"}</span>
          </button>

          {flippedCount > 0 && (
            <button
              type="button"
              onClick={() => flipTo(0)}
              className="ore-btn px-2.5 py-1.5 text-[11px] font-mono text-[#9CA3AF] hover:text-[#F3F4F6] flex items-center gap-1.5 cursor-pointer"
              title="Close book back to cover"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Cover</span>
            </button>
          )}

          {volume.pdfUrl && (
            <a
              href={volume.pdfUrl}
              download
              className="ore-btn px-2.5 py-1.5 text-[11px] font-mono text-[#6BC349] border-[#3C8527] hover:bg-[#162417] flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>PDF</span>
            </a>
          )}
        </div>
      </div>

      {/* DESKTOP 3D HARDCOVER FLIPBOOK LECTERN (md+) */}
      <div
        className="hidden md:flex flex-col items-center justify-center relative border border-[#26262E] bg-[#0B0C0E] px-6 py-5 overflow-hidden select-none"
        style={{
          backgroundImage:
            "radial-gradient(circle at 50% 45%, rgba(107,195,73,0.10) 0%, rgba(10,10,12,0.96) 68%), linear-gradient(rgba(255,255,255,0.025) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.025) 1px, transparent 1px)",
          backgroundSize: "100% 100%, 28px 28px, 28px 28px",
        }}
        onTouchStart={(e) => {
          touchStartXRef.current = e.touches[0]?.clientX ?? null;
        }}
        onTouchEnd={(e) => {
          if (touchStartXRef.current === null) return;
          const dx = (e.changedTouches[0]?.clientX ?? 0) - touchStartXRef.current;
          touchStartXRef.current = null;
          if (dx < -40) next();
          else if (dx > 40) prev();
        }}
      >
        {/* 3D Perspective Stage */}
        <div
          className="w-full max-w-[920px] mx-auto"
          style={{ perspective: "2600px" }}
        >
          <div
            className="relative w-full aspect-[16/10] mx-auto"
            style={{
              transform: stageShift,
              transition: "transform 720ms cubic-bezier(0.645, 0.045, 0.355, 1)",
              transformStyle: "preserve-3d",
            }}
          >
            {/* Physical Stacked Paper Thickness Edges When Open */}
            {!isClosedFront && !isClosedBack && (
              <>
                <div
                  className="pointer-events-none absolute top-[1.5%] bottom-[1.5%] -left-[7px] w-[7px] border border-[#09090A]"
                  style={{
                    background:
                      "repeating-linear-gradient(90deg, #2A2B30 0px, #2A2B30 1px, #121316 1px, #121316 2px)",
                  }}
                />
                <div
                  className="pointer-events-none absolute top-[1.5%] bottom-[1.5%] -right-[7px] w-[7px] border border-[#09090A]"
                  style={{
                    background:
                      "repeating-linear-gradient(90deg, #2A2B30 0px, #2A2B30 1px, #121316 1px, #121316 2px)",
                  }}
                />
              </>
            )}

            {/* 3D Double-Sided Leaf Stack */}
            {leaves.map((leaf) => {
              const isFlipped = leaf.index < flippedCount;
              const isMoving = activeLeaf === leaf.index;
              const zIndex = isMoving
                ? totalLeaves + 30
                : isFlipped
                  ? leaf.index + 1
                  : totalLeaves - leaf.index;

              return (
                <div
                  key={leaf.index}
                  className="absolute top-0 left-1/2 w-1/2 h-full"
                  style={{
                    transformOrigin: "left center",
                    transformStyle: "preserve-3d",
                    transform: isFlipped ? "rotateY(-180deg)" : "rotateY(0deg)",
                    transition: "transform 720ms cubic-bezier(0.645, 0.045, 0.355, 1)",
                    zIndex,
                  }}
                >
                  {/* FRONT FACE (Right Page / Front Cover) */}
                  <button
                    type="button"
                    onClick={next}
                    disabled={flippedCount >= totalLeaves}
                    aria-label={leaf.index === 0 ? "Open Dev Picture Book" : `Turn to next page`}
                    className="group absolute inset-0 w-full h-full overflow-hidden border border-[#09090A] bg-[#0B0B0D] cursor-pointer text-left p-0"
                    style={{
                      backfaceVisibility: "hidden",
                      WebkitBackfaceVisibility: "hidden",
                    }}
                  >
                    <img
                      src={leaf.frontSrc}
                      alt={leaf.frontAlt}
                      draggable={false}
                      className="w-full h-full object-cover block"
                    />
                    {/* Realistic Spine Crease Shading on Left Edge */}
                    <div
                      className="pointer-events-none absolute inset-y-0 left-0 w-10"
                      style={{
                        background:
                          "linear-gradient(90deg, rgba(0,0,0,0.48) 0%, rgba(0,0,0,0.14) 40%, transparent 100%)",
                      }}
                    />
                    {/* Subtle Page Turn Hover Cue */}
                    {leaf.index === flippedCount && (
                      <div className="pointer-events-none absolute bottom-3 right-3 px-2 py-1 bg-[#09090A]/90 border border-[#6BC349] text-[#6BC349] font-mojangles text-[10px] tracking-wider opacity-0 group-hover:opacity-100 transition-opacity">
                        {leaf.index === 0 ? "OPEN BOOK →" : "NEXT PAGE →"}
                      </div>
                    )}
                  </button>

                  {/* BACK FACE (Left Page / Back Cover) */}
                  <button
                    type="button"
                    onClick={prev}
                    disabled={flippedCount <= 0}
                    aria-label="Flip back to previous page"
                    className="group absolute inset-0 w-full h-full overflow-hidden border border-[#09090A] bg-[#0B0B0D] cursor-pointer text-left p-0"
                    style={{
                      transform: "rotateY(180deg)",
                      backfaceVisibility: "hidden",
                      WebkitBackfaceVisibility: "hidden",
                    }}
                  >
                    <img
                      src={leaf.backSrc}
                      alt={leaf.backAlt}
                      draggable={false}
                      className="w-full h-full object-cover block"
                    />
                    {/* Realistic Spine Crease Shading on Right Edge */}
                    <div
                      className="pointer-events-none absolute inset-y-0 right-0 w-10"
                      style={{
                        background:
                          "linear-gradient(270deg, rgba(0,0,0,0.48) 0%, rgba(0,0,0,0.14) 40%, transparent 100%)",
                      }}
                    />
                    {/* Subtle Flip Back Hover Cue */}
                    {leaf.index === flippedCount - 1 && (
                      <div className="pointer-events-none absolute bottom-3 left-3 px-2 py-1 bg-[#09090A]/90 border border-[#E2FD52] text-[#E2FD52] font-mojangles text-[10px] tracking-wider opacity-0 group-hover:opacity-100 transition-opacity">
                        ← PREV PAGE
                      </div>
                    )}
                  </button>
                </div>
              );
            })}

            {/* Center Spine Seam Highlight When Open */}
            {!isClosedFront && !isClosedBack && (
              <div
                className="pointer-events-none absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-[4px]"
                style={{
                  zIndex: totalLeaves + 40,
                  background:
                    "linear-gradient(90deg, rgba(0,0,0,0.65) 0%, rgba(107,195,73,0.35) 50%, rgba(0,0,0,0.65) 100%)",
                }}
              />
            )}
          </div>
        </div>

        {/* Helpful Hint Below Book */}
        <div className="mt-5 flex items-center gap-3 text-[11px] font-mono text-[#9CA3AF]">
          <span>CLICK PAGE TO FLIP</span>
          <span className="text-[#3C8527]">·</span>
          <span>ARROW KEYS ← / →</span>
          {isClosedFront && (
            <>
              <span className="text-[#3C8527]">·</span>
              <button
                type="button"
                onClick={next}
                className="text-[#E2FD52] hover:underline uppercase cursor-pointer"
              >
                Click Cover to Open {volume.volumeLabel} →
              </button>
            </>
          )}
        </div>
      </div>

      {/* MOBILE CLEAN STACKED READER (< md) */}
      <div
        className="md:hidden border border-[#26262E] bg-[#0B0C0E] p-3 flex flex-col gap-3"
        onTouchStart={(e) => {
          touchStartXRef.current = e.touches[0]?.clientX ?? null;
        }}
        onTouchEnd={(e) => {
          if (touchStartXRef.current === null) return;
          const dx = (e.changedTouches[0]?.clientX ?? 0) - touchStartXRef.current;
          touchStartXRef.current = null;
          if (dx < -40) next();
          else if (dx > 40) prev();
        }}
      >
        {isClosedFront ? (
          <button type="button" onClick={next} className="w-full border border-[#3C8527] overflow-hidden cursor-pointer">
            <img src={volume.coverFront} alt={volume.title} className="w-full h-auto block" />
          </button>
        ) : isClosedBack ? (
          <button type="button" onClick={() => flipTo(0)} className="w-full border border-[#3C8527] overflow-hidden cursor-pointer">
            <img src={volume.coverBack} alt="Back Cover" className="w-full h-auto block" />
          </button>
        ) : currentChapter ? (
          <div className="flex flex-col gap-2">
            <img
              src={currentChapter.leftImage}
              alt={`${currentChapter.title} illustration`}
              className="w-full h-auto border border-[#26262E] block"
            />
            <img
              src={currentChapter.rightImage}
              alt={`${currentChapter.title} story`}
              className="w-full h-auto border border-[#26262E] block"
            />
          </div>
        ) : null}
      </div>

      {/* Bottom Ore UI Page Controls & Chapter Jump Bar */}
      <div className="ore-panel p-3.5 flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={prev}
          disabled={isClosedFront}
          className="ore-btn px-3.5 py-2 text-xs font-mojangles uppercase flex items-center gap-2 disabled:opacity-40 cursor-pointer"
        >
          <img
            src="/assets/mc-icons/book_arrowleft_default.png"
            alt=""
            className="w-3.5 h-3.5 object-contain"
            style={{ imageRendering: "pixelated" }}
          />
          <span>{isClosedBack ? "Reopen" : "Prev Page"}</span>
        </button>

        {/* Chapter Jump Segments */}
        <div className="flex flex-wrap items-center justify-center gap-1.5">
          <button
            type="button"
            onClick={() => flipTo(0)}
            className={`px-2.5 py-1.5 text-[10px] font-mojangles uppercase border transition-colors cursor-pointer ${
              isClosedFront
                ? "bg-[#E2FD52] text-[#09090A] border-[#E2FD52] font-bold"
                : "bg-[#141518] text-[#9CA3AF] border-[#26262E] hover:text-[#F3F4F6]"
            }`}
          >
            Cover
          </button>
          {volume.chapters.map((ch) => {
            const active = flippedCount === ch.number;
            return (
              <button
                key={ch.number}
                type="button"
                onClick={() => flipTo(ch.number)}
                title={`Chapter ${ch.number}: ${ch.title}`}
                className={`px-2.5 py-1.5 text-[10px] font-mojangles uppercase border transition-colors cursor-pointer inline-flex items-center gap-1 ${
                  active
                    ? "bg-[#3C8527] text-[#EDEBE4] border-[#6BC349] font-bold"
                    : "bg-[#141518] text-[#9CA3AF] border-[#26262E] hover:text-[#F3F4F6] hover:border-[#6BC349]/50"
                }`}
              >
                {active && (
                  <img
                    src="/assets/mc-icons/bookmark.png"
                    alt=""
                    className="w-2.5 h-2.5 object-contain"
                    style={{ imageRendering: "pixelated" }}
                  />
                )}
                <span>Ch.{ch.number}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => flipTo(totalLeaves)}
            className={`px-2.5 py-1.5 text-[10px] font-mojangles uppercase border transition-colors cursor-pointer ${
              isClosedBack
                ? "bg-[#E2FD52] text-[#09090A] border-[#E2FD52] font-bold"
                : "bg-[#141518] text-[#9CA3AF] border-[#26262E] hover:text-[#F3F4F6]"
            }`}
          >
            Back
          </button>
        </div>

        <button
          type="button"
          onClick={next}
          disabled={isClosedBack}
          className="ore-btn ore-btn-primary px-3.5 py-2 text-xs font-mojangles uppercase flex items-center gap-2 disabled:opacity-40 cursor-pointer"
        >
          <span>
            {isClosedFront
              ? `Open ${volume.volumeLabel}`
              : flippedCount === volume.chapters.length
                ? "Close Book"
                : "Next Page"}
          </span>
          <img
            src="/assets/mc-icons/book_arrowright_default.png"
            alt=""
            className="w-3.5 h-3.5 object-contain"
            style={{ imageRendering: "pixelated" }}
          />
        </button>
      </div>

      {/* Back-Cover Quick Action Strip when reader finishes the book */}
      {isClosedBack && (
        <div className="ore-panel border-[#6BC349] bg-[#101812] p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src="/assets/mc-icons/icon_bookshelf.png"
              alt=""
              className="w-8 h-8 shrink-0 object-contain"
              style={{ imageRendering: "pixelated" }}
            />
            <div>
              <div className="font-mojangles text-xs uppercase text-[#EDEBE4]">
                Finished {volume.title}!
              </div>
              <div className="text-xs font-mono text-[#9CA3AF]">
                {volume.finishNote ||
                  "Jump into the Loot Reel or check out the latest Marketplace drops."}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/play" className="ore-btn px-3 py-1.5 text-xs font-mojangles uppercase text-[#E2FD52] border-[#E2FD52]/60">
              Spin Loot Reel
            </Link>
            <Link href="/market" className="ore-btn ore-btn-primary px-3 py-1.5 text-xs font-mojangles uppercase">
              Browse Marketplace →
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
