"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ExternalLink, Heart } from "lucide-react";
import { useRealm } from "@/components/RealmProvider";
import { EmeraldAmount } from "@/components/CurrencyDisplay";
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
  const realmUrl =
    supporterConfig?.realmUrl !== undefined
      ? supporterConfig.realmUrl
      : "https://realms.gg/Y5KfXaobJ7g2zUc";
  const discordUrl = supporterConfig?.discordUrl || "https://discord.gg/7Zdreycu5";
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
  const fundPct = supporterConfig
    ? Math.min(100, Math.round((supporterConfig.fundedUsd / Math.max(1, supporterConfig.goalUsd)) * 100))
    : 0;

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
      {/* Compact Realm Status Header */}
      <section className="ore-panel p-5 flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div className="flex flex-col sm:flex-row sm:items-center gap-5 min-w-0">
          <div className="border border-[#26262E] shrink-0 bg-[#0B0B0D] overflow-hidden flex items-center justify-center">
            <img
              src="/assets/chibizone-realm-logo-showcase.png"
              alt="CHiBi ZONE REALM"
              className="h-24 sm:h-28 w-auto object-contain block"
            />
          </div>
          <div className="min-w-0">
            <h1 className="sr-only">CHiBi ZONE REALM</h1>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2 py-0.5 bg-[#152014] border border-[#6BC349]/60 font-mono text-[10px] uppercase tracking-wider text-[#6BC349]">
                VANILLA SURVIVAL REALM
              </span>
              <span className="font-mono text-[11px] text-[#9CA3AF] tabular-nums">
                SPAWN: 915, 63, -295
              </span>
            </div>
            <p className="text-xs text-[#9CA3AF] mt-2 max-w-md leading-relaxed">
              Check in daily, share builds, and redeem Emeralds for real Minecraft prizes.
            </p>
            <div className="flex flex-wrap items-center gap-2 mt-2.5">
              {realmUrl && (
                <a
                  href={realmUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ore-btn ore-btn-primary px-3 py-1.5 font-mojangles text-[11px] uppercase tracking-wider inline-flex items-center gap-1.5"
                  title="Open Minecraft Bedrock Realm Invite (Y5KfXaobJ7g2zUc)"
                >
                  <span>Join Realm</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
              {discordUrl && (
                <a
                  href={discordUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 bg-[#16192C] border-2 border-[#5865F2] text-[#C7D2FE] hover:bg-[#1E2340] hover:text-white font-mojangles text-[11px] uppercase tracking-wider inline-flex items-center gap-1.5 transition-colors active:translate-y-[1px]"
                  title="Join the CHiBi ZONE Discord Server"
                >
                  <span>Join Discord</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          </div>
        </div>

        {/* Live Member Metrics Strip (Single Currency: Emeralds + Spin Tokens + Unlocked Market Tier) */}
        <div className="grid grid-cols-3 gap-2 shrink-0">
          <div className="ore-slot px-3.5 py-2.5 min-w-[100px]">
            <div className="micro-label text-[10px]">Emeralds</div>
            <div className="text-lg font-bold text-[#6BC349] mt-0.5">
              <EmeraldAmount amount={profile?.emeraldBalance || 0} size="md" />
            </div>
          </div>
          <div className="ore-slot px-3.5 py-2.5 min-w-[100px]">
            <div className="micro-label text-[10px]">Spin Tokens</div>
            <div className="font-mojangles text-lg font-bold text-[#E2FD52] tabular-nums mt-0.5">
              {profile?.spinTokens || 0}
            </div>
          </div>
          <Link
            href="/market"
            className="ore-slot px-3.5 py-2.5 min-w-[100px] hover:border-[#6BC349] transition-colors block"
          >
            <div className="micro-label text-[10px]">Market Tier</div>
            <div
              className="font-mojangles text-base font-bold tabular-nums mt-0.5"
              style={{ color: unlockedTier.accent }}
            >
              TIER {unlockedTier.roman}
            </div>
            <div className="font-mono text-[10px] text-[#9CA3AF] tabular-nums">
              {nextTier ? `${effectiveStreak} / ${nextTier.minCheckIns}d Streak` : "ALL UNLOCKED"}
            </div>
          </Link>
        </div>
      </section>

      {/* Primary Retention Loop: Daily Check-In + 7-Day Streak & Daily Bonus Quests */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-8 ore-panel p-5 flex flex-col justify-between gap-4">
          <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[#26262E]">
            <div className="flex items-center gap-3">
              <div className="ore-slot p-2">
                <img
                  src="/assets/casino-kit/loot-emerald.svg"
                  alt=""
                  className="w-6 h-6 pixel-art"
                />
              </div>
              <div>
                <h2 className="font-mc-ten text-xl uppercase text-[#F3F4F6]">
                  7-DAY CHECK-IN
                </h2>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="px-2.5 py-1 ore-slot font-mojangles text-xs text-[#9CA3AF] tabular-nums">
                {effectiveStreak}D STREAK · DAY {cycleDone} OF 7
              </span>
              {checkedIn ? (
                <Link
                  href="/play"
                  className="ore-btn ore-btn-volt px-4 py-2 font-mc-ten text-xs uppercase"
                >
                  GO SPIN →
                </Link>
              ) : (
                <button
                  type="button"
                  disabled={claiming || !profile?.inviteVerified}
                  onClick={handleClaimCheckIn}
                  className="ore-btn ore-btn-primary px-4 py-2 font-mc-ten text-xs uppercase"
                >
                  {claiming ? "Claiming..." : `CLAIM DAY ${nextDay}`}
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
            {DAILY_STREAK_REWARDS.map((step) => {
              const isDone = step.day <= cycleDone;
              const isNext = !checkedIn && step.day === nextDay;
              return (
                <div
                  key={step.day}
                  className={`p-2.5 border flex flex-col items-center justify-center text-center gap-1.5 ${
                    step.day === 7 ? "col-span-2 sm:col-span-1" : ""
                  } ${
                    isNext
                      ? "border-[#E2FD52] bg-[#1E2110]"
                      : isDone
                      ? "border-[#6BC349]/70 bg-[#122013]"
                      : "border-[#26262E] bg-[#16161A]"
                  }`}
                >
                  <span
                    className={`font-mono text-[10px] uppercase whitespace-nowrap ${
                      isNext
                        ? "text-[#E2FD52] font-bold"
                        : isDone
                        ? "text-[#6BC349]"
                        : "text-[#9CA3AF]"
                    }`}
                  >
                    Day {step.day}
                  </span>
                  <EmeraldAmount
                    amount={step.emeralds}
                    prefix="+"
                    size="sm"
                    className="text-xs text-[#F3F4F6]"
                  />
                  <span className="px-1.5 py-0.5 bg-[#0E0E12] border border-[#26262E] font-mojangles text-[10px] text-[#E2FD52] tabular-nums whitespace-nowrap">
                    +{step.spinTokens} {step.spinTokens === 1 ? "SPIN" : "SPINS"}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Daily Contribution Bonus Card */}
        <div className="lg:col-span-4 ore-panel p-5 flex flex-col justify-between gap-3">
          <div className="pb-3 border-b border-[#26262E]">
            <h2 className="font-mc-ten text-lg uppercase text-[#F3F4F6]">
              DAILY BONUSES
            </h2>
          </div>

          <div className="flex flex-col gap-2.5">
            <Link
              href="/map"
              className="ore-slot p-3 hover:border-[#6BC349] transition-colors flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <img src="/assets/conduit-128.png" alt="" className="w-6 h-6 pixel-art shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-mono font-semibold text-[#F3F4F6]">
                    Pin a Map Location
                  </div>
                  <div className="text-[11px] text-[#9CA3AF] flex items-center gap-1.5 mt-0.5">
                    <EmeraldAmount amount={25} prefix="+" size="sm" className="text-[#6BC349]" />
                    <span className="font-mojangles text-[#E2FD52]">+1 SPIN</span>
                  </div>
                </div>
              </div>
              <span
                className={`px-2 py-0.5 font-mono text-[10px] uppercase border shrink-0 ${
                  me?.canClaimAtlasBonus
                    ? "border-[#6BC349] text-[#6BC349] bg-[#122013]"
                    : "border-[#26262E] text-[#6B7280]"
                }`}
              >
                {me?.canClaimAtlasBonus ? "READY" : "DONE ✓"}
              </span>
            </Link>

            <Link
              href="/archive"
              className="ore-slot p-3 hover:border-[#6BC349] transition-colors flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <img src="/assets/workbench.png" alt="" className="w-6 h-6 pixel-art shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-mono font-semibold text-[#F3F4F6]">
                    Share an Archive Memory
                  </div>
                  <div className="text-[11px] text-[#9CA3AF] flex items-center gap-1.5 mt-0.5">
                    <EmeraldAmount amount={25} prefix="+" size="sm" className="text-[#6BC349]" />
                    <span className="font-mojangles text-[#E2FD52]">+1 SPIN</span>
                  </div>
                </div>
              </div>
              <span
                className={`px-2 py-0.5 font-mono text-[10px] uppercase border shrink-0 ${
                  me?.canClaimArchiveBonus
                    ? "border-[#6BC349] text-[#6BC349] bg-[#122013]"
                    : "border-[#26262E] text-[#6B7280]"
                }`}
              >
                {me?.canClaimArchiveBonus ? "READY" : "DONE ✓"}
              </span>
            </Link>
          </div>
        </div>
      </section>

      {/* 4-Pillar Quick-Jump Cards */}
      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Link
          href="/map"
          className="ore-panel p-4 hover:border-[#6BC349] transition-colors flex flex-col justify-between gap-4"
        >
          <div className="flex items-start justify-between gap-2">
            <img src="/assets/conduit-128.png" alt="" className="w-8 h-8 pixel-art" />
            <span className="font-mojangles text-xs text-[#6BC349] tabular-nums">
              {pins.length} PINS
            </span>
          </div>
          <div>
            <h3 className="font-mc-ten text-lg uppercase text-[#F3F4F6]">WORLD ATLAS</h3>
            <p className="text-xs text-[#9CA3AF] mt-1">
              Shared bases, farms &amp; Nether portals.
            </p>
          </div>
        </Link>

        <Link
          href="/archive"
          className="ore-panel p-4 hover:border-[#6BC349] transition-colors flex flex-col justify-between gap-4"
        >
          <div className="flex items-start justify-between gap-2">
            <img src="/assets/workbench.png" alt="" className="w-8 h-8 pixel-art" />
            <span className="font-mojangles text-xs text-[#6BC349] tabular-nums">
              {memories.length} PHOTOS
            </span>
          </div>
          <div>
            <h3 className="font-mc-ten text-lg uppercase text-[#F3F4F6]">REALM ARCHIVE</h3>
            <p className="text-xs text-[#9CA3AF] mt-1">
              Crew screenshots &amp; build gallery.
            </p>
          </div>
        </Link>

        <Link
          href="/play"
          className="ore-panel p-4 hover:border-[#E2FD52] transition-colors flex flex-col justify-between gap-4"
        >
          <div className="flex items-start justify-between gap-2">
            <img
              src="/assets/casino-kit/loot-nether-star.svg"
              alt=""
              className="w-8 h-8 pixel-art"
            />
            <span className="font-mojangles text-xs text-[#E2FD52] tabular-nums">
              {profile?.spinTokens || 0} READY
            </span>
          </div>
          <div>
            <h3 className="font-mc-ten text-lg uppercase text-[#F3F4F6]">LOOT REEL</h3>
            <p className="text-xs text-[#9CA3AF] mt-1">
              Spend free daily Spin Tokens for Emeralds.
            </p>
          </div>
        </Link>

        <Link
          href="/market"
          className="ore-panel p-4 hover:border-[#6BC349] transition-colors flex flex-col justify-between gap-4"
        >
          <div className="flex items-start justify-between gap-2">
            <img src="/assets/marketplace-icon.png" alt="" className="w-8 h-8 pixel-art" />
            <span className="font-mojangles text-xs text-[#6BC349] tabular-nums">
              {items.length} DROPS
            </span>
          </div>
          <div>
            <h3 className="font-mc-ten text-lg uppercase text-[#F3F4F6]">MARKETPLACE</h3>
            <p className="text-xs text-[#9CA3AF] mt-1">
              Redeem Emeralds for real Minecraft prizes.
            </p>
          </div>
        </Link>
      </section>

      {/* Community Patreon Realm Supporter Fund Strip */}
      {supporterConfig && (
        <section className="ore-panel p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0">
            <div className="ore-slot p-2 shrink-0">
              <Heart className="w-4 h-4 text-[#E2FD52]" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="micro-label text-[#E2FD52]">PATREON REALM SUPPORTERS</span>
                <span className="font-mono text-[10px] text-[#9CA3AF] tabular-nums">
                  ${supporterConfig.fundedUsd} / ${supporterConfig.goalUsd} MONTHLY GOAL ·{" "}
                  {supporterConfig.activePaidCount}{" "}
                  {supporterConfig.activePaidCount === 1 ? "SUPPORTER" : "SUPPORTERS"}
                </span>
              </div>
              <p className="text-xs text-[#9CA3AF] mt-1">
                ${supporterConfig.tierPriceUsd}/mo helps fund the Realm &amp; monthly prize drops — unlocks Marketplace redemptions.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0 flex-wrap">
            <div className="w-32 sm:w-40">
              <div className="w-full h-2 bg-[#0A0A0C] border border-[#26262E] overflow-hidden">
                <div className="h-full bg-[#6BC349]" style={{ width: `${fundPct}%` }} />
              </div>
            </div>

            {profile?.isSupporter ? (
              <span className="px-3 py-1.5 bg-[#122013] border border-[#6BC349] font-mono text-[11px] text-[#6BC349] uppercase">
                REALM SUPPORTER ✓
              </span>
            ) : supporterConfig.patreonUrl ? (
              <a
                href={supporterConfig.patreonUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="ore-btn ore-btn-volt px-3.5 py-2 font-mc-ten text-xs uppercase"
              >
                <span>Support (${supporterConfig.tierPriceUsd}/mo)</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            ) : (
              <Link href="/market" className="ore-btn px-3 py-1.5 text-xs font-mono uppercase">
                Learn More →
              </Link>
            )}
          </div>
        </section>
      )}

      {/* Bottom Split: Featured Real-World Drops + Latest Archive & Wins */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 ore-panel p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between border-b border-[#26262E] pb-3">
            <div>
              <h2 className="font-mc-ten text-lg uppercase text-[#F3F4F6]">
                MARKETPLACE
              </h2>
            </div>
            <Link href="/market" className="ore-btn px-3 py-1.5 text-xs font-mono uppercase">
              View All →
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {items.slice(0, 4).map((item) => {
              const tierDef = getMarketplaceTier(item.tier);
              return (
                <Link
                  key={item.id}
                  href="/market"
                  className="ore-slot p-3.5 hover:border-[#6BC349] transition-colors flex flex-col justify-between gap-3"
                >
                  <div className="flex items-start gap-3">
                    <div className="w-14 h-14 bg-[#0E0E12] border border-[#26262E] flex items-center justify-center shrink-0 overflow-hidden">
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
                          className="px-1.5 py-0.5 border font-mono text-[9px] uppercase"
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
                      <h3 className="font-mc-ten text-sm uppercase text-[#F3F4F6] mt-1 leading-snug">
                        {item.title}
                      </h3>
                    </div>
                  </div>
                  <div className="flex items-center justify-between border-t border-[#26262E] pt-2.5 text-xs">
                    <EmeraldAmount amount={item.priceEm} size="sm" className="text-[#6BC349]" />
                    <span className="font-mono text-[11px] text-[#9CA3AF]">View →</span>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5 ore-panel p-5 flex flex-col gap-3">
          <div className="flex items-center justify-between border-b border-[#26262E] pb-3">
            <div>
              <h2 className="font-mc-ten text-lg uppercase text-[#F3F4F6]">
                RECENT ACTIVITY
              </h2>
            </div>
            <Link href="/archive" className="ore-btn px-3 py-1.5 text-xs font-mono uppercase">
              Archive →
            </Link>
          </div>

          <div className="flex flex-col gap-2">
            {memories.slice(0, 2).map((m) => (
              <Link
                key={m.id}
                href="/archive"
                className="ore-slot p-2.5 hover:border-[#6BC349] transition-colors flex items-center gap-3"
              >
                <img
                  src={m.imageUrl}
                  alt={m.title}
                  className="w-12 h-12 object-cover border border-[#26262E] shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[#F3F4F6] truncate">{m.title}</div>
                  <div className="font-mono text-[10px] text-[#9CA3AF] mt-0.5">
                    {m.authorGamertag} · {m.album}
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
                  className="ore-slot px-3 py-2 flex items-center justify-between text-xs font-mono tabular-nums"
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
