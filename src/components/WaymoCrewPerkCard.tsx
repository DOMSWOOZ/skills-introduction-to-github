"use client";

import React, { useState } from "react";
import { Check, Copy, Sparkles } from "lucide-react";
import { useRealm } from "@/components/RealmProvider";

const WAYMO_CODE = "DOMUWHUL";

export function WaymoCrewPerkCard() {
  const { notify } = useRealm();
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(WAYMO_CODE);
      setCopied(true);
      notify("Copied Waymo code DOMUWHUL ($10 off first ride · 10 uses/mo)!", "emerald");
      setTimeout(() => setCopied(false), 2400);
    } catch {
      notify(`Copy code manually: ${WAYMO_CODE}`, "volt");
    }
  }

  return (
    <section className="ore-panel border-[#26506E] bg-[#0D141B] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
      <div className="flex items-start gap-3.5 min-w-0">
        <div className="w-14 h-14 shrink-0 border-2 border-[#38BDF8] bg-[#09090B] p-0.5 overflow-hidden hidden sm:block">
          <img
            src="/assets/market-waymo-10.png"
            alt="$10 Waymo Ride Perk"
            className="w-full h-full object-cover block"
          />
        </div>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <span className="px-1.5 py-0.5 bg-[#38BDF8] text-[#09090A] font-mojangles text-[10px] font-bold uppercase tracking-wider inline-flex items-center gap-1">
              <Sparkles className="w-2.5 h-2.5" />
              FREE CREW PERK
            </span>
            <span className="px-1.5 py-0.5 bg-[#11181F] border border-[#26506E] text-[#6BC349] font-mojangles text-[10px] uppercase tracking-wider">
              0 EM · ALL MEMBERS
            </span>
            <span className="px-1.5 py-0.5 bg-[#1B1D10] border border-[#E2FD52]/50 text-[#E2FD52] font-mojangles text-[10px] uppercase tracking-wider">
              10 USES / MONTH · FIRST RIDE ONLY
            </span>
          </div>

          <h2 className="font-mc-ten text-lg uppercase text-[#EDEBE4] tracking-wide leading-tight">
            $10 OFF YOUR FIRST WAYMO RIDE
          </h2>
          <p className="text-xs font-mono text-[#9CA3AF] mt-1 leading-relaxed">
            Use code <strong className="text-[#EDEBE4]">{WAYMO_CODE}</strong> in the Waymo app for $10 off your first ride (capped at 10 redemptions per month — also gives DOMSWOOZ $10 credit). Already ridden Waymo? Redeem the{" "}
            <strong className="text-[#38BDF8]">$10 Waymo Gift Card</strong> in Tier II below!
          </p>
        </div>
      </div>

      {/* Tactile 1-Click Promo Code Copy Box */}
      <div className="flex items-center gap-2 shrink-0 self-start lg:self-center">
        <div className="px-3.5 py-2 bg-[#090B0E] border-2 border-[#38BDF8]/70 font-mono text-sm font-bold tracking-[0.14em] text-[#EDEBE4] select-all">
          {WAYMO_CODE}
        </div>
        <button
          type="button"
          onClick={handleCopy}
          className="px-3.5 py-2 bg-[#38BDF8] text-[#09090A] border-2 border-[#09090A] font-mojangles text-xs font-bold uppercase tracking-wider hover:brightness-110 active:translate-y-[1px] transition-all inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
        >
          {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copied ? "Copied!" : "Copy Code"}</span>
        </button>
      </div>
    </section>
  );
}
