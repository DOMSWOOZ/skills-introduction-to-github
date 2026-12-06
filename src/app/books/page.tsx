"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { BookOpen, Lock } from "lucide-react";
import { DEV_BOOK_VOLUMES } from "@/lib/dev-books";
import { FlipBookReader } from "@/components/FlipBookReader";

function DevBooksInner() {
  const searchParams = useSearchParams();
  const initialPage = Number(searchParams.get("page") || "0") || 0;
  const [selectedId, setSelectedId] = useState<string>(DEV_BOOK_VOLUMES[0].id);
  const activeVolume =
    DEV_BOOK_VOLUMES.find((v) => v.id === selectedId && v.status === "PUBLISHED") ||
    DEV_BOOK_VOLUMES[0];

  return (
    <div className="flex flex-col gap-4">
      {/* Page Header + Volume Bookshelf Bar */}
      <section className="ore-panel px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <img
              src="/assets/enchanted-book.png"
              alt=""
              className="w-4 h-4 pixel-art object-contain"
            />
            <span className="micro-label text-[#6BC349]">
              COLLECTIBLE PICTURE-BOOK DEV SERIES
            </span>
          </div>
          <h1 className="font-mc-ten text-2xl uppercase text-[#EDEBE4] tracking-wide leading-tight">
            DEV PICTURE BOOKS
          </h1>
          <p className="text-xs text-[#9CA3AF] mt-1 max-w-2xl leading-relaxed">
            Flip real 3D illustrated pages of everything powering{" "}
            <span className="text-[#EDEBE4]">CHiBi ZONE REALM</span>—click any page, swipe, or use your arrow keys.
          </p>
        </div>

        {/* Volume Selector Shelf */}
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
                className={`px-3.5 py-2 border text-left transition-colors ${
                  locked
                    ? "bg-[#111215] border-[#26262E] text-[#6B7280] cursor-not-allowed"
                    : isSelected
                      ? "bg-[#172618] border-[#6BC349] text-[#EDEBE4] cursor-pointer"
                      : "bg-[#141518] border-[#26262E] text-[#9CA3AF] hover:border-[#6BC349]/60 cursor-pointer"
                }`}
              >
                <div className="flex items-center gap-1.5 font-mojangles text-[11px] uppercase tracking-wider">
                  {locked ? (
                    <Lock className="w-3 h-3 text-[#6B7280]" />
                  ) : (
                    <BookOpen className="w-3 h-3 text-[#E2FD52]" />
                  )}
                  <span className={isSelected ? "text-[#E2FD52]" : ""}>{vol.volumeLabel}</span>
                </div>
                <div className="text-[10px] font-mono mt-0.5 text-[#9CA3AF]">
                  {locked ? "Coming Soon" : `${vol.chapters.length} Chapters`}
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
        <div className="text-xs font-mono text-[#9CA3AF]">
          <strong className="text-[#EDEBE4] uppercase">Want to see your build in Vol. 2?</strong>{" "}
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
