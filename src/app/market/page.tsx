"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Lock, Package, X } from "lucide-react";
import { useRealm } from "@/components/RealmProvider";
import { EmeraldAmount } from "@/components/CurrencyDisplay";
import type {
  DeliveryMethod,
  MarketItemDto,
  MarketItemType,
  MarketOrderDto,
} from "@/lib/data-store";

export default function MarketplacePage() {
  const { me, refreshMe, notify } = useRealm();
  const [tab, setTab] = useState<"store" | "orders">("store");
  const [typeFilter, setTypeFilter] = useState<"ALL" | MarketItemType>("ALL");
  const [items, setItems] = useState<MarketItemDto[]>([]);
  const [orders, setOrders] = useState<MarketOrderDto[]>([]);
  const [checkoutItem, setCheckoutItem] = useState<MarketItemDto | null>(null);

  const [variant, setVariant] = useState("");
  const [discordHandle, setDiscordHandle] = useState("");
  const [deliveryMethod, setDeliveryMethod] = useState<DeliveryMethod>("SHIP");
  const [deliveryNotes, setDeliveryNotes] = useState("");
  const [redeeming, setRedeeming] = useState(false);

  const profile = me?.profile || null;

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
    () => (typeFilter === "ALL" ? items : items.filter((i) => i.itemType === typeFilter)),
    [items, typeFilter]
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
          <div className="micro-label text-[#6BC349]">REAL-WORLD ITEMS · DIGITAL CODES · REALM PERKS</div>
          <h1 className="font-mc-ten text-2xl sm:text-3xl uppercase text-[#F3F4F6] mt-1">
            REALM MARKETPLACE
          </h1>
          <p className="text-xs text-[#9CA3AF] mt-1">
            Spend Emeralds earned from Daily Check-Ins, World Atlas pins, Archive posts, and the Loot Reel.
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

      {/* Mode Tabs + Category Filter */}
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
            {(["ALL", "PHYSICAL", "DIGITAL", "REALM_PERK"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTypeFilter(t)}
                className={`px-2.5 py-1 text-[11px] font-mono uppercase border cursor-pointer ${
                  typeFilter === t
                    ? "bg-[#18181C] border-white/30 text-[#F3F4F6]"
                    : "bg-[#121214] border-[#26262E] text-[#9CA3AF]"
                }`}
              >
                {t.replace("_", " ")}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Storefront Grid */}
      {tab === "store" ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {visibleItems.map((item) => {
            const soldOut = item.stock === 0;
            const canAfford = balance >= item.priceEm;
            return (
              <div key={item.id} className="ore-panel flex flex-col justify-between overflow-hidden">
                <div>
                  <div className="relative aspect-[16/10] bg-[#0B0B0D] border-b border-[#26262E] flex items-center justify-center overflow-hidden">
                    {item.imageUrl.startsWith("/assets/") && !item.imageUrl.includes("/archive/") ? (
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
                    <span className="absolute top-2 left-2 px-2 py-0.5 bg-[#0A0A0C]/90 border border-[#26262E] font-mono text-[10px] uppercase text-[#9CA3AF]">
                      {item.itemType.replace("_", " ")}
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
                  <span className="font-mono text-[11px] text-[#9CA3AF] tabular-nums">
                    {soldOut
                      ? "Out of stock"
                      : canAfford
                      ? "Ready to redeem"
                      : `Need ${(item.priceEm - balance).toLocaleString()} more`}
                  </span>
                  <button
                    type="button"
                    disabled={soldOut || !canAfford || !profile?.inviteVerified}
                    onClick={() => openCheckout(item)}
                    className="ore-btn ore-btn-primary px-3.5 py-1.5 font-mc-ten text-xs uppercase"
                  >
                    {soldOut ? "Sold Out" : "Redeem"}
                  </button>
                </div>
              </div>
            );
          })}
          {visibleItems.length === 0 && (
            <div className="md:col-span-2 lg:col-span-3 ore-panel p-8 text-center text-xs font-mono text-[#9CA3AF]">
              No active drops in this category yet. Check back soon!
            </div>
          )}
        </div>
      ) : (
        /* My Orders Tab */
        <div className="flex flex-col gap-3">
          {orders.map((ord) => {
            const statusCls =
              ord.status === "COMPLETED"
                ? "border-[#6BC349] text-[#6BC349] bg-[#111E12]"
                : ord.status === "FULFILLED"
                ? "border-[#38BDF8] text-[#38BDF8] bg-[#0E1A24]"
                : ord.status === "REFUNDED"
                ? "border-[#DF4601] text-[#DF4601] bg-[#21110C]"
                : "border-[#E2FD52] text-[#E2FD52] bg-[#1E210E]";
            return (
              <div
                key={ord.id}
                className="ore-panel p-4 flex flex-wrap items-center justify-between gap-4"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className="ore-slot p-2.5 shrink-0">
                    <Package className="w-5 h-5 text-[#6BC349]" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`px-2 py-0.5 border font-mono text-[10px] uppercase ${statusCls}`}>
                        {ord.status}
                      </span>
                      <span className="font-mono text-[11px] text-[#9CA3AF]">#{ord.id}</span>
                      {ord.variant && (
                        <span className="font-mono text-[11px] text-[#EDEBE4]">
                          · {ord.variant}
                        </span>
                      )}
                    </div>
                    <h3 className="font-mc-ten text-base uppercase text-[#F3F4F6] mt-1">
                      {ord.itemTitle}
                    </h3>
                    <div className="font-mono text-[11px] text-[#9CA3AF] mt-1">
                      Method: {ord.deliveryMethod} · Discord: {ord.discordHandle}
                    </div>
                    {ord.trackingNote && (
                      <div className="mt-1.5 px-2.5 py-1.5 ore-slot font-mono text-xs text-[#6BC349]">
                        Operator Note: {ord.trackingNote}
                      </div>
                    )}
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <EmeraldAmount amount={ord.priceEm} size="md" className="text-[#F3F4F6] font-bold" />
                  <div className="font-mono text-[10px] text-[#6B7280] mt-1">
                    {new Date(ord.createdAt).toLocaleDateString()}
                  </div>
                </div>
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

      {/* Private Redemption Checkout Modal */}
      {checkoutItem && (
        <div className="fixed inset-0 z-50 bg-[#0A0A0C]/85 flex items-center justify-center p-4 overflow-y-auto">
          <div className="ore-panel max-w-md w-full p-5 my-auto border-[#6BC349]">
            <div className="flex items-center justify-between border-b border-[#26262E] pb-3">
              <div>
                <div className="micro-label text-[#6BC349]">CONFIRM REDEMPTION</div>
                <h2 className="font-mc-ten text-lg uppercase text-[#F3F4F6]">
                  {checkoutItem.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setCheckoutItem(null)}
                className="p-1 text-[#9CA3AF] hover:text-[#F3F4F6]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleRedeem} className="mt-4 flex flex-col gap-3">
              {checkoutItem.variants.length > 0 && (
                <div>
                  <label className="micro-label block mb-1">Size / Variant *</label>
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
                  placeholder="yourdiscordname"
                  className="ore-input w-full px-3 py-2 text-xs font-mono"
                />
              </div>

              <div>
                <label className="micro-label block mb-1">Delivery Preference *</label>
                <div className="grid grid-cols-3 gap-2">
                  {(["SHIP", "PICKUP", "DIGITAL"] as DeliveryMethod[]).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setDeliveryMethod(m)}
                      className={`py-2 text-xs font-mono uppercase border cursor-pointer ${
                        deliveryMethod === m
                          ? "bg-[#152014] border-[#6BC349] text-[#F3F4F6]"
                          : "bg-[#16161A] border-[#26262E] text-[#9CA3AF]"
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="micro-label flex items-center gap-1.5 mb-1">
                  <Lock className="w-3 h-3 text-[#6BC349]" />
                  <span>Private Delivery Details (Admins Only)</span>
                </label>
                <textarea
                  rows={3}
                  value={deliveryNotes}
                  onChange={(e) => setDeliveryNotes(e.target.value)}
                  placeholder={
                    deliveryMethod === "SHIP"
                      ? "Mailing name & shipping address (or write 'DM me on Discord for address')"
                      : deliveryMethod === "PICKUP"
                      ? "Best day/spot to hand off in person"
                      : "Any digital code or account preference"
                  }
                  className="ore-input w-full px-3 py-2 text-xs font-mono"
                />
              </div>

              <div className="ore-slot p-3 flex items-center justify-between text-xs font-mono">
                <span className="text-[#9CA3AF]">TOTAL COST</span>
                <EmeraldAmount
                  amount={checkoutItem.priceEm}
                  size="md"
                  className="text-[#6BC349] font-bold"
                />
              </div>

              <button
                type="submit"
                disabled={redeeming}
                className="ore-btn ore-btn-primary w-full py-2.5 font-mc-ten text-xs uppercase mt-1"
              >
                {redeeming ? "Processing..." : "Confirm & Deduct Emeralds"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
