"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRealm } from "@/components/RealmProvider";
import { EmeraldAmount } from "@/components/CurrencyDisplay";
import { CountdownTimer } from "@/components/CountdownTimer";
import { HoloLootCard, type HoloCardData } from "@/components/HoloLootCard";
import { REEL_SYMBOLS, SLOT_LOOT_TABLE } from "@/lib/slot-engine";
import type { SpinRecordDto } from "@/lib/data-store";

const SLAT_HEIGHT = 56;
const SLATS_PER_DRUM = 38;
const WIN_SLAT_INDEX = 33;

const LEVER_SHEET_COLS = 7;
const LEVER_SHEET_ROWS = 4;
const LEVER_ANGLES = [
  -20, -15, -10, -5, -2,
  0, 4, 9, 14, 19,
  24, 30, 36, 42, 48,
  54, 60, 66, 72, 78,
  84, 90, 95, 100, 105,
  110, 114, 118,
];
const LEVER_REST_INDEX = 5;

const REEL_3D_SPRITES: Record<string, string> = {
  double_match: "/assets/casino-kit/3d/loot-emerald-3d.webp",
  common_emerald_stack: "/assets/casino-kit/3d/loot-emerald-3d.webp",
  uncommon_lapis_gold: "/assets/casino-kit/3d/loot-lapis-gold-3d.webp",
  rare_diamond: "/assets/casino-kit/3d/loot-diamond-3d.webp",
  epic_golden_apple: "/assets/casino-kit/3d/loot-golden-apple-3d.webp",
  legendary_nether_star: "/assets/casino-kit/3d/loot-nether-star-3d.webp",
};

type DrumPhase = "idle" | "spinning" | "teasing" | "locked";
type DrumBlur = "none" | "fast" | "tease";

function getSprite3d(id: string, fallback: string): string {
  return REEL_3D_SPRITES[id] || fallback;
}

function symbolById(id: string) {
  return REEL_SYMBOLS.find((s) => s.id === id) || REEL_SYMBOLS[0];
}

function nearestLeverFrameIdx(pitchDeg: number): number {
  let bestIdx = LEVER_REST_INDEX;
  let bestDiff = Infinity;
  for (let i = 0; i < LEVER_ANGLES.length; i++) {
    const diff = Math.abs(LEVER_ANGLES[i] - pitchDeg);
    if (diff < bestDiff) {
      bestDiff = diff;
      bestIdx = i;
    }
  }
  return bestIdx;
}

function makeInitialDrums(): string[][] {
  const restRows = [
    ["uncommon_lapis_gold", "common_emerald_stack", "rare_diamond"],
    ["rare_diamond", "common_emerald_stack", "uncommon_lapis_gold"],
    ["epic_golden_apple", "common_emerald_stack", "legendary_nether_star"],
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
  const [turbo, setTurbo] = useState(false);
  const [spinning, setSpinning] = useState(false);
  const [claimingCheckIn, setClaimingCheckIn] = useState(false);

  // Per-drum kinetic motion states
  const [drums, setDrums] = useState<string[][]>(() => makeInitialDrums());
  const [drumPhases, setDrumPhases] = useState<DrumPhase[]>(["idle", "idle", "idle"]);
  const [drumBlurs, setDrumBlurs] = useState<DrumBlur[]>(["none", "none", "none"]);
  const [justLockedDrums, setJustLockedDrums] = useState<boolean[]>([false, false, false]);
  const [matchedIndices, setMatchedIndices] = useState<number[]>([]);
  const [teaseActive, setTeaseActive] = useState(false);
  const [teaseAccent, setTeaseAccent] = useState<string>("#E2FD52");
  const [cabinetThud, setCabinetThud] = useState(false);
  const [jackpotPulse, setJackpotPulse] = useState(false);

  // True 3D Forward-Pull Lever Sprite & Aggressive Spring Simulation
  const [leverFrameIdx, setLeverFrameIdx] = useState<number>(LEVER_REST_INDEX);
  const [leverPullProgress, setLeverPullProgress] = useState<number>(0);
  const [isDraggingLever, setIsDraggingLever] = useState<boolean>(false);

  // Pokemon TCGP-inspired 3D Holographic Reward Card modal
  const [selectedHoloCard, setSelectedHoloCard] = useState<HoloCardData | null>(null);

  const [lastResult, setLastResult] = useState<{
    tier: string;
    matchType: "MISS" | "DOUBLE" | "TRIPLE";
    itemTitle: string;
    payoutEm: number;
    accent: string;
    odds: number;
  } | null>(null);

  const viewportRef = useRef<HTMLDivElement>(null);
  const currentSlatRef = useRef<number>(1);
  const trackRefs = [
    useRef<HTMLDivElement>(null),
    useRef<HTMLDivElement>(null),
    useRef<HTMLDivElement>(null),
  ];

  const dragStartY = useRef<number | null>(null);
  const dragMaxDelta = useRef<number>(0);
  const leverProgressRef = useRef<number>(0);
  const leverPitchRef = useRef<number>(0);
  const dragTriggeredRef = useRef<boolean>(false);
  const suppressNextClickRef = useRef<boolean>(false);
  const timeoutsRef = useRef<number[]>([]);
  const springRafRef = useRef<number | null>(null);

  const profile = me?.profile || null;
  const spinTokens = profile?.spinTokens || 0;
  const hasToken = spinTokens >= 1;
  const canSpin = Boolean(profile?.inviteVerified && hasToken);

  const stopLeverSpring = useCallback(() => {
    if (springRafRef.current !== null) {
      window.cancelAnimationFrame(springRafRef.current);
      springRafRef.current = null;
    }
  }, []);

  const clearScheduledTimeouts = useCallback(() => {
    timeoutsRef.current.forEach((id) => window.clearTimeout(id));
    timeoutsRef.current = [];
  }, []);

  const scheduleTimeout = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timeoutsRef.current.push(id);
    return id;
  }, []);

  useEffect(() => {
    return () => {
      stopLeverSpring();
      clearScheduledTimeouts();
    };
  }, [stopLeverSpring, clearScheduledTimeouts]);

  // Underdamped aggressive spring whip recoil back to 0 deg
  const launchLeverSpring = useCallback(
    (startPitch: number, startVelocity: number, stiffness = 460, damping = 10.5) => {
      stopLeverSpring();
      let pos = startPitch;
      let vel = startVelocity;
      let lastTs: number | null = null;

      const step = (ts: number) => {
        if (lastTs === null) {
          lastTs = ts;
          springRafRef.current = window.requestAnimationFrame(step);
          return;
        }
        const dt = Math.min(0.032, Math.max(0.001, (ts - lastTs) / 1000));
        lastTs = ts;

        const force = -stiffness * pos - damping * vel;
        vel += force * dt;
        pos += vel * dt;
        if (pos < -20) {
          pos = -20;
          vel = Math.abs(vel) * 0.62;
        } else if (pos > 118) {
          pos = 118;
          vel = -Math.abs(vel) * 0.5;
        }

        leverPitchRef.current = pos;
        setLeverFrameIdx(nearestLeverFrameIdx(pos));

        if (Math.abs(pos) < 0.8 && Math.abs(vel) < 12) {
          leverPitchRef.current = 0;
          setLeverFrameIdx(LEVER_REST_INDEX);
          springRafRef.current = null;
          return;
        }
        springRafRef.current = window.requestAnimationFrame(step);
      };

      springRafRef.current = window.requestAnimationFrame(step);
    },
    [stopLeverSpring]
  );

  // Quick forward slam then aggressive multi-bounce recoil for click / [SPACE]
  const animateClickLeverSnap = useCallback(() => {
    stopLeverSpring();
    const t0 = performance.now();
    const downMs = 115;

    const downStep = (ts: number) => {
      const u = Math.min(1, (ts - t0) / downMs);
      const pitch = 114 * (1 - Math.pow(1 - u, 2));
      leverPitchRef.current = pitch;
      setLeverFrameIdx(nearestLeverFrameIdx(pitch));
      if (u < 1) {
        springRafRef.current = window.requestAnimationFrame(downStep);
      } else {
        launchLeverSpring(114, -760, 470, 9.8);
      }
    };

    springRafRef.current = window.requestAnimationFrame(downStep);
  }, [stopLeverSpring, launchLeverSpring]);

  const loadFeed = useCallback(async () => {
    const res = await fetch("/api/slot/spin", { cache: "no-store" });
    const data = await res.json();
    if (data.ok && Array.isArray(data.recent)) {
      setRecentSpins(data.recent);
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

  const pulseCabinetThud = useCallback(() => {
    setCabinetThud(false);
    requestAnimationFrame(() => setCabinetThud(true));
    scheduleTimeout(() => setCabinetThud(false), 150);
  }, [scheduleTimeout]);

  const openTierHoloCard = useCallback((tier: (typeof SLOT_LOOT_TABLE)[number]) => {
    if (tier.matchType === "MISS") return;
    setSelectedHoloCard({
      id: tier.id,
      tier: tier.tier,
      matchType: tier.matchType,
      itemTitle: tier.itemTitle,
      odds: tier.odds,
      emeralds: tier.emeralds,
      accent: tier.accent,
      sprite3d: getSprite3d(tier.id, tier.sprite),
    });
  }, []);

  const triggerSpin = useCallback(
    async (mode: "pulled" | "recoil" = "pulled") => {
      if (spinning) return;
      if (!profile?.inviteVerified) {
        notify("Sign in and complete Realm onboarding first.", "error");
        return;
      }
      if (!hasToken) {
        notify("No Daily Spin Tokens left — claim Check-In or post on Atlas/Archive!", "error");
        return;
      }

      clearScheduledTimeouts();
      setSpinning(true);
      setMatchedIndices([]);
      setTeaseActive(false);
      setJackpotPulse(false);
      setJustLockedDrums([false, false, false]);
      setDrumPhases(["spinning", "spinning", "spinning"]);
      setDrumBlurs(["none", "none", "none"]);

      if (mode === "recoil") {
        launchLeverSpring(Math.max(76, leverPitchRef.current), -780, 470, 9.8);
      } else {
        animateClickLeverSnap();
      }

      try {
        const res = await fetch("/api/slot/spin", { method: "POST" });
        const data = await res.json();
        if (!res.ok) {
          notify(data.error || "Spin failed.", "error");
          setDrumPhases(["idle", "idle", "idle"]);
          setSpinning(false);
          return;
        }

        const spin: SpinRecordDto = data.spin;
        const targetReels: string[] =
          Array.isArray(spin.reels) && spin.reels.length === 3
            ? spin.reels
            : ["common_emerald_stack", "uncommon_lapis_gold", "rare_diamond"];

        const isTease = targetReels[0] === targetReels[1];
        const teaseSym = symbolById(targetReels[0]);
        if (isTease) {
          setTeaseAccent(teaseSym.accent || "#E2FD52");
        }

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

        const scale = turbo ? 0.45 : 1;
        const durs = [
          Math.round(1050 * scale),
          Math.round(1550 * scale),
          Math.round((isTease ? 3250 : 2100) * scale),
        ];

        requestAnimationFrame(() => {
          trackRefs.forEach((ref) => {
            if (!ref.current) return;
            ref.current.style.transition = "none";
            ref.current.style.transform = `translate3d(0, ${getRestY(1)}px, 0)`;
            void ref.current.offsetHeight;
          });

          scheduleTimeout(() => {
            currentSlatRef.current = WIN_SLAT_INDEX;
            setDrumBlurs(["fast", "fast", "fast"]);

            trackRefs.forEach((ref, idx) => {
              if (!ref.current) return;
              const curve =
                idx === 2 && isTease
                  ? "cubic-bezier(0.08, 0.92, 0.20, 1.05)"
                  : "cubic-bezier(0.14, 0.94, 0.24, 1.055)";
              ref.current.style.transition = `transform ${durs[idx]}ms ${curve}`;
              ref.current.style.transform = `translate3d(0, ${getRestY(WIN_SLAT_INDEX)}px, 0)`;
            });

            // Per-drum sharpen just before overshoot bounce settles + lock thud
            durs.forEach((dur, idx) => {
              const sharpenAt = Math.max(120, dur - Math.round(180 * scale));
              scheduleTimeout(() => {
                setDrumBlurs((prev) => prev.map((b, i) => (i === idx ? "none" : b)));
              }, sharpenAt);

              scheduleTimeout(() => {
                setDrumPhases((prev) => prev.map((p, i) => (i === idx ? "locked" : p)));
                setJustLockedDrums((prev) => prev.map((v, i) => (i === idx ? true : v)));
                pulseCabinetThud();

                scheduleTimeout(() => {
                  setJustLockedDrums((prev) => prev.map((v, i) => (i === idx ? false : v)));
                }, 260);

                // Engage Reel-3 Near-Miss / Triple-Lock Suspense Tease when Reel 2 locks on a pair!
                if (idx === 1 && isTease) {
                  setMatchedIndices([0, 1]);
                  setTeaseActive(true);
                  setDrumPhases(["locked", "locked", "teasing"]);
                  setDrumBlurs(["none", "none", "tease"]);
                }
              }, dur);
            });

            // Final spin settlement
            scheduleTimeout(async () => {
              setTeaseActive(false);
              setDrumBlurs(["none", "none", "none"]);
              setDrumPhases(["locked", "locked", "locked"]);

              const winners = Array.isArray(spin.matchedIndices) ? spin.matchedIndices : [];
              setMatchedIndices(winners);
              setLastResult({
                tier: spin.tier,
                matchType: spin.matchType,
                itemTitle: data.itemTitle || spin.tier,
                payoutEm: spin.payoutEm,
                accent: data.accent || "#6BC349",
                odds: Number(data.odds || 0),
              });

              if (spin.matchType === "TRIPLE") {
                setJackpotPulse(true);
                scheduleTimeout(() => setJackpotPulse(false), 2200);
                const matchedRow = SLOT_LOOT_TABLE.find((r) => r.tier === spin.tier);
                if (matchedRow) {
                  scheduleTimeout(() => openTierHoloCard(matchedRow), 420);
                }
              }

              await refreshMe();
              await loadFeed();
              if (spin.matchType === "MISS") {
                notify("No match on this spin — earn another token or check in tomorrow!", "volt");
              } else {
                notify(
                  `${spin.matchType === "TRIPLE" ? "3-Reel Match" : "2-Reel Match"}: +${spin.payoutEm.toLocaleString()} Emeralds!`,
                  "emerald"
                );
              }
              setSpinning(false);
            }, durs[2] + 90);
          }, 140);
        });
      } catch {
        notify("Network error while spinning.", "error");
        setDrumPhases(["idle", "idle", "idle"]);
        setDrumBlurs(["none", "none", "none"]);
        setTeaseActive(false);
        setSpinning(false);
      }
    },
    [
      spinning,
      profile,
      hasToken,
      turbo,
      refreshMe,
      loadFeed,
      notify,
      getRestY,
      clearScheduledTimeouts,
      scheduleTimeout,
      pulseCabinetThud,
      launchLeverSpring,
      animateClickLeverSnap,
      openTierHoloCard,
    ]
  );

  // [SPACE] shortcut to pull lever
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== "Space") return;
      const tag = (document.activeElement?.tagName || "").toUpperCase();
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (selectedHoloCard) return;
      e.preventDefault();
      triggerSpin("pulled");
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [triggerSpin, selectedHoloCard]);

  function handleLeverPointerDown(e: React.PointerEvent<HTMLButtonElement>) {
    if (spinning) return;
    stopLeverSpring();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic pointer events
    }
    dragStartY.current = e.clientY;
    dragMaxDelta.current = 0;
    leverProgressRef.current = 0;
    leverPitchRef.current = 0;
    dragTriggeredRef.current = false;
    setLeverPullProgress(0);
    setLeverFrameIdx(LEVER_REST_INDEX);
    setIsDraggingLever(true);
  }

  function handleLeverPointerMove(e: React.PointerEvent<HTMLButtonElement>) {
    if (!isDraggingLever || dragStartY.current === null || spinning) return;
    const dy = Math.max(0, e.clientY - dragStartY.current);
    dragMaxDelta.current = Math.max(dragMaxDelta.current, dy);
    const raw = Math.min(1, dy / 118);
    const progress = 1 - Math.pow(1 - raw, 1.32);
    const pitch = progress * 118;
    leverProgressRef.current = progress;
    leverPitchRef.current = pitch;
    setLeverPullProgress(progress);
    setLeverFrameIdx(nearestLeverFrameIdx(pitch));

    if (progress >= 0.94 && !dragTriggeredRef.current) {
      dragTriggeredRef.current = true;
      suppressNextClickRef.current = true;
      setIsDraggingLever(false);
      setLeverPullProgress(0);
      dragStartY.current = null;
      triggerSpin("recoil");
    }
  }

  function handleLeverPointerRelease(e: React.PointerEvent<HTMLButtonElement>) {
    if (dragStartY.current === null) return;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore
    }

    const wasTriggered = dragTriggeredRef.current;
    const progress = leverProgressRef.current;
    const pitch = leverPitchRef.current;
    const maxDy = dragMaxDelta.current;

    dragStartY.current = null;
    dragTriggeredRef.current = false;
    leverProgressRef.current = 0;
    setIsDraggingLever(false);
    setLeverPullProgress(0);

    if (wasTriggered) return;

    suppressNextClickRef.current = true;
    scheduleTimeout(() => {
      suppressNextClickRef.current = false;
    }, 60);

    if (maxDy < 10) {
      triggerSpin("pulled");
    } else if (progress >= 0.65) {
      triggerSpin("recoil");
    } else {
      // Early release -> snappy spring return back to 0 deg without consuming token
      launchLeverSpring(pitch, -220, 360, 15);
    }
  }

  async function handleQuickCheckIn() {
    setClaimingCheckIn(true);
    try {
      const res = await fetch("/api/checkin", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || "Check-in failed.", "error");
        return;
      }
      await refreshMe();
      notify(`Daily Check-In claimed! +${data.spinTokensAwarded} Spin Token ready.`, "emerald");
    } finally {
      setClaimingCheckIn(false);
    }
  }

  const leverCol = leverFrameIdx % LEVER_SHEET_COLS;
  const leverRow = Math.floor(leverFrameIdx / LEVER_SHEET_COLS);
  const leverBgPos = `${(leverCol / (LEVER_SHEET_COLS - 1)) * 100}% ${(
    (leverRow / (LEVER_SHEET_ROWS - 1)) *
    100
  ).toFixed(4)}%`;
  const leverArmed = isDraggingLever && leverPullProgress >= 0.65;

  return (
    <div className="flex flex-col gap-5">
      {/* Hidden SVG Vertical Motion-Blur Filters */}
      <svg
        aria-hidden="true"
        width="0"
        height="0"
        className="pointer-events-none absolute w-0 h-0 overflow-hidden"
      >
        <defs>
          <filter id="reelMotionBlur">
            <feGaussianBlur in="SourceGraphic" stdDeviation="0 4.5" />
          </filter>
          <filter id="reelTeaseBlur">
            <feGaussianBlur in="SourceGraphic" stdDeviation="0 6" />
          </filter>
        </defs>
      </svg>

      {/* Header Strip */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#26262E] pb-4">
        <div>
          <h1 className="font-mc-ten text-2xl sm:text-3xl uppercase text-[#F3F4F6]">
            LOOT REEL
          </h1>
          <p className="text-xs text-[#9CA3AF] mt-1">
            Pull the orange lever or press <code className="text-[#E2FD52]">[SPACE]</code> to spin with free daily tokens.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {!me?.checkedInToday && profile?.inviteVerified && (
            <button
              type="button"
              disabled={claimingCheckIn}
              onClick={handleQuickCheckIn}
              className="ore-btn ore-btn-primary px-3.5 py-2 font-mono text-xs font-bold tracking-[0.04em] uppercase"
            >
              {claimingCheckIn ? "Claiming..." : "Claim Free Daily Spin"}
            </button>
          )}
          <button
            type="button"
            onClick={() => setTurbo((t) => !t)}
            className={`ore-btn px-3 py-2 text-[11px] font-mojangles uppercase ${
              turbo ? "text-[#E2FD52]" : ""
            }`}
          >
            Fast Mode: {turbo ? "ON" : "OFF"}
          </button>
          <Link href="/market" className="ore-btn px-3 py-2 text-[11px] font-mojangles uppercase">
            Marketplace →
          </Link>
        </div>
      </div>

      {/* 12-Column Kadlec Responsive Layout (Mobile-first Hero Stage -> Right/Left Rails -> 3-Col Desktop) */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-12 gap-4 items-start">
        {/* Center Stage (Hero CTA first in DOM for mobile; spans 2 cols on md..xl; center 6 cols on xl+) */}
        <section
          aria-label="Loot Reel Machine"
          className={`order-1 md:col-span-2 xl:col-span-6 xl:order-2 ore-panel p-3 sm:p-5 xl:p-6 flex flex-col items-center justify-center gap-4 ${
            jackpotPulse ? "cabinet-jackpot-pulse" : ""
          }`}
        >
          <div
            className={`relative w-full mx-auto max-w-[min(580px,calc(62vh*1.507))] xl:max-w-[min(560px,calc(60vh*1.507))] select-none ${
              cabinetThud ? "cabinet-micro-thud" : ""
            }`}
            style={{ aspectRatio: "1099 / 729" }}
          >
            <div
              className="relative h-full [container-type:inline-size]"
              style={{ width: "79.62%", left: "3.2%" }}
            >
              {/* 3-Column Voxel Cylinder Viewport */}
              <div
                ref={viewportRef}
                className="absolute z-10 overflow-hidden bg-[#060709] flex items-stretch"
                style={{ left: "16.0%", top: "23.04%", width: "68.0%", height: "46.5%" }}
              >
                {[0, 1, 2].map((colIdx) => {
                  const isTeasingCol = drumPhases[colIdx] === "teasing";
                  const blurState = drumBlurs[colIdx];
                  const trackBlurClass =
                    blurState === "tease"
                      ? "is-blur-tease"
                      : blurState === "fast"
                      ? "is-blur-fast"
                      : "";

                  return (
                    <div
                      key={colIdx}
                      className={`voxel-drum-col ${isTeasingCol ? "is-teasing" : ""}`}
                    >
                      <div
                        ref={trackRefs[colIdx]}
                        className={`voxel-drum-track ${trackBlurClass}`}
                      >
                        {drums[colIdx].map((symId, rowIdx) => {
                          const sym = symbolById(symId);
                          const isTargetRow = rowIdx === WIN_SLAT_INDEX;
                          const isWinner =
                            isTargetRow &&
                            matchedIndices.includes(colIdx) &&
                            (!spinning || teaseActive);
                          const isJustLocked =
                            isTargetRow && justLockedDrums[colIdx] && !matchedIndices.includes(colIdx);

                          return (
                            <div
                              key={rowIdx}
                              className={`voxel-drum-slat ${
                                isWinner ? "is-matched-winner" : ""
                              } ${isJustLocked ? "is-just-locked" : ""}`}
                            >
                              <div className="voxel-drum-socket">
                                <img
                                  src={getSprite3d(sym.id, sym.sprite)}
                                  alt={sym.itemTitle}
                                  className="w-[82%] h-[82%] max-w-10 max-h-10 object-contain block"
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}

                {/* Top/Bottom Cylinder Depth Shading */}
                <div
                  className="pointer-events-none absolute inset-0 z-20"
                  style={{
                    background:
                      "linear-gradient(180deg, rgba(4,5,7,0.92) 0%, rgba(4,5,7,0.38) 20%, rgba(4,5,7,0) 36%, rgba(4,5,7,0) 64%, rgba(4,5,7,0.42) 80%, rgba(4,5,7,0.94) 100%)",
                  }}
                />

                {/* Clean Horizontal Center Payline */}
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
                    stroke={teaseActive ? teaseAccent : "#E2FD52"}
                    strokeWidth={teaseActive ? "3" : matchedIndices.length > 0 ? "2.4" : "2"}
                    opacity={teaseActive || matchedIndices.length > 0 ? "0.96" : "0.42"}
                  />
                  <circle
                    cx="50"
                    cy="100"
                    r={teaseActive ? "4" : "3"}
                    fill={teaseActive ? teaseAccent : "#E2FD52"}
                    opacity={teaseActive || matchedIndices.includes(0) ? "1" : "0.8"}
                  />
                  <circle
                    cx="150"
                    cy="100"
                    r={teaseActive ? "4" : "3"}
                    fill={teaseActive ? teaseAccent : "#E2FD52"}
                    opacity={teaseActive || matchedIndices.includes(1) ? "1" : "0.8"}
                  />
                  <circle
                    cx="250"
                    cy="100"
                    r={teaseActive ? "4" : "3"}
                    fill={teaseActive ? teaseAccent : "#E2FD52"}
                    opacity={teaseActive || matchedIndices.includes(2) ? "1" : "0.8"}
                  />
                </svg>
              </div>

              {/* 3D Blender-Rendered Cabinet Chassis & Pillowed Bone-Cream Bezel */}
              <img
                src="/assets/casino-kit/3d/cabinet-3d.webp"
                alt="Realm Loot Reel 3D Cabinet"
                className="pointer-events-none absolute inset-0 w-full h-full object-fill z-20 block"
              />

              {/* Curved Acrylic Visor Specular Reflection Pass */}
              <img
                src="/assets/casino-kit/3d/cabinet-glass-3d.webp"
                alt=""
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 w-full h-full object-fill z-[22] block"
              />

              {/* Marquee Title Overlay */}
              <div
                className="pointer-events-none absolute z-[25] flex items-center justify-between px-3 overflow-hidden"
                style={{ left: "20.6%", top: "8.0%", width: "58.8%", height: "7.6%" }}
              >
                <span
                  className={`w-1.5 h-1.5 inline-block transition-colors ${
                    teaseActive
                      ? "bg-[#E2FD52] animate-ping"
                      : spinning
                      ? "bg-[#E2FD52]"
                      : "bg-[#6BC349]"
                  }`}
                />
                <span className="font-mc-ten text-[clamp(8px,3.1cqw,13px)] tracking-[0.14em] text-[#E2FD52] uppercase whitespace-nowrap">
                  {teaseActive ? "TRIPLE LOCK?" : "REALM LOOT REEL"}
                </span>
                <span
                  className={`w-1.5 h-1.5 inline-block transition-colors ${
                    teaseActive
                      ? "bg-[#E2FD52] animate-ping"
                      : spinning
                      ? "bg-[#E2FD52]"
                      : "bg-[#6BC349]"
                  }`}
                />
              </div>

              {/* Crisp HTML Nameplate Typography inside 3D Chin Plate */}
              <div
                className="pointer-events-none select-none absolute z-[25] font-mc-ten text-[clamp(7px,2.7cqw,12px)] tracking-[0.12em] text-[#EDEBE4] uppercase leading-none whitespace-nowrap"
                style={{ left: "19.6%", top: "78.8%" }}
              >
                REALM LOOT REEL
              </div>
              <div
                className="pointer-events-none select-none absolute z-[25] font-mojangles text-[clamp(5.5px,1.75cqw,8px)] tracking-[0.1em] text-[#9CA3AF] uppercase leading-none whitespace-nowrap"
                style={{ left: "16.8%", top: "85.5%" }}
              >
                CONNECT · COLLABORATE · CREATE
              </div>

              {/* Non-Clickable LED Token Readout in Chin */}
              <div
                id="slotCostReadout"
                className={`pointer-events-none select-none absolute z-30 bg-[#0D0E12] border flex items-center justify-center px-1 font-mojangles text-[clamp(6.5px,2.2cqw,10px)] font-bold uppercase tabular-nums whitespace-nowrap transition-colors ${
                  leverArmed ? "border-[#E2FD52]" : "border-[#26262E]"
                }`}
                style={{ left: "65.7%", top: "76.8%", width: "19.1%", height: "11.2%" }}
              >
                {leverArmed ? (
                  <span className="text-[#E2FD52]">RELEASE!</span>
                ) : hasToken ? (
                  <span className="text-[#E2FD52]">1 TOKEN</span>
                ) : (
                  <span className="text-[#9CA3AF]">0 TOKENS</span>
                )}
              </div>

              {/* 28-Frame True-3D Perspective Forward-Pull Lever Sprite Sheet */}
              <button
                type="button"
                id="slotLeverBtn"
                data-lever-frame={leverFrameIdx}
                aria-label="Pull lever forward to spin"
                title="Pull the orange lever toward you or click to spin"
                onClick={() => {
                  if (suppressNextClickRef.current) return;
                  triggerSpin("pulled");
                }}
                onPointerDown={handleLeverPointerDown}
                onPointerMove={handleLeverPointerMove}
                onPointerUp={handleLeverPointerRelease}
                onPointerCancel={handleLeverPointerRelease}
                className="absolute bg-transparent border-0 p-0 touch-none cursor-grab active:cursor-grabbing outline-none focus:outline-none focus-visible:outline-none"
                style={{
                  left: "84.76%",
                  top: "25.76%",
                  width: "33.5%",
                  height: "80.42%",
                  zIndex: 24,
                  backgroundImage: "url('/assets/casino-kit/3d/lever-3d-pull-sheet.webp')",
                  backgroundSize: "700% 400%",
                  backgroundPosition: leverBgPos,
                  backgroundRepeat: "no-repeat",
                }}
              />
            </div>
          </div>

          {/* Non-Clickable Live Status Readout */}
          <div
            className={`w-full max-w-[600px] xl:max-w-none ore-slot px-4 py-3 text-center transition-colors ${
              teaseActive ? "border-[#E2FD52]" : ""
            }`}
          >
            {leverArmed ? (
              <>
                <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#E2FD52]">
                  READY TO SPIN
                </div>
                <div className="font-mc-ten text-base uppercase text-[#F3F4F6] mt-0.5">
                  LET GO TO SPIN!
                </div>
              </>
            ) : spinning ? (
              teaseActive ? (
                <>
                  <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#E2FD52]">
                    2 MATCHED · ONE MORE FOR TRIPLE
                  </div>
                  <div className="font-mc-ten text-base uppercase text-[#E2FD52] mt-0.5">
                    SPINNING REEL 3...
                  </div>
                </>
              ) : (
                <>
                  <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#E2FD52]">
                    {turbo ? "FAST SPINNING..." : "SPINNING 3 REELS..."}
                  </div>
                  <div className="font-mc-ten text-base uppercase text-[#F3F4F6] mt-0.5">
                    GOOD LUCK!
                  </div>
                </>
              )
            ) : lastResult ? (
              <>
                <div
                  className="font-mono text-[10px] uppercase tracking-[0.14em]"
                  style={{ color: lastResult.accent }}
                >
                  {lastResult.tier} · {lastResult.odds}% CHANCE ·{" "}
                  {lastResult.matchType === "TRIPLE"
                    ? "3 IN A ROW"
                    : lastResult.matchType === "DOUBLE"
                    ? "2 MATCHED"
                    : "NO MATCH"}
                </div>
                <div className="font-mc-ten text-base uppercase text-[#F3F4F6] mt-1 flex items-center justify-center gap-2.5 flex-wrap">
                  <span>{lastResult.itemTitle}</span>
                  {lastResult.payoutEm > 0 && (
                    <EmeraldAmount
                      amount={lastResult.payoutEm}
                      prefix="+"
                      size="md"
                      className="text-[#6BC349]"
                    />
                  )}
                  {lastResult.matchType !== "MISS" && (
                    <button
                      type="button"
                      onClick={() => {
                        const row = SLOT_LOOT_TABLE.find((r) => r.tier === lastResult.tier);
                        if (row) openTierHoloCard(row);
                      }}
                      className="ore-btn px-2 py-1 text-[10px] font-mojangles uppercase text-[#E2FD52]"
                    >
                      View Card →
                    </button>
                  )}
                </div>
              </>
            ) : (
              <>
                <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#E2FD52]">
                  {canSpin
                    ? `${spinTokens} FREE ${spinTokens === 1 ? "SPIN" : "SPINS"} READY`
                    : "NO SPINS LEFT TODAY"}
                </div>
                <div className="font-mc-ten text-base uppercase text-[#F3F4F6] mt-0.5">
                  {canSpin
                    ? "PULL THE ORANGE LEVER OR PRESS SPACE"
                    : "CLAIM CHECK-IN, MAP PIN, OR SCREENSHOT FOR FREE SPINS"}
                </div>
              </>
            )}
          </div>
        </section>

        {/* Right Rail (2nd in DOM so Free Spin actions appear right after machine on mobile; right col on md+ & xl+) */}
        <aside className="order-2 md:order-3 xl:order-3 md:col-span-1 xl:col-span-3 flex flex-col gap-4">
          <div className="ore-panel p-4 flex flex-col gap-2.5">
            <div className="flex items-center justify-between border-b border-[#26262E] pb-2">
              <span className="micro-label text-[#E2FD52]">EARN FREE SPINS</span>
              <span className="font-mojangles text-xs text-[#E2FD52] tabular-nums">
                {spinTokens} READY
              </span>
            </div>

            <div className="flex flex-col gap-2 text-xs">
              <div className="ore-slot p-2.5 flex items-center justify-between gap-2">
                <div>
                  <div className="font-mono text-[11px] font-semibold text-[#F3F4F6]">
                    Daily Check-In
                  </div>
                  <div className="font-mono text-[10px] text-[#9CA3AF] mt-0.5">
                    +1 to +3 Free Spins
                  </div>
                </div>
                {me?.checkedInToday ? (
                  <span className="px-2 py-0.5 border border-[#26262E] font-mono text-[10px] text-[#9CA3AF] tabular-nums">
                    {me.checkInNextAt ? (
                      <CountdownTimer targetIso={me.checkInNextAt} onExpire={refreshMe} />
                    ) : (
                      "DONE ✓"
                    )}
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={claimingCheckIn || !profile?.inviteVerified}
                    onClick={handleQuickCheckIn}
                    className="ore-btn ore-btn-primary px-2.5 py-1 font-mono text-[10px] font-bold tracking-[0.04em] uppercase"
                  >
                    Claim
                  </button>
                )}
              </div>

              <Link
                href="/map"
                className="ore-slot p-2.5 hover:border-[#6BC349] transition-colors flex items-center justify-between gap-2"
              >
                <div>
                  <div className="font-mono text-[11px] font-semibold text-[#F3F4F6]">
                    Post a Map Pin
                  </div>
                  <div className="font-mono text-[10px] text-[#9CA3AF] mt-0.5">
                    +25 Emeralds &amp; +1 Spin
                  </div>
                </div>
                <span
                  className={`px-2 py-0.5 border font-mono text-[10px] tabular-nums ${
                    me?.canClaimAtlasBonus
                      ? "border-[#6BC349] text-[#6BC349] bg-[#122013]"
                      : "border-[#26262E] text-[#9CA3AF]"
                  }`}
                >
                  {me?.canClaimAtlasBonus ? (
                    "READY"
                  ) : me?.atlasBonusNextAt ? (
                    <CountdownTimer targetIso={me.atlasBonusNextAt} onExpire={refreshMe} />
                  ) : (
                    "DONE ✓"
                  )}
                </span>
              </Link>

              <Link
                href="/archive"
                className="ore-slot p-2.5 hover:border-[#6BC349] transition-colors flex items-center justify-between gap-2"
              >
                <div>
                  <div className="font-mono text-[11px] font-semibold text-[#F3F4F6]">
                    Share a Screenshot
                  </div>
                  <div className="font-mono text-[10px] text-[#9CA3AF] mt-0.5">
                    +25 Emeralds &amp; +1 Spin
                  </div>
                </div>
                <span
                  className={`px-2 py-0.5 border font-mono text-[10px] tabular-nums ${
                    me?.canClaimArchiveBonus
                      ? "border-[#6BC349] text-[#6BC349] bg-[#122013]"
                      : "border-[#26262E] text-[#9CA3AF]"
                  }`}
                >
                  {me?.canClaimArchiveBonus ? (
                    "READY"
                  ) : me?.archiveBonusNextAt ? (
                    <CountdownTimer targetIso={me.archiveBonusNextAt} onExpire={refreshMe} />
                  ) : (
                    "DONE ✓"
                  )}
                </span>
              </Link>
            </div>
          </div>

          <div className="ore-panel p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between border-b border-[#26262E] pb-2">
              <span className="micro-label text-[#F3F4F6]">YOUR STATS</span>
              <span className="font-mono text-[10px] text-[#6BC349]">ALL TIME</span>
            </div>

            <div className="flex flex-col gap-2.5 font-mono text-xs tabular-nums">
              <div className="flex items-center justify-between">
                <span className="text-[#9CA3AF]">SPINS</span>
                <span className="text-[#F3F4F6] font-bold">
                  {(profile?.totalSpins || 0).toLocaleString()}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#9CA3AF]">EMERALDS WON</span>
                <EmeraldAmount
                  amount={profile?.totalWonEm || 0}
                  prefix="+"
                  size="sm"
                  className="text-[#6BC349]"
                />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#9CA3AF]">BIGGEST WIN</span>
                <EmeraldAmount
                  amount={profile?.bestPayoutEm || 0}
                  size="sm"
                  className="text-[#E2FD52]"
                />
              </div>
            </div>

            <div className="pt-2 border-t border-[#26262E] text-[11px] font-mono text-[#9CA3AF]">
              Spend Emeralds in the Marketplace.
            </div>
          </div>
        </aside>

        {/* Left Rail (3rd in DOM for mobile; left half on md..xl; left 3-col rail on xl+) */}
        <aside className="order-3 md:order-2 xl:order-1 md:col-span-1 xl:col-span-3 flex flex-col gap-4">
          <div className="ore-panel p-4 flex flex-col gap-2">
            <div className="flex items-center justify-between border-b border-[#26262E] pb-2">
              <span className="micro-label text-[#F3F4F6]">REWARD TIERS</span>
              <span className="font-mono text-[10px] text-[#6BC349]">TAP TO VIEW</span>
            </div>
            <div className="flex flex-col gap-1.5 font-mono text-[11px] tabular-nums">
              {[...SLOT_LOOT_TABLE].reverse().map((tier) => {
                const isHit = lastResult && lastResult.tier === tier.tier;
                const clickable = tier.matchType !== "MISS";
                return (
                  <button
                    key={tier.id}
                    type="button"
                    disabled={!clickable}
                    onClick={() => openTierHoloCard(tier)}
                    className={`tier-holo-card w-full text-left px-2.5 py-1.5 border flex items-center justify-between gap-2 ${
                      clickable ? "cursor-pointer" : "cursor-default"
                    } ${
                      isHit
                        ? "border-[#E2FD52] bg-[#1E210E]"
                        : "border-[#26262E] bg-[#16161A]"
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {clickable && (
                        <img
                          src={getSprite3d(tier.id, tier.sprite)}
                          alt=""
                          className="w-5 h-5 object-contain shrink-0"
                        />
                      )}
                      <div className="min-w-0">
                        <div className="font-bold leading-tight" style={{ color: tier.accent }}>
                          {tier.matchType === "TRIPLE"
                            ? `3× ${tier.tier}`
                            : tier.matchType === "DOUBLE"
                            ? "2-MATCH"
                            : "NO MATCH"}
                        </div>
                        <div className="text-[10px] text-[#9CA3AF] flex items-center gap-1">
                          {tier.emeralds > 0 ? (
                            <EmeraldAmount amount={tier.emeralds} prefix="+" size="sm" />
                          ) : (
                            <span>Try again next spin</span>
                          )}
                        </div>
                      </div>
                    </div>
                    <span className="text-[10px] font-bold text-[#EDEBE4] shrink-0">
                      {tier.odds}%
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="ore-panel p-4 flex flex-col gap-2">
            <div className="flex items-center justify-between border-b border-[#26262E] pb-2">
              <span className="micro-label text-[#F3F4F6]">RECENT REALM WINS</span>
              <span className="w-2 h-2 bg-[#6BC349] inline-block" />
            </div>
            <div className="ore-scroll -mr-2 pr-3 flex flex-col divide-y divide-[#26262E] max-h-56 overflow-y-auto font-mono text-[11px] tabular-nums">
              {recentSpins
                .filter((s) => s.matchType !== "MISS")
                .slice(0, 10)
                .map((s) => (
                  <div key={s.id} className="py-1.5 flex items-center justify-between gap-2">
                    <span className="text-[#9CA3AF] truncate">
                      <strong className="text-[#F3F4F6]">{s.gamertag}</strong>
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      <EmeraldAmount
                        amount={s.payoutEm}
                        prefix="+"
                        size="sm"
                        className="text-[#6BC349]"
                      />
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
        </aside>
      </div>

      {/* Pokemon TCGP-Inspired 3D Holographic Prize Card Reveal Modal */}
      {selectedHoloCard && (
        <HoloLootCard
          card={selectedHoloCard}
          isModal
          onClose={() => setSelectedHoloCard(null)}
        />
      )}
    </div>
  );
}
