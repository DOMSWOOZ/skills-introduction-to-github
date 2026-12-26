"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { useRealm } from "@/components/RealmProvider";
import { EmeraldAmount } from "@/components/CurrencyDisplay";
import { CountdownTimer } from "@/components/CountdownTimer";
import {
  VoxelCoiledCable,
  VoxelRedstoneTrace,
  VoxelSegmentBar,
  VoxelSparkle,
  VoxelSwoosh,
  VoxelTrsPlug,
  VoxelUmiLouvers,
} from "@/components/VoxelMotifs";
import { DAILY_STREAK_REWARDS } from "@/lib/slot-engine";
import { getMarketplaceTier, getUnlockedTier, getNextTierDef } from "@/lib/marketplace-tiers";
import type { AtlasPinDto, ArchiveMemoryDto, MarketItemDto, SpinRecordDto } from "@/lib/data-store";

export default function HomeDashboardPage() {
  const { me, refreshMe, notify } = useRealm();
  const [claiming, setClaiming] = useState(false);
  const [pins, setPins] = useState<AtlasPinDto[]>([]);
  const [memories, setMemories] = useState<ArchiveMemoryDto[]>([]);
  const [items, setItems] = useState<MarketItemDto[]>([]);
  const [recentSpins, setRecentSpins] = useState<SpinRecordDto[]>([]);

  useEffect(() => {
    Promise.all([
      fetch("/api/atlas").then((r) => r.json()).catch(() => ({ pins: [] })),
      fetch("/api/archive").then((r) => r.json()).catch(() => ({ memories: [] })),
      fetch("/api/market").then((r) => r.json()).catch(() => ({ items: [] })),
      fetch("/api/slot/spin").then((r) => r.json()).catch(() => ({ recent: [] })),
    ]).then(([a, ar, m, s]) => {
      if (Array.isArray(a.pins)) setPins(a.pins);
      if (Array.isArray(ar.memories)) setMemories(ar.memories);
      if (Array.isArray(m.items)) setItems(m.items);
      if (Array.isArray(s.recent)) setRecentSpins(s.recent);
    });
  }, []);

  const profile = me?.profile || null;
  const supporterConfig = me?.supporterConfig || null;
  const checkedIn = Boolean(me?.checkedInToday);
  const effectiveStreak = profile?.streakDays || 0;
  const cycleDone = checkedIn
    ? effectiveStreak === 0
      ? 0
      : ((effectiveStreak - 1) % 7) + 1
    : effectiveStreak % 7;
  const nextDay = checkedIn ? cycleDone : (effectiveStreak % 7) + 1;
  const unlockedTier = getUnlockedTier(effectiveStreak);
  const nextTier = getNextTierDef(effectiveStreak);
  const streakPct = nextTier
    ? Math.min(100, Math.round((effectiveStreak / Math.max(1, nextTier.minCheckIns)) * 100))
    : 100;
  const fundPct = supporterConfig
    ? Math.min(100, Math.round((supporterConfig.fundedUsd / Math.max(1, supporterConfig.goalUsd)) * 100))
    : 0;
  const greetingName = (profile?.gamertag || profile?.discordUsername || "CREW").toUpperCase();

  async function handleClaimCheckIn() {
    setClaiming(true);
    try {
      const res = await fetch("/api/checkin", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || "Could not claim check-in.", "error");
        return;
      }
      await refreshMe();
      notify(
        `Day ${data.dayClaimed} claimed: +${data.emeraldsAwarded} Emeralds & +${data.spinTokensAwarded} Spin ${
          data.spinTokensAwarded === 1 ? "Token" : "Tokens"
        }!`,
        "emerald"
      );
    } finally {
      setClaiming(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      {/* V2 Armored Stepped-Voxel Hero Chassis */}
      <section className="vx-chassis umi-corners">
        <div className="vx-armor-bar px-4 py-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="w-2 h-2 bg-[#A3E4B7] border-2 border-[#09090A] inline-block shrink-0" />
            <span className="font-mojangles text-xs text-white uppercase tracking-wider [text-shadow:1px_1px_0_#1D4D13]">
              CHIBI ZONE SURVIVAL REALM
            </span>
          </div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="hidden sm:inline font-mojangles text-[11px] text-[#E4FBE9] tabular-nums">
              SWOOZ-MAHAL SPAWN · 915, 63, -295
            </span>
            <Link href="/market" className="vx-keycap !text-[10px] !py-0.5 !pb-1">
              TIER {unlockedTier.roman} UNLOCKED
            </Link>
          </div>
        </div>

        <div className="p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex flex-col sm:flex-row sm:items-center gap-5 min-w-0">
            <div className="vx-slot umi-corners p-1.5 shrink-0 bg-[#09090A] self-start sm:self-auto">
              <img
                src="/assets/chibizone-realm-logo-showcase.png"
                alt="CHiBi ZONE REALM"
                className="h-24 sm:h-28 w-auto object-contain block"
              />
            </div>
            <div className="min-w-0 flex flex-col gap-1.5">
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="font-mc-ten text-2xl sm:text-3xl uppercase text-[#F3F4F6] leading-none">
                  {profile ? `WELCOME BACK, ${greetingName}` : "CHIBI ZONE REALM"}
                </h1>
                <VoxelSparkle color="#E2FD52" size={14} />
              </div>
              <VoxelSwoosh color="#6BC349" highlight="#A3E4B7" width={235} />
              <p className="text-xs sm:text-[13px] text-[#9CA3AF] mt-1 max-w-md leading-relaxed">
                Check in daily, log builds around SWOOZ-MAHAL, spin free tokens on the Loot Reel, and redeem Emeralds for real Minecraft collector drops.
              </p>
            </div>
          </div>

          {/* Hardware Metric Sockets + UMI Louvers + 1/4" Gold TRS Plug */}
          <div className="flex items-center gap-4 shrink-0">
            <div className="hidden xl:flex flex-col items-end gap-2">
              <VoxelUmiLouvers count={5} />
              <VoxelTrsPlug direction="left" />
            </div>

            <div className="grid grid-cols-3 gap-2.5 w-full sm:w-auto">
              <Link
                href="/market"
                className="vx-slot px-2.5 sm:px-3.5 py-2.5 min-w-0 sm:min-w-[100px] hover:border-[#6BC349] focus-visible:border-[#6BC349] active:translate-y-[1px] transition-colors block"
              >
                <div className="micro-label text-[10px]">Emeralds</div>
                <div className="text-base sm:text-lg font-bold text-[#6BC349] mt-1">
                  <EmeraldAmount amount={profile?.emeraldBalance || 0} size="md" />
                </div>
              </Link>
              <Link
                href="/play"
                className="vx-slot px-2.5 sm:px-3.5 py-2.5 min-w-0 sm:min-w-[100px] hover:border-[#E2FD52] focus-visible:border-[#E2FD52] active:translate-y-[1px] transition-colors block"
              >
                <div className="micro-label text-[10px]">Spin Tokens</div>
                <div className="font-mojangles text-base sm:text-lg font-bold text-[#E2FD52] tabular-nums mt-1">
                  {profile?.spinTokens || 0} READY
                </div>
              </Link>
              <Link
                href="/market"
                className="vx-slot px-2.5 sm:px-3.5 py-2.5 min-w-0 sm:min-w-[100px] hover:border-[#6BC349] focus-visible:border-[#6BC349] active:translate-y-[1px] transition-colors block"
              >
                <div className="micro-label text-[10px]">Daily Streak</div>
                <div
                  className="font-mojangles text-base sm:text-lg font-bold tabular-nums mt-1"
                  style={{ color: unlockedTier.accent }}
                >
                  {effectiveStreak} {effectiveStreak === 1 ? "DAY" : "DAYS"}
                </div>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Primary Retention Loop: 7-Day Check-In Armored Deck + Daily Bonus Cartridges */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-8 vx-chassis flex flex-col justify-between">
          <div className="vx-armor-bar-stone px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <img
                src="/assets/casino-kit/loot-emerald.svg"
                alt=""
                className="w-5 h-5 pixel-art shrink-0"
              />
              <h2 className="font-mc-ten text-lg uppercase text-[#F3F4F6]">
                7-DAY CHECK-IN PROGRESS
              </h2>
            </div>

            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="vx-keycap !text-[10px]">
                DAY {cycleDone} / 7
              </span>
              {checkedIn && me?.checkInNextAt && (
                <span className="vx-keycap-dark !text-[10px] text-[#9CA3AF]">
                  <CountdownTimer targetIso={me.checkInNextAt} onExpire={refreshMe} />
                </span>
              )}
              {checkedIn ? (
                <Link
                  href="/play"
                  className="ore-btn ore-btn-volt px-3.5 py-1.5 font-mono text-xs font-bold tracking-[0.04em] uppercase"
                >
                  GO SPIN →
                </Link>
              ) : (
                <button
                  type="button"
                  disabled={claiming || !profile?.inviteVerified}
                  onClick={handleClaimCheckIn}
                  className="ore-btn ore-btn-primary px-3.5 py-1.5 font-mono text-xs font-bold tracking-[0.04em] uppercase"
                >
                  {claiming ? "Claiming..." : `CLAIM DAY ${nextDay}`}
                </button>
              )}
            </div>
          </div>

          <div className="p-4 sm:p-5 flex flex-col gap-4">
            <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
              {DAILY_STREAK_REWARDS.map((step) => {
                const isDone = step.day <= cycleDone;
                const isNext = Boolean(profile?.inviteVerified && !checkedIn && step.day === nextDay);
                const isMega = step.day === 7 && !isDone && !isNext;
                const dayContent = (
                  <>
                    <span
                      className={`font-mojangles text-[10px] uppercase whitespace-nowrap ${
                        isNext
                          ? "text-[#E2FD52]"
                          : isDone
                          ? "text-[#6BC349]"
                          : isMega
                          ? "text-[#FDE047]"
                          : "text-[#9CA3AF]"
                      }`}
                    >
                      {isNext ? "READY" : isDone ? "DONE ✓" : isMega ? "DAY 7 MEGA" : `DAY ${step.day}`}
                    </span>
                    <EmeraldAmount
                      amount={step.emeralds}
                      prefix="+"
                      size="sm"
                      className="text-xs text-[#F3F4F6]"
                    />
                    <span className="px-1.5 py-0.5 bg-[#0B0B0C] border border-[#26262E] font-mojangles text-[10px] text-[#E2FD52] tabular-nums whitespace-nowrap">
                      +{step.spinTokens} {step.spinTokens === 1 ? "SPIN" : "SPINS"}
                    </span>
                  </>
                );
                if (isNext) {
                  return (
                    <button
                      key={step.day}
                      type="button"
                      disabled={claiming}
                      onClick={handleClaimCheckIn}
                      className={`p-2.5 border border-[#26262E] bg-[#16161B] hover:border-[#E2FD52] hover:bg-[#1E2110] focus-visible:border-[#E2FD52] active:translate-y-[1px] transition-colors flex flex-col items-center justify-center text-center gap-1.5 cursor-pointer outline-none ${
                        step.day === 7 ? "col-span-2 sm:col-span-1" : ""
                      }`}
                    >
                      {dayContent}
                    </button>
                  );
                }
                return (
                  <div
                    key={step.day}
                    className={`p-2.5 border flex flex-col items-center justify-center text-center gap-1.5 transition-colors ${
                      isDone
                        ? "border-[#26262E] bg-[#131814] hover:border-[#6BC349]/70"
                        : "border-[#26262E] bg-[#141418] hover:border-white/25 hover:bg-[#1A1A20]"
                    } ${step.day === 7 ? "col-span-2 sm:col-span-1" : ""}`}
                  >
                    {dayContent}
                  </div>
                );
              })}
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-1">
              <div className="flex-1">
                <VoxelSegmentBar percent={streakPct} segments={14} tone="emerald" height={11} />
              </div>
              <span className="font-mojangles text-[11px] text-[#9CA3AF] uppercase whitespace-nowrap tabular-nums">
                {nextTier
                  ? `${effectiveStreak} / ${nextTier.minCheckIns} DAYS TO TIER ${nextTier.roman} ${nextTier.name.toUpperCase()}`
                  : `${effectiveStreak}D STREAK · ALL 4 TIERS UNLOCKED`}
              </span>
            </div>
          </div>
        </div>

        {/* Daily Contribution Bonus Cartridge Rack */}
        <div className="lg:col-span-4 vx-chassis flex flex-col">
          <div className="vx-armor-bar-stone px-4 py-2.5 flex items-center justify-between gap-2">
            <h2 className="font-mc-ten text-lg uppercase text-[#F3F4F6]">DAILY BONUSES</h2>
            <VoxelRedstoneTrace width={92} nodeColor="#6BC349" />
          </div>

          <div className="p-4 flex flex-col gap-3 flex-1 justify-center">
            <Link
              href="/map"
              className="group vx-slot p-3 hover:border-[#6BC349] focus-visible:border-[#6BC349] active:translate-y-[1px] transition-colors flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <img src="/assets/conduit-128.png" alt="" className="w-6 h-6 pixel-art shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-mojangles uppercase text-[#F3F4F6]">
                    Pin a Map Location
                  </div>
                  <div className="text-[11px] text-[#9CA3AF] flex items-center gap-1.5 mt-0.5">
                    <EmeraldAmount amount={25} prefix="+" size="sm" className="text-[#6BC349]" />
                    <span className="font-mojangles text-[#E2FD52]">+1 SPIN</span>
                  </div>
                </div>
              </div>
              {!profile?.inviteVerified ? (
                <span className="vx-keycap-dark !text-[10px] text-[#9CA3AF] shrink-0">
                  +1 SPIN
                </span>
              ) : me?.canClaimAtlasBonus ? (
                <span className="px-2 py-0.5 border border-[#26262E] group-hover:border-[#6BC349] text-[#6BC349] bg-[#121614] font-mojangles text-[10px] uppercase shrink-0 transition-colors">
                  READY
                </span>
              ) : (
                <span className="vx-keycap-dark !text-[10px] text-[#9CA3AF] shrink-0 tabular-nums">
                  {me?.atlasBonusNextAt ? (
                    <CountdownTimer targetIso={me.atlasBonusNextAt} onExpire={refreshMe} />
                  ) : (
                    "DONE ✓"
                  )}
                </span>
              )}
            </Link>

            <Link
              href="/archive"
              className="group vx-slot p-3 hover:border-[#6BC349] focus-visible:border-[#6BC349] active:translate-y-[1px] transition-colors flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <img src="/assets/workbench.png" alt="" className="w-6 h-6 pixel-art shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-mojangles uppercase text-[#F3F4F6]">
                    Share an Archive Memory
                  </div>
                  <div className="text-[11px] text-[#9CA3AF] flex items-center gap-1.5 mt-0.5">
                    <EmeraldAmount amount={25} prefix="+" size="sm" className="text-[#6BC349]" />
                    <span className="font-mojangles text-[#E2FD52]">+1 SPIN</span>
                  </div>
                </div>
              </div>
              {!profile?.inviteVerified ? (
                <span className="vx-keycap-dark !text-[10px] text-[#9CA3AF] shrink-0">
                  +1 SPIN
                </span>
              ) : me?.canClaimArchiveBonus ? (
                <span className="px-2 py-0.5 border border-[#26262E] group-hover:border-[#6BC349] text-[#6BC349] bg-[#121614] font-mojangles text-[10px] uppercase shrink-0 transition-colors">
                  READY
                </span>
              ) : (
                <span className="vx-keycap-dark !text-[10px] text-[#9CA3AF] shrink-0 tabular-nums">
                  {me?.archiveBonusNextAt ? (
                    <CountdownTimer targetIso={me.archiveBonusNextAt} onExpire={refreshMe} />
                  ) : (
                    "DONE ✓"
                  )}
                </span>
              )}
            </Link>
          </div>
        </div>
      </section>

      {/* 4-Pillar Voxel Portal Cards (Uniform clean 1px rest, highlight only on interaction) */}
      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Link
          href="/map"
          className="group vx-chassis p-4 hover:border-[#6BC349] focus-visible:border-[#6BC349] active:translate-y-[1px] transition-colors flex flex-col justify-between gap-3"
        >
          <div className="flex items-center justify-between gap-2">
            <img src="/assets/conduit-128.png" alt="" className="w-8 h-8 pixel-art" />
            <span className="vx-keycap !text-[10px]">{pins.length} PINS</span>
          </div>
          <div>
            <h3 className="font-mc-ten text-lg uppercase text-[#F3F4F6] group-hover:text-[#6BC349] transition-colors">WORLD ATLAS</h3>
            <p className="text-xs text-[#9CA3AF] mt-1">
              Shared Overworld &amp; Nether coordinates with crew-named regions.
            </p>
          </div>
        </Link>

        <Link
          href="/archive"
          className="group vx-chassis p-4 hover:border-[#6BC349] focus-visible:border-[#6BC349] active:translate-y-[1px] transition-colors flex flex-col justify-between gap-3"
        >
          <div className="flex items-center justify-between gap-2">
            <img src="/assets/workbench.png" alt="" className="w-8 h-8 pixel-art" />
            <span className="vx-keycap !text-[10px]">{memories.length} PHOTOS</span>
          </div>
          <div>
            <h3 className="font-mc-ten text-lg uppercase text-[#F3F4F6] group-hover:text-[#6BC349] transition-colors">REALM ARCHIVE</h3>
            <p className="text-xs text-[#9CA3AF] mt-1">
              Crew screenshots &amp; build milestones that name regions on the map.
            </p>
          </div>
        </Link>

        <Link
          href="/play"
          className="group vx-chassis p-4 hover:border-[#E2FD52] focus-visible:border-[#E2FD52] active:translate-y-[1px] transition-colors flex flex-col justify-between gap-3"
        >
          <div className="flex items-center justify-between gap-2">
            <img src="/assets/star-golden.png" alt="" className="w-8 h-8 pixel-art" />
            <span
              className={
                (profile?.spinTokens || 0) > 0
                  ? "vx-keycap vx-keycap-volt !text-[10px]"
                  : "vx-keycap !text-[10px]"
              }
            >
              {profile?.spinTokens || 0} {(profile?.spinTokens || 0) === 1 ? "SPIN" : "SPINS"}
            </span>
          </div>
          <div>
            <h3 className="font-mc-ten text-lg uppercase text-[#F3F4F6] group-hover:text-[#E2FD52] transition-colors">LOOT REEL</h3>
            <p className="text-xs text-[#9CA3AF] mt-1">
              Pull the voxel lever with stacked tokens. 80% win rate, zero paid spins.
            </p>
          </div>
        </Link>

        <Link
          href="/market"
          className="group vx-chassis p-4 hover:border-[#6BC349] focus-visible:border-[#6BC349] active:translate-y-[1px] transition-colors flex flex-col justify-between gap-3"
        >
          <div className="flex items-center justify-between gap-2">
            <img src="/assets/marketplace-icon.png" alt="" className="w-8 h-8 pixel-art" />
            <span className="vx-keycap !text-[10px]">{items.length} DROPS</span>
          </div>
          <div>
            <h3 className="font-mc-ten text-lg uppercase text-[#F3F4F6] group-hover:text-[#6BC349] transition-colors">MARKETPLACE</h3>
            <p className="text-xs text-[#9CA3AF] mt-1">
              Trade Emeralds for real Minecraft plushies, collector books &amp; gear.
            </p>
          </div>
        </Link>
      </section>

      {/* Community Patreon Realm Supporter Power Bank */}
      {supporterConfig && (
        <section className="vx-chassis p-4 sm:px-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <VoxelCoiledCable className="hidden sm:block" />
            <div className="min-w-0">
              <div className="font-mc-ten text-base sm:text-lg uppercase text-[#E2FD52]">
                COMMUNITY PRIZE POOL &amp; SERVER FUND
              </div>
              <p className="text-xs text-[#9CA3AF] mt-0.5">
                Optional ${supporterConfig.tierPriceUsd}/mo Patreon Supporters fund the Bedrock Realm &amp; unlock real-world Marketplace drops ({supporterConfig.activePaidCount} backing).
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0 flex-wrap">
            <div className="w-36 sm:w-44">
              <VoxelSegmentBar percent={fundPct} segments={10} tone="volt" height={11} />
            </div>
            <span className="vx-keycap !text-[11px]">
              ${supporterConfig.fundedUsd} / ${supporterConfig.goalUsd}
            </span>

            {profile?.isSupporter ? (
              <span className="vx-keycap vx-keycap-emerald !text-[10px]">
                REALM SUPPORTER ✓
              </span>
            ) : supporterConfig.patreonUrl ? (
              <a
                href={supporterConfig.patreonUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="ore-btn ore-btn-volt px-3.5 py-2 font-mono text-xs font-bold tracking-[0.04em] uppercase"
              >
                <span>Support (${supporterConfig.tierPriceUsd}/mo)</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            ) : (
              <Link href="/market" className="ore-btn px-3 py-1.5 text-xs font-mojangles uppercase">
                Learn More →
              </Link>
            )}
          </div>
        </section>
      )}

      {/* Bottom Split: Featured Real-World Drops + Recent Activity */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 vx-chassis flex flex-col">
          <div className="vx-armor-bar-stone px-4 py-2.5 flex items-center justify-between">
            <h2 className="font-mc-ten text-lg uppercase text-[#F3F4F6]">FEATURED MARKETPLACE DROPS</h2>
            <Link href="/market" className="ore-btn px-3 py-1 text-[11px] font-mojangles uppercase">
              View All →
            </Link>
          </div>

          <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
            {items.slice(0, 4).map((item) => {
              const tierDef = getMarketplaceTier(item.tier);
              return (
                <Link
                  key={item.id}
                  href="/market"
                  className="vx-slot p-3.5 hover:border-[#6BC349] transition-colors flex flex-col justify-between gap-3"
                >
                  <div className="flex items-start gap-3">
                    <div className="w-14 h-14 bg-[#0B0B0D] border border-[#26262E] flex items-center justify-center shrink-0 overflow-hidden">
                      <img
                        src={item.imageUrl}
                        alt={item.title}
                        className={
                          item.imageUrl.startsWith("/assets/") &&
                          !item.imageUrl.includes("/archive/") &&
                          !item.imageUrl.includes("market-") &&
                          (item.imageUrl.endsWith(".svg") || item.imageUrl.endsWith(".png"))
                            ? "w-9 h-9 object-contain pixel-art"
                            : "w-full h-full object-contain p-1"
                        }
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          className="px-1.5 py-0.5 border font-mojangles text-[9px] uppercase"
                          style={{
                            borderColor: tierDef.border,
                            color: tierDef.accent,
                            backgroundColor: tierDef.bg,
                          }}
                        >
                          TIER {tierDef.roman}
                        </span>
                        <span className="font-mono text-[10px] uppercase text-[#9CA3AF]">
                          {item.stock < 0 ? "OPEN" : `${item.stock} LEFT`}
                        </span>
                      </div>
                      <h3 className="font-mono text-xs font-bold uppercase text-[#F3F4F6] mt-1 leading-snug">
                        {item.title}
                      </h3>
                    </div>
                  </div>
                  <div className="flex items-center justify-between border-t border-[#26262E] pt-2.5 text-xs">
                    <span className="vx-keycap !text-[10px] !py-0.5 !pb-1">
                      <EmeraldAmount amount={item.priceEm} size="sm" className="text-[#09090A]" />
                    </span>
                    <span className="font-mojangles text-[11px] text-[#6BC349]">VIEW →</span>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5 vx-chassis flex flex-col">
          <div className="vx-armor-bar-stone px-4 py-2.5 flex items-center justify-between">
            <h2 className="font-mc-ten text-lg uppercase text-[#F3F4F6]">RECENT ACTIVITY</h2>
            <Link href="/archive" className="ore-btn px-3 py-1 text-[11px] font-mojangles uppercase">
              Archive →
            </Link>
          </div>

          <div className="p-4 flex flex-col gap-2.5">
            {memories.slice(0, 2).map((m) => (
              <Link
                key={m.id}
                href="/archive"
                className="vx-slot p-2.5 hover:border-[#6BC349] transition-colors flex items-center gap-3"
              >
                <img
                  src={m.imageUrl}
                  alt={m.title}
                  className="w-12 h-12 object-cover border border-[#26262E] shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[#F3F4F6] truncate">{m.title}</div>
                  <div className="font-mojangles text-[10px] text-[#9CA3AF] mt-0.5 uppercase">
                    {m.authorGamertag} · <span className="text-[#E2FD52]">{m.album}</span>
                  </div>
                </div>
              </Link>
            ))}

            {recentSpins
              .filter((s) => s.payoutEm > 0)
              .slice(0, 2)
              .map((s) => (
                <div
                  key={s.id}
                  className="vx-slot px-3 py-2 flex items-center justify-between text-xs font-mojangles tabular-nums"
                >
                  <span className="text-[#9CA3AF] truncate">
                    <strong className="text-[#F3F4F6]">{s.gamertag}</strong> · {s.tier}
                  </span>
                  <EmeraldAmount
                    amount={s.payoutEm}
                    prefix="+"
                    size="sm"
                    className="text-[#6BC349]"
                  />
                </div>
              ))}
          </div>
        </div>
      </section>
    </div>
  );
}
