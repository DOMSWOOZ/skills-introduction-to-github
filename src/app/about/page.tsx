"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Bug,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  Flame,
  Gift,
  HelpCircle,
  Mail,
  Send,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { useRealm } from "@/components/RealmProvider";
import { EmeraldAmount } from "@/components/CurrencyDisplay";
import { VoxelSwoosh, VoxelUmiLouvers } from "@/components/VoxelMotifs";
import {
  EMERALDS_PER_USD,
  MARKETPLACE_TIERS,
  getUnlockedTier,
} from "@/lib/marketplace-tiers";
import {
  ACTIVITY_BONUS_EM,
  ACTIVITY_BONUS_TOKENS,
  DAILY_STREAK_REWARDS,
  SLOT_LOOT_TABLE,
} from "@/lib/slot-engine";
import type { BugCategory, BugSeverity } from "@/lib/data-store";

type AboutTab = "how" | "tiers" | "odds" | "support";

const PAGE_OPTIONS = [
  { value: "/", label: "Home Hub" },
  { value: "/map", label: "World Atlas" },
  { value: "/archive", label: "Realm Archive" },
  { value: "/play", label: "Loot Reel" },
  { value: "/market", label: "Marketplace" },
  { value: "/about", label: "About / Contact" },
  { value: "login-discord", label: "Discord Sign-In / Invite Code" },
  { value: "other", label: "Other / General" },
];

const CATEGORY_OPTIONS: { value: BugCategory; label: string }[] = [
  { value: "BUG", label: "Broken Feature / Error" },
  { value: "UI_VISUAL", label: "Visual / Layout Glitch" },
  { value: "ACCOUNT_AUTH", label: "Discord Login / Gamertag" },
  { value: "MARKET_ORDER", label: "Marketplace / Prize Order" },
  { value: "OTHER", label: "Other Feedback" },
];

function formatOddsRatio(pct: number): string {
  if (pct <= 0) return "—";
  if (pct >= 40) return "~1 in 2";
  const oneIn = Math.round(100 / pct);
  return `~1 in ${oneIn}`;
}

export default function AboutPage() {
  const { me, notify } = useRealm();
  const profile = me?.profile || null;
  const supporterConfig = me?.supporterConfig || null;
  const contactEmail = supporterConfig?.contactEmail || "chibizonerealm@gmail.com";
  const patreonUrl = supporterConfig?.patreonUrl || "https://www.patreon.com/CHiBiZONE";
  const discordUrl = supporterConfig?.discordUrl || "https://discord.gg/7Zdreycu5";
  const realmUrl =
    supporterConfig?.realmUrl !== undefined
      ? supporterConfig.realmUrl
      : "https://realms.gg/Y5KfXaobJ7g2zUc";
  const tierPriceUsd = supporterConfig?.tierPriceUsd || 5;

  const streakDays = profile?.streakDays || 0;
  const unlockedTier = getUnlockedTier(streakDays);

  const [activeTab, setActiveTab] = useState<AboutTab>("how");
  const [showTechRng, setShowTechRng] = useState(false);

  // Sync URL hash (#tiers, #odds, #contact, #bug-report) to the matching tab
  useEffect(() => {
    function syncFromHash() {
      const hash = window.location.hash.replace("#", "").toLowerCase();
      if (hash === "tiers") setActiveTab("tiers");
      else if (hash === "odds") setActiveTab("odds");
      else if (hash === "contact" || hash === "bug-report" || hash === "support") {
        setActiveTab("support");
      } else if (hash === "how") {
        setActiveTab("how");
      }
    }
    syncFromHash();
    window.addEventListener("hashchange", syncFromHash);
    return () => window.removeEventListener("hashchange", syncFromHash);
  }, []);

  function selectTab(next: AboutTab) {
    setActiveTab(next);
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", `#${next}`);
    }
  }

  // Live math directly from slot-engine.ts so displayed numbers never drift from the live game
  const slotStats = useMemo(() => {
    const ordered = [...SLOT_LOOT_TABLE].reverse();
    const totalOdds = SLOT_LOOT_TABLE.reduce((acc, row) => acc + row.odds, 0);
    const missRow = SLOT_LOOT_TABLE.find((r) => r.matchType === "MISS");
    const winRate = totalOdds - (missRow?.odds || 0);
    const evPerSpin = SLOT_LOOT_TABLE.reduce(
      (acc, row) => acc + (row.odds / 100) * row.emeralds,
      0
    );
    const weeklyCheckInEm = DAILY_STREAK_REWARDS.reduce((a, d) => a + d.emeralds, 0);
    const weeklyCheckInSpins = DAILY_STREAK_REWARDS.reduce((a, d) => a + d.spinTokens, 0);
    return {
      ordered,
      totalOdds,
      winRate,
      missRate: missRow?.odds || 0,
      evPerSpin,
      weeklyCheckInEm,
      weeklyCheckInSpins,
    };
  }, []);

  // Bug Report form state
  const [category, setCategory] = useState<BugCategory>("BUG");
  const [severity, setSeverity] = useState<BugSeverity>("NORMAL");
  const [pagePath, setPagePath] = useState("/");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [reporterGamertag, setReporterGamertag] = useState("");
  const [reporterDiscord, setReporterDiscord] = useState("");
  const [reporterEmail, setReporterEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submittedTicketId, setSubmittedTicketId] = useState<string | null>(null);

  useEffect(() => {
    if (profile) {
      setReporterGamertag((prev) => prev || profile.gamertag || "");
      setReporterDiscord((prev) => prev || profile.discordUsername || "");
    }
  }, [profile]);

  function handleCopyEmail() {
    navigator.clipboard?.writeText(contactEmail).catch(() => {});
    notify(`Copied ${contactEmail}`, "emerald");
  }

  async function handleSubmitBug(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/bugs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category,
          severity,
          pagePath,
          title,
          description,
          reporterGamertag,
          reporterDiscord,
          reporterEmail,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || "Could not submit bug report.", "error");
        return;
      }
      setSubmittedTicketId(data.report?.id || "LOGGED");
      setTitle("");
      setDescription("");
      notify(`Bug report ${data.report?.id || ""} sent to Operators!`, "emerald");
    } finally {
      setSubmitting(false);
    }
  }

  const TABS: { id: AboutTab; num: string; label: string; sub: string }[] = [
    { id: "how", num: "01", label: "How It Works", sub: "3-step loop & free vs. supporter" },
    { id: "tiers", num: "02", label: "Tier System", sub: "Streak unlocks & reset rule" },
    { id: "odds", num: "03", label: "Slot Odds", sub: "Exact Loot Reel chances & RNG" },
    { id: "support", num: "04", label: "Contact & Bugs", sub: "Email us or report an issue" },
  ];

  return (
    <div className="flex flex-col gap-5">
      {/* V2 Armored Stepped-Voxel Guide Header */}
      <section className="vx-chassis umi-corners">
        <div className="vx-armor-bar px-4 py-2 flex items-center justify-between gap-2">
          <span className="font-mojangles text-xs text-white uppercase [text-shadow:1px_1px_0_#1D4D13]">
            PLAYER GUIDE &amp; TRANSPARENCY
          </span>
          <span className="vx-keycap !text-[10px] !py-0.5 !pb-1">100% FREE TO PLAY</span>
        </div>

        <div className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <div className="vx-slot p-1.5 shrink-0 bg-[#09090A] hidden sm:flex items-center justify-center">
              <img
                src="/assets/chibizone-realm-logo-showcase.png"
                alt="CHiBi ZONE REALM"
                className="h-16 w-auto object-contain block"
              />
            </div>
            <div className="min-w-0">
              <h1 className="font-mc-ten text-2xl sm:text-3xl uppercase text-[#F3F4F6] leading-none">
                HOW CHiBi ZONE WORKS
              </h1>
              <VoxelSwoosh color="#6BC349" highlight="#A3E4B7" width={235} className="mt-1.5" />
              <p className="text-xs text-[#9CA3AF] mt-1.5 max-w-xl leading-relaxed">
                Clear rules for earning Emeralds, unlocking prize tiers, Loot Reel probabilities, and reaching the Operators.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0 self-start md:self-center">
            {realmUrl && (
              <a
                href={realmUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="ore-btn ore-btn-primary px-3.5 py-2 pb-2.5 font-mc-ten text-xs uppercase inline-flex items-center gap-1.5"
              >
                <span>Join Realm</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
            {discordUrl && (
              <a
                href={discordUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-2 bg-[#16192C] border-2 border-[#5865F2] text-[#C7D2FE] hover:bg-[#1E2340] hover:text-white font-mc-ten text-xs uppercase inline-flex items-center gap-1.5 transition-colors active:translate-y-[1px]"
              >
                <span>Discord</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
            <button
              type="button"
              onClick={() => selectTab("support")}
              className="ore-btn ore-btn-volt px-4 py-2 pb-2.5 font-mc-ten text-xs uppercase shrink-0"
            >
              <Bug className="w-3.5 h-3.5" />
              <span>Report a Bug</span>
            </button>
          </div>
        </div>
      </section>

      {/* Featured Interactive 3D Dev Picture Book Shelf */}
      <Link
        href="/books"
        className="group ore-panel border-[#3C8527] hover:border-[#6BC349] bg-[#101612] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors"
      >
        <div className="flex items-center gap-4 min-w-0">
          <img
            src="/assets/books/vol-01/cover-front.webp"
            alt="Dev Picture Book Vol. 1 Hardcover"
            className="w-16 h-20 object-cover border-2 border-[#09090A] outline outline-1 outline-[#6BC349] shrink-0 group-hover:scale-[1.03] transition-transform"
          />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <img
                src="/assets/mc-icons/icon_bookshelf.png"
                alt=""
                className="w-4 h-4 object-contain"
                style={{ imageRendering: "pixelated" }}
              />
              <span className="px-1.5 py-0.5 bg-[#E2FD52] text-[#09090A] font-mojangles text-[10px] font-bold uppercase tracking-wider">
                NEW · VOL. 1
              </span>
              <span className="micro-label text-[#6BC349]">INTERACTIVE 3D PICTURE BOOK</span>
            </div>
            <h2 className="font-mc-ten text-lg sm:text-xl uppercase text-[#EDEBE4] leading-tight">
              DEV PICTURE BOOK — VOL. 1: FROM A TO-DO LIST TO REALM HQ
            </h2>
            <p className="text-xs text-[#9CA3AF] mt-1 leading-relaxed">
              Flip real 3D illustrated pages to see how our self-painting World Atlas, 24h Loot Reel, Overseer Watchdog &amp; Starbucks drops work behind the scenes.
            </p>
          </div>
        </div>
        <span className="ore-btn ore-btn-primary px-4 py-2 font-mc-ten text-xs uppercase shrink-0 self-start sm:self-center">
          Open 3D Book →
        </span>
      </Link>

      {/* V2 Armored 4-Tab Section Switcher */}
      <nav
        className="grid grid-cols-2 lg:grid-cols-4 gap-2.5"
        aria-label="About sections"
      >
        {TABS.map((t) => {
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => selectTab(t.id)}
              className={
                active
                  ? "ore-btn ore-btn-primary !flex-col !items-start !justify-start !gap-1 p-3.5 pb-4 text-left"
                  : "vx-chassis p-3.5 text-left transition-colors cursor-pointer hover:border-[#6BC349]"
              }
            >
              <div className="w-full flex items-center justify-between gap-2">
                <span
                  className={`font-mc-ten text-sm uppercase ${
                    active ? "text-white" : "text-[#9CA3AF]"
                  }`}
                >
                  {t.label}
                </span>
                <span
                  className={`font-mojangles text-[10px] ${
                    active ? "text-[#E4FBE9]" : "text-[#6B7280]"
                  }`}
                >
                  {t.num}
                </span>
              </div>
              <div
                className={`text-[11px] leading-snug [text-shadow:none] font-normal normal-case ${
                  active ? "text-[#E4FBE9]" : "text-[#9CA3AF]"
                }`}
              >
                {t.sub}
              </div>
            </button>
          );
        })}
      </nav>

      {/* ==================== TAB 1: HOW IT WORKS ==================== */}
      {activeTab === "how" && (
        <div className="flex flex-col gap-5">
          {/* 3-Step Core Loop */}
          <section className="vx-chassis flex flex-col">
            <div className="vx-armor-bar-stone px-5 py-3 flex items-center justify-between gap-3">
              <div>
                <div className="micro-label text-[#6BC349]">THE DAILY LOOP</div>
                <h2 className="font-mc-ten text-xl uppercase text-[#F3F4F6] mt-0.5">
                  3 STEPS TO WIN REAL MINECRAFT PRIZES
                </h2>
              </div>
              <VoxelUmiLouvers count={4} className="hidden sm:block" />
            </div>

            <div className="p-5 grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="vx-slot p-4 flex flex-col justify-between gap-3">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="vx-keycap vx-keycap-emerald !text-[10px]">
                      STEP 1
                    </span>
                    <img
                      src="/assets/casino-kit/loot-emerald.svg"
                      alt=""
                      className="w-6 h-6 pixel-art"
                    />
                  </div>
                  <h3 className="font-mc-ten text-base uppercase text-[#F3F4F6] mt-3">
                    CHECK IN &amp; CONTRIBUTE
                  </h3>
                  <p className="text-xs text-[#9CA3AF] mt-1.5 leading-relaxed">
                    Claim your daily check-in on Home to earn free Emeralds and Spin Tokens, plus post a Map Pin or Archive photo for extra bonus spins. Every free-spin bonus starts its own 24-hour reset timer once you claim it.
                  </p>
                </div>
                <div className="border-t border-[#26262E] pt-2.5 font-mono text-[11px] text-[#6BC349] tabular-nums">
                  Up to {slotStats.weeklyCheckInEm.toLocaleString()} EM + {slotStats.weeklyCheckInSpins} Spins / week
                </div>
              </div>

              <div className="vx-slot p-4 flex flex-col justify-between gap-3">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="vx-keycap vx-keycap-volt !text-[10px]">
                      STEP 2
                    </span>
                    <img
                      src="/assets/casino-kit/loot-nether-star.svg"
                      alt=""
                      className="w-6 h-6 pixel-art"
                    />
                  </div>
                  <h3 className="font-mc-ten text-base uppercase text-[#F3F4F6] mt-3">
                    SPIN THE FREE LOOT REEL
                  </h3>
                  <p className="text-xs text-[#9CA3AF] mt-1.5 leading-relaxed">
                    Spend your free Spin Tokens on the Loot Reel to multiply your Emerald balance. Unused Spin Tokens stack with no time limit, there are zero paid re-spins, and 4 out of 5 spins win Emeralds.
                  </p>
                </div>
                <div className="border-t border-[#26262E] pt-2.5 flex items-center justify-between font-mono text-[11px] tabular-nums">
                  <span className="text-[#E2FD52]">80% Win Rate · Avg ~89 EM</span>
                  <button
                    type="button"
                    onClick={() => selectTab("odds")}
                    className="text-[#9CA3AF] hover:text-[#F3F4F6] underline cursor-pointer"
                  >
                    See odds →
                  </button>
                </div>
              </div>

              <div className="vx-slot p-4 flex flex-col justify-between gap-3">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="vx-keycap vx-keycap-cyan !text-[10px]">
                      STEP 3
                    </span>
                    <img
                      src="/assets/marketplace-icon.png"
                      alt=""
                      className="w-6 h-6 pixel-art"
                    />
                  </div>
                  <h3 className="font-mc-ten text-base uppercase text-[#F3F4F6] mt-3">
                    REDEEM REAL DROPS
                  </h3>
                  <p className="text-xs text-[#9CA3AF] mt-1.5 leading-relaxed">
                    Keep your daily check-in streak alive to unlock higher Marketplace tiers, then trade your Emeralds for real Minecraft plushies, books, magazines, and collector gear.
                  </p>
                </div>
                <div className="border-t border-[#26262E] pt-2.5 flex items-center justify-between font-mono text-[11px] tabular-nums">
                  <span className="text-[#38BDF8]">{EMERALDS_PER_USD.toLocaleString()} EM = $1.00 prize value</span>
                  <button
                    type="button"
                    onClick={() => selectTab("tiers")}
                    className="text-[#9CA3AF] hover:text-[#F3F4F6] underline cursor-pointer"
                  >
                    See tiers →
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* Free vs. $5/mo Patreon Supporter Comparison */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-6 ore-panel p-5 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-center justify-between border-b border-[#26262E] pb-3">
                  <div>
                    <span className="micro-label text-[#6BC349]">EVERY CREW MEMBER</span>
                    <h2 className="font-mc-ten text-lg uppercase text-[#F3F4F6] mt-0.5">
                      FREE REALM ACCESS ($0)
                    </h2>
                  </div>
                  <span className="px-2 py-0.5 bg-[#152014] border border-[#6BC349] font-mono text-[10px] text-[#6BC349] uppercase">
                    Always Free
                  </span>
                </div>
                <ul className="mt-3.5 flex flex-col gap-2 text-xs text-[#9CA3AF]">
                  {[
                    "Full World Atlas map & shared Overworld / Nether coordinates",
                    "Upload & browse crew screenshots in the Realm Archive",
                    "Claim Daily Check-Ins, build your streak & earn Emeralds",
                    "Spin the Loot Reel with free daily Spin Tokens",
                    "Browse all Marketplace drops & track your Tier progress",
                  ].map((line) => (
                    <li key={line} className="flex items-start gap-2">
                      <Check className="w-4 h-4 text-[#6BC349] shrink-0 mt-0.5" />
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="lg:col-span-6 ore-panel p-5 flex flex-col justify-between gap-4 border-[#E2FD52]/40">
              <div>
                <div className="flex items-center justify-between border-b border-[#26262E] pb-3">
                  <div>
                    <span className="micro-label text-[#E2FD52]">OPTIONAL PRIZE POOL FUND</span>
                    <h2 className="font-mc-ten text-lg uppercase text-[#F3F4F6] mt-0.5">
                      PATREON REALM SUPPORTER (${tierPriceUsd}/MO)
                    </h2>
                  </div>
                  <span className="px-2 py-0.5 bg-[#1E2110] border border-[#E2FD52] font-mono text-[10px] text-[#E2FD52] uppercase">
                    Optional
                  </span>
                </div>
                <p className="text-xs text-[#9CA3AF] mt-3 leading-relaxed">
                  Helps cover Bedrock Realm server hosting and real-world Marketplace prize costs &amp; shipping. Syncs automatically via Discord.
                </p>
                <ul className="mt-3 flex flex-col gap-2 text-xs text-[#9CA3AF]">
                  {[
                    "Everything in Free Realm Access",
                    "Unlocks real-world Marketplace prize redemptions (plushies, books, magazines & gear)",
                    "Vote on upcoming Marketplace drops on Patreon",
                    "Same exact Loot Reel odds as everyone else (zero pay-to-win)",
                  ].map((line) => (
                    <li key={line} className="flex items-start gap-2">
                      <Sparkles className="w-4 h-4 text-[#E2FD52] shrink-0 mt-0.5" />
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="pt-2 border-t border-[#26262E] flex items-center justify-between gap-3 flex-wrap">
                <span className="font-mono text-[11px] text-[#9CA3AF]">
                  Syncs automatically when Discord is linked on Patreon
                </span>
                <a
                  href={patreonUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ore-btn ore-btn-volt px-3.5 py-2 font-mc-ten text-xs uppercase"
                >
                  <span>View Patreon (${tierPriceUsd}/mo)</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          </section>

          {/* 7-Day Reward Schedule Strip */}
          <section className="ore-panel p-5 flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#26262E] pb-3">
              <div>
                <div className="micro-label text-[#9CA3AF]">WEEKLY REWARD SCHEDULE</div>
                <h2 className="font-mc-ten text-lg uppercase text-[#F3F4F6] mt-0.5">
                  7-DAY CHECK-IN &amp; DAILY BONUSES
                </h2>
              </div>
              <span className="font-mono text-[11px] text-[#9CA3AF] tabular-nums">
                + Map Pin ({ACTIVITY_BONUS_EM} EM &amp; +{ACTIVITY_BONUS_TOKENS} Spin) · + Archive Photo ({ACTIVITY_BONUS_EM} EM &amp; +{ACTIVITY_BONUS_TOKENS} Spin) daily
              </span>
            </div>

            <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
              {DAILY_STREAK_REWARDS.map((d) => (
                <div
                  key={d.day}
                  className={`ore-slot p-2.5 flex flex-col items-center justify-center text-center gap-1 ${
                    d.day === 7 ? "col-span-2 sm:col-span-1 border-[#E2FD52]/50" : ""
                  }`}
                >
                  <span className="font-mono text-[10px] uppercase text-[#9CA3AF]">
                    Day {d.day}
                  </span>
                  <EmeraldAmount amount={d.emeralds} prefix="+" size="sm" className="text-[#F3F4F6]" />
                  <span className="font-mojangles text-[10px] text-[#E2FD52] tabular-nums">
                    +{d.spinTokens} {d.spinTokens === 1 ? "SPIN" : "SPINS"}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* ==================== TAB 2: TIER SYSTEM ==================== */}
      {activeTab === "tiers" && (
        <div className="flex flex-col gap-5">
          {/* Streak Reset Rule Banner (Clear & Unmissable) */}
          <section className="ore-panel p-4 border-[#DF4601]/60 bg-[#171110] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <Flame className="w-5 h-5 text-[#DF4601] shrink-0 mt-0.5" />
              <div>
                <div className="font-mc-ten text-base uppercase text-[#F3F4F6]">
                  PRIZE POOL STREAK RULE: MISS A DAY = STREAK RESETS TO DAY 0
                </div>
                <p className="text-xs text-[#9CA3AF] mt-1 leading-relaxed">
                  Marketplace Tiers unlock from your <strong className="text-[#F3F4F6]">consecutive daily check-in streak</strong> (0, 7, 14, or 30 days in a row) so active crew stay first in line for limited prize pool drops. If you miss a day, your Tier progress resets to Day 0 — <strong className="text-[#6BC349]">your Emerald balance is always safe and never resets.</strong>
                </p>
              </div>
            </div>

            {profile && (
              <div className="ore-slot px-3.5 py-2.5 shrink-0 font-mono text-xs tabular-nums">
                <div className="text-[10px] uppercase text-[#9CA3AF]">Your Active Streak</div>
                <div className="font-mojangles text-base font-bold text-[#F3F4F6] mt-0.5">
                  {streakDays} {streakDays === 1 ? "DAY" : "DAYS"} ·{" "}
                  <span style={{ color: unlockedTier.accent }}>TIER {unlockedTier.roman}</span>
                </div>
              </div>
            )}
          </section>

          {/* 4-Tier Visual Ladder */}
          <section className="ore-panel p-5 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#26262E] pb-3">
              <div>
                <div className="micro-label text-[#6BC349]">4-TIER PROGRESSION LADDER</div>
                <h2 className="font-mc-ten text-xl uppercase text-[#F3F4F6] mt-0.5">
                  WHAT EACH TIER UNLOCKS
                </h2>
              </div>
              <Link href="/market" className="ore-btn px-3 py-1.5 text-xs font-mono uppercase">
                Browse Marketplace →
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {MARKETPLACE_TIERS.map((t) => {
                const isUnlocked = streakDays >= t.minCheckIns;
                const remaining = Math.max(0, t.minCheckIns - streakDays);
                const emRange =
                  t.tier === 1
                    ? "3,000 – 9,000 EM"
                    : t.tier === 2
                    ? "10,000 – 19,000 EM"
                    : t.tier === 3
                    ? "20,000 – 32,000 EM"
                    : "35,000+ EM";
                const usdRange =
                  t.tier === 1
                    ? "$3 – $9 value"
                    : t.tier === 2
                    ? "$10 – $19 value"
                    : t.tier === 3
                    ? "$20 – $32 value"
                    : "$35+ grail drops";

                return (
                  <div
                    key={t.tier}
                    className="ore-slot p-4 flex flex-col justify-between gap-3 border"
                    style={{
                      borderColor: profile && isUnlocked ? t.border : "#26262E",
                    }}
                  >
                    <div className="flex flex-col gap-2">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="px-2 py-0.5 border font-mono text-[10px] font-bold uppercase"
                          style={{
                            borderColor: t.border,
                            color: t.accent,
                            backgroundColor: t.bg,
                          }}
                        >
                          TIER {t.roman} · {t.name}
                        </span>
                        {profile && (
                          <span
                            className={`font-mono text-[10px] uppercase ${
                              isUnlocked ? "text-[#6BC349]" : "text-[#9CA3AF]"
                            }`}
                          >
                            {isUnlocked ? "UNLOCKED ✓" : `${remaining}d LEFT`}
                          </span>
                        )}
                      </div>

                      <div className="font-mojangles text-lg text-[#F3F4F6] tabular-nums">
                        {t.minCheckIns === 0
                          ? "Day 1 Access"
                          : `${t.minCheckIns}-Day Streak`}
                      </div>

                      <p className="text-xs text-[#9CA3AF] leading-relaxed">{t.summary}</p>
                    </div>

                    <div className="border-t border-[#26262E] pt-2.5 flex flex-col gap-1 font-mono text-[11px] tabular-nums">
                      <div className="flex items-center justify-between">
                        <span className="text-[#9CA3AF]">Cost</span>
                        <span className="text-[#F3F4F6] font-semibold">{emRange}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-[#9CA3AF]">Real Value</span>
                        <span style={{ color: t.accent }}>{usdRange}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="ore-slot p-3.5 flex items-start gap-3">
              <Gift className="w-5 h-5 text-[#38BDF8] shrink-0 mt-0.5" />
              <div className="text-xs text-[#9CA3AF] leading-relaxed">
                <strong className="text-[#F3F4F6]">Transparent Emerald Pricing:</strong> Every item
                in the Marketplace is priced cleanly at{" "}
                <strong className="text-[#38BDF8]">
                  {EMERALDS_PER_USD.toLocaleString()} EM = $1.00 USD
                </strong>{" "}
                based on real landed item cost (including shipping/import cost). No inflated mystery
                points.
              </div>
            </div>
          </section>
        </div>
      )}

      {/* ==================== TAB 3: SLOT ODDS & FAIRNESS ==================== */}
      {activeTab === "odds" && (
        <div className="flex flex-col gap-5">
          {/* Plain-English Odds Summary Strip */}
          <section className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="ore-panel p-4">
              <div className="micro-label text-[10px] text-[#6BC349]">WIN RATE</div>
              <div className="font-mojangles text-xl font-bold text-[#F3F4F6] tabular-nums mt-1">
                {slotStats.winRate.toFixed(0)}% Win · {slotStats.missRate.toFixed(0)}% Miss
              </div>
              <div className="text-xs text-[#9CA3AF] mt-0.5">
                4 out of every 5 free spins award Emeralds
              </div>
            </div>

            <div className="ore-panel p-4">
              <div className="micro-label text-[10px] text-[#E2FD52]">AVERAGE WIN PER SPIN</div>
              <div className="font-mojangles text-xl font-bold text-[#E2FD52] tabular-nums mt-1">
                ~{Math.round(slotStats.evPerSpin)} EM / Spin
              </div>
              <div className="text-xs text-[#9CA3AF] mt-0.5">
                Exact mathematical average: {slotStats.evPerSpin.toFixed(2)} EM
              </div>
            </div>

            <div className="ore-panel p-4">
              <div className="micro-label text-[10px] text-[#38BDF8]">COST TO PLAY</div>
              <div className="font-mojangles text-xl font-bold text-[#6BC349] mt-1">
                100% Free Tokens
              </div>
              <div className="text-xs text-[#9CA3AF] mt-0.5">
                Identical odds for everyone — zero paid spins
              </div>
            </div>
          </section>

          {/* Clean 4-Column Human-Readable Odds Table */}
          <section className="ore-panel p-5 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#26262E] pb-3">
              <div>
                <div className="micro-label text-[#E2FD52]">EXACT LOOT TABLE</div>
                <h2 className="font-mc-ten text-xl uppercase text-[#F3F4F6] mt-0.5">
                  EVERY POSSIBLE SPIN OUTCOME
                </h2>
              </div>
              <Link href="/play" className="ore-btn ore-btn-volt px-3 py-1.5 text-xs font-mono uppercase">
                Spin Loot Reel →
              </Link>
            </div>

            <div className="overflow-x-auto border border-[#26262E]">
              <table className="w-full text-left border-collapse font-mono text-xs tabular-nums">
                <thead>
                  <tr className="bg-[#121216] border-b border-[#26262E] text-[10px] uppercase tracking-[0.08em] text-[#9CA3AF]">
                    <th className="py-2.5 px-3">Prize</th>
                    <th className="py-2.5 px-3">How to Hit</th>
                    <th className="py-2.5 px-3 w-56">Chance to Win</th>
                    <th className="py-2.5 px-3 text-right">Reward</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#26262E]">
                  {slotStats.ordered.map((row) => (
                    <tr key={row.id} className="bg-[#0E0E12] hover:bg-[#16161C] transition-colors">
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-2.5">
                          {row.matchType !== "MISS" ? (
                            <img
                              src={row.sprite}
                              alt=""
                              className="w-5 h-5 pixel-art shrink-0 object-contain"
                            />
                          ) : (
                            <span className="w-5 h-5 border border-[#DF4601]/60 bg-[#22110C] text-[#DF4601] flex items-center justify-center text-[10px] font-bold shrink-0">
                              ×
                            </span>
                          )}
                          <div>
                            <div className="font-bold" style={{ color: row.accent }}>
                              {row.itemTitle}
                            </div>
                            <div className="text-[10px] text-[#9CA3AF] uppercase">{row.tier}</div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3 text-[#9CA3AF] font-sans text-xs">
                        {row.matchType === "TRIPLE"
                          ? "3 matching symbols"
                          : row.matchType === "DOUBLE"
                          ? "Any 2 matching symbols"
                          : "3 different symbols"}
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-2.5">
                          <span className="w-11 font-bold text-[#F3F4F6]">{row.odds}%</span>
                          <div className="flex-1 h-2 bg-[#0A0A0C] border border-[#26262E] overflow-hidden">
                            <div
                              className="h-full"
                              style={{
                                width: `${Math.max(4, (row.odds / 45) * 100)}%`,
                                backgroundColor: row.accent,
                              }}
                            />
                          </div>
                          <span className="text-[10px] text-[#9CA3AF] w-20 text-right whitespace-nowrap hidden sm:inline">
                            {formatOddsRatio(row.odds)}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-3 text-right">
                        {row.emeralds > 0 ? (
                          <EmeraldAmount
                            amount={row.emeralds}
                            prefix="+"
                            size="sm"
                            className="text-[#6BC349] justify-end"
                          />
                        ) : (
                          <span className="text-[#6B7280]">0 EM</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-[#121216] border-t border-[#26262E] font-bold text-[#F3F4F6]">
                    <td className="py-2.5 px-3" colSpan={2}>
                      TOTAL ACROSS ALL OUTCOMES
                    </td>
                    <td className="py-2.5 px-3">{slotStats.totalOdds.toFixed(1)}%</td>
                    <td className="py-2.5 px-3 text-right text-[#E2FD52]">
                      Avg +{slotStats.evPerSpin.toFixed(2)} EM
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            {/* Expandable Technical RNG Proof (Clean by default, full transparency on click) */}
            <div className="border border-[#26262E] bg-[#101014]">
              <button
                type="button"
                onClick={() => setShowTechRng((v) => !v)}
                className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-[#16161C] transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#6BC349] shrink-0" />
                  <span className="font-mono text-xs text-[#F3F4F6] uppercase">
                    Technical RNG Proof &amp; Exact Roll Intervals
                  </span>
                </div>
                {showTechRng ? (
                  <ChevronUp className="w-4 h-4 text-[#9CA3AF]" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-[#9CA3AF]" />
                )}
              </button>

              {showTechRng && (
                <div className="px-4 pb-4 pt-2 border-t border-[#26262E] flex flex-col gap-3">
                  <p className="text-xs text-[#9CA3AF] leading-relaxed">
                    Every spin runs server-side using Node.js cryptographic randomness (
                    <code className="text-[#E2FD52] bg-[#0A0A0C] px-1 py-0.5 border border-[#26262E]">
                      crypto.randomBytes(16)
                    </code>
                    ), converting the first 32 bits into a uniform decimal in{" "}
                    <code className="text-[#F3F4F6]">[0.000, 1.000)</code>. There is no dynamic
                    throttling, no streak penalty, and every roll is permanently stored in the
                    server spin ledger.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 font-mono text-[11px] tabular-nums">
                    {slotStats.ordered.map((row) => (
                      <div key={row.id} className="ore-slot p-2.5 flex flex-col gap-0.5">
                        <span className="font-bold" style={{ color: row.accent }}>
                          {row.tier} ({row.odds}%)
                        </span>
                        <span className="text-[#9CA3AF]">
                          Band: [{row.min.toFixed(3)}, {Math.min(1, row.max).toFixed(3)})
                        </span>
                        <span className="text-[#6B7280]">
                          EV share: +{((row.odds / 100) * row.emeralds).toFixed(2)} EM
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </section>
        </div>
      )}

      {/* ==================== TAB 4: CONTACT & BUG REPORT ==================== */}
      {activeTab === "support" && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left: Contact Us */}
          <div id="contact" className="lg:col-span-5 ore-panel p-5 flex flex-col gap-4">
            <div className="flex items-center gap-2 border-b border-[#26262E] pb-3">
              <Mail className="w-4 h-4 text-[#6BC349]" />
              <div>
                <div className="micro-label text-[#6BC349]">DIRECT SUPPORT</div>
                <h2 className="font-mc-ten text-xl uppercase text-[#F3F4F6] mt-0.5">
                  CONTACT US
                </h2>
              </div>
            </div>

            <p className="text-xs text-[#9CA3AF] leading-relaxed">
              Need help with prize shipping, Patreon syncing, or Realm access? Email us directly or ping an Operator in Discord.
            </p>

            <div className="ore-slot p-4 flex flex-col gap-3">
              <div className="micro-label text-[10px]">Official Realm Email</div>
              <div className="font-mono text-sm text-[#F3F4F6] break-all">{contactEmail}</div>
              <div className="flex items-center gap-2 flex-wrap">
                <a
                  href={`mailto:${contactEmail}?subject=${encodeURIComponent("CHiBi ZONE REALM Inquiry")}`}
                  className="ore-btn ore-btn-primary px-3.5 py-2 text-xs font-mono uppercase"
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>Email Us</span>
                </a>
                <button
                  type="button"
                  onClick={handleCopyEmail}
                  className="ore-btn px-3 py-2 text-xs font-mono uppercase"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy Email</span>
                </button>
              </div>
            </div>

            <div className="ore-slot p-4 flex flex-col gap-2.5 text-xs">
              <div className="micro-label text-[10px]">Quick Realm Info</div>
              <div className="flex items-center justify-between gap-2 font-mono">
                <span className="text-[#9CA3AF]">Operators</span>
                <span className="text-[#F3F4F6]">DOMSWOOZ · ChibiZANIMUS</span>
              </div>
              <div className="flex items-center justify-between gap-2 font-mono">
                <span className="text-[#9CA3AF]">World Spawn</span>
                <span className="text-[#F3F4F6] tabular-nums">915, 63, -295</span>
              </div>
              {realmUrl && (
                <div className="flex items-center justify-between gap-2 font-mono pt-1.5 border-t border-[#26262E]">
                  <span className="text-[#9CA3AF]">Bedrock Realm</span>
                  <a
                    href={realmUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#6BC349] hover:underline flex items-center gap-1"
                  >
                    <span>Join Realm</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              )}
              {discordUrl && (
                <div className="flex items-center justify-between gap-2 font-mono pt-1.5 border-t border-[#26262E]">
                  <span className="text-[#9CA3AF]">Discord Server</span>
                  <a
                    href={discordUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#818CF8] hover:underline flex items-center gap-1"
                  >
                    <span>discord.gg/7Zdreycu5</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              )}
              <div className="flex items-center justify-between gap-2 font-mono pt-1.5 border-t border-[#26262E]">
                <span className="text-[#9CA3AF]">Patreon Page</span>
                <a
                  href={patreonUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#E2FD52] hover:underline flex items-center gap-1"
                >
                  <span>patreon.com/CHiBiZONE</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>

            <div className="ore-slot p-3.5 flex items-start gap-2.5 text-xs text-[#9CA3AF]">
              <HelpCircle className="w-4 h-4 text-[#9CA3AF] shrink-0 mt-0.5" />
              <span>
                Tip: If you need to set or change your Minecraft Gamertag, click your profile button in the top-right header anytime.
              </span>
            </div>
          </div>

          {/* Right: Bug Report Form -> Admin Queue */}
          <div id="bug-report" className="lg:col-span-7 ore-panel p-5 flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2 border-b border-[#26262E] pb-3">
              <div className="flex items-center gap-2">
                <Bug className="w-4 h-4 text-[#DF4601]" />
                <div>
                  <div className="micro-label text-[#DF4601]">SENT STRAIGHT TO OPERATORS</div>
                  <h2 className="font-mc-ten text-xl uppercase text-[#F3F4F6] mt-0.5">
                    REPORT A BUG
                  </h2>
                </div>
              </div>
              <span className="px-2 py-0.5 bg-[#121216] border border-[#26262E] font-mono text-[10px] text-[#9CA3AF] uppercase">
                No Login Needed
              </span>
            </div>

            {submittedTicketId && (
              <div className="p-3.5 bg-[#122013] border border-[#6BC349] flex items-start gap-3">
                <CheckCircle2 className="w-4 h-4 text-[#6BC349] shrink-0 mt-0.5" />
                <div className="text-xs text-[#F3F4F6]">
                  <div className="font-mono font-bold text-[#6BC349]">
                    TICKET {submittedTicketId} RECEIVED
                  </div>
                  <p className="text-[#9CA3AF] mt-0.5">
                    Thanks! Your report is live in the Operator Admin bug queue.
                  </p>
                </div>
              </div>
            )}

            <form onSubmit={handleSubmitBug} className="flex flex-col gap-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="micro-label block mb-1">Issue Type</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as BugCategory)}
                    className="ore-input w-full px-2.5 py-2 text-xs font-mono"
                  >
                    {CATEGORY_OPTIONS.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="micro-label block mb-1">Urgency</label>
                  <select
                    value={severity}
                    onChange={(e) => setSeverity(e.target.value as BugSeverity)}
                    className="ore-input w-full px-2.5 py-2 text-xs font-mono"
                  >
                    <option value="LOW">Low — minor glitch</option>
                    <option value="NORMAL">Normal — needs fix</option>
                    <option value="HIGH">High — blocks usage</option>
                  </select>
                </div>

                <div>
                  <label className="micro-label block mb-1">Where It Happened</label>
                  <select
                    value={pagePath}
                    onChange={(e) => setPagePath(e.target.value)}
                    className="ore-input w-full px-2.5 py-2 text-xs font-mono"
                  >
                    {PAGE_OPTIONS.map((p) => (
                      <option key={p.value} value={p.value}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="micro-label block mb-1">Short Summary</label>
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={120}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Archive upload didn't submit on iPhone"
                  className="ore-input w-full px-3 py-2 text-xs font-mono"
                />
              </div>

              <div>
                <label className="micro-label block mb-1">What Happened?</label>
                <textarea
                  required
                  minLength={10}
                  maxLength={2000}
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Tell us what you clicked, what happened, and what device/browser you were using..."
                  className="ore-input w-full px-3 py-2 text-xs font-mono"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="micro-label block mb-1">Gamertag</label>
                  <input
                    type="text"
                    maxLength={48}
                    value={reporterGamertag}
                    onChange={(e) => setReporterGamertag(e.target.value)}
                    placeholder="Optional"
                    className="ore-input w-full px-2.5 py-2 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="micro-label block mb-1">Discord</label>
                  <input
                    type="text"
                    maxLength={64}
                    value={reporterDiscord}
                    onChange={(e) => setReporterDiscord(e.target.value)}
                    placeholder="@username"
                    className="ore-input w-full px-2.5 py-2 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="micro-label block mb-1">Email (Optional)</label>
                  <input
                    type="email"
                    maxLength={160}
                    value={reporterEmail}
                    onChange={(e) => setReporterEmail(e.target.value)}
                    placeholder="For follow-up"
                    className="ore-input w-full px-2.5 py-2 text-xs font-mono"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="ore-btn ore-btn-primary w-full py-2.5 mt-1 font-mc-ten text-sm uppercase"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{submitting ? "Sending Report..." : "Submit Bug Report"}</span>
              </button>
            </form>
          </div>
        </section>
      )}
    </div>
  );
}
