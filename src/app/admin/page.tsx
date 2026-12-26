"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Ban,
  Bug,
  Copy,
  Heart,
  KeyRound,
  Pencil,
  Plus,
  RefreshCw,
  ShieldAlert,
  Star,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { useRealm } from "@/components/RealmProvider";
import { EmeraldAmount } from "@/components/CurrencyDisplay";
import {
  MARKETPLACE_TIERS,
  getMarketplaceTier,
  getSuggestedTierForEmeralds,
  getUnlockedTier,
  type MarketTierNumber,
} from "@/lib/marketplace-tiers";
import type {
  AccountStatus,
  BugReportDto,
  BugStatus,
  InviteTokenDto,
  MarketItemDto,
  MarketItemType,
  MarketOrderDto,
  OrderStatus,
  RealmProfileDto,
  SupporterStatus,
} from "@/lib/data-store";
import type { OverseerAuditReport } from "@/lib/overseer";

export default function AdminPanelPage() {
  const { me, refreshMe, notify } = useRealm();
  const [tab, setTab] = useState<"inventory" | "orders" | "bugs" | "overseer" | "settings">("inventory");
  const [items, setItems] = useState<MarketItemDto[]>([]);
  const [orders, setOrders] = useState<MarketOrderDto[]>([]);
  const [members, setMembers] = useState<RealmProfileDto[]>([]);
  const [bugs, setBugs] = useState<BugReportDto[]>([]);
  const [overseerReport, setOverseerReport] = useState<OverseerAuditReport | null>(null);
  const [runningAudit, setRunningAudit] = useState(false);
  const [bugFilter, setBugFilter] = useState<"ALL" | BugStatus>("ALL");
  const [bugNoteDrafts, setBugNoteDrafts] = useState<Record<string, string>>({});
  const [inviteCode, setInviteCode] = useState("");
  const [newInviteCode, setNewInviteCode] = useState("");
  const [inviteTokens, setInviteTokens] = useState<InviteTokenDto[]>([]);
  const [inviteNote, setInviteNote] = useState("");
  const [inviteMaxUses, setInviteMaxUses] = useState("1");
  const [generatingInvite, setGeneratingInvite] = useState(false);
  const [mapSnapshot, setMapSnapshot] = useState<{
    imageUrl: string;
    updatedAt: string | null;
    sourceLabel: string;
    tileManifest?: {
      minZoom: number;
      maxZoom: number;
      tiles: Record<string, Array<[number, number, string]>>;
    } | null;
  } | null>(null);
  const [uploadingMap, setUploadingMap] = useState(false);

  // Patreon Realm Supporter, Community Links, Invite Policy & Contact Email settings
  const [patreonUrl, setPatreonUrl] = useState("");
  const [discordUrl, setDiscordUrl] = useState("https://discord.gg/7Zdreycu5");
  const [realmUrl, setRealmUrl] = useState("https://realms.gg/Y5KfXaobJ7g2zUc");
  const [requireVerifiedForRealmLink, setRequireVerifiedForRealmLink] = useState(false);
  const [contactEmail, setContactEmail] = useState("chibizonerealm@gmail.com");
  const [tierPriceUsd, setTierPriceUsd] = useState("5");
  const [goalUsd, setGoalUsd] = useState("50");
  const [requireForMarket, setRequireForMarket] = useState(true);
  const [requireSingleUseInvite, setRequireSingleUseInvite] = useState(false);
  const [savingPatreon, setSavingPatreon] = useState(false);

  // Create / Edit Marketplace drop modal state
  const [dropModalOpen, setDropModalOpen] = useState(false);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [itemType, setItemType] = useState<MarketItemType>("PHYSICAL");
  const [tier, setTier] = useState<MarketTierNumber>(1);
  const [priceEm, setPriceEm] = useState("5000");
  const [stock, setStock] = useState("3");
  const [variantsCsv, setVariantsCsv] = useState("Standard");
  const [activeDraft, setActiveDraft] = useState(true);
  const [imageUrl, setImageUrl] = useState("/assets/chest.png");
  const [galleryImages, setGalleryImages] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [uploadingForId, setUploadingForId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  // Per-order tracking draft, per-item price draft & per-member gamertag draft
  const [trackingDrafts, setTrackingDrafts] = useState<Record<string, string>>({});
  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({});
  const [memberTagDrafts, setMemberTagDrafts] = useState<Record<string, string>>({});

  // Inventory & Fulfillment Tier Sub-Tabs + Visibility Filter
  const [inventoryTierTab, setInventoryTierTab] = useState<"ALL" | MarketTierNumber>("ALL");
  const [inventoryVisFilter, setInventoryVisFilter] = useState<"ALL" | "LIVE" | "HIDDEN">("ALL");
  const [orderTierTab, setOrderTierTab] = useState<"ALL" | MarketTierNumber>("ALL");

  const isOperator = me?.profile?.role === "OPERATOR";

  const loadAdminData = useCallback(async () => {
    if (!isOperator) return;
    const [iRes, oRes, sRes, mRes, bRes, ovRes, invRes, mapRes] = await Promise.all([
      fetch("/api/market?all=1", { cache: "no-store" }),
      fetch("/api/orders?scope=all", { cache: "no-store" }),
      fetch("/api/admin/settings", { cache: "no-store" }),
      fetch("/api/admin/members", { cache: "no-store" }),
      fetch("/api/bugs", { cache: "no-store" }),
      fetch("/api/overseer/audit", { cache: "no-store" }),
      fetch("/api/admin/invites", { cache: "no-store" }),
      fetch("/api/admin/map-snapshot", { cache: "no-store" }),
    ]);
    const [iData, oData, sData, mData, bData, ovData, invData, mapData] = await Promise.all([
      iRes.json().catch(() => ({})),
      oRes.json().catch(() => ({})),
      sRes.json().catch(() => ({})),
      mRes.json().catch(() => ({})),
      bRes.json().catch(() => ({})),
      ovRes.json().catch(() => ({})),
      invRes.json().catch(() => ({})),
      mapRes.json().catch(() => ({})),
    ]);
    if (iData.ok && Array.isArray(iData.items)) {
      setItems(iData.items);
      const pDrafts: Record<string, string> = {};
      iData.items.forEach((it: MarketItemDto) => {
        pDrafts[it.id] = String(it.priceEm);
      });
      setPriceDrafts(pDrafts);
    }
    if (oData.ok && Array.isArray(oData.orders)) {
      setOrders(oData.orders);
      const drafts: Record<string, string> = {};
      oData.orders.forEach((o: MarketOrderDto) => {
        drafts[o.id] = o.trackingNote || "";
      });
      setTrackingDrafts(drafts);
    }
    if (sData.ok && sData.inviteCode) {
      setInviteCode(sData.inviteCode);
      setNewInviteCode(sData.inviteCode);
    }
    if (sData.ok && sData.supporterConfig) {
      setPatreonUrl(sData.supporterConfig.patreonUrl || "");
      setDiscordUrl(sData.supporterConfig.discordUrl || "https://discord.gg/7Zdreycu5");
      setRealmUrl(sData.supporterConfig.realmUrl || "https://realms.gg/Y5KfXaobJ7g2zUc");
      setRequireVerifiedForRealmLink(Boolean(sData.supporterConfig.requireVerifiedForRealmLink));
      setContactEmail(sData.supporterConfig.contactEmail || "chibizonerealm@gmail.com");
      setTierPriceUsd(String(sData.supporterConfig.tierPriceUsd || 5));
      setGoalUsd(String(sData.supporterConfig.goalUsd || 50));
      setRequireForMarket(Boolean(sData.supporterConfig.requireForMarket));
      setRequireSingleUseInvite(Boolean(sData.supporterConfig.requireSingleUseInvite));
    }
    if (invData.ok && Array.isArray(invData.invites)) {
      setInviteTokens(invData.invites);
    }
    if (mData.ok && Array.isArray(mData.members)) {
      setMembers(mData.members);
      const mDrafts: Record<string, string> = {};
      mData.members.forEach((m: RealmProfileDto) => {
        mDrafts[m.userId] = m.gamertag || "";
      });
      setMemberTagDrafts(mDrafts);
    }
    if (bData.ok && Array.isArray(bData.reports)) {
      setBugs(bData.reports);
      const bDrafts: Record<string, string> = {};
      bData.reports.forEach((b: BugReportDto) => {
        bDrafts[b.id] = b.adminNote || "";
      });
      setBugNoteDrafts(bDrafts);
    }
    if (ovData.ok && ovData.report) {
      setOverseerReport(ovData.report);
    }
    if (mapData.ok && mapData.snapshot) {
      setMapSnapshot(mapData.snapshot);
    }
  }, [isOperator]);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  if (!isOperator) {
    return (
      <div className="ore-panel p-8 max-w-lg mx-auto text-center flex flex-col items-center gap-3">
        <ShieldAlert className="w-8 h-8 text-[#DF4601]" />
        <h1 className="font-mc-ten text-xl uppercase text-[#F3F4F6]">OPERATOR ACCESS ONLY</h1>
        <p className="text-xs text-[#9CA3AF]">
          Only Realm Operators (DOMSWOOZ &amp; ChibiZANIMUS) can manage Marketplace stock, order fulfillment, and the Realm Invite Code.
        </p>
      </div>
    );
  }

  async function handleUploadMapSnapshot(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingMap(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/admin/map-snapshot", { method: "POST", body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        notify(data.error || "Map snapshot upload failed.", "error");
        return;
      }
      if (data.snapshot) setMapSnapshot(data.snapshot);
      notify("Live World Atlas terrain map updated!", "emerald");
    } finally {
      setUploadingMap(false);
      e.target.value = "";
    }
  }

  function openAddDropModal() {
    setEditingItemId(null);
    setTitle("");
    setDescription("");
    setItemType("PHYSICAL");
    setTier(inventoryTierTab === "ALL" ? 1 : inventoryTierTab);
    setPriceEm("5000");
    setStock("3");
    setVariantsCsv("Standard");
    setActiveDraft(true);
    setImageUrl("/assets/chest.png");
    setGalleryImages([]);
    setDropModalOpen(true);
  }

  function openEditDropModal(item: MarketItemDto) {
    const rawGallery = Array.isArray(item.galleryImages) ? item.galleryImages.filter(Boolean) : [];
    const dedupGallery = item.imageUrl && !rawGallery.includes(item.imageUrl)
      ? [item.imageUrl, ...rawGallery]
      : rawGallery.length > 0
      ? rawGallery
      : item.imageUrl
      ? [item.imageUrl]
      : [];
    setEditingItemId(item.id);
    setTitle(item.title);
    setDescription(item.description || "");
    setItemType(item.itemType);
    setTier((item.tier as MarketTierNumber) || 1);
    setPriceEm(String(item.priceEm));
    setStock(String(item.stock));
    setVariantsCsv(Array.isArray(item.variants) ? item.variants.join(", ") : "");
    setActiveDraft(Boolean(item.active));
    setImageUrl(item.imageUrl || dedupGallery[0] || "/assets/chest.png");
    setGalleryImages(dedupGallery.slice(0, 8));
    setDropModalOpen(true);
  }

  function closeDropModal() {
    setDropModalOpen(false);
    setEditingItemId(null);
  }

  async function handleItemImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setUploading(true);
    try {
      const uploadedUrls: string[] = [];
      for (const file of files.slice(0, Math.max(1, 8 - galleryImages.length))) {
        const fd = new FormData();
        fd.append("file", file);
        fd.append("scope", "market");
        const res = await fetch("/api/upload", { method: "POST", body: fd });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          notify(data.error || `Upload failed for ${file.name}.`, "error");
          continue;
        }
        if (data.url) uploadedUrls.push(data.url);
      }
      if (uploadedUrls.length > 0) {
        setGalleryImages((prev) => {
          const merged = [...prev];
          for (const u of uploadedUrls) {
            if (!merged.includes(u)) merged.push(u);
          }
          return merged.slice(0, 8);
        });
        setImageUrl((prev) =>
          !prev || prev === "/assets/chest.png" ? uploadedUrls[0] : prev
        );
        notify(
          uploadedUrls.length === 1
            ? "Product photo uploaded!"
            : `Uploaded ${uploadedUrls.length} product photos!`,
          "emerald"
        );
      }
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  function handleMoveGalleryPhoto(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= galleryImages.length) return;
    const next = [...galleryImages];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    setGalleryImages(next);
    if (next[0]) setImageUrl(next[0]);
  }

  function handleRemoveGalleryPhoto(url: string) {
    const next = galleryImages.filter((x) => x !== url);
    setGalleryImages(next);
    if (imageUrl === url) {
      setImageUrl(next[0] || "/assets/chest.png");
    }
  }

  function handleSetCoverPhoto(url: string) {
    setImageUrl(url);
    setGalleryImages((prev) => {
      const rest = prev.filter((x) => x !== url);
      return [url, ...rest].slice(0, 8);
    });
  }

  async function handleAddPhotoToListing(item: MarketItemDto, e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingForId(item.id);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("scope", "market");
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        notify(data.error || "Upload failed.", "error");
        return;
      }
      const existing = item.galleryImages?.length ? item.galleryImages : [item.imageUrl];
      const nextGallery = existing.includes(data.url)
        ? existing
        : [...existing, data.url].slice(0, 8);
      await handlePatchItem(item.id, { galleryImages: nextGallery });
    } finally {
      setUploadingForId(null);
      e.target.value = "";
    }
  }

  async function handleSaveDropModal(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    try {
      const variants = variantsCsv
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      const cleanCover = imageUrl.trim() || galleryImages[0] || "/assets/chest.png";
      const cleanGallery =
        galleryImages.length > 0
          ? galleryImages.includes(cleanCover)
            ? galleryImages
            : [cleanCover, ...galleryImages].slice(0, 8)
          : [cleanCover];

      const payload = {
        title: title.trim(),
        description,
        itemType,
        tier,
        priceEm: Number(priceEm),
        stock: Number(stock),
        variants,
        imageUrl: cleanCover,
        galleryImages: cleanGallery,
        active: activeDraft,
      };

      const isEdit = Boolean(editingItemId);
      const url = isEdit
        ? `/api/admin/items/${encodeURIComponent(editingItemId!)}`
        : "/api/admin/items";
      const res = await fetch(url, {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || (isEdit ? "Could not save changes." : "Could not create item."), "error");
        return;
      }
      await loadAdminData();
      closeDropModal();
      notify(
        isEdit
          ? `Saved changes to "${data.item?.title || title}"!`
          : `Listed "${data.item?.title || title}" in the Marketplace!`,
        "emerald"
      );
    } finally {
      setCreating(false);
    }
  }

  async function handlePatchItem(id: string, patch: Record<string, unknown>) {
    const res = await fetch(`/api/admin/items/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      await loadAdminData();
      notify("Updated listing.", "emerald");
    }
  }

  async function handleDeleteItem(id: string) {
    const res = await fetch(`/api/admin/items/${encodeURIComponent(id)}`, { method: "DELETE" });
    if (res.ok) {
      await loadAdminData();
      notify("Removed listing.", "volt");
    }
  }

  async function handleUpdateOrder(orderId: string, status: OrderStatus) {
    const res = await fetch(`/api/admin/orders/${encodeURIComponent(orderId)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status, trackingNote: trackingDrafts[orderId] || "" }),
    });
    const data = await res.json();
    if (!res.ok) {
      notify(data.error || "Could not update order.", "error");
      return;
    }
    await loadAdminData();
    notify(
      status === "REFUNDED"
        ? `Order #${orderId} refunded (Emeralds & stock restored).`
        : `Order #${orderId} updated to ${status}.`,
      "emerald"
    );
  }

  async function handleRotateInviteCode(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ inviteCode: newInviteCode }),
    });
    const data = await res.json();
    if (!res.ok) {
      notify(data.error || "Failed to update invite code.", "error");
      return;
    }
    setInviteCode(data.inviteCode);
    setNewInviteCode(data.inviteCode);
    notify(`Realm Invite Code updated to ${data.inviteCode}`, "emerald");
  }

  async function handleSavePatreonSettings(e: React.FormEvent) {
    e.preventDefault();
    setSavingPatreon(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          patreonUrl,
          discordUrl,
          realmUrl,
          requireVerifiedForRealmLink,
          contactEmail,
          tierPriceUsd: Number(tierPriceUsd),
          goalUsd: Number(goalUsd),
          requireForMarket,
          requireSingleUseInvite,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || "Failed to save settings.", "error");
        return;
      }
      await refreshMe();
      await loadAdminData();
      notify("Patreon & Contact settings saved!", "emerald");
    } finally {
      setSavingPatreon(false);
    }
  }

  async function handleUpdateBug(bugId: string, status: BugStatus) {
    const res = await fetch(`/api/admin/bugs/${bugId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        status,
        adminNote: bugNoteDrafts[bugId] ?? "",
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      notify(data.error || "Failed to update bug report.", "error");
      return;
    }
    await loadAdminData();
    notify(`Bug ${bugId} marked ${status}.`, "emerald");
  }

  async function handleDeleteBug(bugId: string) {
    const res = await fetch(`/api/admin/bugs/${bugId}`, { method: "DELETE" });
    if (res.ok) {
      await loadAdminData();
      notify(`Deleted bug report ${bugId}.`, "emerald");
    }
  }

  async function handleRunOverseerAudit() {
    setRunningAudit(true);
    try {
      const res = await fetch("/api/overseer/audit", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || "Overseer audit failed.", "error");
        return;
      }
      setOverseerReport(data.report);
      await loadAdminData();
      const rep = data.report as OverseerAuditReport;
      notify(
        rep.failCount > 0
          ? `Audit complete: ${rep.failCount} issue(s) auto-logged to Bug Reports.`
          : `Audit complete: ${rep.passCount}/${rep.checks.length} checks passed.`,
        rep.failCount > 0 ? "error" : "emerald"
      );
    } finally {
      setRunningAudit(false);
    }
  }

  async function handleSaveMemberGamertag(member: RealmProfileDto) {
    const nextTag = (memberTagDrafts[member.userId] || "").trim();
    if (nextTag.length < 2) {
      notify("Gamertag must be at least 2 characters.", "error");
      return;
    }
    const res = await fetch("/api/admin/members", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: member.userId, gamertag: nextTag }),
    });
    const data = await res.json();
    if (!res.ok) {
      notify(data.error || "Could not save gamertag.", "error");
      return;
    }
    await loadAdminData();
    await refreshMe();
    notify(`Updated @${member.discordUsername} gamertag to ${nextTag}.`, "emerald");
  }

  async function handleToggleSingleUseOnly(nextVal: boolean) {
    setRequireSingleUseInvite(nextVal);
    const res = await fetch("/api/admin/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ requireSingleUseInvite: nextVal }),
    });
    if (res.ok) {
      await refreshMe();
      notify(
        nextVal
          ? "Single-use invite codes ONLY enabled (shared master code disabled)."
          : "Shared master invite code re-enabled alongside single-use codes.",
        "emerald"
      );
    }
  }

  async function handleCreateInviteToken(e: React.FormEvent) {
    e.preventDefault();
    setGeneratingInvite(true);
    try {
      const res = await fetch("/api/admin/invites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          note: inviteNote,
          maxUses: Number(inviteMaxUses) || 1,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || "Could not create invite code.", "error");
        return;
      }
      setInviteNote("");
      setInviteMaxUses("1");
      await loadAdminData();
      if (data.invite?.code) {
        navigator.clipboard?.writeText(data.invite.code).catch(() => {});
        notify(`Generated & copied ${data.invite.code}!`, "emerald");
      }
    } finally {
      setGeneratingInvite(false);
    }
  }

  async function handleRevokeInviteToken(code: string) {
    const res = await fetch(`/api/admin/invites/${encodeURIComponent(code)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      await loadAdminData();
      notify(`Revoked invite code ${code}.`, "emerald");
    }
  }

  async function handleToggleFreezeMember(member: RealmProfileDto) {
    const nextStatus: AccountStatus = member.accountStatus === "FROZEN" ? "ACTIVE" : "FROZEN";
    const res = await fetch("/api/admin/members", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        userId: member.userId,
        accountStatus: nextStatus,
        frozenReason:
          nextStatus === "FROZEN"
            ? "Frozen by Operator (duplicate / alt account)"
            : "",
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      notify(data.error || "Could not update account status.", "error");
      return;
    }
    await loadAdminData();
    notify(
      nextStatus === "FROZEN"
        ? `Froze account ${member.gamertag || `@${member.discordUsername}`}.`
        : `Unfroze account ${member.gamertag || `@${member.discordUsername}`}.`,
      nextStatus === "FROZEN" ? "volt" : "emerald"
    );
  }

  async function handleSetSupporterStatus(member: RealmProfileDto, nextStatus: SupporterStatus) {
    const res = await fetch("/api/admin/members", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        userId: member.userId,
        supporterStatus: nextStatus,
        supporterTier:
          nextStatus === "ACTIVE"
            ? "Realm Supporter"
            : nextStatus === "COMP"
            ? "Community Member"
            : "",
      }),
    });
    if (res.ok) {
      await loadAdminData();
      await refreshMe();
      const label = member.gamertag || `@${member.discordUsername}`;
      notify(
        nextStatus === "ACTIVE"
          ? `Marked ${label} as Paid Patreon Supporter (counts toward Community Fund).`
          : nextStatus === "COMP"
          ? `Granted COMP Marketplace access to ${label}.`
          : `Removed Supporter access from ${label}.`,
        "emerald"
      );
    } else {
      const data = await res.json().catch(() => null);
      notify(data?.error || "Could not update supporter status.", "error");
    }
  }

  const pendingOrdersCount = orders.filter((o) => o.status === "PENDING").length;
  const openBugsCount = bugs.filter((b) => b.status === "OPEN" || b.status === "IN_PROGRESS").length;
  const flaggedMembersCount = members.filter(
    (m) => m.accountStatus === "FROZEN" || (m.security && m.security.riskLevel !== "NONE")
  ).length;
  const filteredBugs = bugFilter === "ALL" ? bugs : bugs.filter((b) => b.status === bugFilter);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#26262E] pb-4">
        <div>
          <div className="micro-label text-[#E2FD52]">OPERATOR CONSOLE</div>
          <h1 className="font-mc-ten text-2xl sm:text-3xl uppercase text-[#F3F4F6] mt-1">
            ADMIN &amp; FULFILLMENT
          </h1>
          <p className="text-xs text-[#9CA3AF] mt-1">
            Stock real-world Marketplace items, process redemption orders, and manage the Realm Invite Code.
          </p>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={() => setTab("inventory")}
            className={`px-3.5 py-1.5 text-xs font-mono uppercase border cursor-pointer shrink-0 whitespace-nowrap ${
              tab === "inventory"
                ? "bg-[#152014] border-[#6BC349] text-[#F3F4F6]"
                : "bg-[#121214] border-[#26262E] text-[#9CA3AF]"
            }`}
          >
            Inventory ({items.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("orders")}
            className={`px-3.5 py-1.5 text-xs font-mono uppercase border cursor-pointer shrink-0 whitespace-nowrap ${
              tab === "orders"
                ? "bg-[#152014] border-[#6BC349] text-[#F3F4F6]"
                : "bg-[#121214] border-[#26262E] text-[#9CA3AF]"
            }`}
          >
            Orders ({pendingOrdersCount} Pending)
          </button>
          <button
            type="button"
            onClick={() => setTab("bugs")}
            className={`px-3.5 py-1.5 text-xs font-mono uppercase border cursor-pointer shrink-0 whitespace-nowrap ${
              tab === "bugs"
                ? "bg-[#221410] border-[#DF4601] text-[#F3F4F6]"
                : openBugsCount > 0
                ? "bg-[#181210] border-[#DF4601]/60 text-[#F3F4F6]"
                : "bg-[#121214] border-[#26262E] text-[#9CA3AF]"
            }`}
          >
            Bug Reports ({openBugsCount} Open)
          </button>
          <button
            type="button"
            onClick={() => setTab("overseer")}
            className={`px-3.5 py-1.5 text-xs font-mono uppercase border cursor-pointer shrink-0 whitespace-nowrap ${
              tab === "overseer"
                ? "bg-[#152014] border-[#6BC349] text-[#F3F4F6]"
                : overseerReport?.overallStatus === "FAIL"
                ? "bg-[#22110C] border-[#DF4601] text-[#DF4601]"
                : "bg-[#121214] border-[#26262E] text-[#9CA3AF]"
            }`}
          >
            Overseer{overseerReport ? ` (${overseerReport.overallStatus})` : ""}
          </button>
          <button
            type="button"
            onClick={() => setTab("settings")}
            className={`px-3.5 py-1.5 text-xs font-mono uppercase border cursor-pointer shrink-0 whitespace-nowrap ${
              tab === "settings"
                ? "bg-[#152014] border-[#6BC349] text-[#F3F4F6]"
                : "bg-[#121214] border-[#26262E] text-[#9CA3AF]"
            }`}
          >
            Patreon, Contact &amp; Crew ({members.length})
          </button>
        </div>
      </div>

      {/* TAB 1: MARKETPLACE INVENTORY (FULL-WIDTH TIER BAR DIRECTLY UNDER ADMIN MENU) */}
      {tab === "inventory" && (
        <div className="flex flex-col gap-4">
          {/* Full-Width Tier Sub-Tabs + Live/Hidden Filter + + Add Marketplace Drop Button */}
          <div className="ore-panel px-3.5 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Inventory tiers">
                <button
                  type="button"
                  role="tab"
                  aria-selected={inventoryTierTab === "ALL"}
                  onClick={() => setInventoryTierTab("ALL")}
                  className={`px-3 py-1.5 text-[11px] font-mono uppercase border transition-colors cursor-pointer ${
                    inventoryTierTab === "ALL"
                      ? "bg-[#182419] border-[#6BC349] text-[#F3F4F6] font-bold"
                      : "bg-[#111216] border-[#26262E] text-[#9CA3AF] hover:text-[#F3F4F6]"
                  }`}
                >
                  All Tiers ({items.length})
                </button>
                {MARKETPLACE_TIERS.map((t) => {
                  const count = items.filter((it) => it.tier === t.tier).length;
                  const active = inventoryTierTab === t.tier;
                  return (
                    <button
                      key={t.tier}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setInventoryTierTab(t.tier)}
                      className="px-3 py-1.5 text-[11px] font-mono uppercase border transition-colors cursor-pointer"
                      style={
                        active
                          ? {
                              backgroundColor: t.bg,
                              borderColor: t.border,
                              color: t.accent,
                              fontWeight: 700,
                            }
                          : {
                              backgroundColor: "#111216",
                              borderColor: "#26262E",
                              color: "#9CA3AF",
                            }
                      }
                    >
                      Tier {t.roman} ({count})
                    </button>
                  );
                })}
              </div>

              <div className="hidden sm:block w-[1px] h-5 bg-[#26262E] mx-0.5" />

              {/* Live / Hidden Quick Filter */}
              <div className="flex items-center gap-1">
                {(["ALL", "LIVE", "HIDDEN"] as const).map((vis) => {
                  const tierPool =
                    inventoryTierTab === "ALL"
                      ? items
                      : items.filter((it) => it.tier === inventoryTierTab);
                  const c =
                    vis === "ALL"
                      ? tierPool.length
                      : vis === "LIVE"
                      ? tierPool.filter((it) => it.active).length
                      : tierPool.filter((it) => !it.active).length;
                  const active = inventoryVisFilter === vis;
                  return (
                    <button
                      key={vis}
                      type="button"
                      onClick={() => setInventoryVisFilter(vis)}
                      className={`px-2 py-1.5 text-[10px] font-mono uppercase border cursor-pointer transition-colors ${
                        active
                          ? vis === "LIVE"
                            ? "bg-[#142215] border-[#6BC349] text-[#6BC349] font-bold"
                            : vis === "HIDDEN"
                            ? "bg-[#1C1D22] border-[#9CA3AF] text-[#F3F4F6] font-bold"
                            : "bg-[#1A1B20] border-white/30 text-[#F3F4F6] font-bold"
                          : "bg-[#0E0F12] border-[#26262E] text-[#6B7280] hover:text-[#9CA3AF]"
                      }`}
                    >
                      {vis} ({c})
                    </button>
                  );
                })}
              </div>
            </div>

            {/* + Add Marketplace Drop Modal Trigger */}
            <button
              type="button"
              onClick={openAddDropModal}
              className="ore-btn ore-btn-primary px-3.5 py-2 font-mono text-xs font-bold uppercase tracking-[0.04em] inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Marketplace Drop</span>
            </button>
          </div>

          {/* Full-Width Tier-Grouped or Single-Tier Inventory List */}
          <div className="flex flex-col gap-4">
            {(() => {
              const tiersToRender =
                inventoryTierTab === "ALL"
                  ? MARKETPLACE_TIERS
                  : MARKETPLACE_TIERS.filter((t) => t.tier === inventoryTierTab);

              const renderItemCard = (item: MarketItemDto) => {
                const tierDef = getMarketplaceTier(item.tier);
                const photoCount = Math.max(
                  item.galleryImages?.length || 0,
                  item.imageUrl ? 1 : 0
                );
                return (
                  <div
                    key={item.id}
                    className={`ore-panel p-4 flex flex-wrap items-center justify-between gap-3 ${
                      !item.active ? "opacity-80" : ""
                    }`}
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <button
                        type="button"
                        onClick={() => openEditDropModal(item)}
                        title="Edit drop details & uploaded photos"
                        className="w-14 h-14 bg-[#0E0E12] border border-[#26262E] hover:border-[#6BC349] flex items-center justify-center shrink-0 overflow-hidden cursor-pointer transition-colors"
                      >
                        <img
                          src={item.imageUrl}
                          alt={item.title}
                          className={
                            item.imageUrl.startsWith("/assets/") &&
                            !item.imageUrl.includes("/archive/") &&
                            !item.imageUrl.includes("market-") &&
                            (item.imageUrl.endsWith(".svg") || item.imageUrl.endsWith(".png"))
                              ? "w-9 h-9 object-contain pixel-art"
                              : "w-full h-full object-contain p-0.5"
                          }
                        />
                      </button>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className="px-1.5 py-0.5 font-mono text-[10px] border font-bold"
                            style={{
                              borderColor: tierDef.border,
                              color: tierDef.accent,
                              backgroundColor: tierDef.bg,
                            }}
                          >
                            TIER {tierDef.roman}
                          </span>
                          <span
                            className={`px-1.5 py-0.5 font-mono text-[10px] border ${
                              item.active
                                ? "border-[#6BC349] text-[#6BC349]"
                                : "border-[#6B7280] text-[#6B7280]"
                            }`}
                          >
                            {item.active ? "LIVE" : "HIDDEN"}
                          </span>
                          <span className="font-mono text-[10px] text-[#9CA3AF]">
                            {item.itemType.replace("_", " ")} ·{" "}
                            {item.stock < 0 ? "UNLIMITED" : `${item.stock} IN STOCK`}
                            {` · ${photoCount} ${photoCount === 1 ? "PHOTO" : "PHOTOS"}`}
                          </span>
                        </div>
                        <h3 className="font-mc-ten text-base uppercase text-[#F3F4F6] truncate mt-0.5">
                          {item.title}
                        </h3>
                        <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                          <EmeraldAmount amount={item.priceEm} size="sm" className="text-[#6BC349] text-xs" />
                          <span className="font-mono text-[10px] text-[#9CA3AF] tabular-nums">
                            (≈ ${(item.priceEm / 1000).toFixed(2)} USD)
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 flex-wrap">
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          min={1}
                          aria-label={`Emerald price for ${item.title}`}
                          value={priceDrafts[item.id] ?? String(item.priceEm)}
                          onChange={(e) =>
                            setPriceDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))
                          }
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              const val = Math.max(1, Math.round(Number(priceDrafts[item.id]) || 0));
                              if (val !== item.priceEm) handlePatchItem(item.id, { priceEm: val });
                            }
                          }}
                          className="ore-input w-20 px-2 py-1 text-[11px] font-mono tabular-nums"
                        />
                        {Number(priceDrafts[item.id]) > 0 &&
                          Math.round(Number(priceDrafts[item.id])) !== item.priceEm && (
                            <button
                              type="button"
                              onClick={() =>
                                handlePatchItem(item.id, {
                                  priceEm: Math.max(1, Math.round(Number(priceDrafts[item.id]))),
                                })
                              }
                              className="ore-btn ore-btn-primary px-2 py-1 text-[10px] font-mono uppercase cursor-pointer"
                            >
                              Save
                            </button>
                          )}
                      </div>
                      <select
                        aria-label={`Tier for ${item.title}`}
                        value={item.tier}
                        onChange={(e) => handlePatchItem(item.id, { tier: Number(e.target.value) })}
                        className="ore-input px-2 py-1 text-[11px] font-mono"
                      >
                        {MARKETPLACE_TIERS.map((t) => (
                          <option key={t.tier} value={t.tier}>
                            T{t.tier} ({t.name})
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => openEditDropModal(item)}
                        className="ore-btn px-2.5 py-1 text-[11px] font-mono text-[#E2FD52] border-[#E2FD52]/50 hover:border-[#E2FD52] inline-flex items-center gap-1 cursor-pointer"
                        title="Edit drop details, cover photo & gallery uploads"
                      >
                        <Pencil className="w-3 h-3" />
                        <span>Edit / Photos</span>
                      </button>
                      <label className="ore-btn px-2.5 py-1 text-[11px] font-mono cursor-pointer">
                        <span>{uploadingForId === item.id ? "Uploading..." : "+ Photo"}</span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          onChange={(e) => handleAddPhotoToListing(item, e)}
                          className="hidden"
                        />
                      </label>
                      {item.stock >= 0 && (
                        <>
                          <button
                            type="button"
                            disabled={item.stock <= 0}
                            onClick={() =>
                              handlePatchItem(item.id, { stock: Math.max(0, item.stock - 1) })
                            }
                            className="ore-btn px-2.5 py-1 text-[11px] font-mono disabled:opacity-40 cursor-pointer"
                            title="Decrease stock by 1"
                          >
                            -1 Stock
                          </button>
                          <button
                            type="button"
                            onClick={() => handlePatchItem(item.id, { stock: item.stock + 1 })}
                            className="ore-btn px-2.5 py-1 text-[11px] font-mono cursor-pointer"
                            title="Increase stock by 1"
                          >
                            +1 Stock
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => handlePatchItem(item.id, { active: !item.active })}
                        className="ore-btn px-2.5 py-1 text-[11px] font-mono cursor-pointer"
                      >
                        {item.active ? "Hide" : "Show"}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteItem(item.id)}
                        className="ore-btn px-2 py-1 text-[#DF4601] cursor-pointer"
                        title="Delete item"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              };

              let totalShown = 0;
              const groups = tiersToRender.map((t) => {
                const groupItems = items
                  .filter((it) => it.tier === t.tier)
                  .filter((it) =>
                    inventoryVisFilter === "ALL"
                      ? true
                      : inventoryVisFilter === "LIVE"
                      ? it.active
                      : !it.active
                  )
                  .sort((a, b) => a.priceEm - b.priceEm);
                totalShown += groupItems.length;
                if (groupItems.length === 0) return null;
                const liveCount = groupItems.filter((i) => i.active).length;
                const hiddenCount = groupItems.length - liveCount;
                return (
                  <div key={t.tier} className="flex flex-col gap-2.5">
                    <div
                      className="px-3.5 py-1.5 border flex flex-wrap items-center justify-between gap-2"
                      style={{
                        borderColor: `${t.border}80`,
                        backgroundColor: t.bg,
                      }}
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className="font-mc-ten text-xs uppercase tracking-wider"
                          style={{ color: t.accent }}
                        >
                          TIER {t.roman} · {t.name}
                        </span>
                        <span className="font-mono text-[10px] text-[#9CA3AF]">
                          {t.minCheckIns === 0 ? "Day 1 Access" : `${t.minCheckIns}d Streak`}
                        </span>
                      </div>
                      <span className="font-mono text-[10px] text-[#EDEBE4] tabular-nums">
                        {liveCount} LIVE{hiddenCount > 0 ? ` · ${hiddenCount} HIDDEN` : ""}
                      </span>
                    </div>
                    {groupItems.map(renderItemCard)}
                  </div>
                );
              });

              if (totalShown === 0) {
                return (
                  <div className="ore-panel p-8 text-center text-xs font-mono text-[#9CA3AF]">
                    No {inventoryVisFilter !== "ALL" ? inventoryVisFilter.toLowerCase() + " " : ""}
                    items in{" "}
                    {inventoryTierTab === "ALL"
                      ? "inventory"
                      : `Tier ${getMarketplaceTier(inventoryTierTab).roman}`}
                    .
                  </div>
                );
              }
              return groups;
            })()}
          </div>

          {/* ADD / EDIT MARKETPLACE DROP & PHOTO UPLOADS MODAL */}
          {dropModalOpen && (
            <div
              className="fixed inset-0 z-50 bg-[#0A0A0C]/85 flex items-center justify-center p-4 overflow-y-auto"
              onClick={(e) => {
                if (e.target === e.currentTarget) closeDropModal();
              }}
            >
              <form
                onSubmit={handleSaveDropModal}
                className="ore-panel border-[#6BC349] max-w-2xl w-full p-5 sm:p-6 flex flex-col gap-4 my-auto max-h-[90vh] overflow-y-auto ore-scroll"
              >
                <div className="border-b border-[#26262E] pb-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    {editingItemId ? (
                      <Pencil className="w-4 h-4 text-[#E2FD52]" />
                    ) : (
                      <Plus className="w-4 h-4 text-[#6BC349]" />
                    )}
                    <h2 className="font-mc-ten text-lg uppercase text-[#F3F4F6]">
                      {editingItemId ? "EDIT MARKETPLACE DROP & PHOTOS" : "ADD MARKETPLACE DROP"}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={closeDropModal}
                    aria-label="Close modal"
                    className="p-1.5 border border-[#26262E] text-[#9CA3AF] hover:text-[#F3F4F6] hover:border-white/25 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* FULL UPLOADED PHOTO MANAGER (Add, Reorder, Set Cover, Remove) */}
                <div className="flex flex-col gap-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="micro-label">
                      Uploaded Photos ({galleryImages.length} / 8) — Click Star to Set Cover
                    </label>
                    <label className="ore-btn px-2.5 py-1 text-[11px] font-mono text-[#6BC349] border-[#6BC349]/60 cursor-pointer inline-flex items-center gap-1.5">
                      <Upload className="w-3.5 h-3.5" />
                      <span>{uploading ? "Uploading..." : "Upload Photo(s)"}</span>
                      <input
                        type="file"
                        multiple
                        accept="image/png,image/jpeg,image/webp"
                        onChange={handleItemImageUpload}
                        className="hidden"
                      />
                    </label>
                  </div>

                  {galleryImages.length > 0 ? (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      {galleryImages.map((u, idx) => {
                        const isCover = imageUrl === u;
                        return (
                          <div
                            key={`${u}-${idx}`}
                            className={`bg-[#0D0E12] border p-1.5 flex flex-col gap-1.5 ${
                              isCover ? "border-[#6BC349]" : "border-[#26262E]"
                            }`}
                          >
                            <div className="relative aspect-square bg-[#09090B] overflow-hidden border border-[#26262E]">
                              <img src={u} alt={`Photo ${idx + 1}`} className="w-full h-full object-contain" />
                              {isCover && (
                                <span className="absolute top-1 left-1 px-1.5 py-0.5 bg-[#6BC349] text-[#09090A] font-mono text-[9px] font-bold uppercase">
                                  COVER
                                </span>
                              )}
                            </div>
                            <div className="flex items-center justify-between gap-1">
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  disabled={idx === 0}
                                  onClick={() => handleMoveGalleryPhoto(idx, -1)}
                                  title="Move photo left"
                                  className="p-1 bg-[#16171C] border border-[#26262E] text-[#9CA3AF] hover:text-[#F3F4F6] disabled:opacity-30 cursor-pointer"
                                >
                                  <ArrowLeft className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === galleryImages.length - 1}
                                  onClick={() => handleMoveGalleryPhoto(idx, 1)}
                                  title="Move photo right"
                                  className="p-1 bg-[#16171C] border border-[#26262E] text-[#9CA3AF] hover:text-[#F3F4F6] disabled:opacity-30 cursor-pointer"
                                >
                                  <ArrowRight className="w-3 h-3" />
                                </button>
                                {!isCover && (
                                  <button
                                    type="button"
                                    onClick={() => handleSetCoverPhoto(u)}
                                    title="Set as main cover photo"
                                    className="p-1 bg-[#16171C] border border-[#26262E] text-[#E2FD52] hover:border-[#E2FD52] cursor-pointer"
                                  >
                                    <Star className="w-3 h-3" />
                                  </button>
                                )}
                              </div>
                              <button
                                type="button"
                                onClick={() => handleRemoveGalleryPhoto(u)}
                                title="Remove photo"
                                className="p-1 bg-[#16171C] border border-[#26262E] text-[#DF4601] hover:border-[#DF4601] cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <label className="ore-slot p-4 flex items-center gap-3 cursor-pointer hover:border-[#6BC349]">
                      <img src={imageUrl} alt="" className="w-12 h-12 object-cover border border-[#26262E]" />
                      <div className="text-xs font-mono text-[#9CA3AF]">
                        <Upload className="w-4 h-4 inline mr-1.5 text-[#6BC349]" />
                        {uploading ? "Uploading..." : "Click to upload drop photo(s) to cloud"}
                      </div>
                      <input
                        type="file"
                        multiple
                        accept="image/png,image/jpeg,image/webp"
                        onChange={handleItemImageUpload}
                        className="hidden"
                      />
                    </label>
                  )}

                  {/* Optional Direct Cover URL Override */}
                  <div>
                    <label className="micro-label block mb-1 text-[10px]">
                      Primary Cover Image Path / URL
                    </label>
                    <input
                      type="text"
                      value={imageUrl}
                      onChange={(e) => setImageUrl(e.target.value)}
                      placeholder="/assets/market-starbucks-5.png or https://..."
                      className="ore-input w-full px-3 py-1.5 text-[11px] font-mono text-[#9CA3AF]"
                    />
                  </div>
                </div>

                <div>
                  <label className="micro-label block mb-1">Title *</label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Minecraft Official Magazine Issue"
                    className="ore-input w-full px-3 py-2 text-xs font-mono"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label className="micro-label block mb-1">Prize Tier *</label>
                    <select
                      value={tier}
                      onChange={(e) => setTier(Number(e.target.value) as MarketTierNumber)}
                      className="ore-input w-full px-2 py-2 text-xs font-mono"
                    >
                      {MARKETPLACE_TIERS.map((t) => (
                        <option key={t.tier} value={t.tier}>
                          Tier {t.roman} · {t.name} ({t.minCheckIns === 0 ? "Day 1" : `${t.minCheckIns}d`})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="micro-label block mb-1">Type</label>
                    <select
                      value={itemType}
                      onChange={(e) => setItemType(e.target.value as MarketItemType)}
                      className="ore-input w-full px-2 py-2 text-xs font-mono"
                    >
                      <option value="PHYSICAL">Physical</option>
                      <option value="DIGITAL">Digital</option>
                      <option value="REALM_PERK">Realm Perk</option>
                    </select>
                  </div>
                  <div>
                    <label className="micro-label block mb-1">Visibility</label>
                    <select
                      value={activeDraft ? "LIVE" : "HIDDEN"}
                      onChange={(e) => setActiveDraft(e.target.value === "LIVE")}
                      className="ore-input w-full px-2 py-2 text-xs font-mono"
                    >
                      <option value="LIVE">Live in Storefront</option>
                      <option value="HIDDEN">Hidden (Draft)</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="micro-label block mb-1">Emerald Price (1,000 EM = $1)</label>
                    <input
                      type="number"
                      required
                      min={1}
                      value={priceEm}
                      onChange={(e) => setPriceEm(e.target.value)}
                      className="ore-input w-full px-2.5 py-2 text-xs font-mono tabular-nums"
                    />
                    <div className="font-mono text-[10px] text-[#9CA3AF] mt-1 tabular-nums">
                      ≈ ${(Math.max(0, Number(priceEm) || 0) / 1000).toFixed(2)} USD · Fits Tier{" "}
                      {getMarketplaceTier(getSuggestedTierForEmeralds(Number(priceEm) || 0)).roman}
                    </div>
                  </div>
                  <div>
                    <label className="micro-label block mb-1">Stock (-1 = ∞)</label>
                    <input
                      type="number"
                      required
                      min={-1}
                      value={stock}
                      onChange={(e) => setStock(e.target.value)}
                      className="ore-input w-full px-2.5 py-2 text-xs font-mono tabular-nums"
                    />
                  </div>
                </div>

                <div>
                  <label className="micro-label block mb-1">Sizes / Variants (comma separated)</label>
                  <input
                    type="text"
                    value={variantsCsv}
                    onChange={(e) => setVariantsCsv(e.target.value)}
                    placeholder="S, M, L, XL (or leave blank)"
                    className="ore-input w-full px-3 py-2 text-xs font-mono"
                  />
                </div>

                <div>
                  <label className="micro-label block mb-1">Description</label>
                  <textarea
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Material, shipping notes, or perk details..."
                    className="ore-input w-full px-3 py-2 text-xs font-mono"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#26262E]">
                  <button
                    type="button"
                    onClick={closeDropModal}
                    className="ore-btn px-4 py-2 text-xs font-mono uppercase text-[#9CA3AF] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={creating || uploading}
                    className="ore-btn ore-btn-primary px-5 py-2 font-mono text-xs font-bold tracking-[0.04em] uppercase cursor-pointer"
                  >
                    {creating
                      ? "Saving..."
                      : editingItemId
                      ? "Save Drop Changes"
                      : "Publish Marketplace Drop"}
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: ORDER FULFILLMENT QUEUE (ORGANIZED BY TIER) */}
      {tab === "orders" && (
        <div className="flex flex-col gap-3.5">
          {/* Tier Filter Sub-Tabs for Fulfillment Orders */}
          <div className="ore-panel p-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setOrderTierTab("ALL")}
                className={`px-2.5 py-1.5 text-[11px] font-mono uppercase border cursor-pointer ${
                  orderTierTab === "ALL"
                    ? "bg-[#182419] border-[#6BC349] text-[#F3F4F6] font-bold"
                    : "bg-[#111216] border-[#26262E] text-[#9CA3AF] hover:text-[#F3F4F6]"
                }`}
              >
                All Orders ({orders.length})
              </button>
              {MARKETPLACE_TIERS.map((t) => {
                const cnt = orders.filter((o) => (o.tier || 1) === t.tier).length;
                const active = orderTierTab === t.tier;
                return (
                  <button
                    key={t.tier}
                    type="button"
                    onClick={() => setOrderTierTab(t.tier)}
                    className="px-2.5 py-1.5 text-[11px] font-mono uppercase border cursor-pointer"
                    style={
                      active
                        ? { backgroundColor: t.bg, borderColor: t.border, color: t.accent, fontWeight: 700 }
                        : { backgroundColor: "#111216", borderColor: "#26262E", color: "#9CA3AF" }
                    }
                  >
                    Tier {t.roman} ({cnt})
                  </button>
                );
              })}
            </div>
            <span className="font-mono text-[10px] text-[#9CA3AF] uppercase">
              {pendingOrdersCount} pending fulfillment
            </span>
          </div>

          {(() => {
            const visibleOrders =
              orderTierTab === "ALL"
                ? [...orders].sort((a, b) => (a.tier || 1) - (b.tier || 1))
                : orders.filter((o) => (o.tier || 1) === orderTierTab);

            if (visibleOrders.length === 0) {
              return (
                <div className="ore-panel p-8 text-center text-xs font-mono text-[#9CA3AF]">
                  No redemption orders in{" "}
                  {orderTierTab === "ALL"
                    ? "the queue"
                    : `Tier ${getMarketplaceTier(orderTierTab).roman}`}{" "}
                  yet.
                </div>
              );
            }

            return visibleOrders.map((ord) => {
              const ordTier = getMarketplaceTier(ord.tier || 1);
              return (
                <div key={ord.id} className="ore-panel p-4 flex flex-col gap-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap font-mono text-xs">
                        <span
                          className="px-1.5 py-0.5 text-[10px] border font-bold uppercase"
                          style={{
                            borderColor: ordTier.border,
                            color: ordTier.accent,
                            backgroundColor: ordTier.bg,
                          }}
                        >
                          TIER {ordTier.roman}
                        </span>
                        <span className="px-2 py-0.5 border border-[#E2FD52] text-[#E2FD52] text-[10px] uppercase">
                          {ord.status}
                        </span>
                        <span className="text-[#9CA3AF]">#{ord.id}</span>
                        <strong className="text-[#F3F4F6]">{ord.gamertag}</strong>
                        <span className="text-[#9CA3AF]">(Discord: {ord.discordHandle})</span>
                      </div>
                      <h3 className="font-mc-ten text-lg uppercase text-[#F3F4F6] mt-1">
                        {ord.itemTitle} {ord.variant ? `(${ord.variant})` : ""}
                      </h3>
                      <div className="font-mono text-xs text-[#9CA3AF] mt-1">
                        Delivery: <strong className="text-[#F3F4F6]">{ord.deliveryMethod}</strong> · Private Note:{" "}
                        <span className="text-[#EDEBE4]">{ord.deliveryNotes || "None provided"}</span>
                      </div>
                    </div>
                    <EmeraldAmount amount={ord.priceEm} size="md" className="text-[#6BC349] font-bold" />
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[#26262E]">
                    <input
                      type="text"
                      value={trackingDrafts[ord.id] ?? ""}
                      onChange={(e) =>
                        setTrackingDrafts((prev) => ({ ...prev, [ord.id]: e.target.value }))
                      }
                      placeholder="Tracking # or DM confirmation note..."
                      className="ore-input flex-1 min-w-[220px] px-3 py-1.5 text-xs font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => handleUpdateOrder(ord.id, "FULFILLED")}
                      className="ore-btn px-3 py-1.5 text-xs font-mono uppercase text-[#38BDF8] border-[#38BDF8]/60"
                    >
                      Mark Shipped / Sent
                    </button>
                    <button
                      type="button"
                      onClick={() => handleUpdateOrder(ord.id, "COMPLETED")}
                      className="ore-btn ore-btn-primary px-3 py-1.5 text-xs font-mono uppercase"
                    >
                      Complete ✓
                    </button>
                    {ord.status !== "REFUNDED" && (
                      <button
                        type="button"
                        onClick={() => handleUpdateOrder(ord.id, "REFUNDED")}
                        className="ore-btn px-3 py-1.5 text-xs font-mono uppercase text-[#DF4601]"
                      >
                        Refund + Restock
                      </button>
                    )}
                  </div>
                </div>
              );
            });
          })()}
        </div>
      )}

      {/* TAB 3: PATREON SUPPORTERS, INVITE CODE & CREW ROSTER */}
      {tab === "settings" && (
        <div className="flex flex-col gap-5">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
            <form onSubmit={handleSavePatreonSettings} className="ore-panel p-5 flex flex-col gap-3">
              <div className="flex items-center gap-2 border-b border-[#26262E] pb-2.5">
                <Heart className="w-4 h-4 text-[#E2FD52]" />
                <h2 className="font-mc-ten text-base uppercase text-[#F3F4F6]">
                  PATREON REALM SUPPORTERS
                </h2>
              </div>
              <p className="text-xs text-[#9CA3AF] leading-relaxed">
                Connect your Patreon membership page so members who support the Realm &amp; monthly prize drops sync automatically via Discord.
              </p>

              <div>
                <label className="micro-label block mb-1">Patreon Page URL</label>
                <input
                  type="url"
                  value={patreonUrl}
                  onChange={(e) => setPatreonUrl(e.target.value)}
                  placeholder="https://www.patreon.com/yourpage"
                  className="ore-input w-full px-3 py-2 text-xs font-mono"
                />
              </div>

              <div>
                <label className="micro-label block mb-1">Minecraft Bedrock Realm Link</label>
                <input
                  type="url"
                  value={realmUrl}
                  onChange={(e) => setRealmUrl(e.target.value)}
                  placeholder="https://realms.gg/..."
                  className="ore-input w-full px-3 py-2 text-xs font-mono"
                />
              </div>

              <div>
                <label className="micro-label block mb-1">Discord Server Invite URL</label>
                <input
                  type="url"
                  value={discordUrl}
                  onChange={(e) => setDiscordUrl(e.target.value)}
                  placeholder="https://discord.gg/..."
                  className="ore-input w-full px-3 py-2 text-xs font-mono"
                />
              </div>

              <div>
                <label className="micro-label block mb-1">
                  Support / Contact Email (shown on /about)
                </label>
                <input
                  type="email"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  placeholder="chibizonerealm@gmail.com"
                  className="ore-input w-full px-3 py-2 text-xs font-mono"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="micro-label block mb-1">Monthly Tier ($ USD)</label>
                  <input
                    type="number"
                    min={1}
                    max={500}
                    value={tierPriceUsd}
                    onChange={(e) => setTierPriceUsd(e.target.value)}
                    className="ore-input w-full px-3 py-2 text-xs font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="micro-label block mb-1">Monthly Goal ($ USD)</label>
                  <input
                    type="number"
                    min={5}
                    max={10000}
                    value={goalUsd}
                    onChange={(e) => setGoalUsd(e.target.value)}
                    className="ore-input w-full px-3 py-2 text-xs font-mono tabular-nums"
                  />
                </div>
              </div>

              <label className="ore-slot p-3 flex items-center justify-between gap-3 cursor-pointer">
                <div>
                  <div className="text-xs font-mono text-[#F3F4F6]">
                    Require Supporter for Marketplace
                  </div>
                  <div className="text-[10px] text-[#9CA3AF] mt-0.5">
                    Unpaid crew can still use Atlas, Archive, Check-Ins &amp; Loot Reel freely.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={requireForMarket}
                  onChange={(e) => setRequireForMarket(e.target.checked)}
                  className="w-4 h-4 accent-[#6BC349] shrink-0"
                />
              </label>

              <label className="ore-slot p-3 flex items-center justify-between gap-3 cursor-pointer">
                <div>
                  <div className="text-xs font-mono text-[#F3F4F6]">
                    Only Show Direct Realm Link to Verified Members
                  </div>
                  <div className="text-[10px] text-[#9CA3AF] mt-0.5">
                    Leave off for public access; turn on to require Discord sign-in + invite code first.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={requireVerifiedForRealmLink}
                  onChange={(e) => setRequireVerifiedForRealmLink(e.target.checked)}
                  className="w-4 h-4 accent-[#6BC349] shrink-0"
                />
              </label>

              <div className="ore-slot p-2.5 flex flex-col gap-1">
                <span className="font-mono text-[10px] text-[#9CA3AF] uppercase">
                  Patreon Webhook Endpoint
                </span>
                <div className="flex items-center justify-between gap-2">
                  <code className="text-[10px] font-mono text-[#6BC349] truncate">
                    https://chibizonerealm.com/api/webhooks/patreon
                  </code>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard
                        ?.writeText("https://chibizonerealm.com/api/webhooks/patreon")
                        .catch(() => {});
                      notify("Copied Patreon Webhook URL!", "emerald");
                    }}
                    className="ore-btn px-2 py-1 text-[10px] font-mono shrink-0"
                    title="Copy webhook URL"
                  >
                    <Copy className="w-3 h-3" />
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={savingPatreon}
                className="ore-btn ore-btn-primary w-full py-2 font-mono text-xs font-bold tracking-[0.04em] uppercase"
              >
                {savingPatreon ? "Saving..." : "Save Patreon Settings"}
              </button>
            </form>

            <div className="flex flex-col gap-5">
            <div className="ore-panel p-5 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2 border-b border-[#26262E] pb-2.5">
                <div className="flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-[#E2FD52]" />
                  <h2 className="font-mc-ten text-base uppercase text-[#F3F4F6]">
                    SINGLE-USE INVITE CODES
                  </h2>
                </div>
                <span className="font-mono text-[10px] text-[#6BC349] uppercase">
                  {inviteTokens.filter((t) => t.active && t.usedCount < t.maxUses).length} ACTIVE
                </span>
              </div>

              <label className="ore-slot p-3 flex items-center justify-between gap-3 cursor-pointer">
                <div>
                  <div className="text-xs font-mono text-[#F3F4F6]">
                    Single-Use Codes Only (Anti-Alt Mode)
                  </div>
                  <div className="text-[10px] text-[#9CA3AF] mt-0.5">
                    Disables shared code ({inviteCode}) so each friend needs a personal 1-time invite code.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={requireSingleUseInvite}
                  onChange={(e) => handleToggleSingleUseOnly(e.target.checked)}
                  className="w-4 h-4 accent-[#6BC349] shrink-0"
                />
              </label>

              <form onSubmit={handleCreateInviteToken} className="flex flex-col gap-2">
                <div className="grid grid-cols-12 gap-2">
                  <input
                    type="text"
                    maxLength={80}
                    value={inviteNote}
                    onChange={(e) => setInviteNote(e.target.value)}
                    placeholder="Label (e.g. For Alex)"
                    className="ore-input col-span-8 px-2.5 py-1.5 text-xs font-mono"
                  />
                  <input
                    type="number"
                    min={1}
                    max={25}
                    value={inviteMaxUses}
                    onChange={(e) => setInviteMaxUses(e.target.value)}
                    title="Max uses (1 = single-use)"
                    className="ore-input col-span-4 px-2.5 py-1.5 text-xs font-mono tabular-nums"
                  />
                </div>
                <button
                  type="submit"
                  disabled={generatingInvite}
                  className="ore-btn ore-btn-primary w-full py-2 font-mono text-xs font-bold tracking-[0.04em] uppercase"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{generatingInvite ? "Generating..." : "Generate & Copy 1-Time Code"}</span>
                </button>
              </form>

              {inviteTokens.length > 0 && (
                <div className="flex flex-col gap-1.5 max-h-56 overflow-y-auto pt-1">
                  {inviteTokens.slice(0, 15).map((tok) => {
                    const isOpen = tok.active && tok.usedCount < tok.maxUses;
                    return (
                      <div
                        key={tok.code}
                        className="ore-slot px-2.5 py-2 flex items-center justify-between gap-2 text-[11px] font-mono"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span
                              className={`font-bold ${
                                isOpen ? "text-[#E2FD52]" : "text-[#6B7280] line-through"
                              }`}
                            >
                              {tok.code}
                            </span>
                            <span
                              className={`px-1 py-0.5 text-[9px] border uppercase ${
                                isOpen
                                  ? "border-[#6BC349]/60 text-[#6BC349] bg-[#122013]"
                                  : "border-[#26262E] text-[#6B7280]"
                              }`}
                            >
                              {tok.usedCount}/{tok.maxUses} {isOpen ? "OPEN" : "USED"}
                            </span>
                          </div>
                          <div className="text-[10px] text-[#9CA3AF] truncate mt-0.5">
                            {tok.note || "No label"}
                            {tok.usedByGamertags.length > 0
                              ? ` · Claimed by ${tok.usedByGamertags.join(", ")}`
                              : ""}
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          {isOpen && (
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard?.writeText(tok.code).catch(() => {});
                                notify(`Copied ${tok.code}`, "emerald");
                              }}
                              className="ore-btn px-1.5 py-1 text-[10px]"
                              title="Copy code"
                            >
                              <Copy className="w-3 h-3" />
                            </button>
                          )}
                          {isOpen && (
                            <button
                              type="button"
                              onClick={() => handleRevokeInviteToken(tok.code)}
                              className="ore-btn px-1.5 py-1 text-[#DF4601]"
                              title="Revoke invite code"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Legacy Shared Master Code (collapsible-style compact block) */}
              <form
                onSubmit={handleRotateInviteCode}
                className="border-t border-[#26262E] pt-3 mt-1 flex flex-col gap-2"
              >
                <div className="flex items-center justify-between text-[10px] font-mono">
                  <span className="text-[#9CA3AF] uppercase">
                    Shared Master Code {requireSingleUseInvite ? "(DISABLED)" : "(ACTIVE)"}
                  </span>
                  <strong
                    className={
                      requireSingleUseInvite
                        ? "text-[#6B7280] line-through"
                        : "text-[#E2FD52] tracking-widest"
                    }
                  >
                    {inviteCode}
                  </strong>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    required
                    minLength={4}
                    maxLength={32}
                    value={newInviteCode}
                    onChange={(e) => setNewInviteCode(e.target.value.toUpperCase())}
                    className="ore-input flex-1 px-2.5 py-1.5 text-xs font-mono uppercase"
                  />
                  <button
                    type="submit"
                    className="ore-btn px-3 py-1.5 text-[10px] font-mono uppercase shrink-0"
                  >
                    Rotate
                  </button>
                </div>
              </form>
            </div>

            {/* Live World Atlas Map Snapshot Slot */}
            <div className="ore-panel p-5 flex flex-col gap-3">
              <div className="border-b border-[#26262E] pb-2.5 flex items-center justify-between gap-2">
                <h2 className="font-mc-ten text-base uppercase text-[#F3F4F6]">
                  LIVE WORLD ATLAS MAP
                </h2>
                <span className="font-mono text-[10px] text-[#6BC349] uppercase">
                  ZERO-PUSH SYNC
                </span>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-20 h-20 bg-[#0A0A0C] border border-[#26262E] shrink-0 overflow-hidden">
                  <img
                    src={mapSnapshot?.imageUrl || "/assets/map/overworld-day.webp"}
                    alt="Current World Atlas Map"
                    className="w-full h-full object-cover pixel-art"
                  />
                </div>
                <div className="min-w-0 flex flex-col gap-1 text-[11px] font-mono">
                  <div className="text-[#F3F4F6] truncate">
                    {mapSnapshot?.sourceLabel || "Bundled Snapshot"}
                  </div>
                  <div className="text-[#9CA3AF] tabular-nums">
                    {mapSnapshot?.updatedAt
                      ? `Updated ${new Date(mapSnapshot.updatedAt).toLocaleString()}`
                      : "Waiting for first live sync"}
                  </div>
                  {mapSnapshot?.tileManifest && (
                    <div className="text-[#E2FD52] text-[10px] uppercase tabular-nums">
                      DEEP-ZOOM TILES ACTIVE ·{" "}
                      {Object.values(mapSnapshot.tileManifest.tiles).reduce(
                        (acc, list) => acc + list.length,
                        0
                      )}{" "}
                      SUPER-TILES (Z{mapSnapshot.tileManifest.minZoom}..+{mapSnapshot.tileManifest.maxZoom})
                    </div>
                  )}
                  <label className="ore-btn ore-btn-primary px-3 py-1.5 text-[10px] font-mono uppercase mt-1 self-start cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{uploadingMap ? "Uploading Map..." : "Upload Map (.webp / .png)"}</span>
                    <input
                      type="file"
                      accept="image/webp,image/png,image/jpeg"
                      onChange={handleUploadMapSnapshot}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>
              <p className="text-[11px] text-[#9CA3AF] leading-relaxed">
                Updated automatically whenever your PC watcher detects a fresh Minecraft Bedrock Realm download, or drop a rendered <code className="text-[#F3F4F6]">overworld-day.webp</code> here anytime.
              </p>
            </div>
            </div>
          </div>

          <div className="ore-panel overflow-hidden">
            <div className="px-4 py-3 border-b border-[#26262E] flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-mc-ten text-base uppercase text-[#F3F4F6]">
                  REGISTERED MEMBERS &amp; ANTI-ALT MONITOR
                </h2>
                <p className="text-[11px] text-[#9CA3AF] mt-0.5">
                  Mark Patreon counts toward the Community Fund &amp; unlocks Marketplace. Grant Comp unlocks Marketplace without counting as paid. Freeze Alt blocks check-ins, spins, and redemptions.
                </p>
              </div>
              <div className="flex items-center gap-2">
                {flaggedMembersCount > 0 && (
                  <span className="px-2 py-0.5 bg-[#22110C] border border-[#DF4601] font-mono text-[10px] font-bold text-[#DF4601] uppercase tabular-nums">
                    {flaggedMembersCount} FLAGGED / FROZEN
                  </span>
                )}
                <span className="font-mono text-xs text-[#9CA3AF] tabular-nums">
                  {members.length} ACCOUNTS
                </span>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-left font-mono text-xs tabular-nums border-collapse">
                <thead className="bg-[#16161A] border-b border-[#26262E] text-[10px] uppercase text-[#9CA3AF]">
                  <tr>
                    <th className="px-4 py-2.5 text-left">Gamertag &amp; Signals</th>
                    <th className="px-3 py-2.5 text-left whitespace-nowrap w-[118px]">Supporter</th>
                    <th className="px-3 py-2.5 text-center whitespace-nowrap w-[68px]">Tier</th>
                    <th className="px-3 py-2.5 text-right whitespace-nowrap w-[112px]">Emeralds</th>
                    <th className="px-3 py-2.5 text-right whitespace-nowrap w-[116px]">Streak</th>
                    <th className="px-4 py-2.5 text-right whitespace-nowrap w-[280px]">Controls</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#26262E]">
                  {members.map((m) => {
                    const mTier = getUnlockedTier(m.streakDays);
                    const sec = m.security;
                    const isFrozen = m.accountStatus === "FROZEN";
                    const hasAntiAltPills = Boolean(
                      isFrozen ||
                        (sec && sec.sameDeviceWith.length > 0) ||
                        (sec && sec.sameDeviceWith.length === 0 && sec.sameNetworkWith.length > 0) ||
                        (sec && sec.discordAccountAgeDays !== null && sec.discordAccountAgeDays < 30)
                    );
                    return (
                      <tr
                        key={m.userId}
                        className={
                          isFrozen
                            ? "bg-[#190F0E] hover:bg-[#201312]"
                            : sec?.riskLevel === "ALT_LIKELY"
                            ? "bg-[#1A140D] hover:bg-[#221A10]"
                            : "hover:bg-[#18181C]"
                        }
                      >
                        <td className="px-4 py-2.5 align-middle">
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              value={memberTagDrafts[m.userId] ?? ""}
                              onChange={(e) =>
                                setMemberTagDrafts((prev) => ({
                                  ...prev,
                                  [m.userId]: e.target.value,
                                }))
                              }
                              placeholder="Set Gamertag"
                              maxLength={24}
                              className={`ore-input w-40 px-2 py-1 text-xs font-mono ${
                                !m.gamertag ? "border-[#E2FD52]" : ""
                              }`}
                            />
                            {(memberTagDrafts[m.userId] ?? "").trim() !== (m.gamertag || "") && (
                              <button
                                type="button"
                                onClick={() => handleSaveMemberGamertag(m)}
                                className="ore-btn ore-btn-primary h-7 px-2 text-[10px] font-mono uppercase whitespace-nowrap"
                              >
                                Save
                              </button>
                            )}
                          </div>
                          <div className="text-[10px] text-[#9CA3AF] mt-1 flex items-center gap-1.5 flex-wrap">
                            <span>@{m.discordUsername}</span>
                            {m.inviteCodeUsed && (
                              <span className="text-[#6B7280]">· {m.inviteCodeUsed}</span>
                            )}
                          </div>
                          {(m.email || m.discordId) && (
                            <div className="flex items-center gap-x-2 flex-wrap text-[10px] text-[#6B7280] font-mono mt-0.5">
                              {m.email && <span className="break-all">{m.email}</span>}
                              {m.discordId && <span className="tabular-nums">ID: {m.discordId}</span>}
                            </div>
                          )}
                          {/* Anti-Alt Overlap & Integrity Pills */}
                          {hasAntiAltPills && (
                            <div className="flex items-center gap-1 flex-wrap mt-1">
                              {isFrozen && (
                                <span className="px-1.5 py-0.5 bg-[#22110C] border border-[#DF4601] text-[9px] font-bold text-[#DF4601] uppercase inline-flex items-center gap-1">
                                  <Ban className="w-2.5 h-2.5" />
                                  FROZEN
                                </span>
                              )}
                              {sec && sec.sameDeviceWith.length > 0 && (
                                <span
                                  className="px-1.5 py-0.5 bg-[#22110C] border border-[#DF4601] text-[9px] font-bold text-[#DF4601] uppercase inline-flex items-center gap-1"
                                  title={`Exact same browser/device cookie seen on: ${sec.sameDeviceWith.join(", ")}`}
                                >
                                  <AlertTriangle className="w-2.5 h-2.5" />
                                  ALT DEVICE: {sec.sameDeviceWith.slice(0, 2).join(", ")}
                                </span>
                              )}
                              {sec &&
                                sec.sameDeviceWith.length === 0 &&
                                sec.sameNetworkWith.length > 0 && (
                                  <span
                                    className="px-1.5 py-0.5 bg-[#1E2110] border border-[#E2FD52]/70 text-[9px] font-bold text-[#E2FD52] uppercase inline-flex items-center gap-1"
                                    title={`Shared Wi-Fi / IP hash with: ${sec.sameNetworkWith.join(", ")} (could be alt or roommate)`}
                                  >
                                    <AlertTriangle className="w-2.5 h-2.5" />
                                    SAME IP: {sec.sameNetworkWith.slice(0, 2).join(", ")}
                                  </span>
                                )}
                              {sec &&
                                sec.discordAccountAgeDays !== null &&
                                sec.discordAccountAgeDays < 30 && (
                                  <span className="px-1.5 py-0.5 bg-[#181612] border border-[#DF4601]/60 text-[9px] text-[#E2FD52] uppercase">
                                    NEW DISCORD ({sec.discordAccountAgeDays}D)
                                  </span>
                                )}
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-2.5 align-middle whitespace-nowrap">
                          <span
                            className={`inline-flex items-center justify-center whitespace-nowrap px-2 py-0.5 text-[10px] border font-bold leading-none ${
                              m.supporterStatus === "ACTIVE"
                                ? "border-[#6BC349] text-[#6BC349] bg-[#122013]"
                                : m.supporterStatus === "COMP"
                                ? "border-[#E2FD52] text-[#E2FD52] bg-[#1E2110]"
                                : "border-[#26262E] text-[#6B7280]"
                            }`}
                          >
                            {m.supporterStatus === "ACTIVE"
                              ? "PATREON ✓"
                              : m.supporterStatus === "COMP"
                              ? m.role === "OPERATOR"
                                ? "FOUNDER ✓"
                                : "COMMUNITY ✓"
                              : "FREE"}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 align-middle text-center whitespace-nowrap">
                          <span
                            className="inline-flex items-center justify-center whitespace-nowrap px-2 py-0.5 text-[10px] border font-bold leading-none"
                            style={{
                              borderColor: mTier.border,
                              color: mTier.accent,
                              backgroundColor: mTier.bg,
                            }}
                          >
                            T{mTier.tier}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 align-middle text-right whitespace-nowrap text-[#6BC349]">
                          <div className="inline-flex items-center justify-end">
                            <EmeraldAmount amount={m.emeraldBalance} size="sm" />
                          </div>
                        </td>
                        <td className="px-3 py-2.5 align-middle text-right whitespace-nowrap text-[#9CA3AF]">
                          <span className="text-[#F3F4F6]">{m.streakDays}d</span>
                          <span className="text-[10px] text-[#6B7280] ml-1">({m.totalCheckIns} tot)</span>
                        </td>
                        <td className="px-4 py-2.5 align-middle text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1.5 flex-nowrap">
                            {m.supporterStatus !== "ACTIVE" && (
                              <button
                                type="button"
                                onClick={() => handleSetSupporterStatus(m, "ACTIVE")}
                                title="Mark as Paid Patreon Supporter (counts toward Community Fund & unlocks Marketplace)"
                                className="ore-btn h-7 px-2.5 text-[10px] font-mono uppercase whitespace-nowrap border-[#6BC349]/70 text-[#6BC349]"
                              >
                                Mark Patreon
                              </button>
                            )}
                            {m.supporterStatus === "INACTIVE" && (
                              <button
                                type="button"
                                onClick={() => handleSetSupporterStatus(m, "COMP")}
                                title="Grant free COMP Marketplace access (does not count as paid Patreon)"
                                className="ore-btn h-7 px-2.5 text-[10px] font-mono uppercase whitespace-nowrap"
                              >
                                Grant Comp
                              </button>
                            )}
                            {(m.supporterStatus === "ACTIVE" || m.supporterStatus === "COMP") && (
                              <button
                                type="button"
                                onClick={() => handleSetSupporterStatus(m, "INACTIVE")}
                                title="Revoke Marketplace redemption access (keeps free site access)"
                                className="ore-btn h-7 px-2.5 text-[10px] font-mono uppercase whitespace-nowrap"
                              >
                                Revoke
                              </button>
                            )}
                            {m.role !== "OPERATOR" && (
                              <>
                                <span className="w-px h-4 bg-[#26262E] mx-0.5 shrink-0" aria-hidden="true" />
                                <button
                                  type="button"
                                  onClick={() => handleToggleFreezeMember(m)}
                                  title={
                                    isFrozen
                                      ? "Unfreeze account so member can check in & spin again"
                                      : "Freeze alt/duplicate account (blocks check-ins, spins & redemptions)"
                                  }
                                  className={`ore-btn h-7 px-2.5 text-[10px] font-mono uppercase whitespace-nowrap ${
                                    isFrozen
                                      ? "border-[#6BC349] text-[#6BC349]"
                                      : "text-[#DF4601] border-[#DF4601]/50"
                                  }`}
                                >
                                  {isFrozen ? "Unfreeze" : "Freeze Alt"}
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: BUG REPORTS INBOX */}
      {tab === "bugs" && (
        <div className="flex flex-col gap-4">
          <div className="ore-panel p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Bug className="w-4 h-4 text-[#DF4601]" />
              <span className="font-mc-ten text-base uppercase text-[#F3F4F6]">
                USER BUG REPORTS ({filteredBugs.length})
              </span>
            </div>
            <div className="flex items-center gap-1.5 flex-wrap">
              {(["ALL", "OPEN", "IN_PROGRESS", "RESOLVED", "DISMISSED"] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setBugFilter(st)}
                  className={`px-2.5 py-1 text-[11px] font-mono uppercase border cursor-pointer ${
                    bugFilter === st
                      ? "bg-[#152014] border-[#6BC349] text-[#F3F4F6]"
                      : "bg-[#121214] border-[#26262E] text-[#9CA3AF]"
                  }`}
                >
                  {st.replace("_", " ")}
                </button>
              ))}
            </div>
          </div>

          {filteredBugs.length === 0 ? (
            <div className="ore-panel p-8 text-center text-xs font-mono text-[#9CA3AF]">
              No bug reports in this view. Crew submissions from <code className="text-[#F3F4F6]">/about</code> appear here automatically.
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {filteredBugs.map((bug) => {
                const sevStyle =
                  bug.severity === "HIGH"
                    ? "border-[#DF4601] bg-[#22110C] text-[#DF4601]"
                    : bug.severity === "NORMAL"
                    ? "border-[#E2FD52]/70 bg-[#1E2110] text-[#E2FD52]"
                    : "border-[#26262E] bg-[#141418] text-[#9CA3AF]";
                const statusStyle =
                  bug.status === "RESOLVED"
                    ? "border-[#6BC349] bg-[#122013] text-[#6BC349]"
                    : bug.status === "IN_PROGRESS"
                    ? "border-[#38BDF8] bg-[#0F1C26] text-[#38BDF8]"
                    : bug.status === "DISMISSED"
                    ? "border-[#26262E] bg-[#141418] text-[#6B7280]"
                    : "border-[#DF4601] bg-[#22110C] text-[#DF4601]";

                return (
                  <div key={bug.id} className="ore-panel p-4 flex flex-col gap-3">
                    <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#26262E] pb-2.5">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap font-mono text-[10px] uppercase">
                          <span className="text-[#9CA3AF] font-bold">{bug.id}</span>
                          <span className={`px-1.5 py-0.5 border font-bold ${statusStyle}`}>
                            {bug.status.replace("_", " ")}
                          </span>
                          <span className={`px-1.5 py-0.5 border ${sevStyle}`}>
                            {bug.severity}
                          </span>
                          <span className="px-1.5 py-0.5 border border-[#26262E] bg-[#121216] text-[#9CA3AF]">
                            {bug.category.replace("_", " ")}
                          </span>
                          <span className="text-[#9CA3AF]">Page: {bug.pagePath}</span>
                        </div>
                        <h3 className="font-mc-ten text-base uppercase text-[#F3F4F6] mt-1.5">
                          {bug.title}
                        </h3>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-mono text-[10px] text-[#9CA3AF] tabular-nums">
                          {new Date(bug.createdAt).toLocaleString()}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleDeleteBug(bug.id)}
                          className="ore-btn px-2 py-1 text-[#DF4601]"
                          title="Delete bug report"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <p className="text-xs text-[#EDEBE4] whitespace-pre-wrap leading-relaxed bg-[#0E0E12] border border-[#26262E] p-3">
                      {bug.description}
                    </p>

                    <div className="flex flex-wrap items-center gap-4 text-[11px] font-mono text-[#9CA3AF]">
                      <span>
                        Reporter: <strong className="text-[#F3F4F6]">{bug.reporterGamertag || "Guest"}</strong>
                      </span>
                      {bug.reporterDiscord && (
                        <span>
                          Discord: <strong className="text-[#F3F4F6]">@{bug.reporterDiscord.replace(/^@/, "")}</strong>
                        </span>
                      )}
                      {bug.reporterEmail && (
                        <span>
                          Email:{" "}
                          <a href={`mailto:${bug.reporterEmail}`} className="text-[#6BC349] underline">
                            {bug.reporterEmail}
                          </a>
                        </span>
                      )}
                    </div>

                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-2 border-t border-[#26262E]">
                      <input
                        type="text"
                        value={bugNoteDrafts[bug.id] ?? ""}
                        onChange={(e) =>
                          setBugNoteDrafts((prev) => ({ ...prev, [bug.id]: e.target.value }))
                        }
                        placeholder="Operator notes (e.g. Fixed in next deploy)..."
                        className="ore-input flex-1 px-2.5 py-1.5 text-xs font-mono"
                      />
                      <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                        <button
                          type="button"
                          onClick={() => handleUpdateBug(bug.id, "IN_PROGRESS")}
                          className="ore-btn px-2.5 py-1.5 text-[10px] font-mono uppercase text-[#38BDF8]"
                        >
                          In Progress
                        </button>
                        <button
                          type="button"
                          onClick={() => handleUpdateBug(bug.id, "RESOLVED")}
                          className="ore-btn ore-btn-primary px-2.5 py-1.5 text-[10px] font-mono uppercase"
                        >
                          Resolve ✓
                        </button>
                        <button
                          type="button"
                          onClick={() => handleUpdateBug(bug.id, "DISMISSED")}
                          className="ore-btn px-2.5 py-1.5 text-[10px] font-mono uppercase text-[#9CA3AF]"
                        >
                          Dismiss
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 5: OVERSEER BUILD AUDIT MONITOR */}
      {tab === "overseer" && (
        <div className="flex flex-col gap-4">
          <div className="ore-panel p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="ore-slot p-2.5 shrink-0">
                <Activity className="w-5 h-5 text-[#6BC349]" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="micro-label text-[#6BC349]">AUTOMATED BUILD OVERSEER</span>
                  <span className="px-2 py-0.5 bg-[#121216] border border-[#26262E] font-mono text-[10px] text-[#9CA3AF] uppercase">
                    DAILY SCHEDULE · 8:00 PM PT
                  </span>
                </div>
                <h2 className="font-mc-ten text-xl uppercase text-[#F3F4F6] mt-1">
                  SITE &amp; PATRON HEALTH MONITOR
                </h2>
                <p className="text-xs text-[#9CA3AF] mt-1 max-w-2xl">
                  Audits Neon Postgres, Auth/OAuth env vars, all 6 live pages, brand/map assets, Marketplace drop photos, Loot Reel math, and Patreon sync. Any failing check automatically logs a HIGH-priority ticket into Bug Reports.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 flex-wrap">
              <button
                type="button"
                disabled={runningAudit}
                onClick={handleRunOverseerAudit}
                className="ore-btn ore-btn-primary px-4 py-2 font-mono text-xs font-bold tracking-[0.04em] uppercase"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${runningAudit ? "animate-spin" : ""}`} />
                <span>{runningAudit ? "Auditing Build..." : "Run Full Audit Now"}</span>
              </button>
              <button
                type="button"
                onClick={() => setTab("bugs")}
                className="ore-btn px-3 py-2 text-xs font-mono uppercase"
              >
                Bug Queue ({openBugsCount}) →
              </button>
            </div>
          </div>

          {!overseerReport ? (
            <div className="ore-panel p-8 text-center flex flex-col items-center gap-3">
              <p className="text-xs font-mono text-[#9CA3AF]">
                No audit snapshot recorded yet. Click <strong className="text-[#F3F4F6]">Run Full Audit Now</strong> to test every live component immediately.
              </p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 font-mono tabular-nums">
                <div className="ore-panel p-4">
                  <div className="micro-label text-[10px]">Overall Status</div>
                  <div
                    className={`font-mojangles text-lg font-bold mt-1 ${
                      overseerReport.overallStatus === "PASS"
                        ? "text-[#6BC349]"
                        : overseerReport.overallStatus === "WARN"
                        ? "text-[#E2FD52]"
                        : "text-[#DF4601]"
                    }`}
                  >
                    {overseerReport.overallStatus}
                  </div>
                  <div className="text-[11px] text-[#9CA3AF] mt-0.5">
                    {overseerReport.id} · {overseerReport.trigger}
                  </div>
                </div>
                <div className="ore-panel p-4">
                  <div className="micro-label text-[10px]">Passed / Warn / Fail</div>
                  <div className="font-mojangles text-lg font-bold text-[#F3F4F6] mt-1">
                    <span className="text-[#6BC349]">{overseerReport.passCount}</span> /{" "}
                    <span className="text-[#E2FD52]">{overseerReport.warnCount}</span> /{" "}
                    <span className="text-[#DF4601]">{overseerReport.failCount}</span>
                  </div>
                  <div className="text-[11px] text-[#9CA3AF] mt-0.5">
                    {overseerReport.checks.length} total component checks
                  </div>
                </div>
                <div className="ore-panel p-4">
                  <div className="micro-label text-[10px]">Auto-Filed Alerts</div>
                  <div className="font-mojangles text-lg font-bold text-[#F3F4F6] mt-1">
                    {overseerReport.autoFiledBugs.length}
                  </div>
                  <div className="text-[11px] text-[#9CA3AF] mt-0.5">
                    {overseerReport.autoFiledBugs.length > 0
                      ? overseerReport.autoFiledBugs.join(", ")
                      : "Zero new failures"}
                  </div>
                </div>
                <div className="ore-panel p-4">
                  <div className="micro-label text-[10px]">Last Run</div>
                  <div className="font-mojangles text-sm font-bold text-[#F3F4F6] mt-1">
                    {overseerReport.durationMs}ms sweep
                  </div>
                  <div className="text-[10px] text-[#9CA3AF] mt-0.5">
                    {new Date(overseerReport.ranAt).toLocaleString()}
                  </div>
                </div>
              </div>

              <div className="ore-panel overflow-hidden">
                <div className="px-4 py-3 border-b border-[#26262E] flex items-center justify-between">
                  <span className="font-mc-ten text-base uppercase text-[#F3F4F6]">
                    COMPONENT AUDIT MATRIX
                  </span>
                  <span className="font-mono text-[11px] text-[#9CA3AF]">
                    Target: {overseerReport.baseUrl}
                  </span>
                </div>
                <div className="divide-y divide-[#26262E]">
                  {overseerReport.checks.map((chk) => {
                    const badgeCls =
                      chk.status === "PASS"
                        ? "border-[#6BC349] bg-[#122013] text-[#6BC349]"
                        : chk.status === "WARN"
                        ? "border-[#E2FD52]/70 bg-[#1E2110] text-[#E2FD52]"
                        : "border-[#DF4601] bg-[#22110C] text-[#DF4601]";
                    return (
                      <div
                        key={chk.id}
                        className="p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3 bg-[#0E0E12]"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap font-mono text-[10px] uppercase">
                            <span className={`px-1.5 py-0.5 border font-bold ${badgeCls}`}>
                              {chk.status}
                            </span>
                            <span className="px-1.5 py-0.5 border border-[#26262E] bg-[#141418] text-[#9CA3AF]">
                              {chk.group}
                            </span>
                            <span className="text-xs font-semibold text-[#F3F4F6] normal-case">
                              {chk.label}
                            </span>
                          </div>
                          <p className="text-xs text-[#9CA3AF] mt-1.5 leading-relaxed">
                            {chk.detail}
                          </p>
                          {chk.autoFixHint && (
                            <p className="text-[11px] font-mono text-[#E2FD52] mt-1">
                              Fix Hint: {chk.autoFixHint}
                            </p>
                          )}
                        </div>
                        {chk.latencyMs !== undefined && (
                          <span className="font-mono text-[11px] text-[#9CA3AF] tabular-nums shrink-0">
                            {chk.latencyMs}ms
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
