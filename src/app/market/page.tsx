"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Check, ExternalLink, Heart, Lock, Package, X } from "lucide-react";
import { useRealm } from "@/components/RealmProvider";
import { EmeraldAmount } from "@/components/CurrencyDisplay";
import {
  MARKETPLACE_TIERS,
  getMarketplaceTier,
  getNextTierDef,
  getUnlockedTier,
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
  const [items, setItems] = useState<MarketItemDto[]>([]);
  const [orders, setOrders] = useState<MarketOrderDto[]>([]);
  const [checkoutItem, setCheckoutItem] = useState<MarketItemDto | null>(null);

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
  const totalCheckIns = profile?.totalCheckIns || 0;
  const unlockedTier = getUnlockedTier(totalCheckIns);
  const nextTier = getNextTierDef(totalCheckIns);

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
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#26262E] pb-4">
        <div>
          <div className="micro-label text-[#6BC349]">4-TIER FAIR PRIZE LADDER</div>
          <h1 className="font-mc-ten text-2xl sm:text-3xl uppercase text-[#F3F4F6] mt-1">
            REALM MARKETPLACE
          </h1>
          <p className="text-xs text-[#9CA3AF] mt-1">
            Unlock Tiers I–IV through consistent daily check-ins and redeem earned Emeralds for real-world items &amp; codes.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="ore-slot px-3.5 py-2">
            <div className="micro-label text-[10px]">Your Balance</div>
            <EmeraldAmount amount={balance} size="md" className="text-[#6BC349] text-base font-bold" />
          </div>
          {profile?.role === "OPERATOR" && (
            <Link href="/admin" className="ore-btn ore-btn-volt px-3.5 py-2.5 text-xs font-mono uppercase">
              Manage Stock →
            </Link>
          )}
        </div>
      </div>

      {/* Patreon Supporter Membership Banner */}
      {supporterConfig && (
        <section
          className={`ore-panel p-4 flex flex-wrap items-center justify-between gap-3 ${
            profile?.isSupporter ? "border-[#6BC349]/50" : "border-[#E2FD52]/50"
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="ore-slot p-2 shrink-0">
              <Heart
                className={`w-4 h-4 ${
                  profile?.isSupporter ? "text-[#6BC349]" : "text-[#E2FD52]"
                }`}
              />
            </div>
            <div className="min-w-0">
              {profile?.isSupporter ? (
                <>
                  <div className="font-mono text-xs text-[#6BC349] font-semibold uppercase">
                    {profile.supporterStatus === "COMP"
                      ? "OPERATOR COMP ACTIVE ✓ · PRIZE REDEMPTIONS UNLOCKED"
                      : `REALM SUPPORTER ACTIVE ✓ (${profile.supporterTier || "PATREON"})`}
                  </div>
                  <div className="font-mono text-[11px] text-[#9CA3AF] mt-0.5 tabular-nums">
                    Monthly Realm &amp; Prize Fund: ${supporterConfig.fundedUsd} / ${supporterConfig.goalUsd} ({supporterConfig.activePaidCount} supporting on Patreon)
                  </div>
                </>
              ) : (
                <>
                  <div className="font-mono text-xs text-[#E2FD52] font-semibold uppercase">
                    {supporterConfig.requireForMarket
                      ? `PATREON REALM SUPPORTER ($${supporterConfig.tierPriceUsd}/MO) UNLOCKS PRIZE REDEMPTIONS`
                      : `SUPPORT THE REALM & MONTHLY PRIZE POOL ($${supporterConfig.tierPriceUsd}/MO)`}
                  </div>
                  <div className="text-xs text-[#9CA3AF] mt-0.5">
                    World Atlas, Archive, Daily Check-Ins, and Loot Reel stay 100% free — Patreon supporters help cover the Realm &amp; fund real-world drops, syncing automatically via Discord.
                  </div>
                </>
              )}
            </div>
          </div>

          {!profile?.isSupporter && supporterConfig.patreonUrl && (
            <a
              href={supporterConfig.patreonUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="ore-btn ore-btn-volt px-4 py-2 font-mc-ten text-xs uppercase shrink-0"
            >
              <span>Join on Patreon (${supporterConfig.tierPriceUsd}/mo)</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
        </section>
      )}

      {/* 4-Tier Unlock Progress Ladder */}
      <section className="ore-panel p-4 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#26262E] pb-2.5">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="micro-label text-[#F3F4F6]">YOUR TIER RANK:</span>
            <span
              className="px-2 py-0.5 border font-mono text-[11px] font-bold uppercase"
              style={{
                borderColor: unlockedTier.border,
                color: unlockedTier.accent,
                backgroundColor: unlockedTier.bg,
              }}
            >
              TIER {unlockedTier.roman} · {unlockedTier.name}
            </span>
          </div>
          <span className="font-mono text-[11px] text-[#9CA3AF] tabular-nums">
            {nextTier
              ? `${totalCheckIns} / ${nextTier.minCheckIns} CHECK-INS TO UNLOCK TIER ${nextTier.roman} (${nextTier.name.toUpperCase()})`
              : `${totalCheckIns} TOTAL CHECK-INS · ALL 4 TIERS UNLOCKED`}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {MARKETPLACE_TIERS.map((t) => {
            const isUnlocked = totalCheckIns >= t.minCheckIns;
            const isSelected = tierFilter === t.tier;
            const itemCount = items.filter((i) => i.tier === t.tier).length;
            const pct =
              t.minCheckIns === 0
                ? 100
                : Math.min(100, Math.round((totalCheckIns / t.minCheckIns) * 100));

            return (
              <button
                key={t.tier}
                type="button"
                onClick={() => setTierFilter(isSelected ? "ALL" : t.tier)}
                className={`p-3 border text-left transition-colors cursor-pointer flex flex-col justify-between gap-2 ${
                  isSelected
                    ? "bg-[#18181E]"
                    : isUnlocked
                    ? "bg-[#141418] hover:bg-[#18181E]"
                    : "bg-[#101013] opacity-85 hover:opacity-100"
                }`}
                style={{
                  borderColor: isSelected
                    ? t.border
                    : isUnlocked
                    ? `${t.border}66`
                    : "#26262E",
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="font-mc-ten text-sm uppercase"
                    style={{ color: isUnlocked ? t.accent : "#9CA3AF" }}
                  >
                    TIER {t.roman} · {t.name}
                  </span>
                  {isUnlocked ? (
                    <span
                      className="inline-flex items-center gap-1 font-mono text-[10px] uppercase"
                      style={{ color: t.accent }}
                    >
                      <Check className="w-3 h-3" />
                      OPEN
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[#9CA3AF] tabular-nums">
                      <Lock className="w-3 h-3" />
                      {t.minCheckIns}d
                    </span>
                  )}
                </div>

                <div className="text-[11px] text-[#9CA3AF] leading-snug">{t.summary}</div>

                <div className="flex flex-col gap-1 pt-1">
                  <div className="w-full h-1.5 bg-[#0A0A0C] border border-[#26262E] overflow-hidden">
                    <div
                      className="h-full"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: isUnlocked ? t.accent : "#4B5563",
                      }}
                    />
                  </div>
                  <div className="flex items-center justify-between font-mono text-[10px] text-[#6B7280] tabular-nums">
                    <span>
                      {t.minCheckIns === 0
                        ? "Day 1 Access"
                        : `${Math.min(totalCheckIns, t.minCheckIns)}/${t.minCheckIns} Check-Ins`}
                    </span>
                    <span>
                      {itemCount} {itemCount === 1 ? "drop" : "drops"}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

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
            {MARKETPLACE_TIERS.map((t) => (
              <button
                key={t.tier}
                type="button"
                onClick={() => setTierFilter(t.tier)}
                className={`px-2.5 py-1 text-[11px] font-mono uppercase border cursor-pointer ${
                  tierFilter === t.tier
                    ? "bg-[#18181C] text-[#F3F4F6]"
                    : "bg-[#121214] border-[#26262E] text-[#9CA3AF]"
                }`}
                style={tierFilter === t.tier ? { borderColor: t.border, color: t.accent } : undefined}
              >
                TIER {t.roman}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Storefront Grid */}
      {tab === "store" ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {visibleItems.map((item) => {
            const tierDef = getMarketplaceTier(item.tier);
            const tierLocked = totalCheckIns < tierDef.minCheckIns;
            const daysRemaining = Math.max(0, tierDef.minCheckIns - totalCheckIns);
            const soldOut = item.stock === 0;
            const canAfford = balance >= item.priceEm;
            const isSprite =
              item.imageUrl.startsWith("/assets/") && !item.imageUrl.includes("/archive/");

            return (
              <div
                key={item.id}
                className={`ore-panel flex flex-col justify-between overflow-hidden ${
                  tierLocked ? "opacity-90" : ""
                }`}
              >
                <div>
                  <div className="relative aspect-[16/10] bg-[#0B0B0D] border-b border-[#26262E] flex items-center justify-center overflow-hidden">
                    {isSprite ? (
                      <div className="ore-slot p-5 flex items-center justify-center">
                        <img
                          src={item.imageUrl}
                          alt={item.title}
                          className="w-16 h-16 object-contain pixel-art"
                        />
                      </div>
                    ) : (
                      <img
                        src={item.imageUrl}
                        alt={item.title}
                        className="w-full h-full object-cover"
                      />
                    )}
                    <span
                      className="absolute top-2 left-2 px-2 py-0.5 border font-mono text-[10px] font-bold uppercase"
                      style={{
                        borderColor: tierDef.border,
                        color: tierDef.accent,
                        backgroundColor: tierDef.bg,
                      }}
                    >
                      TIER {tierDef.roman} · {tierDef.name}
                    </span>
                    <span
                      className={`absolute top-2 right-2 px-2 py-0.5 border font-mojangles text-[10px] uppercase tabular-nums ${
                        soldOut
                          ? "bg-[#22100B] border-[#DF4601] text-[#DF4601]"
                          : "bg-[#0D1A0E]/90 border-[#6BC349]/70 text-[#6BC349]"
                      }`}
                    >
                      {soldOut ? "SOLD OUT" : item.stock < 0 ? "IN STOCK" : `${item.stock} LEFT`}
                    </span>
                  </div>

                  <div className="p-4">
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="font-mc-ten text-lg uppercase text-[#F3F4F6] leading-snug">
                        {item.title}
                      </h2>
                      <EmeraldAmount
                        amount={item.priceEm}
                        size="md"
                        className="text-[#6BC349] text-base font-bold shrink-0"
                      />
                    </div>
                    <p className="text-xs text-[#9CA3AF] mt-2 leading-relaxed">
                      {item.description}
                    </p>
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
                    {supporterBlocked ? (
                      <>
                        <Heart className="w-3.5 h-3.5 text-[#E2FD52] shrink-0" />
                        <span>Patreon Supporter (${supporterConfig?.tierPriceUsd || 5}/mo)</span>
                      </>
                    ) : tierLocked ? (
                      <>
                        <Lock className="w-3.5 h-3.5 text-[#DF4601] shrink-0" />
                        <span>
                          Need {daysRemaining} more {daysRemaining === 1 ? "check-in" : "check-ins"}
                        </span>
                      </>
                    ) : soldOut ? (
                      "Out of stock"
                    ) : canAfford ? (
                      "Ready to redeem"
                    ) : (
                      `Need ${(item.priceEm - balance).toLocaleString()} more`
                    )}
                  </span>
                  <button
                    type="button"
                    disabled={
                      supporterBlocked ||
                      tierLocked ||
                      soldOut ||
                      !canAfford ||
                      !profile?.inviteVerified
                    }
                    onClick={() => openCheckout(item)}
                    className="ore-btn ore-btn-primary px-3.5 py-1.5 font-mc-ten text-xs uppercase shrink-0"
                  >
                    {supporterBlocked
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
                  className="ore-btn ore-btn-primary px-4 py-2 font-mc-ten text-xs uppercase"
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
