"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight, Sparkles, X } from "lucide-react";

interface ShowcaseSlide {
  id: string;
  badge: string;
  priceTag: string;
  headline: string;
  subline: string;
  imageSrc: string;
  imageAlt: string;
  ctaLabel: string;
  ctaHref: string;
  accentHex: string;
  bgTint: string;
  borderHex: string;
  isPortraitCard?: boolean;
}

const PATREON_FREE_SLIDE: ShowcaseSlide = {
  id: "patreon-1mo-free",
  badge: "FREE ACCOUNTS OK",
  priceTag: "5,000 EM · $5 VALUE",
  headline: "CLAIM 1 MONTH PATREON FREE WITH EMERALDS",
  subline:
    "Open to free accounts! Trade 5,000 EM ($5 value) to unlock 1 full month of Realm Supporter perks.",
  imageSrc: "/assets/market-patreon-1mo.png",
  imageAlt: "1 Month Patreon Realm Supporter Pass",
  ctaLabel: "Claim Pass",
  ctaHref: "/market",
  accentHex: "#E2FD52",
  bgTint: "radial-gradient(circle at 14% 50%, rgba(226,253,82,0.16) 0%, rgba(15,17,12,0.98) 54%)",
  borderHex: "#8C9C26",
};

const STARBUCKS_SLIDE: ShowcaseSlide = {
  id: "starbucks",
  badge: "NEW DROP",
  priceTag: "5,000 EM · TIER I",
  headline: "WIN A $5 STARBUCKS DIGITAL eGIFT CARD",
  subline:
    "Check in daily, pin builds & spin the Loot Reel — redeem instant digital coffee codes via Discord DM.",
  imageSrc: "/assets/market-starbucks-5.png",
  imageAlt: "$5 Starbucks Digital eGift Card",
  ctaLabel: "View Drop",
  ctaHref: "/market",
  accentHex: "#6BC349",
  bgTint: "radial-gradient(circle at 14% 50%, rgba(107,195,73,0.16) 0%, rgba(13,17,14,0.98) 54%)",
  borderHex: "#3C8527",
};

const CARE_PACKAGE_SLIDE: ShowcaseSlide = {
  id: "care-package",
  badge: "STARTER PERK",
  priceTag: "500 EM · 2–3 DAYS",
  headline: "500 EM IN-GAME SURVIVAL CARE PACKAGE",
  subline:
    "Fast first-win reward! Pick a Builder, Explorer, or Farmer Shulker kit delivered straight to your Realm base.",
  imageSrc: "/assets/market-care-package.png",
  imageAlt: "Realm Survival Care Package",
  ctaLabel: "See Kits",
  ctaHref: "/market",
  accentHex: "#E2FD52",
  bgTint: "radial-gradient(circle at 14% 50%, rgba(226,253,82,0.14) 0%, rgba(16,17,12,0.98) 54%)",
  borderHex: "#8C9C26",
};

const COLLECTIBLES_SLIDE: ShowcaseSlide = {
  id: "collectibles",
  badge: "REAL DROPS",
  priceTag: "TIERS I–IV · SHIPPED",
  headline: "UNLOCK OFFICIAL MINECRAFT PLUSHIES & BOX SETS",
  subline:
    "Keep your daily check-in streak alive to unlock Tier II–IV Mojang plushies, handbooks & collector grails.",
  imageSrc: "/assets/market-creeper-plush-9in.png",
  imageAlt: "Official Minecraft Creeper Plush",
  ctaLabel: "Browse Market",
  ctaHref: "/market",
  accentHex: "#E2FD52",
  bgTint: "radial-gradient(circle at 14% 50%, rgba(226,253,82,0.14) 0%, rgba(16,17,12,0.98) 54%)",
  borderHex: "#8C9C26",
  isPortraitCard: true,
};

const WAYMO_SLIDE: ShowcaseSlide = {
  id: "waymo-10",
  badge: "NEW RIDE DROP",
  priceTag: "10,000 EM · + FREE $10 CODE",
  headline: "$10 WAYMO RIDE eGIFT + FREE CREW CODE",
  subline:
    "Redeem a $10 Waymo Gift Card in Tier II — or copy free code DOMUWHUL ($10 off first ride · 10 uses/mo).",
  imageSrc: "/assets/market-waymo-10.png",
  imageAlt: "$10 Waymo Ride Digital eGift Card",
  ctaLabel: "Claim Waymo",
  ctaHref: "/market",
  accentHex: "#38BDF8",
  bgTint: "radial-gradient(circle at 14% 50%, rgba(56,189,248,0.16) 0%, rgba(11,16,22,0.98) 54%)",
  borderHex: "#2578A3",
};

const DEV_BOOK_SLIDE: ShowcaseSlide = {
  id: "dev-book-v1",
  badge: "3D INTERACTIVE",
  priceTag: "VOL. 1 · 6 CHAPTERS",
  headline: "FLIP THROUGH DEV PICTURE BOOK VOL. 1",
  subline:
    "Real 3D page-turning storybook showing our auto-sync World Atlas, Overseer Watchdog, Loot Reel & V2 sneak peek.",
  imageSrc: "/assets/books/vol-01/cover-front.webp",
  imageAlt: "Dev Picture Book Vol. 1 Hardcover",
  ctaLabel: "Open 3D Book",
  ctaHref: "/books",
  accentHex: "#38BDF8",
  bgTint: "radial-gradient(circle at 14% 50%, rgba(56,189,248,0.15) 0%, rgba(11,16,20,0.98) 54%)",
  borderHex: "#2578A3",
  isPortraitCard: true,
};

interface LiveMarketMeta {
  id: string;
  priceEm: number;
  tier: number;
  stock: number;
}

const ROMAN = ["I", "I", "II", "III", "IV"];

function formatTierPrice(meta?: LiveMarketMeta): string {
  if (!meta) return "DIGITAL eGIFT";
  const roman = ROMAN[meta.tier] || "II";
  return `${meta.priceEm.toLocaleString()} EM · TIER ${roman}`;
}

const ROTATE_MS = 5000;

export function ArrivalDropShowcase({
  pathname,
  patreonUrl,
  patreonPrice,
  isSupporter,
  onDismiss,
}: {
  pathname: string | null;
  patreonUrl: string;
  patreonPrice: number;
  isSupporter: boolean;
  onDismiss: () => void;
}) {
  const [liveItems, setLiveItems] = useState<Record<string, LiveMarketMeta>>({});
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  // Sync with live /admin Inventory visibility & prices so hidden drops are never advertised
  useEffect(() => {
    let alive = true;
    fetch("/api/market", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!alive || !data?.ok || !Array.isArray(data.items)) return;
        const map: Record<string, LiveMarketMeta> = {};
        for (const item of data.items) {
          if (item?.id && (item.stock ?? 0) !== 0) {
            map[item.id] = {
              id: item.id,
              priceEm: Number(item.priceEm) || 0,
              tier: Number(item.tier) || 1,
              stock: Number(item.stock) || 0,
            };
          }
        }
        setLiveItems(map);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const slides: ShowcaseSlide[] = [];
  if (liveItems["item-patreon-1mo-free"]) {
    slides.push({
      ...PATREON_FREE_SLIDE,
      priceTag: formatTierPrice(liveItems["item-patreon-1mo-free"]),
    });
  }
  slides.push(STARBUCKS_SLIDE, WAYMO_SLIDE);

  if (liveItems["item-uber-egift"]) {
    slides.push({
      id: "uber-egift",
      badge: "RIDE DROP",
      priceTag: formatTierPrice(liveItems["item-uber-egift"]),
      headline: "UBER DIGITAL eGIFT CARD LIVE IN MARKET",
      subline:
        "Stack Emeralds via daily check-ins & Loot Reel spins — redeem official Uber ride & eats gift codes via Discord DM.",
      imageSrc: "/assets/market-uber-egift.png",
      imageAlt: "Uber Digital eGift Card",
      ctaLabel: "View Drop",
      ctaHref: "/market",
      accentHex: "#EDEBE4",
      bgTint: "radial-gradient(circle at 14% 50%, rgba(237,235,228,0.13) 0%, rgba(14,15,18,0.98) 54%)",
      borderHex: "#525560",
    });
  }
  if (liveItems["item-ubereats-egift"]) {
    slides.push({
      id: "ubereats-egift",
      badge: "FOOD DROP",
      priceTag: formatTierPrice(liveItems["item-ubereats-egift"]),
      headline: "UBER EATS DIGITAL eGIFT CARD LIVE IN MARKET",
      subline:
        "Dinner on the Realm! Redeem Emeralds for official Uber Eats digital codes delivered straight to your Discord DM.",
      imageSrc: "/assets/market-ubereats-egift.png",
      imageAlt: "Uber Eats Digital eGift Card",
      ctaLabel: "View Drop",
      ctaHref: "/market",
      accentHex: "#06C167",
      bgTint: "radial-gradient(circle at 14% 50%, rgba(6,193,103,0.16) 0%, rgba(10,18,14,0.98) 54%)",
      borderHex: "#068A49",
    });
  }
  if (liveItems["item-doordash-egift"]) {
    slides.push({
      id: "doordash-egift",
      badge: "FOOD DROP",
      priceTag: formatTierPrice(liveItems["item-doordash-egift"]),
      headline: "DOORDASH DIGITAL eGIFT CARD LIVE IN MARKET",
      subline:
        "Fuel late-night Minecraft sessions — redeem Emeralds for official DoorDash digital codes via Discord DM.",
      imageSrc: "/assets/market-doordash-egift.png",
      imageAlt: "DoorDash Digital eGift Card",
      ctaLabel: "View Drop",
      ctaHref: "/market",
      accentHex: "#FF4D2E",
      bgTint: "radial-gradient(circle at 14% 50%, rgba(255,48,8,0.16) 0%, rgba(20,10,11,0.98) 54%)",
      borderHex: "#A82410",
    });
  }

  slides.push(
    liveItems["item-realm-care-package"] ? CARE_PACKAGE_SLIDE : COLLECTIBLES_SLIDE,
    DEV_BOOK_SLIDE
  );

  useEffect(() => {
    if (paused) return;
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % slides.length);
    }, ROTATE_MS);
    return () => clearInterval(timer);
  }, [paused, slides.length]);

  const slide = slides[activeIndex % slides.length];
  const primaryHref =
    pathname?.startsWith("/market") && slide.ctaHref === "/market"
      ? "/play"
      : pathname?.startsWith("/books") && slide.ctaHref === "/books"
        ? "/market"
        : slide.ctaHref;
  const primaryLabel =
    pathname?.startsWith("/market") && slide.ctaHref === "/market"
      ? "Spin Loot Reel"
      : pathname?.startsWith("/books") && slide.ctaHref === "/books"
        ? "Browse Market"
        : slide.ctaLabel;

  return (
    <div
      className="relative border-b-2 overflow-hidden transition-colors duration-500"
      style={{
        background: slide.bgTint,
        borderBottomColor: slide.borderHex,
      }}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <style>{`
        @keyframes chibiCardSpinIn {
          0% {
            opacity: 0;
            transform: perspective(700px) rotateY(-108deg) scale(0.84) translateY(4px);
          }
          58% {
            opacity: 1;
            transform: perspective(700px) rotateY(14deg) scale(1.04) translateY(-1px);
          }
          100% {
            opacity: 1;
            transform: perspective(700px) rotateY(0deg) scale(1) translateY(0);
          }
        }
        @keyframes chibiCardFloat {
          0%, 100% {
            transform: perspective(700px) rotateY(-9deg) rotateX(4deg) translateY(0px);
          }
          50% {
            transform: perspective(700px) rotateY(9deg) rotateX(-3deg) translateY(-3px);
          }
        }
        @keyframes chibiTextSlideIn {
          0% {
            opacity: 0;
            transform: translateY(7px);
          }
          100% {
            opacity: 1;
            transform: translateY(0);
          }
        }
        @keyframes chibiSheenSweep {
          0% { transform: translateX(-140%) skewX(-22deg); }
          100% { transform: translateX(220%) skewX(-22deg); }
        }
        @keyframes chibiProgressFill {
          0% { width: 0%; }
          100% { width: 100%; }
        }
        .chibi-spin-stage {
          animation: chibiCardSpinIn 640ms cubic-bezier(0.22, 1, 0.36, 1) forwards;
          transform-style: preserve-3d;
        }
        .chibi-float-card {
          animation: chibiCardFloat 3.6s ease-in-out 650ms infinite;
          transform-style: preserve-3d;
        }
        .chibi-text-enter {
          animation: chibiTextSlideIn 380ms cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
        .chibi-sheen-bar {
          animation: chibiSheenSweep 1.35s ease-out 240ms forwards;
        }
        .chibi-timer-bar {
          animation: chibiProgressFill ${ROTATE_MS}ms linear forwards;
        }
      `}</style>

      {/* Faint Pixel Grid Texture Behind Banner */}
      <div
        className="pointer-events-none absolute inset-0 opacity-40"
        style={{
          backgroundImage:
            "linear-gradient(rgba(255,255,255,0.035) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.035) 1px, transparent 1px)",
          backgroundSize: "20px 20px",
        }}
      />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-col md:flex-row md:items-center justify-between gap-3.5">
        {/* Left: 3D Spinning Collectible Card Pedestal + Animated Copy */}
        <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
          {/* 3D Spinning Drop Card Frame */}
          <Link
            href={primaryHref}
            className="relative shrink-0 w-[68px] h-[68px] sm:w-[78px] sm:h-[78px] flex items-center justify-center bg-[#09090B] border-2 p-1 group"
            style={{ borderColor: slide.accentHex }}
            title={slide.headline}
          >
            {/* Corner Voxel Registration Ticks */}
            <span
              className="pointer-events-none absolute -top-[2px] -left-[2px] w-2 h-2 border-t-2 border-l-2"
              style={{ borderColor: "#EDEBE4" }}
            />
            <span
              className="pointer-events-none absolute -bottom-[2px] -right-[2px] w-2 h-2 border-b-2 border-r-2"
              style={{ borderColor: "#EDEBE4" }}
            />

            <div key={`card-${slide.id}`} className="chibi-spin-stage w-full h-full relative overflow-hidden">
              <div className="chibi-float-card w-full h-full relative">
                <img
                  src={slide.imageSrc}
                  alt={slide.imageAlt}
                  className={`w-full h-full block ${
                    slide.isPortraitCard ? "object-contain bg-[#09090B]" : "object-cover"
                  }`}
                />
                {/* Metallic Holographic Sheen Sweep */}
                <div
                  className="chibi-sheen-bar pointer-events-none absolute inset-y-0 w-1/2"
                  style={{
                    background:
                      "linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.28) 50%, transparent 100%)",
                  }}
                />
              </div>
            </div>
          </Link>

          {/* Animated Copy Stack */}
          <div key={`copy-${slide.id}`} className="chibi-text-enter min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span
                className="px-1.5 py-0.5 font-mojangles text-[10px] font-bold uppercase tracking-wider text-[#09090A] inline-flex items-center gap-1"
                style={{ backgroundColor: slide.accentHex }}
              >
                <Sparkles className="w-2.5 h-2.5" />
                {slide.badge}
              </span>
              <span
                className="font-mojangles text-[10px] uppercase tracking-wider px-1.5 py-0.5 bg-[#0A0B0D] border"
                style={{ borderColor: slide.borderHex, color: slide.accentHex }}
              >
                {slide.priceTag}
              </span>
              <span className="hidden lg:inline text-[10px] font-mono text-[#9CA3AF]">
                · Patreon Supporters (${patreonPrice}/mo) fund the Realm &amp; unlock Marketplace drops
              </span>
            </div>

            <div className="font-mc-ten text-base sm:text-lg uppercase text-[#EDEBE4] tracking-wide leading-tight truncate">
              {slide.headline}
            </div>
            <p className="text-[11px] sm:text-xs font-mono text-[#9CA3AF] mt-0.5 leading-snug line-clamp-1">
              {slide.subline}
            </p>
          </div>
        </div>

        {/* Right: Primary CTA + Patreon Supporter CTA + Slide Controls + Dismiss */}
        <div className="flex flex-wrap sm:flex-nowrap items-center justify-between md:justify-end gap-2 shrink-0">
          <div className="flex items-center gap-2">
            <Link
              href={primaryHref}
              className="px-3 py-1.5 font-mojangles text-[11px] font-bold uppercase tracking-wider text-[#09090A] inline-flex items-center gap-1 border-2 border-[#09090A] hover:brightness-110 active:translate-y-[1px] transition-all whitespace-nowrap"
              style={{ backgroundColor: slide.accentHex }}
            >
              <span>{primaryLabel}</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </Link>

            {!isSupporter ? (
              <a
                href={patreonUrl}
                target="_blank"
                rel="noreferrer"
                className="px-3 py-1.5 bg-[#1B1D10] border border-[#E2FD52]/80 text-[#E2FD52] hover:bg-[#262914] font-mojangles text-[11px] uppercase tracking-wider active:translate-y-[1px] transition-colors whitespace-nowrap"
              >
                Patreon (${patreonPrice}/mo)
              </a>
            ) : !pathname?.startsWith("/books") && primaryHref !== "/books" ? (
              <Link
                href="/books"
                className="px-3 py-1.5 bg-[#111820] border border-[#38BDF8]/75 text-[#38BDF8] hover:bg-[#172330] font-mojangles text-[11px] uppercase tracking-wider active:translate-y-[1px] transition-colors whitespace-nowrap inline-flex items-center gap-1.5"
              >
                <img
                  src="/assets/mc-icons/book_portfolio.png"
                  alt=""
                  className="w-3.5 h-3.5 object-contain"
                  style={{ imageRendering: "pixelated" }}
                />
                <span>Vol. 1 Book</span>
              </Link>
            ) : null}
          </div>

          <div className="flex items-center gap-2 ml-1">
            {/* Tactile Stepped Slide Selector Pills */}
            <div className="flex items-center gap-1" role="tablist" aria-label="Featured drop slides">
              {slides.map((s, idx) => {
                const isAct = idx === activeIndex;
                return (
                  <button
                    key={s.id}
                    type="button"
                    role="tab"
                    aria-selected={isAct}
                    aria-label={`Show ${s.headline}`}
                    onClick={() => setActiveIndex(idx)}
                    className="relative h-2 overflow-hidden border border-[#2E3038] bg-[#141519] cursor-pointer transition-all"
                    style={{ width: isAct ? "28px" : "10px" }}
                  >
                    {isAct && (
                      <span
                        key={`timer-${activeIndex}-${paused ? "p" : "r"}`}
                        className={paused ? "block h-full w-full" : "chibi-timer-bar block h-full"}
                        style={{ backgroundColor: s.accentHex }}
                      />
                    )}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={onDismiss}
              aria-label="Dismiss featured drop showcase"
              className="p-1 text-[#9CA3AF] hover:text-[#F3F4F6] border border-transparent hover:border-[#2E3038] transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
