"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Check, ChevronLeft, ChevronRight, Expand, ExternalLink, Heart, Lock, Package, X } from "lucide-react";
import { useRealm } from "@/components/RealmProvider";
import { EmeraldAmount } from "@/components/CurrencyDisplay";
import { WaymoCrewPerkCard } from "@/components/WaymoCrewPerkCard";
import { VoxelSegmentBar, VoxelSwoosh } from "@/components/VoxelMotifs";
import {
  MARKETPLACE_TIERS,
  getMarketplaceTier,
  getNextTierDef,
  getUnlockedTier,
  isFreeAccountEligibleDrop,
  type MarketTierNumber,
} from "@/lib/marketplace-tiers";
import type {
  DeliveryMethod,
  MarketItemDto,
  MarketOrderDto,
} from "@/lib/data-store";

export default function MarketplacePage() {
  const { me, refreshMe, notify } = useRealm();
  const [tab, setTab] = useState<"store" | "orders">("store");
  const [tierFilter, setTierFilter] = useState<"ALL" | MarketTierNumber>("ALL");
  const [hoveredTier, setHoveredTier] = useState<MarketTierNumber | null>(null);
  const [items, setItems] = useState<MarketItemDto[]>([]);
  const [orders, setOrders] = useState<MarketOrderDto[]>([]);
  const [checkoutItem, setCheckoutItem] = useState<MarketItemDto | null>(null);
  const [cardPhotoIdx, setCardPhotoIdx] = useState<Record<string, number>>({});
  const [lightbox, setLightbox] = useState<{ item: MarketItemDto; index: number } | null>(null);

  const [variant, setVariant] = useState("");
  const [discordHandle, setDiscordHandle] = useState("");
  const [deliveryMethod, setDeliveryMethod] = useState<DeliveryMethod>("SHIP");
  const [deliveryNotes, setDeliveryNotes] = useState("");
  const [redeeming, setRedeeming] = useState(false);

  const profile = me?.profile || null;
  const supporterConfig = me?.supporterConfig || null;
  const supporterBlocked = Boolean(
    supporterConfig?.requireForMarket && !profile?.isSupporter
  );
  const streakDays = profile?.streakDays || 0;
  const unlockedTier = getUnlockedTier(streakDays);
  const nextTier = getNextTierDef(streakDays);

  const loadData = useCallback(async () => {
    const [mRes, oRes] = await Promise.all([
      fetch("/api/market", { cache: "no-store" }),
      fetch("/api/orders", { cache: "no-store" }),
    ]);
    const mData = await mRes.json().catch(() => ({}));
    if (mData.ok && Array.isArray(mData.items)) setItems(mData.items);
    if (oRes.ok) {
      const oData = await oRes.json().catch(() => ({}));
      if (oData.ok && Array.isArray(oData.orders)) setOrders(oData.orders);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const visibleItems = useMemo(
    () => (tierFilter === "ALL" ? items : items.filter((i) => i.tier === tierFilter)),
    [items, tierFilter]
  );

  function getItemPhotos(item: MarketItemDto): string[] {
    if (Array.isArray(item.galleryImages) && item.galleryImages.length > 0) {
      return item.galleryImages;
    }
    return [item.imageUrl];
  }

  function stepCardPhoto(itemId: string, total: number, delta: number) {
    setCardPhotoIdx((prev) => {
      const cur = prev[itemId] ?? 0;
      return { ...prev, [itemId]: (cur + delta + total) % total };
    });
  }

  function openCheckout(item: MarketItemDto) {
    setCheckoutItem(item);
    setVariant(item.variants[0] || "");
    setDiscordHandle(profile?.discordUsername || "");
    setDeliveryMethod(item.itemType === "DIGITAL" ? "DIGITAL" : "SHIP");
    setDeliveryNotes("");
  }

  async function handleRedeem(e: React.FormEvent) {
    e.preventDefault();
    if (!checkoutItem) return;
    setRedeeming(true);
    try {
      const res = await fetch("/api/market/redeem", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itemId: checkoutItem.id,
          variant,
          discordHandle,
          deliveryMethod,
          deliveryNotes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || "Redemption failed.", "error");
        return;
      }
      setCheckoutItem(null);
      await refreshMe();
      await loadData();
      setTab("orders");
      notify(`Order #${data.order.id} placed! Operators have been queued for fulfillment.`, "emerald");
    } finally {
      setRedeeming(false);
    }
  }

  const balance = profile?.emeraldBalance || 0;

  return (
    <div className="flex flex-col gap-5">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 pb-1">
        <div>
          <h1 className="font-mc-ten text-2xl sm:text-3xl uppercase text-[#F3F4F6] leading-none">
            REALM MARKETPLACE
          </h1>
          <VoxelSwoosh color="#38BDF8" highlight="#7DD3FC" width={225} className="mt-1.5" />
          <p className="text-xs text-[#9CA3AF] mt-1.5">
            Check in daily to unlock Tiers I–IV · 1,000 EM = $1 value.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="vx-slot px-3.5 py-2">
            <div className="micro-label text-[10px]">Your Balance</div>
            <EmeraldAmount amount={balance} size="md" className="text-[#6BC349] text-base font-bold" />
          </div>
          {profile?.role === "OPERATOR" && (
            <Link href="/admin" className="ore-btn ore-btn-volt px-3.5 py-2 font-mono text-xs font-bold tracking-[0.04em] uppercase">
              Manage Stock →
            </Link>
          )}
        </div>
      </div>

      {/* Patreon Supporter Membership Banner */}
      {supporterConfig && (
        <section className="vx-chassis p-4 flex flex-wrap items-center justify-between gap-3 hover:border-[#E2FD52]/70 transition-colors">
          <div className="flex items-center gap-3 min-w-0">
            <div className="vx-slot p-2 shrink-0">
              <Heart
                className={`w-4 h-4 ${
                  profile?.isSupporter ? "text-[#6BC349]" : "text-[#E2FD52]"
                }`}
              />
            </div>
            <div className="min-w-0">
              {profile?.isSupporter ? (
                <>
                  <div className="font-mojangles text-xs text-[#6BC349] uppercase">
                    REALM SUPPORTER ACTIVE ✓ · PRIZE REDEMPTIONS UNLOCKED
                  </div>
                  <div className="font-mono text-[11px] text-[#9CA3AF] mt-0.5 tabular-nums">
                    Community Realm &amp; Prize Fund: ${supporterConfig.fundedUsd} / ${supporterConfig.goalUsd} ({supporterConfig.activePaidCount} backing on Patreon)
                  </div>
                </>
              ) : (
                <>
                  <div className="font-mojangles text-xs text-[#E2FD52] uppercase">
                    {supporterConfig.requireForMarket
                      ? `PATREON REALM SUPPORTER ($${supporterConfig.tierPriceUsd}/MO) UNLOCKS PRIZE REDEMPTIONS`
                      : `SUPPORT THE REALM & MONTHLY PRIZE POOL ($${supporterConfig.tierPriceUsd}/MO)`}
                  </div>
                  <div className="text-xs text-[#9CA3AF] mt-0.5">
                    Atlas, Archive &amp; Loot Reel stay 100% free — join on Patreon{" "}
                    <strong className="text-[#E2FD52]">or claim 1 month FREE with 5,000 Emeralds</strong>{" "}
                    right below (open to free accounts!).
                  </div>
                </>
              )}
            </div>
          </div>

          {!profile?.isSupporter && (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {items.some((i) => i.id === "item-patreon-1mo-free" && i.stock !== 0) && (
                <button
                  type="button"
                  onClick={() => {
                    const promo = items.find((i) => i.id === "item-patreon-1mo-free");
                    setTab("store");
                    setTierFilter(1);
                    if (!profile?.inviteVerified) {
                      notify("Sign in with Discord & enter the Realm Invite Code to claim your 1-Month Pass.", "volt");
                    } else if (promo && balance >= promo.priceEm) {
                      openCheckout(promo);
                    } else if (promo) {
                      notify(`Earn ${(promo.priceEm - balance).toLocaleString()} more Emeralds to claim the 1-Month Patreon Pass.`, "volt");
                    }
                  }}
                  className="ore-btn ore-btn-primary px-3.5 py-2 font-mono text-xs font-bold tracking-[0.04em] uppercase cursor-pointer"
                >
                  Claim 1 Mo Free (5,000 EM)
                </button>
              )}
              {supporterConfig.patreonUrl && (
                <a
                  href={supporterConfig.patreonUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ore-btn ore-btn-volt px-4 py-2 font-mono text-xs font-bold tracking-[0.04em] uppercase shrink-0"
                >
                  <span>Join on Patreon (${supporterConfig.tierPriceUsd}/mo)</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          )}
        </section>
      )}

      {/* V2 Armored 4-Tier Unlock Progress Ladder (Preserves Fixed Selected + Hover Highlight!) */}
      <section className="vx-chassis flex flex-col">
        <div className="vx-armor-bar-stone px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="micro-label text-[#9CA3AF]">YOUR TIER RANK:</span>
            <span
              className="vx-keycap !text-[10px] !py-0.5 !pb-1"
              style={{
                backgroundColor: unlockedTier.accent,
                color: "#09090A",
              }}
            >
              TIER {unlockedTier.roman} · {unlockedTier.name}
            </span>
          </div>
          <span className="font-mojangles text-[11px] text-[#9CA3AF] tabular-nums">
            {nextTier
              ? `${streakDays} / ${nextTier.minCheckIns}-DAY STREAK TO UNLOCK TIER ${nextTier.roman} (${nextTier.name.toUpperCase()})`
              : `${streakDays}-DAY STREAK · ALL 4 TIERS UNLOCKED`}
          </span>
        </div>

        <div className="p-3.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {MARKETPLACE_TIERS.map((t) => {
            const isUnlocked = streakDays >= t.minCheckIns;
            const isSelected = tierFilter === t.tier;
            const isHovered = hoveredTier === t.tier;
            const itemCount = items.filter((i) => i.tier === t.tier).length;
            const pct =
              t.minCheckIns === 0
                ? 100
                : Math.min(100, Math.round((streakDays / t.minCheckIns) * 100));
            const segTone =
              t.tier === 1 ? "emerald" : t.tier === 2 ? "cyan" : t.tier === 3 ? "volt" : "orange";

            return (
              <button
                key={t.tier}
                type="button"
                aria-pressed={isSelected}
                onClick={() => setTierFilter(isSelected ? "ALL" : t.tier)}
                onMouseEnter={() => setHoveredTier(t.tier)}
                onMouseLeave={() => setHoveredTier((prev) => (prev === t.tier ? null : prev))}
                onFocus={() => setHoveredTier(t.tier)}
                onBlur={() => setHoveredTier((prev) => (prev === t.tier ? null : prev))}
                className="p-3.5 border text-left transition-colors duration-150 cursor-pointer flex flex-col justify-between gap-2 active:translate-y-[1px] outline-none"
                style={{
                  borderColor: isSelected
                    ? t.border
                    : isHovered
                    ? `${t.border}CC`
                    : "#26262E",
                  backgroundColor: isSelected
                    ? t.bg
                    : isHovered
                    ? "#1A1A20"
                    : "#141418",
                  outline: isSelected ? `1px solid ${t.border}` : "none",
                  outlineOffset: "-1px",
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="font-mono text-xs font-bold uppercase transition-colors"
                    style={{ color: isSelected || isHovered ? t.accent : "#F3F4F6" }}
                  >
                    TIER {t.roman} · {t.name}
                  </span>
                  {isUnlocked ? (
                    <span
                      className="inline-flex items-center gap-1 font-mojangles text-[10px] uppercase"
                      style={{ color: t.accent }}
                    >
                      <Check className="w-3 h-3" />
                      OPEN
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 font-mojangles text-[10px] text-[#9CA3AF] tabular-nums">
                      <Lock className="w-3 h-3" />
                      {t.minCheckIns}d Streak
                    </span>
                  )}
                </div>

                <div className="text-[11px] text-[#9CA3AF] leading-snug">{t.summary}</div>

                <div className="flex flex-col gap-1.5 pt-1">
                  <VoxelSegmentBar percent={pct} segments={10} tone={segTone} height={8} />
                  <div className="flex items-center justify-between font-mono text-[10px] text-[#6B7280] tabular-nums">
                    <span>
                      {t.minCheckIns === 0
                        ? "Day 1 Access"
                        : `${Math.min(streakDays, t.minCheckIns)}/${t.minCheckIns}d Streak`}
                    </span>
                    <span style={isSelected ? { color: t.accent } : undefined}>
                      {isSelected ? "SELECTED · " : ""}
                      {itemCount} {itemCount === 1 ? "drop" : "drops"}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Free Real-World Crew Perks (0 EM · All Members) */}
      <WaymoCrewPerkCard />

      {/* Mode Tabs + Tier Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setTab("store")}
            className={`px-3.5 py-1.5 text-xs font-mono uppercase border cursor-pointer ${
              tab === "store"
                ? "bg-[#152014] border-[#6BC349] text-[#F3F4F6]"
                : "bg-[#121214] border-[#26262E] text-[#9CA3AF]"
            }`}
          >
            Storefront ({items.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("orders")}
            className={`px-3.5 py-1.5 text-xs font-mono uppercase border cursor-pointer ${
              tab === "orders"
                ? "bg-[#152014] border-[#6BC349] text-[#F3F4F6]"
                : "bg-[#121214] border-[#26262E] text-[#9CA3AF]"
            }`}
          >
            My Orders ({orders.length})
          </button>
        </div>

        {tab === "store" && (
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setTierFilter("ALL")}
              className={`px-2.5 py-1 text-[11px] font-mono uppercase border cursor-pointer ${
                tierFilter === "ALL"
                  ? "bg-[#18181C] border-white/30 text-[#F3F4F6]"
                  : "bg-[#121214] border-[#26262E] text-[#9CA3AF]"
              }`}
            >
              ALL TIERS
            </button>
            {MARKETPLACE_TIERS.map((t) => {
              const active = tierFilter === t.tier;
              const hovered = hoveredTier === t.tier;
              return (
                <button
                  key={t.tier}
                  type="button"
                  onClick={() => setTierFilter(t.tier)}
                  onMouseEnter={() => setHoveredTier(t.tier)}
                  onMouseLeave={() => setHoveredTier((prev) => (prev === t.tier ? null : prev))}
                  className="px-2.5 py-1 text-[11px] font-mono uppercase border cursor-pointer transition-colors duration-150"
                  style={
                    active
                      ? { borderColor: t.border, color: t.accent, backgroundColor: t.bg }
                      : hovered
                      ? { borderColor: `${t.border}B3`, color: t.accent, backgroundColor: "#1A1A20" }
                      : { borderColor: "#26262E", color: "#9CA3AF", backgroundColor: "#121214" }
                  }
                >
                  TIER {t.roman}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Storefront Grid */}
      {tab === "store" ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {visibleItems.map((item) => {
            const tierDef = getMarketplaceTier(item.tier);
            const tierLocked = streakDays < tierDef.minCheckIns;
            const daysRemaining = Math.max(0, tierDef.minCheckIns - streakDays);
            const freeEligible = isFreeAccountEligibleDrop(item.id);
            const itemSupporterBlocked = supporterBlocked && !freeEligible;
            const soldOut = item.stock === 0;
            const canAfford = balance >= item.priceEm;
            const photos = getItemPhotos(item);
            const activeIdx = Math.min(cardPhotoIdx[item.id] ?? 0, photos.length - 1);
            const activeUrl = photos[activeIdx] || item.imageUrl;
            const isSprite =
              activeUrl.startsWith("/assets/") &&
              !activeUrl.includes("/archive/") &&
              !activeUrl.includes("market-") &&
              (activeUrl.endsWith(".svg") || activeUrl.endsWith(".png"));

            return (
              <div
                key={item.id}
                className={`vx-chassis flex flex-col justify-between overflow-hidden ${
                  tierLocked ? "opacity-90" : ""
                }`}
              >
                <div>
                  <div className="relative aspect-[16/10] bg-[#0B0B0D] border-b border-[#26262E] flex items-center justify-center overflow-hidden group">
                    {isSprite ? (
                      <div className="ore-slot p-5 flex items-center justify-center">
                        <img
                          src={activeUrl}
                          alt={item.title}
                          className="w-16 h-16 object-contain pixel-art"
                        />
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setLightbox({ item, index: activeIdx })}
                        className="w-full h-full p-2 flex items-center justify-center cursor-zoom-in focus:outline-none"
                        title="Click to inspect full-size photos"
                      >
                        <img
                          src={activeUrl}
                          alt={`${item.title} — photo ${activeIdx + 1}`}
                          className="max-w-full max-h-full object-contain transition-transform duration-200 group-hover:scale-[1.03]"
                        />
                      </button>
                    )}
                    <span
                      className="absolute top-2 left-2 px-2 py-0.5 border font-mono text-[10px] font-bold uppercase pointer-events-none"
                      style={{
                        borderColor: tierDef.border,
                        color: tierDef.accent,
                        backgroundColor: tierDef.bg,
                      }}
                    >
                      TIER {tierDef.roman} · {tierDef.name}
                    </span>
                    <span
                      className={`absolute top-2 right-2 px-2 py-0.5 border font-mojangles text-[10px] uppercase tabular-nums pointer-events-none ${
                        soldOut
                          ? "bg-[#22100B] border-[#DF4601] text-[#DF4601]"
                          : "bg-[#0D1A0E]/90 border-[#6BC349]/70 text-[#6BC349]"
                      }`}
                    >
                      {soldOut ? "SOLD OUT" : item.stock < 0 ? "IN STOCK" : `${item.stock} LEFT`}
                    </span>
                    {freeEligible && (
                      <span className="absolute bottom-2 left-2 px-2 py-0.5 bg-[#E2FD52] border border-[#09090A] font-mojangles text-[10px] font-bold uppercase text-[#09090A] tracking-wider pointer-events-none">
                        OPEN TO FREE ACCOUNTS
                      </span>
                    )}

                    {photos.length > 1 && (
                      <>
                        <button
                          type="button"
                          aria-label="Previous photo"
                          onClick={(e) => {
                            e.stopPropagation();
                            stepCardPhoto(item.id, photos.length, -1);
                          }}
                          className="absolute left-2 top-1/2 -translate-y-1/2 p-1.5 bg-[#0A0A0C]/85 border border-white/15 text-[#F3F4F6] hover:border-[#6BC349] hover:text-[#6BC349] transition-colors cursor-pointer"
                        >
                          <ChevronLeft className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label="Next photo"
                          onClick={(e) => {
                            e.stopPropagation();
                            stepCardPhoto(item.id, photos.length, 1);
                          }}
                          className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 bg-[#0A0A0C]/85 border border-white/15 text-[#F3F4F6] hover:border-[#6BC349] hover:text-[#6BC349] transition-colors cursor-pointer"
                        >
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                        <span className="absolute bottom-2 right-2 px-1.5 py-0.5 bg-[#0A0A0C]/85 border border-white/15 font-mono text-[10px] text-[#F3F4F6] tabular-nums pointer-events-none">
                          {activeIdx + 1} / {photos.length}
                        </span>
                      </>
                    )}
                  </div>

                  {photos.length > 1 && (
                    <div className="px-2.5 py-2 bg-[#0E0E12] border-b border-[#26262E] flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                        {photos.map((url, idx) => (
                          <button
                            key={url}
                            type="button"
                            onClick={() =>
                              setCardPhotoIdx((prev) => ({ ...prev, [item.id]: idx }))
                            }
                            aria-label={`View photo ${idx + 1}`}
                            className={`${
                              photos.length > 5 ? "w-8 h-6" : "w-11 h-8"
                            } shrink-0 overflow-hidden border transition-colors cursor-pointer bg-[#0A0A0C] ${
                              idx === activeIdx
                                ? "border-[#6BC349]"
                                : "border-[#26262E] opacity-65 hover:opacity-100 hover:border-white/25"
                            }`}
                          >
                            <img
                              src={url}
                              alt={`${item.title} thumbnail ${idx + 1}`}
                              className="w-full h-full object-cover"
                            />
                          </button>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() => setLightbox({ item, index: activeIdx })}
                        className="px-2 py-1 border border-[#26262E] bg-[#141418] text-[10px] font-mono uppercase text-[#9CA3AF] hover:text-[#F3F4F6] hover:border-white/25 flex items-center gap-1 shrink-0 cursor-pointer"
                      >
                        <Expand className="w-3 h-3" />
                        <span>Zoom</span>
                      </button>
                    </div>
                  )}

                  <div className="p-4">
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="font-mc-ten text-lg uppercase text-[#F3F4F6] leading-snug">
                        {item.title}
                      </h2>
                      <span className="vx-keycap shrink-0">
                        <EmeraldAmount
                          amount={item.priceEm}
                          size="sm"
                          className="text-[#09090A]"
                        />
                      </span>
                    </div>
                    <p className="text-xs text-[#9CA3AF] mt-2 leading-relaxed line-clamp-3 whitespace-pre-line">
                      {item.description}
                    </p>
                    {(item.description.length > 150 || photos.length > 1) && (
                      <button
                        type="button"
                        onClick={() => setLightbox({ item, index: activeIdx })}
                        className="mt-1.5 font-mono text-[10px] uppercase text-[#6BC349] hover:text-[#E2FD52] transition-colors cursor-pointer"
                      >
                        Full specs &amp; {photos.length > 1 ? `${photos.length} photos` : "details"} →
                      </button>
                    )}
                    {item.variants.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-1">
                        {item.variants.map((v) => (
                          <span
                            key={v}
                            className="px-2 py-0.5 bg-[#16161A] border border-[#26262E] font-mono text-[10px] text-[#9CA3AF]"
                          >
                            {v}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="px-4 py-3 border-t border-[#26262E] flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] text-[#9CA3AF] tabular-nums flex items-center gap-1.5">
                    {itemSupporterBlocked ? (
                      <>
                        <Heart className="w-3.5 h-3.5 text-[#E2FD52] shrink-0" />
                        <span>Patreon Supporter (${supporterConfig?.tierPriceUsd || 5}/mo)</span>
                      </>
                    ) : tierLocked ? (
                      <>
                        <Lock className="w-3.5 h-3.5 text-[#DF4601] shrink-0" />
                        <span>
                          Need {daysRemaining} more streak {daysRemaining === 1 ? "day" : "days"}
                        </span>
                      </>
                    ) : soldOut ? (
                      "Out of stock"
                    ) : canAfford ? (
                      freeEligible ? (
                        <span className="text-[#E2FD52]">Free accounts eligible · Ready!</span>
                      ) : (
                        "Ready to redeem"
                      )
                    ) : (
                      `Need ${(item.priceEm - balance).toLocaleString()} more`
                    )}
                  </span>
                  <button
                    type="button"
                    disabled={
                      itemSupporterBlocked ||
                      tierLocked ||
                      soldOut ||
                      !canAfford ||
                      !profile?.inviteVerified
                    }
                    onClick={() => openCheckout(item)}
                    className="ore-btn ore-btn-primary px-3.5 py-1.5 font-mono text-xs font-bold tracking-[0.04em] uppercase shrink-0"
                  >
                    {itemSupporterBlocked
                      ? "Supporters"
                      : tierLocked
                      ? `Tier ${tierDef.roman} Locked`
                      : soldOut
                      ? "Sold Out"
                      : "Redeem"}
                  </button>
                </div>
              </div>
            );
          })}
          {visibleItems.length === 0 && (
            <div className="md:col-span-2 lg:col-span-3 ore-panel p-8 text-center text-xs font-mono text-[#9CA3AF]">
              No active drops in this tier yet. Check back soon!
            </div>
          )}
        </div>
      ) : (
        /* My Orders Tab */
        <div className="flex flex-col gap-3">
          {orders.map((ord) => {
            const tierDef = getMarketplaceTier(ord.tier);
            return (
              <div
                key={ord.id}
                className="ore-panel p-4 flex flex-wrap items-center justify-between gap-4"
              >
                <div className="flex items-start gap-3">
                  <div className="ore-slot p-2.5 shrink-0">
                    <Package className="w-5 h-5 text-[#6BC349]" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className="px-1.5 py-0.5 border font-mono text-[10px] uppercase"
                        style={{
                          borderColor: tierDef.border,
                          color: tierDef.accent,
                          backgroundColor: tierDef.bg,
                        }}
                      >
                        TIER {tierDef.roman}
                      </span>
                      <span
                        className={`px-2 py-0.5 border font-mono text-[10px] uppercase ${
                          ord.status === "COMPLETED"
                            ? "border-[#6BC349] text-[#6BC349] bg-[#122013]"
                            : ord.status === "FULFILLED"
                            ? "border-[#38BDF8] text-[#38BDF8] bg-[#10202C]"
                            : ord.status === "REFUNDED"
                            ? "border-[#DF4601] text-[#DF4601] bg-[#22100B]"
                            : "border-[#E2FD52] text-[#E2FD52] bg-[#1E2110]"
                        }`}
                      >
                        {ord.status}
                      </span>
                      <span className="font-mono text-[11px] text-[#9CA3AF]">#{ord.id}</span>
                    </div>
                    <h3 className="font-mc-ten text-base uppercase text-[#F3F4F6] mt-1">
                      {ord.itemTitle} {ord.variant ? `(${ord.variant})` : ""}
                    </h3>
                    <div className="font-mono text-[11px] text-[#9CA3AF] mt-1">
                      {ord.deliveryMethod} · Discord: {ord.discordHandle}
                    </div>
                    {ord.trackingNote && (
                      <div className="font-mono text-xs text-[#6BC349] mt-1.5">
                        Operator Note: {ord.trackingNote}
                      </div>
                    )}
                  </div>
                </div>
                <EmeraldAmount
                  amount={ord.priceEm}
                  size="md"
                  className="text-[#6BC349] font-bold"
                />
              </div>
            );
          })}
          {orders.length === 0 && (
            <div className="ore-panel p-8 text-center text-xs font-mono text-[#9CA3AF]">
              You haven&apos;t redeemed any Marketplace drops yet.
            </div>
          )}
        </div>
      )}

      {/* Full-Size Product Photo Lightbox */}
      {lightbox && (() => {
        const photos = getItemPhotos(lightbox.item);
        const safeIdx = Math.min(lightbox.index, photos.length - 1);
        const tierDef = getMarketplaceTier(lightbox.item.tier);
        return (
          <div
            onClick={() => setLightbox(null)}
            className="fixed inset-0 z-50 bg-[#0A0A0C]/90 flex items-center justify-center p-4 overflow-y-auto"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="ore-panel max-w-3xl w-full overflow-hidden my-auto"
            >
              <div className="flex items-center justify-between px-4 py-3 border-b border-[#26262E]">
                <div className="flex items-center gap-2 flex-wrap">
                  <span
                    className="px-2 py-0.5 border font-mono text-[10px] font-bold uppercase"
                    style={{
                      borderColor: tierDef.border,
                      color: tierDef.accent,
                      backgroundColor: tierDef.bg,
                    }}
                  >
                    TIER {tierDef.roman} · {tierDef.name}
                  </span>
                  <span className="font-mono text-xs text-[#9CA3AF] tabular-nums">
                    PHOTO {safeIdx + 1} OF {photos.length}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setLightbox(null)}
                  className="p-1 text-[#9CA3AF] hover:text-[#F3F4F6] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="relative bg-[#070709] border-b border-[#26262E] h-[55vh] flex items-center justify-center overflow-hidden p-3">
                <img
                  src={photos[safeIdx]}
                  alt={`${lightbox.item.title} — photo ${safeIdx + 1}`}
                  className="max-h-full max-w-full object-contain"
                />
                {photos.length > 1 && (
                  <>
                    <button
                      type="button"
                      aria-label="Previous photo"
                      onClick={() =>
                        setLightbox({
                          item: lightbox.item,
                          index: (safeIdx - 1 + photos.length) % photos.length,
                        })
                      }
                      className="absolute left-3 top-1/2 -translate-y-1/2 p-2 bg-[#0A0A0C]/90 border border-white/20 text-[#F3F4F6] hover:border-[#6BC349] hover:text-[#6BC349] cursor-pointer"
                    >
                      <ChevronLeft className="w-5 h-5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Next photo"
                      onClick={() =>
                        setLightbox({
                          item: lightbox.item,
                          index: (safeIdx + 1) % photos.length,
                        })
                      }
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-2 bg-[#0A0A0C]/90 border border-white/20 text-[#F3F4F6] hover:border-[#6BC349] hover:text-[#6BC349] cursor-pointer"
                    >
                      <ChevronRight className="w-5 h-5" />
                    </button>
                  </>
                )}
              </div>

              {photos.length > 1 && (
                <div className="px-4 py-2.5 bg-[#0E0E12] border-b border-[#26262E] flex items-center gap-2 overflow-x-auto">
                  {photos.map((url, idx) => (
                    <button
                      key={url}
                      type="button"
                      onClick={() => setLightbox({ item: lightbox.item, index: idx })}
                      className={`w-16 h-12 shrink-0 overflow-hidden border cursor-pointer ${
                        idx === safeIdx
                          ? "border-[#6BC349]"
                          : "border-[#26262E] opacity-65 hover:opacity-100"
                      }`}
                    >
                      <img src={url} alt="" className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              )}

              <div className="p-4 flex flex-col gap-2">
                <div className="flex items-start justify-between gap-3">
                  <h2 className="font-mc-ten text-lg uppercase text-[#F3F4F6] leading-snug">
                    {lightbox.item.title}
                  </h2>
                  <EmeraldAmount
                    amount={lightbox.item.priceEm}
                    size="md"
                    className="text-[#6BC349] text-base font-bold shrink-0"
                  />
                </div>
                <p className="text-xs text-[#9CA3AF] leading-relaxed whitespace-pre-line max-h-48 overflow-y-auto pr-1">
                  {lightbox.item.description}
                </p>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Checkout Modal */}
      {checkoutItem && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="ore-panel w-full max-w-md p-5">
            <div className="flex items-center justify-between border-b border-[#26262E] pb-3">
              <div>
                <div className="micro-label text-[#6BC349]">
                  TIER {getMarketplaceTier(checkoutItem.tier).roman} REDEMPTION
                </div>
                <h2 className="font-mc-ten text-lg uppercase text-[#F3F4F6] mt-0.5">
                  {checkoutItem.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setCheckoutItem(null)}
                className="p-1 text-[#9CA3AF] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleRedeem} className="mt-4 flex flex-col gap-3">
              <div className="ore-slot px-3 py-2 flex items-center justify-between text-xs">
                <span className="font-mono text-[#9CA3AF]">PRICE</span>
                <EmeraldAmount
                  amount={checkoutItem.priceEm}
                  size="md"
                  className="text-[#6BC349] font-bold"
                />
              </div>

              {checkoutItem.variants.length > 0 && (
                <div>
                  <label className="micro-label block mb-1">Select Option / Size</label>
                  <select
                    value={variant}
                    onChange={(e) => setVariant(e.target.value)}
                    className="ore-input w-full px-3 py-2 text-xs font-mono"
                  >
                    {checkoutItem.variants.map((v) => (
                      <option key={v} value={v}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="micro-label block mb-1">Discord Handle *</label>
                <input
                  type="text"
                  required
                  value={discordHandle}
                  onChange={(e) => setDiscordHandle(e.target.value)}
                  placeholder="yourname"
                  className="ore-input w-full px-3 py-2 text-xs font-mono"
                />
              </div>

              <div>
                <label className="micro-label block mb-1">Delivery Method</label>
                <select
                  value={deliveryMethod}
                  onChange={(e) => setDeliveryMethod(e.target.value as DeliveryMethod)}
                  className="ore-input w-full px-3 py-2 text-xs font-mono"
                >
                  <option value="SHIP">Ship to Address (DOMSWOOZ will DM tracking)</option>
                  <option value="PICKUP">Local / In-Person Handoff</option>
                  <option value="DIGITAL">Digital Code via Discord DM</option>
                </select>
              </div>

              <div>
                <label className="micro-label block mb-1">
                  Private Delivery Notes (Visible only to you &amp; Operators)
                </label>
                <textarea
                  rows={3}
                  value={deliveryNotes}
                  onChange={(e) => setDeliveryNotes(e.target.value)}
                  placeholder="Shipping address or DM preferences..."
                  className="ore-input w-full px-3 py-2 text-xs font-mono"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCheckoutItem(null)}
                  className="ore-btn px-3 py-2 text-xs font-mono"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={redeeming}
                  className="ore-btn ore-btn-primary px-4 py-2 font-mono text-xs font-bold tracking-[0.04em] uppercase"
                >
                  {redeeming ? "Confirming..." : "Confirm Redemption"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
