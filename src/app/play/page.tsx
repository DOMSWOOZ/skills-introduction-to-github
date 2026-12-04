"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRealm } from "@/components/RealmProvider";
import { EmeraldAmount, SpaceCoinAmount } from "@/components/CurrencyDisplay";
import { PAID_SPIN_COST_EM, REEL_SYMBOLS, SLOT_LOOT_TABLE } from "@/lib/slot-engine";
import type { SpinRecordDto } from "@/lib/data-store";

const SLAT_HEIGHT = 56;
const SLATS_PER_DRUM = 26;
const WIN_SLAT_INDEX = 22;

function symbolById(id: string) {
  return REEL_SYMBOLS.find((s) => s.id === id) || REEL_SYMBOLS[0];
}

function makeInitialDrums(): string[][] {
  const restRows = [
    ["uncommon_lapis_gold", "common_emerald_stack", "rare_diamond"],
    ["rare_diamond", "common_emerald_stack", "uncommon_lapis_gold"],
    ["epic_golden_apple", "common_emerald_stack", "mythic_woolong"],
  ];
  return [0, 1, 2].map((d) => {
    const arr: string[] = [];
    for (let i = 0; i < SLATS_PER_DRUM; i++) {
      arr.push(i < 3 ? restRows[d][i] : REEL_SYMBOLS[(i + d * 2) % REEL_SYMBOLS.length].id);
    }
    return arr;
  });
}

export default function LootReelPage() {
  const { me, refreshMe, notify } = useRealm();
  const [recentSpins, setRecentSpins] = useState<SpinRecordDto[]>([]);
  const [serverSeedHash, setServerSeedHash] = useState("READY");
  const [clientSeed, setClientSeed] = useState("chibi-lucky");
  const [turbo, setTurbo] = useState(false);
  const [spinning, setSpinning] = useState(false);
  const [leverPulled, setLeverPulled] = useState(false);
  const [verifyOpen, setVerifyOpen] = useState(false);

  const [drums, setDrums] = useState<string[][]>(() => makeInitialDrums());
  const [matchedIndices, setMatchedIndices] = useState<number[]>([]);
  const [lastResult, setLastResult] = useState<{
    tier: string;
    matchType: "MISS" | "DOUBLE" | "TRIPLE";
    itemTitle: string;
    payoutEm: number;
    payoutCoins: number;
    accent: string;
    odds: number;
    proofHash: string;
    rollValue: number;
    nonce: number;
  } | null>(null);

  const viewportRef = useRef<HTMLDivElement>(null);
  const currentSlatRef = useRef<number>(1);
  const trackRefs = [
    useRef<HTMLDivElement>(null),
    useRef<HTMLDivElement>(null),
    useRef<HTMLDivElement>(null),
  ];
  const dragStartY = useRef<number | null>(null);

  const profile = me?.profile || null;
  const hasToken = (profile?.spinTokens || 0) >= 1;
  const canWager = (profile?.emeraldBalance || 0) >= PAID_SPIN_COST_EM;
  const canSpin = Boolean(profile?.inviteVerified && (hasToken || canWager));

  const loadFeed = useCallback(async () => {
    const res = await fetch("/api/slot/spin", { cache: "no-store" });
    const data = await res.json();
    if (data.ok) {
      if (data.serverSeedHash) setServerSeedHash(String(data.serverSeedHash).toUpperCase());
      if (Array.isArray(data.recent)) setRecentSpins(data.recent);
    }
  }, []);

  useEffect(() => {
    loadFeed();
  }, [loadFeed]);

  // Center row slatIdx mathematically on the horizontal payline (50% of viewport height)
  const getRestY = useCallback((slatIdx: number) => {
    const vpH = viewportRef.current?.clientHeight || 166;
    return Math.round((vpH - SLAT_HEIGHT) / 2 - slatIdx * SLAT_HEIGHT);
  }, []);

  useEffect(() => {
    const syncPosition = () => {
      const y = getRestY(currentSlatRef.current);
      trackRefs.forEach((ref) => {
        if (!ref.current) return;
        ref.current.style.transition = "none";
        ref.current.style.transform = `translate3d(0, ${y}px, 0)`;
      });
    };
    syncPosition();
    const el = viewportRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => {
      if (!spinning) syncPosition();
    });
    ro.observe(el);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [getRestY]);

  const triggerSpin = useCallback(async () => {
    if (spinning) return;
    if (!profile?.inviteVerified) {
      notify("Sign in and complete Realm onboarding first.", "error");
      return;
    }
    if (!canSpin) {
      notify("Claim your Daily Check-In or earn an Atlas/Archive bonus to get Spin Tokens!", "error");
      return;
    }

    setSpinning(true);
    setMatchedIndices([]);
    setLeverPulled(false);
    requestAnimationFrame(() => setLeverPulled(true));
    setTimeout(() => setLeverPulled(false), 600);

    try {
      const res = await fetch("/api/slot/spin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: hasToken ? "TOKEN" : "WAGER",
          clientSeed,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || "Spin failed.", "error");
        setSpinning(false);
        return;
      }

      const spin: SpinRecordDto = data.spin;
      const targetReels: string[] = Array.isArray(spin.reels) && spin.reels.length === 3
        ? spin.reels
        : ["common_emerald_stack", "uncommon_lapis_gold", "rare_diamond"];

      // Build fresh reel strips placing server-authoritative symbols at WIN_SLAT_INDEX
      const nextDrums = [0, 1, 2].map((d) => {
        const col: string[] = [];
        for (let i = 0; i < SLATS_PER_DRUM; i++) {
          if (i === WIN_SLAT_INDEX) {
            col.push(targetReels[d]);
          } else {
            col.push(REEL_SYMBOLS[Math.floor(Math.random() * REEL_SYMBOLS.length)].id);
          }
        }
        return col;
      });
      setDrums(nextDrums);

      // Reset tracks to slat 1, then animate to WIN_SLAT_INDEX staggered across drums 0 -> 1 -> 2
      const scale = turbo ? 0.45 : 1;
      const durs = [Math.round(1150 * scale), Math.round(1650 * scale), Math.round(2200 * scale)];

      requestAnimationFrame(() => {
        trackRefs.forEach((ref) => {
          if (!ref.current) return;
          ref.current.style.transition = "none";
          ref.current.style.transform = `translate3d(0, ${getRestY(1)}px, 0)`;
          void ref.current.offsetHeight;
        });

        setTimeout(() => {
          currentSlatRef.current = WIN_SLAT_INDEX;
          trackRefs.forEach((ref, idx) => {
            if (!ref.current) return;
            ref.current.style.transition = `transform ${durs[idx]}ms cubic-bezier(0.08, 0.88, 0.18, 1)`;
            ref.current.style.transform = `translate3d(0, ${getRestY(WIN_SLAT_INDEX)}px, 0)`;
          });
        }, 140);
      });

      setTimeout(async () => {
        const winners = Array.isArray(spin.matchedIndices) ? spin.matchedIndices : [];
        setMatchedIndices(winners);
        setLastResult({
          tier: spin.tier,
          matchType: spin.matchType,
          itemTitle: data.itemTitle || spin.tier,
          payoutEm: spin.payoutEm,
          payoutCoins: spin.payoutCoins,
          accent: data.accent || "#6BC349",
          odds: Number(data.odds || 0),
          proofHash: spin.proofHash,
          rollValue: Number(data.rollValue || 0),
          nonce: spin.nonce,
        });
        if (data.serverSeedHash) setServerSeedHash(String(data.serverSeedHash).toUpperCase());
        await refreshMe();
        await loadFeed();
        if (spin.matchType === "MISS") {
          notify("No match on this spin — pull again or check in tomorrow!", "volt");
        } else {
          notify(
            `${spin.matchType === "TRIPLE" ? "3-Reel Match" : "2-Reel Match"}: +${spin.payoutEm.toLocaleString()} Emeralds!`,
            "emerald"
          );
        }
        setSpinning(false);
      }, 140 + durs[2] + 60);
    } catch {
      notify("Network error while spinning.", "error");
      setSpinning(false);
    }
  }, [spinning, profile, canSpin, hasToken, clientSeed, turbo, refreshMe, loadFeed, notify]);

  // [SPACE] shortcut to pull lever
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== "Space") return;
      const tag = (document.activeElement?.tagName || "").toUpperCase();
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      e.preventDefault();
      triggerSpin();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [triggerSpin]);

  async function handleQuickCheckIn() {
    const res = await fetch("/api/checkin", { method: "POST" });
    const data = await res.json();
    if (!res.ok) {
      notify(data.error || "Check-in failed.", "error");
      return;
    }
    await refreshMe();
    notify(`Daily Check-In claimed! +${data.spinTokensAwarded} Spin Token ready.`, "emerald");
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Header Strip */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#26262E] pb-4">
        <div>
          <div className="micro-label text-[#E2FD52]">DAILY CHECK-IN REWARD MACHINE</div>
          <h1 className="font-mc-ten text-2xl sm:text-3xl uppercase text-[#F3F4F6] mt-1">
            REALM LOOT REEL
          </h1>
          <p className="text-xs text-[#9CA3AF] mt-1">
            Pull the orange lever or press <code className="text-[#E2FD52]">[SPACE]</code>. Uses Daily Spin Tokens first, then optional 100-Emerald re-spins.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {!me?.checkedInToday && profile?.inviteVerified && (
            <button
              type="button"
              onClick={handleQuickCheckIn}
              className="ore-btn ore-btn-primary px-3.5 py-2 font-mc-ten text-xs uppercase"
            >
              Claim Free Daily Spin
            </button>
          )}
          <button
            type="button"
            onClick={() => setTurbo((t) => !t)}
            className={`ore-btn px-3 py-2 text-xs font-mono uppercase ${
              turbo ? "border-[#E2FD52] text-[#E2FD52]" : ""
            }`}
          >
            Fast Mode: {turbo ? "ON" : "OFF"}
          </button>
          <Link href="/market" className="ore-btn px-3 py-2 text-xs font-mono uppercase">
            Spend Emeralds →
          </Link>
        </div>
      </div>

      {/* 12-Column Clean Arcade Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Left Rail: Prize Tiers + Recent Wins */}
        <div className="lg:col-span-3 flex flex-col gap-4">
          <div className="ore-panel p-4 flex flex-col gap-2">
            <div className="flex items-center justify-between border-b border-[#26262E] pb-2">
              <span className="micro-label text-[#F3F4F6]">PRIZE TIERS</span>
              <span className="font-mono text-[10px] text-[#6BC349]">3-REEL HORIZONTAL</span>
            </div>
            <div className="flex flex-col gap-1.5 font-mono text-[11px] tabular-nums">
              {[...SLOT_LOOT_TABLE].reverse().map((tier) => {
                const isHit = lastResult && lastResult.tier === tier.tier;
                return (
                  <div
                    key={tier.id}
                    className={`px-2.5 py-1.5 border flex items-center justify-between gap-2 ${
                      isHit
                        ? "border-[#E2FD52] bg-[#1E210E]"
                        : "border-[#26262E] bg-[#16161A]"
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {tier.matchType !== "MISS" && (
                        <img
                          src={tier.sprite}
                          alt=""
                          className="w-4 h-4 pixel-art shrink-0"
                        />
                      )}
                      <div className="min-w-0">
                        <div className="font-bold leading-tight" style={{ color: tier.accent }}>
                          {tier.matchType === "TRIPLE"
                            ? `3× ${tier.tier}`
                            : tier.matchType === "DOUBLE"
                            ? "2-MATCH"
                            : "MISS"}
                        </div>
                        <div className="text-[10px] text-[#9CA3AF] flex items-center gap-1">
                          {tier.spaceCoins > 0 && (
                            <>
                              <SpaceCoinAmount amount={tier.spaceCoins} size="sm" />
                              <span>+</span>
                            </>
                          )}
                          {tier.emeralds > 0 ? (
                            <EmeraldAmount amount={tier.emeralds} size="sm" />
                          ) : (
                            <span>Paid Re-Spin: 100</span>
                          )}
                        </div>
                      </div>
                    </div>
                    <span className="text-[10px] font-bold text-[#EDEBE4] shrink-0">
                      {tier.odds}%
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="ore-panel p-4 flex-1 flex flex-col gap-2">
            <div className="flex items-center justify-between border-b border-[#26262E] pb-2">
              <span className="micro-label text-[#F3F4F6]">RECENT REALM SPINS</span>
              <span className="w-2 h-2 bg-[#6BC349] inline-block" />
            </div>
            <div className="flex flex-col divide-y divide-[#26262E] max-h-56 overflow-y-auto font-mono text-[11px] tabular-nums">
              {recentSpins.filter((s) => s.matchType !== "MISS").slice(0, 10).map((s) => (
                <div key={s.id} className="py-1.5 flex items-center justify-between gap-2">
                  <span className="text-[#9CA3AF] truncate">
                    <strong className="text-[#F3F4F6]">{s.gamertag}</strong>
                  </span>
                  <div className="flex items-center gap-2 shrink-0">
                    <EmeraldAmount amount={s.payoutEm} prefix="+" size="sm" className="text-[#6BC349]" />
                    <span className="text-[10px] text-[#9CA3AF]">{s.tier}</span>
                  </div>
                </div>
              ))}
              {recentSpins.filter((s) => s.matchType !== "MISS").length === 0 && (
                <div className="py-4 text-center text-[#6B7280] text-[11px]">
                  Pull the lever to record the first Realm win.
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Center Stage: Lever-Only 3-Reel Cabinet (Zero SPIN Button, Zero Diagonal X, Zero Right Arrow) */}
        <div className="lg:col-span-6 ore-panel p-4 sm:p-6 flex flex-col items-center justify-center gap-4">
          <div className="relative w-full max-w-[540px] select-none" style={{ aspectRatio: "1099 / 729" }}>
            <div className="relative h-full" style={{ width: "79.62%" }}>
              {/* 3-Column Voxel Cylinder Viewport */}
              <div
                ref={viewportRef}
                className="absolute z-10 overflow-hidden bg-[#060709] flex items-stretch"
                style={{ left: "16.0%", top: "23.04%", width: "68.0%", height: "46.5%" }}
              >
                {[0, 1, 2].map((colIdx) => (
                  <div key={colIdx} className="voxel-drum-col">
                    <div ref={trackRefs[colIdx]} className="voxel-drum-track">
                      {drums[colIdx].map((symId, rowIdx) => {
                        const sym = symbolById(symId);
                        const isWinner =
                          !spinning &&
                          rowIdx === WIN_SLAT_INDEX &&
                          matchedIndices.includes(colIdx);
                        return (
                          <div
                            key={rowIdx}
                            className={`voxel-drum-slat ${isWinner ? "is-matched-winner" : ""}`}
                          >
                            <div className="voxel-drum-socket">
                              <img
                                src={sym.sprite}
                                alt={sym.itemTitle}
                                className="w-8 h-8 pixel-art object-contain block"
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}

                {/* Top/Bottom Cylinder Depth Shading */}
                <div
                  className="pointer-events-none absolute inset-0 z-20"
                  style={{
                    background:
                      "linear-gradient(180deg, rgba(4,5,7,0.94) 0%, rgba(4,5,7,0.4) 20%, rgba(4,5,7,0) 36%, rgba(4,5,7,0) 64%, rgba(4,5,7,0.44) 80%, rgba(4,5,7,0.95) 100%)",
                  }}
                />

                {/* Clean Horizontal Center Payline Only (Zero Diagonal X Lines, Zero Right Pointer) */}
                <svg
                  viewBox="0 0 300 200"
                  preserveAspectRatio="none"
                  className="pointer-events-none absolute inset-0 w-full h-full z-[25]"
                >
                  <line
                    x1="4"
                    y1="100"
                    x2="296"
                    y2="100"
                    stroke="#E2FD52"
                    strokeWidth="2.2"
                    opacity={matchedIndices.length > 0 ? "0.95" : "0.4"}
                  />
                  <circle cx="50" cy="100" r="3" fill="#E2FD52" opacity="0.85" />
                  <circle cx="150" cy="100" r="3" fill="#E2FD52" opacity="0.85" />
                  <circle cx="250" cy="100" r="3" fill="#E2FD52" opacity="0.85" />
                </svg>
              </div>

              {/* Cabinet Frame Overlay */}
              <img
                src="/assets/casino-kit/cabinet-voxel-vinyl.svg"
                alt="Realm Loot Reel Cabinet"
                className="pointer-events-none absolute inset-0 w-full h-full object-fill z-20 block"
              />

              {/* Marquee Title */}
              <div
                className="pointer-events-none absolute z-[25] flex items-center justify-between px-3 overflow-hidden"
                style={{ left: "20.6%", top: "8.0%", width: "58.8%", height: "7.6%" }}
              >
                <span className="w-1.5 h-1.5 bg-[#6BC349] inline-block" />
                <span className="font-mc-ten text-xs tracking-[0.16em] text-[#E2FD52] uppercase">
                  REALM LOOT REEL
                </span>
                <span className="w-1.5 h-1.5 bg-[#6BC349] inline-block" />
              </div>

              {/* Non-Clickable LED Cost / Token Readout in Chin (Replaces SPIN Button) */}
              <div
                id="slotCostReadout"
                className="pointer-events-none select-none absolute z-30 bg-[#0D0E12] border border-[#26262E] flex items-center justify-center px-1.5 font-mojangles text-[10px] font-bold uppercase text-[#E2FD52] tabular-nums"
                style={{ left: "65.7%", top: "76.8%", width: "19.1%", height: "11.2%" }}
              >
                {hasToken ? (
                  <span>1 TOKEN</span>
                ) : canWager ? (
                  <EmeraldAmount amount={PAID_SPIN_COST_EM} size="sm" />
                ) : (
                  <span className="text-[#DF4601]">NO SPINS</span>
                )}
              </div>

              {/* Lever-Only Trigger (No Focus Outline Box) */}
              <button
                type="button"
                id="slotLeverBtn"
                aria-label="Pull lever to spin"
                title="Pull the orange lever down to spin"
                onClick={() => triggerSpin()}
                onPointerDown={(e) => {
                  dragStartY.current = e.clientY;
                }}
                onPointerMove={(e) => {
                  if (dragStartY.current !== null && e.clientY - dragStartY.current > 28) {
                    dragStartY.current = null;
                    triggerSpin();
                  }
                }}
                onPointerUp={() => {
                  dragStartY.current = null;
                }}
                className={`lever-arm-origin ${
                  leverPulled ? "is-pulled" : ""
                } absolute bg-transparent border-0 p-0 cursor-grab active:cursor-grabbing outline-none focus:outline-none focus-visible:outline-none`}
                style={{
                  left: "94.5%",
                  top: "27.7%",
                  width: "26.28%",
                  height: "56.24%",
                  zIndex: 24,
                }}
              >
                <img
                  src="/assets/casino-kit/lever-voxel-vinyl.svg"
                  alt=""
                  className="w-full h-full object-contain block pointer-events-none"
                />
              </button>
            </div>
          </div>

          {/* Non-Clickable Live Status Readout */}
          <div className="w-full ore-slot px-4 py-3 text-center">
            {spinning ? (
              <>
                <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#E2FD52]">
                  {turbo ? "FAST SPINNING..." : "SPINNING 3 REELS..."}
                </div>
                <div className="font-mc-ten text-base uppercase text-[#F3F4F6] mt-0.5">
                  GOOD LUCK!
                </div>
              </>
            ) : lastResult ? (
              <>
                <div
                  className="font-mono text-[10px] uppercase tracking-[0.14em]"
                  style={{ color: lastResult.accent }}
                >
                  {lastResult.tier} · {lastResult.odds}% CHANCE ·{" "}
                  {lastResult.matchType === "TRIPLE"
                    ? "3-REEL MATCH"
                    : lastResult.matchType === "DOUBLE"
                    ? "2-REEL MATCH"
                    : "NO MATCH"}
                </div>
                <div className="font-mc-ten text-base uppercase text-[#F3F4F6] mt-1 flex items-center justify-center gap-2 flex-wrap">
                  <span>{lastResult.itemTitle}</span>
                  {lastResult.payoutEm > 0 && (
                    <EmeraldAmount
                      amount={lastResult.payoutEm}
                      prefix="+"
                      size="md"
                      className="text-[#6BC349]"
                    />
                  )}
                  {lastResult.payoutCoins > 0 && (
                    <SpaceCoinAmount
                      amount={lastResult.payoutCoins}
                      prefix="+"
                      size="md"
                      className="text-[#FDE047]"
                    />
                  )}
                </div>
              </>
            ) : (
              <>
                <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#6BC349]">
                  {hasToken
                    ? `PULL LEVER [SPACE] · ${profile?.spinTokens} SPIN ${
                        profile?.spinTokens === 1 ? "TOKEN" : "TOKENS"
                      } READY`
                    : canWager
                    ? "PULL LEVER [SPACE] · 100 EMERALD RE-SPIN READY"
                    : "CLAIM DAILY CHECK-IN OR LOG A PIN TO EARN SPINS"}
                </div>
                <div className="font-mc-ten text-base uppercase text-[#F3F4F6] mt-0.5">
                  GRAB THE ORANGE LEVER OR PRESS SPACE
                </div>
              </>
            )}
          </div>
        </div>

        {/* Right Rail: Provably Fair + Persistent All-Time Stats */}
        <div className="lg:col-span-3 flex flex-col gap-4">
          <div className="ore-panel p-4 flex flex-col gap-2.5">
            <div className="flex items-center justify-between border-b border-[#26262E] pb-2">
              <span className="micro-label text-[#F3F4F6]">FAIR PLAY</span>
              <span className="px-1.5 py-0.5 bg-[#122013] border border-[#6BC349]/60 font-mono text-[10px] text-[#6BC349]">
                HMAC-256
              </span>
            </div>

            <div className="font-mono text-xs tabular-nums flex flex-col gap-2">
              <div className="flex items-center justify-between border-b border-[#26262E] pb-1.5">
                <span className="text-[10px] text-[#9CA3AF]">SERVER HASH</span>
                <strong className="text-[#E2FD52] text-[11px]">{serverSeedHash}</strong>
              </div>
              <div>
                <label className="micro-label text-[10px] block mb-1">LUCKY WORD</label>
                <input
                  type="text"
                  maxLength={48}
                  value={clientSeed}
                  onChange={(e) => setClientSeed(e.target.value)}
                  className="ore-input w-full px-2.5 py-1.5 text-xs font-mono"
                />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[10px] text-[#9CA3AF]">NONCE</span>
                <strong className="text-[#F3F4F6]">{profile?.nonce || 0}</strong>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setVerifyOpen((v) => !v)}
              className="ore-btn w-full py-1.5 text-[11px] font-mono uppercase mt-1"
            >
              {verifyOpen ? "Hide Last Proof" : "Check Last Spin"}
            </button>

            {verifyOpen && lastResult && (
              <div className="ore-slot p-2.5 font-mono text-[10px] text-[#9CA3AF] break-all flex flex-col gap-1">
                <div>
                  <span className="text-[#6B7280]">PROOF:</span>{" "}
                  <span className="text-[#F3F4F6]">{lastResult.proofHash.slice(0, 24).toUpperCase()}</span>
                </div>
                <div>
                  <span className="text-[#6B7280]">ROLL:</span>{" "}
                  <span className="text-[#E2FD52]">{(lastResult.rollValue * 100).toFixed(2)}%</span>
                </div>
                <div>
                  <span className="text-[#6B7280]">RESULT:</span>{" "}
                  <span className="text-[#6BC349]">
                    {lastResult.tier} ({lastResult.matchType})
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Persistent All-Time Stats */}
          <div className="ore-panel p-4 flex-1 flex flex-col gap-2">
            <div className="flex items-center justify-between border-b border-[#26262E] pb-2">
              <span className="micro-label text-[#F3F4F6]">YOUR ALL-TIME STATS</span>
              <span className="font-mono text-[10px] text-[#6BC349]">PERSISTENT</span>
            </div>
            <div className="flex flex-col font-mono text-xs tabular-nums divide-y divide-[#26262E]">
              <div className="py-2 flex items-center justify-between">
                <span className="text-[10px] text-[#9CA3AF]">TOTAL SPINS</span>
                <strong className="text-[#F3F4F6]">{profile?.totalSpins || 0}</strong>
              </div>
              <div className="py-2 flex items-center justify-between">
                <span className="text-[10px] text-[#9CA3AF]">ALL-TIME NET</span>
                <EmeraldAmount
                  amount={profile?.allTimeNetEm || 0}
                  signed
                  size="sm"
                  className={
                    (profile?.allTimeNetEm || 0) >= 0 ? "text-[#6BC349]" : "text-[#DF4601]"
                  }
                />
              </div>
              <div className="py-2 flex items-center justify-between">
                <span className="text-[10px] text-[#9CA3AF]">BEST PAYOUT</span>
                <EmeraldAmount
                  amount={profile?.bestPayoutEm || 0}
                  size="sm"
                  className="text-[#E2FD52]"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
