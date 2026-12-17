"use client";

import React, { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ChibiZone3DStage } from "@/components/ChibiZone3DStage";

function VaultInner() {
  const searchParams = useSearchParams();
  const relicParam = searchParams.get("relic") || undefined;

  return (
    <div className="flex flex-col gap-5">
      {/* Stepped-Voxel Ore UI Header */}
      <section className="ore-shell p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="ore-keycap font-mojangles">7 REAL-TIME 3D RELICS</span>
            <span className="font-mono text-[11px] uppercase text-[#6BC349]">
              INTERACTIVE WEBGL STAGE
            </span>
          </div>
          <h1 className="font-mc-ten text-2xl sm:text-3xl uppercase text-[#F3F4F6] mt-2 leading-none">
            3D RELIC VAULT
          </h1>
          <p className="text-xs text-[#9CA3AF] mt-2 max-w-2xl leading-relaxed">
            Drag to orbit, scroll to zoom, and switch between all 7 stepped-voxel collector models in real time.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Link href="/market" className="ore-emerald-btn font-mojangles inline-block">
            Browse Marketplace →
          </Link>
          <Link href="/play" className="ore-stone-btn font-mojangles inline-block">
            Loot Reel
          </Link>
          <Link href="/books" className="ore-stone-btn font-mojangles inline-block">
            Dev Books
          </Link>
        </div>
      </section>

      {/* Drop-In Interactive 3D Stage */}
      <ChibiZone3DStage initialRelicId={relicParam} />
    </div>
  );
}

export default function RelicVaultPage() {
  return (
    <Suspense
      fallback={
        <div className="ore-panel p-8 text-center font-mono text-xs text-[#9CA3AF]">
          Loading 3D Relic Vault...
        </div>
      }
    >
      <VaultInner />
    </Suspense>
  );
}
