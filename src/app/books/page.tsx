"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { DEV_BOOK_VOLUMES } from "@/lib/dev-books";
import { FlipBookReader } from "@/components/FlipBookReader";

function DevBooksInner() {
  const searchParams = useSearchParams();
  const initialPage = Number(searchParams.get("page") || "0") || 0;
  const requestedVol = searchParams.get("vol");
  const publishedVolumes = DEV_BOOK_VOLUMES.filter((v) => v.status === "PUBLISHED");
  const defaultVolume =
    publishedVolumes.find((v) => v.id === requestedVol) ||
    publishedVolumes[publishedVolumes.length - 1] ||
    DEV_BOOK_VOLUMES[0];

  const [selectedId, setSelectedId] = useState<string>(defaultVolume.id);
  const activeVolume =
    DEV_BOOK_VOLUMES.find((v) => v.id === selectedId && v.status === "PUBLISHED") ||
    defaultVolume;

  return (
    <div className="flex flex-col gap-4">
      {/* Page Header + Official Minecraft Chiseled Bookshelf Selector */}
      <section className="ore-panel px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <img
              src="/assets/mc-icons/icon_bookshelf.png"
              alt="Minecraft Bookshelf"
              className="w-5 h-5 pixel-art object-contain"
              style={{ imageRendering: "pixelated" }}
            />
            <span className="micro-label text-[#6BC349]">
              COLLECTIBLE PICTURE-BOOK DEV SERIES
            </span>
          </div>
          <h1 className="font-mc-ten text-2xl uppercase text-[#EDEBE4] tracking-wide leading-tight flex items-center gap-2.5">
            <span>DEV PICTURE BOOKS</span>
            <img
              src="/assets/mc-icons/book_portfolio.png"
              alt=""
              className="w-6 h-6 pixel-art object-contain inline-block"
              style={{ imageRendering: "pixelated" }}
            />
          </h1>
          <p className="text-xs text-[#9CA3AF] mt-1 max-w-2xl leading-relaxed">
            Flip real 3D illustrated pages of everything powering{" "}
            <span className="text-[#EDEBE4]">CHiBi ZONE REALM</span>—click any page, swipe, or use your arrow keys.
          </p>
        </div>

        {/* Minecraft Chiseled Bookshelf Volume Selector */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {DEV_BOOK_VOLUMES.map((vol) => {
            const isSelected = vol.id === activeVolume.id;
            const locked = vol.status !== "PUBLISHED";
            return (
              <button
                key={vol.id}
                type="button"
                disabled={locked}
                onClick={() => setSelectedId(vol.id)}
                className={`px-3 py-2 border text-left transition-colors flex items-center gap-2.5 ${
                  locked
                    ? "bg-[#111215] border-[#26262E] text-[#6B7280] cursor-not-allowed"
                    : isSelected
                      ? "bg-[#172618] border-[#E2FD52] text-[#EDEBE4] cursor-pointer"
                      : "bg-[#141518] border-[#26262E] text-[#9CA3AF] hover:border-[#6BC349]/70 cursor-pointer"
                }`}
              >
                <img
                  src={
                    locked
                      ? "/assets/mc-icons/chiseled_bookshelf_empty.png"
                      : "/assets/mc-icons/chiseled_bookshelf_occupied.png"
                  }
                  alt=""
                  className={`w-7 h-7 object-contain shrink-0 border border-[#09090A] ${
                    locked ? "opacity-55" : ""
                  }`}
                  style={{ imageRendering: "pixelated" }}
                />
                <div>
                  <div className="flex items-center gap-1.5 font-mojangles text-[11px] uppercase tracking-wider">
                    <span className={isSelected ? "text-[#E2FD52]" : locked ? "text-[#6B7280]" : "text-[#EDEBE4]"}>
                      {vol.volumeLabel}
                    </span>
                    {vol.id === "vol-02" && !locked && (
                      <span className="px-1 py-0.2 bg-[#E2FD52] text-[#09090A] text-[9px] font-bold">
                        NEW
                      </span>
                    )}
                  </div>
                  <div className="text-[10px] font-mono mt-0.5 text-[#9CA3AF]">
                    {locked ? "Open Shelf Slot" : `${vol.chapters.length} Chapters`}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Interactive 3D Page-Flipping Book Reader */}
      <FlipBookReader key={`${activeVolume.id}-${initialPage}`} volume={activeVolume} initialPage={initialPage} />

      {/* Series Footer Callout */}
      <section className="ore-panel p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 text-xs font-mono text-[#9CA3AF]">
          <img
            src="/assets/mc-icons/icon_book_writable.png"
            alt=""
            className="w-6 h-6 shrink-0 object-contain"
            style={{ imageRendering: "pixelated" }}
          />
          <div>
            <strong className="text-[#EDEBE4] uppercase">Want to see your build in Vol. 3?</strong>{" "}
            Post a screenshot in the{" "}
            <Link href="/archive" className="text-[#6BC349] hover:underline">
              Photo Archive
            </Link>{" "}
            and name a region on the{" "}
            <Link href="/map" className="text-[#6BC349] hover:underline">
              World Atlas
            </Link>
            .
          </div>
        </div>
        <Link
          href="/about"
          className="ore-btn px-3 py-1.5 text-xs font-mono text-[#9CA3AF] hover:text-[#F3F4F6]"
        >
          ← Back to About
        </Link>
      </section>
    </div>
  );
}

export default function DevBooksPage() {
  return (
    <Suspense fallback={<div className="ore-panel p-8 text-xs font-mono text-[#9CA3AF]">Opening Dev Picture Book...</div>}>
      <DevBooksInner />
    </Suspense>
  );
}
