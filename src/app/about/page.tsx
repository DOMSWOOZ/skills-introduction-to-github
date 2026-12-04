"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Bug,
  CheckCircle2,
  Copy,
  ExternalLink,
  Mail,
  Send,
  ShieldCheck,
} from "lucide-react";
import { useRealm } from "@/components/RealmProvider";
import { EmeraldAmount } from "@/components/CurrencyDisplay";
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

const PAGE_OPTIONS = [
  { value: "/", label: "Home Hub (/)" },
  { value: "/map", label: "World Atlas (/map)" },
  { value: "/archive", label: "Realm Archive (/archive)" },
  { value: "/play", label: "Loot Reel (/play)" },
  { value: "/market", label: "Marketplace (/market)" },
  { value: "/about", label: "About / Contact (/about)" },
  { value: "login-discord", label: "Discord Sign-In / Invite Gate" },
  { value: "other", label: "Other / General" },
];

const CATEGORY_OPTIONS: { value: BugCategory; label: string }[] = [
  { value: "BUG", label: "Bug / Broken Feature" },
  { value: "UI_VISUAL", label: "UI / Layout Issue" },
  { value: "ACCOUNT_AUTH", label: "Discord Login / Account" },
  { value: "MARKET_ORDER", label: "Marketplace / Order Issue" },
  { value: "OTHER", label: "Other Feedback" },
];

export default function AboutPage() {
  const { me, notify } = useRealm();
  const profile = me?.profile || null;
  const supporterConfig = me?.supporterConfig || null;
  const contactEmail = supporterConfig?.contactEmail || "chibizonerealm@gmail.com";
  const patreonUrl = supporterConfig?.patreonUrl || "https://www.patreon.com/CHiBiZONE";
  const tierPriceUsd = supporterConfig?.tierPriceUsd || 5;

  const streakDays = profile?.streakDays || 0;
  const unlockedTier = getUnlockedTier(streakDays);

  // Live math computed directly from slot-engine.ts so odds are always 100% synced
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

  return (
    <div className="flex flex-col gap-6">
      {/* Header Banner */}
      <section className="ore-panel p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 min-w-0">
          <div className="border border-[#26262E] shrink-0 bg-[#0B0B0D] overflow-hidden flex items-center justify-center">
            <img
              src="/assets/chibizone-realm-logo-showcase.png"
              alt="CHiBi ZONE REALM"
              className="h-20 sm:h-24 w-auto object-contain block"
            />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2 py-0.5 bg-[#152014] border border-[#6BC349]/60 font-mono text-[10px] uppercase tracking-wider text-[#6BC349]">
                TRANSPARENCY &amp; SUPPORT
              </span>
              <span className="font-mono text-[11px] text-[#9CA3AF]">
                CHIBIZONEREALM.COM
              </span>
            </div>
            <h1 className="font-mc-ten text-2xl sm:text-3xl uppercase text-[#F3F4F6] mt-1.5 leading-none">
              ABOUT, TIERS &amp; ODDS
            </h1>
            <p className="text-xs text-[#9CA3AF] mt-1.5 max-w-xl leading-relaxed">
              Full breakdown of how Marketplace tiers unlock, exact Loot Reel probabilities, how to contact the Operators, and direct bug reporting.
            </p>
          </div>
        </div>

        {/* Section Quick-Jump Bar */}
        <div className="flex items-center gap-1.5 flex-wrap shrink-0">
          <a href="#tiers" className="ore-btn px-3 py-1.5 text-xs font-mono uppercase">
            Tier System
          </a>
          <a href="#odds" className="ore-btn px-3 py-1.5 text-xs font-mono uppercase">
            Slot Odds
          </a>
          <a href="#contact" className="ore-btn px-3 py-1.5 text-xs font-mono uppercase">
            Contact Us
          </a>
          <a
            href="#bug-report"
            className="ore-btn ore-btn-volt px-3 py-1.5 text-xs font-mono uppercase"
          >
            Report Bug
          </a>
        </div>
      </section>

      {/* Key Numbers Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="ore-panel p-4">
          <div className="micro-label text-[10px]">Loot Reel Cost</div>
          <div className="font-mojangles text-lg font-bold text-[#6BC349] mt-1">
            FREE TOKENS
          </div>
          <div className="font-mono text-[11px] text-[#9CA3AF] mt-0.5">
            Zero paid spins or wagers
          </div>
        </div>
        <div className="ore-panel p-4">
          <div className="micro-label text-[10px]">Win Rate / Miss</div>
          <div className="font-mojangles text-lg font-bold text-[#F3F4F6] tabular-nums mt-1">
            {slotStats.winRate.toFixed(0)}% / {slotStats.missRate.toFixed(0)}%
          </div>
          <div className="font-mono text-[11px] text-[#9CA3AF] mt-0.5">
            Fixed server-side RNG table
          </div>
        </div>
        <div className="ore-panel p-4">
          <div className="micro-label text-[10px]">Expected Value / Spin</div>
          <div className="font-mojangles text-lg font-bold text-[#E2FD52] tabular-nums mt-1">
            {slotStats.evPerSpin.toFixed(1)} EM
          </div>
          <div className="font-mono text-[11px] text-[#9CA3AF] mt-0.5">
            Mathematical average payout
          </div>
        </div>
        <div className="ore-panel p-4">
          <div className="micro-label text-[10px]">Prize Calibration</div>
          <div className="font-mojangles text-lg font-bold text-[#38BDF8] tabular-nums mt-1">
            {EMERALDS_PER_USD.toLocaleString()} EM = $1
          </div>
          <div className="font-mono text-[11px] text-[#9CA3AF] mt-0.5">
            Matched to real landed cost
          </div>
        </div>
      </section>

      {/* SECTION 1: MARKETPLACE TIER SYSTEM */}
      <section id="tiers" className="ore-panel p-5 flex flex-col gap-4 scroll-mt-20">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#26262E] pb-3">
          <div>
            <div className="micro-label text-[#6BC349]">PROGRESSION &amp; ECONOMY</div>
            <h2 className="font-mc-ten text-xl uppercase text-[#F3F4F6] mt-0.5">
              MARKETPLACE TIER SYSTEM
            </h2>
          </div>
          <div className="flex items-center gap-2">
            {profile && (
              <span className="px-2.5 py-1 ore-slot font-mono text-[11px] text-[#F3F4F6] tabular-nums">
                YOUR STATUS: <strong style={{ color: unlockedTier.accent }}>TIER {unlockedTier.roman}</strong> ·{" "}
                {streakDays}-DAY STREAK
              </span>
            )}
            <Link href="/market" className="ore-btn px-3 py-1.5 text-xs font-mono uppercase">
              Open Market →
            </Link>
          </div>
        </div>

        {/* 4-Tier Breakdown Cards */}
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
                        {isUnlocked ? "UNLOCKED ✓" : `${remaining} LEFT`}
                      </span>
                    )}
                  </div>

                  <div className="font-mojangles text-base text-[#F3F4F6] tabular-nums">
                    {t.minCheckIns === 0
                      ? "Day 1 Access (0-Day Streak)"
                      : `${t.minCheckIns}-Day Streak`}
                  </div>

                  <p className="text-xs text-[#9CA3AF] leading-relaxed">{t.summary}</p>
                </div>

                <div className="border-t border-[#26262E] pt-2.5 flex items-center justify-between font-mono text-[11px] tabular-nums">
                  <span className="text-[#9CA3AF]">Price Range</span>
                  <span className="text-[#F3F4F6] font-semibold">{emRange}</span>
                </div>
              </div>
            );
          })}
        </div>

        {/* How Earning & Supporter Rules Work */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
          <div className="ore-slot p-3.5">
            <div className="micro-label text-[#F3F4F6]">1. Consecutive Streak Resets If Missed</div>
            <p className="text-xs text-[#9CA3AF] mt-1.5 leading-relaxed">
              To keep the prize pool fair and active, Marketplace tiers require a{" "}
              <strong className="text-[#F3F4F6]">consecutive daily check-in streak</strong> (0 / 7 /
              14 / 30 days in a row). Missing a day resets your streak and Tier back to Day 0 — your
              Emeralds stay safe.
            </p>
          </div>
          <div className="ore-slot p-3.5">
            <div className="micro-label text-[#F3F4F6]">2. Weekly Free Earnings</div>
            <p className="text-xs text-[#9CA3AF] mt-1.5 leading-relaxed">
              A full 7-day check-in week grants{" "}
              <strong className="text-[#6BC349]">
                {slotStats.weeklyCheckInEm.toLocaleString()} EM + {slotStats.weeklyCheckInSpins}{" "}
                Spins
              </strong>
              . Adding a daily Map Pin or Archive photo adds{" "}
              <strong className="text-[#E2FD52]">
                +{ACTIVITY_BONUS_EM} EM &amp; +{ACTIVITY_BONUS_TOKENS} Spin
              </strong>{" "}
              each per day.
            </p>
          </div>
          <div className="ore-slot p-3.5">
            <div className="micro-label text-[#F3F4F6]">3. Optional ${tierPriceUsd}/mo Patreon Fund</div>
            <p className="text-xs text-[#9CA3AF] mt-1.5 leading-relaxed">
              World Atlas, Archive, Daily Check-Ins, and Loot Reel are{" "}
              <strong className="text-[#F3F4F6]">100% free</strong>. Active{" "}
              <a
                href={patreonUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#E2FD52] underline hover:text-[#F3F4F6]"
              >
                ${tierPriceUsd}/mo Realm Supporters
              </a>{" "}
              fund hosting &amp; shipping and unlock physical/digital Marketplace redemptions.
            </p>
          </div>
        </div>
      </section>

      {/* SECTION 2: COMPLETE SLOT PROBABILITY TRANSPARENCY */}
      <section id="odds" className="ore-panel p-5 flex flex-col gap-4 scroll-mt-20">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#26262E] pb-3">
          <div>
            <div className="micro-label text-[#E2FD52]">COMPLETE PROBABILITY TRANSPARENCY</div>
            <h2 className="font-mc-ten text-xl uppercase text-[#F3F4F6] mt-0.5">
              LOOT REEL ODDS &amp; RNG MATH
            </h2>
          </div>
          <Link href="/play" className="ore-btn ore-btn-volt px-3 py-1.5 text-xs font-mono uppercase">
            Open Loot Reel →
          </Link>
        </div>

        {/* Exact Probability Table */}
        <div className="overflow-x-auto border border-[#26262E]">
          <table className="w-full text-left border-collapse font-mono text-xs tabular-nums">
            <thead>
              <tr className="bg-[#121216] border-b border-[#26262E] text-[10px] uppercase tracking-[0.08em] text-[#9CA3AF]">
                <th className="py-2.5 px-3">Outcome / Tier</th>
                <th className="py-2.5 px-3">Match Type</th>
                <th className="py-2.5 px-3">RNG Roll Band</th>
                <th className="py-2.5 px-3 w-48">Exact Probability</th>
                <th className="py-2.5 px-3 text-right">Payout</th>
                <th className="py-2.5 px-3 text-right">Avg / Spin</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#26262E]">
              {slotStats.ordered.map((row) => {
                const evContribution = (row.odds / 100) * row.emeralds;
                const upperDisplay = Math.min(1, row.max).toFixed(3);
                const lowerDisplay = row.min.toFixed(3);
                return (
                  <tr key={row.id} className="bg-[#0E0E12] hover:bg-[#16161C] transition-colors">
                    <td className="py-2.5 px-3">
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
                            {row.tier}
                          </div>
                          <div className="text-[11px] text-[#9CA3AF] font-sans">
                            {row.itemTitle}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-[#9CA3AF]">
                      {row.matchType === "TRIPLE"
                        ? "3-of-a-Kind"
                        : row.matchType === "DOUBLE"
                        ? "2-Reel Pair"
                        : "3 Different"}
                    </td>
                    <td className="py-2.5 px-3 text-[#9CA3AF]">
                      [{lowerDisplay}, {upperDisplay})
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-2">
                        <span className="w-11 font-bold text-[#F3F4F6]">{row.odds}%</span>
                        <div className="flex-1 h-2 bg-[#0A0A0C] border border-[#26262E] overflow-hidden">
                          <div
                            className="h-full"
                            style={{
                              width: `${Math.max(3, (row.odds / 45) * 100)}%`,
                              backgroundColor: row.accent,
                            }}
                          />
                        </div>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-right">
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
                    <td className="py-2.5 px-3 text-right text-[#9CA3AF]">
                      +{evContribution.toFixed(2)} EM
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="bg-[#121216] border-t border-[#26262E] font-bold text-[#F3F4F6]">
                <td className="py-2.5 px-3" colSpan={3}>
                  TOTAL ({slotStats.winRate.toFixed(0)}% Win Rate · {slotStats.missRate.toFixed(0)}% Miss)
                </td>
                <td className="py-2.5 px-3">{slotStats.totalOdds.toFixed(1)}%</td>
                <td className="py-2.5 px-3 text-right text-[#9CA3AF]">Max +850 EM</td>
                <td className="py-2.5 px-3 text-right text-[#E2FD52]">
                  {slotStats.evPerSpin.toFixed(2)} EM / spin
                </td>
              </tr>
            </tfoot>
          </table>
        </div>

        {/* Fair RNG Verification Notice */}
        <div className="ore-slot p-3.5 flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 text-[#6BC349] shrink-0 mt-0.5" />
          <div className="text-xs text-[#9CA3AF] leading-relaxed">
            <strong className="text-[#F3F4F6]">How every spin is rolled:</strong> When you pull
            the lever, our server generates 16 cryptographically secure random bytes via Node.js{" "}
            <code className="text-[#E2FD52] bg-[#0A0A0C] px-1 py-0.5 border border-[#26262E]">
              crypto.randomBytes(16)
            </code>
            , maps the first 32 bits uniformly into{" "}
            <code className="text-[#F3F4F6]">[0.000, 1.000)</code>, and matches the exact table
            above. Odds are identical for every member — Operators, Supporters, and free crew alike
            — with zero paid spins and every roll saved to the server ledger.
          </div>
        </div>
      </section>

      {/* SECTION 3: CONTACT US + BUG REPORT SPLIT */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Contact Us */}
        <div
          id="contact"
          className="lg:col-span-5 ore-panel p-5 flex flex-col gap-4 scroll-mt-20"
        >
          <div className="flex items-center gap-2 border-b border-[#26262E] pb-3">
            <Mail className="w-4 h-4 text-[#6BC349]" />
            <div>
              <div className="micro-label text-[#6BC349]">GET IN TOUCH</div>
              <h2 className="font-mc-ten text-xl uppercase text-[#F3F4F6] mt-0.5">
                CONTACT US
              </h2>
            </div>
          </div>

          <p className="text-xs text-[#9CA3AF] leading-relaxed">
            Questions about the Realm, Marketplace prize shipping, Patreon syncing, or Crew access?
            Reach out directly by email or ping an Operator in Discord.
          </p>

          <div className="ore-slot p-4 flex flex-col gap-3">
            <div className="micro-label text-[10px]">Official Support Email</div>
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
            <div className="micro-label text-[10px]">Realm Operators &amp; Links</div>
            <div className="flex items-center justify-between gap-2 font-mono">
              <span className="text-[#9CA3AF]">Operators</span>
              <span className="text-[#F3F4F6]">DOMSWOOZ · ChibiZANIMUS</span>
            </div>
            <div className="flex items-center justify-between gap-2 font-mono">
              <span className="text-[#9CA3AF]">World Spawn</span>
              <span className="text-[#F3F4F6] tabular-nums">915, 63, -295</span>
            </div>
            <div className="flex items-center justify-between gap-2 font-mono pt-1 border-t border-[#26262E]">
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
        </div>

        {/* Right: Bug Report Form -> Admin Queue */}
        <div
          id="bug-report"
          className="lg:col-span-7 ore-panel p-5 flex flex-col gap-4 scroll-mt-20"
        >
          <div className="flex items-center justify-between gap-2 border-b border-[#26262E] pb-3">
            <div className="flex items-center gap-2">
              <Bug className="w-4 h-4 text-[#DF4601]" />
              <div>
                <div className="micro-label text-[#DF4601]">DIRECT TO ADMIN BACKEND</div>
                <h2 className="font-mc-ten text-xl uppercase text-[#F3F4F6] mt-0.5">
                  REPORT A BUG
                </h2>
              </div>
            </div>
            <span className="px-2 py-0.5 bg-[#121216] border border-[#26262E] font-mono text-[10px] text-[#9CA3AF] uppercase">
              No Login Required
            </span>
          </div>

          {submittedTicketId && (
            <div className="p-3.5 bg-[#122013] border border-[#6BC349] flex items-start gap-3">
              <CheckCircle2 className="w-4 h-4 text-[#6BC349] shrink-0 mt-0.5" />
              <div className="text-xs text-[#F3F4F6]">
                <div className="font-mono font-bold text-[#6BC349]">
                  REPORT LOGGED · TICKET {submittedTicketId}
                </div>
                <p className="text-[#9CA3AF] mt-0.5">
                  Thanks! Your bug report is now in the Operator Admin queue for review.
                </p>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmitBug} className="flex flex-col gap-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label className="micro-label block mb-1">Category</label>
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
                <label className="micro-label block mb-1">Severity</label>
                <select
                  value={severity}
                  onChange={(e) => setSeverity(e.target.value as BugSeverity)}
                  className="ore-input w-full px-2.5 py-2 text-xs font-mono"
                >
                  <option value="LOW">Low (Minor glitch)</option>
                  <option value="NORMAL">Normal (Needs fix)</option>
                  <option value="HIGH">High (Blocks usage)</option>
                </select>
              </div>

              <div>
                <label className="micro-label block mb-1">Page / Area</label>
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
                placeholder="e.g. Archive upload button didn't respond on iPhone Safari"
                className="ore-input w-full px-3 py-2 text-xs font-mono"
              />
            </div>

            <div>
              <label className="micro-label block mb-1">Details &amp; Steps to Reproduce</label>
              <textarea
                required
                minLength={10}
                maxLength={2000}
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="What happened, what you expected, and your browser/device if helpful..."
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
                <label className="micro-label block mb-1">Discord Handle</label>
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
                <label className="micro-label block mb-1">Reply Email (Optional)</label>
                <input
                  type="email"
                  maxLength={160}
                  value={reporterEmail}
                  onChange={(e) => setReporterEmail(e.target.value)}
                  placeholder="you@example.com"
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
              <span>{submitting ? "Submitting Report..." : "Submit Bug Report"}</span>
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}
