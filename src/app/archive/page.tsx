"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { MapPin, Pencil, Plus, Trash2, Upload, X } from "lucide-react";
import { useRealm } from "@/components/RealmProvider";
import { EmeraldAmount } from "@/components/CurrencyDisplay";
import { VoxelRedstoneTrace, VoxelSwoosh } from "@/components/VoxelMotifs";
import type { ArchiveMemoryDto, PinCategory, PinDimension } from "@/lib/data-store";

function RealmArchiveInner() {
  const searchParams = useSearchParams();
  const { me, refreshMe, notify } = useRealm();
  const [memories, setMemories] = useState<ArchiveMemoryDto[]>([]);
  const [albumFilter, setAlbumFilter] = useState("ALL");
  const [activeMemory, setActiveMemory] = useState<ArchiveMemoryDto | null>(null);
  const [showUploadModal, setShowUploadModal] = useState(false);

  // Lightbox inline region rename state
  const [editingRegion, setEditingRegion] = useState(false);
  const [regionDraft, setRegionDraft] = useState("");
  const [savingRegion, setSavingRegion] = useState(false);

  // Upload form state (no hardcoded fake default region — players name regions organically)
  const [title, setTitle] = useState("");
  const [album, setAlbum] = useState("");
  const [caption, setCaption] = useState("");
  const [xStr, setXStr] = useState("");
  const [yStr, setYStr] = useState("");
  const [zStr, setZStr] = useState("");
  const [alsoLogPin, setAlsoLogPin] = useState(false);
  const [pinCategory, setPinCategory] = useState<PinCategory>("BASE");
  const [pinDimension, setPinDimension] = useState<PinDimension>("OVERWORLD");
  const [imageUrl, setImageUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadMemories = useCallback(async () => {
    const res = await fetch("/api/archive", { cache: "no-store" });
    const data = await res.json();
    if (data.ok && Array.isArray(data.memories)) setMemories(data.memories);
  }, []);

  useEffect(() => {
    loadMemories();
  }, [loadMemories]);

  // Support deep link /archive?region=SWOOZ-MAHAL from World Atlas
  useEffect(() => {
    const qRegion = searchParams.get("region");
    if (qRegion && qRegion.trim().length > 0) {
      setAlbumFilter(qRegion.trim().toUpperCase());
    }
  }, [searchParams]);

  const regionCounts = useMemo(() => {
    const counts = new Map<string, number>();
    memories.forEach((m) => {
      const name = (m.album || "REALM").trim().toUpperCase();
      counts.set(name, (counts.get(name) || 0) + 1);
    });
    return counts;
  }, [memories]);

  const existingRegions = useMemo(() => Array.from(regionCounts.keys()), [regionCounts]);

  const albums = useMemo(() => ["ALL", ...existingRegions], [existingRegions]);

  const visible = useMemo(
    () =>
      albumFilter === "ALL"
        ? memories
        : memories.filter((m) => (m.album || "REALM").trim().toUpperCase() === albumFilter),
    [memories, albumFilter]
  );

  function openLightbox(mem: ArchiveMemoryDto) {
    setActiveMemory(mem);
    setEditingRegion(false);
    setRegionDraft(mem.album || "");
  }

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("scope", "archive");
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        notify(
          res.status === 413
            ? "Screenshot file is too large (max 4.5 MB)."
            : data.error || "Image upload failed.",
          "error"
        );
        return;
      }
      setImageUrl(data.url);
      notify("Screenshot uploaded!", "emerald");
    } catch {
      notify("Network error while uploading screenshot. Please try again.", "error");
    } finally {
      setUploading(false);
    }
  }

  async function handleCreateMemory(e: React.FormEvent) {
    e.preventDefault();
    if (!imageUrl) {
      notify("Upload a screenshot first.", "error");
      return;
    }
    const cleanRegion = album.trim();
    if (cleanRegion.length < 2) {
      notify("Name this photo's region (at least 2 characters).", "error");
      return;
    }

    const trimmedX = xStr.trim();
    const trimmedY = yStr.trim();
    const trimmedZ = zStr.trim();
    if (alsoLogPin) {
      const parsedX = Number(trimmedX);
      const parsedZ = Number(trimmedZ);
      if (!trimmedX || !trimmedZ || !Number.isFinite(parsedX) || !Number.isFinite(parsedZ)) {
        notify(
          "Enter X and Z coordinates so your Archive photo and Atlas pin share the exact same location.",
          "error"
        );
        return;
      }
    }

    const hasXZ = trimmedX !== "" && trimmedZ !== "";
    const payloadX = trimmedX !== "" ? Math.round(Number(trimmedX)) : null;
    const payloadZ = trimmedZ !== "" ? Math.round(Number(trimmedZ)) : null;
    const payloadY =
      trimmedY !== "" ? Math.round(Number(trimmedY)) : alsoLogPin || hasXZ ? 64 : null;

    setSaving(true);
    try {
      const res = await fetch("/api/archive", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          album: cleanRegion,
          caption,
          imageUrl,
          x: payloadX,
          y: payloadY,
          z: payloadZ,
          ...(alsoLogPin
            ? {
                alsoPin: {
                  category: pinCategory,
                  dimension: pinDimension,
                  notes: caption,
                },
              }
            : {}),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        notify(data.error || "Could not post memory.", "error");
        return;
      }
      setShowUploadModal(false);
      setTitle("");
      setAlbum("");
      setCaption("");
      setImageUrl("");
      setXStr("");
      setYStr("");
      setZStr("");
      setAlsoLogPin(false);
      setPinCategory("BASE");
      setPinDimension("OVERWORLD");
      await loadMemories();
      await refreshMe();
      if (alsoLogPin && data.pin) {
        notify(
          data.emeraldsAwarded > 0
            ? `Photo + Atlas Pin posted at (${data.pin.x}, ${data.pin.y}, ${data.pin.z})! Earned +${data.emeraldsAwarded} Emeralds & +${data.spinTokensAwarded} Spin ${data.spinTokensAwarded === 1 ? "Token" : "Tokens"}.`
            : `Photo + Atlas Pin posted with synced coordinates (${data.pin.x}, ${data.pin.y}, ${data.pin.z})!`,
          "emerald"
        );
      } else {
        notify(
          data.bonusAwarded
            ? "Memory posted! Earned daily Archive bonus (+25 Emeralds & +1 Spin Token)."
            : "Memory added to the Realm Archive!",
          "emerald"
        );
      }
    } catch {
      notify("Network error while publishing memory. Please try again.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveRegionRename(e: React.FormEvent) {
    e.preventDefault();
    if (!activeMemory) return;
    const clean = regionDraft.trim();
    if (clean.length < 2) {
      notify("Region name must be at least 2 characters.", "error");
      return;
    }
    setSavingRegion(true);
    try {
      const res = await fetch(`/api/archive/${encodeURIComponent(activeMemory.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ album: clean }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.memory) {
        notify(data.error || "Could not rename region.", "error");
        return;
      }
      setActiveMemory(data.memory);
      setEditingRegion(false);
      setRegionDraft(data.memory.album);
      await loadMemories();
      notify(`Region updated to ${data.memory.album}`, "emerald");
    } finally {
      setSavingRegion(false);
    }
  }

  async function handleDelete(id: string) {
    const res = await fetch(`/api/archive/${encodeURIComponent(id)}`, { method: "DELETE" });
    const data = await res.json();
    if (!res.ok) {
      notify(data.error || "Delete failed.", "error");
      return;
    }
    setActiveMemory(null);
    await loadMemories();
    notify("Removed memory from Archive.", "volt");
  }

  const profile = me?.profile || null;
  const canEditActiveMemory = Boolean(
    activeMemory &&
      profile &&
      (profile.role === "OPERATOR" || activeMemory.createdByUserId === profile.userId)
  );

  return (
    <div className="flex flex-col gap-5">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 pb-1">
        <div>
          <h1 className="font-mc-ten text-2xl sm:text-3xl uppercase text-[#F3F4F6] leading-none">
            REALM ARCHIVE
          </h1>
          <VoxelSwoosh color="#6BC349" highlight="#A3E4B7" width={215} className="mt-1.5" />
          <p className="text-xs text-[#9CA3AF] mt-1.5">
            Share build screenshots and name regions organically to shape the Realm map together.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {me?.canClaimArchiveBonus && profile?.inviteVerified && (
            <span className="hidden sm:inline-flex vx-keycap-dark text-[#E2FD52]">
              <span>DAILY POST BONUS ·</span>
              <EmeraldAmount amount={25} prefix="+" size="sm" className="text-[#6BC349]" />
              <span>+1 SPIN</span>
            </span>
          )}
          <button
            type="button"
            disabled={!profile?.inviteVerified}
            onClick={() => setShowUploadModal(true)}
            className="ore-btn ore-btn-primary px-4 py-2 font-mono text-xs font-bold tracking-[0.04em] uppercase"
          >
            <Plus className="w-4 h-4" />
            <span>Share Memory</span>
          </button>
        </div>
      </div>

      {/* Player-Named Region Keycap Rail */}
      <div className="vx-chassis px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          {albums.map((alb, idx) => {
            const isSelected = albumFilter === alb;
            const count = alb === "ALL" ? memories.length : regionCounts.get(alb) || 0;
            return (
              <button
                key={alb}
                type="button"
                onClick={() => setAlbumFilter(alb)}
                className={
                  isSelected
                    ? "ore-btn ore-btn-primary px-3 py-1 font-mono text-[11px] font-bold tracking-[0.04em] uppercase shrink-0 whitespace-nowrap"
                    : idx === 1
                    ? "vx-keycap hover:brightness-105 cursor-pointer !text-[11px] shrink-0 whitespace-nowrap"
                    : "vx-keycap-dark hover:bg-[#26282E] cursor-pointer !text-[11px] shrink-0 whitespace-nowrap"
                }
              >
                {alb === "ALL" ? "ALL REGIONS" : alb}{" "}
                <span className="opacity-80 tabular-nums">({count})</span>
              </button>
            );
          })}
        </div>
        <VoxelRedstoneTrace width={118} nodeColor="#6BC349" className="hidden md:block" />
      </div>

      {/* Sharp-Grid Stepped-Voxel Photo Chassis Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {visible.map((mem) => (
          <article
            key={mem.id}
            onClick={() => openLightbox(mem)}
            className="vx-chassis hover:border-[#6BC349] transition-colors cursor-pointer flex flex-col overflow-hidden"
          >
            <div className="relative aspect-[16/10] bg-[#09090A] border-b border-[#26262E] overflow-hidden">
              <img
                src={mem.imageUrl}
                alt={mem.title}
                className="w-full h-full object-cover transition-transform duration-300 hover:scale-[1.02]"
              />
              <span className="vx-keycap absolute top-2.5 left-2.5 max-w-[calc(100%-1.25rem)] truncate !text-[10px] !py-0.5 !pb-1">
                {mem.album}
              </span>
            </div>
            <div className="p-4 flex-1 flex flex-col justify-between gap-3">
              <div>
                <h2 className="font-mc-ten text-base uppercase text-[#F3F4F6] leading-snug">
                  {mem.title}
                </h2>
                <p className="text-xs text-[#9CA3AF] mt-1.5 line-clamp-2 leading-relaxed">
                  {mem.caption}
                </p>
              </div>
              <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-[#26262E] font-mojangles text-[11px]">
                <span className="font-mono text-[#9CA3AF]">{mem.authorGamertag}</span>
                {mem.x !== null && mem.z !== null && (
                  <span className="text-[#6BC349] tabular-nums">
                    ⌖ {mem.x}, {mem.y ?? 64}, {mem.z}
                  </span>
                )}
              </div>
            </div>
          </article>
        ))}
      </div>

      {/* Lightbox Modal */}
      {activeMemory && (
        <div
          onClick={() => setActiveMemory(null)}
          className="fixed inset-0 z-50 bg-[#0A0A0C]/90 flex items-center justify-center p-4 overflow-y-auto"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="ore-panel max-w-3xl w-full overflow-hidden my-auto"
          >
            <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-[#26262E]">
              <div className="flex items-center gap-2 flex-wrap min-w-0">
                <span className="font-mono text-xs uppercase text-[#E2FD52]">
                  {activeMemory.album} · BY {activeMemory.authorGamertag}
                </span>
                {canEditActiveMemory && !editingRegion && (
                  <button
                    type="button"
                    onClick={() => {
                      setRegionDraft(activeMemory.album);
                      setEditingRegion(true);
                    }}
                    className="inline-flex items-center gap-1 px-2 py-0.5 border border-[#26262E] bg-[#141418] hover:border-white/25 text-[10px] font-mono uppercase text-[#9CA3AF] hover:text-[#F3F4F6] cursor-pointer transition-colors"
                  >
                    <Pencil className="w-2.5 h-2.5" />
                    <span>Rename Region</span>
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => setActiveMemory(null)}
                className="p-1 text-[#9CA3AF] hover:text-[#F3F4F6] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {editingRegion && canEditActiveMemory && (
              <form
                onSubmit={handleSaveRegionRename}
                className="px-4 py-2.5 bg-[#121216] border-b border-[#26262E] flex flex-wrap items-center gap-2"
              >
                <label className="micro-label text-[10px] shrink-0">Region Name:</label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={64}
                  value={regionDraft}
                  onChange={(e) => setRegionDraft(e.target.value)}
                  placeholder="e.g. SWOOZ-MAHAL"
                  className="ore-input flex-1 min-w-[160px] px-2.5 py-1 text-xs font-mono uppercase"
                />
                <button
                  type="submit"
                  disabled={savingRegion}
                  className="ore-btn ore-btn-primary px-3 py-1 text-[11px] font-mono uppercase"
                >
                  {savingRegion ? "Saving..." : "Save"}
                </button>
                <button
                  type="button"
                  onClick={() => setEditingRegion(false)}
                  className="ore-btn px-2.5 py-1 text-[11px] font-mono uppercase text-[#9CA3AF]"
                >
                  Cancel
                </button>
              </form>
            )}

            <div className="bg-[#070709] border-b border-[#26262E] max-h-[55vh] flex items-center justify-center overflow-hidden">
              <img
                src={activeMemory.imageUrl}
                alt={activeMemory.title}
                className="max-h-[55vh] w-auto object-contain"
              />
            </div>
            <div className="p-5 flex flex-col gap-3">
              <h2 className="font-mc-ten text-xl uppercase text-[#F3F4F6]">
                {activeMemory.title}
              </h2>
              <p className="text-sm text-[#9CA3AF] leading-relaxed">{activeMemory.caption}</p>
              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#26262E]">
                {activeMemory.x !== null && activeMemory.z !== null ? (
                  <Link
                    href={`/map?x=${activeMemory.x}&z=${activeMemory.z}`}
                    className="ore-btn ore-btn-primary px-3.5 py-2 text-xs font-mono uppercase"
                  >
                    <MapPin className="w-3.5 h-3.5" />
                    <span>
                      View on World Atlas ({activeMemory.x}, {activeMemory.y ?? 64}, {activeMemory.z})
                    </span>
                  </Link>
                ) : (
                  <span className="font-mono text-xs text-[#6B7280]">No coordinates attached</span>
                )}

                {canEditActiveMemory && (
                  <button
                    type="button"
                    onClick={() => handleDelete(activeMemory.id)}
                    className="ore-btn px-3 py-2 text-xs font-mono text-[#DF4601]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Share Memory Upload Modal */}
      {showUploadModal && (
        <div className="fixed inset-0 z-50 bg-[#0A0A0C]/85 flex items-center justify-center p-4 overflow-y-auto">
          <div className="ore-panel max-w-md w-full p-5 my-auto">
            <div className="flex items-center justify-between border-b border-[#26262E] pb-3">
              <h2 className="font-mc-ten text-lg uppercase text-[#F3F4F6]">SHARE REALM MEMORY</h2>
              <button
                type="button"
                onClick={() => setShowUploadModal(false)}
                className="p-1 text-[#9CA3AF] hover:text-[#F3F4F6] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateMemory} className="mt-4 flex flex-col gap-3">
              <div>
                <label className="micro-label block mb-1">Screenshot Upload (PNG / JPG / WebP) *</label>
                <label className="ore-slot p-4 flex flex-col items-center justify-center gap-2 cursor-pointer hover:border-[#6BC349] transition-colors">
                  {imageUrl ? (
                    <img src={imageUrl} alt="Preview" className="max-h-36 object-contain" />
                  ) : (
                    <>
                      <Upload className="w-5 h-5 text-[#6BC349]" />
                      <span className="font-mono text-xs text-[#9CA3AF]">
                        {uploading ? "Uploading to cloud storage..." : "Tap to choose screenshot (max 5 MB)"}
                      </span>
                    </>
                  )}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleFileSelect}
                    className="hidden"
                  />
                </label>
              </div>
              <div>
                <label className="micro-label block mb-1">Title *</label>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. New Nether Hub Archway"
                  className="ore-input w-full px-3 py-2 text-xs font-mono"
                />
              </div>
              <div>
                <label className="micro-label block mb-1">Region Name *</label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={64}
                  value={album}
                  onChange={(e) => setAlbum(e.target.value)}
                  placeholder="Name this region (e.g. SWOOZ-MAHAL, Spawn Bay...)"
                  className="ore-input w-full px-3 py-2 text-xs font-mono uppercase"
                />
                <p className="text-[10px] text-[#9CA3AF] mt-1 leading-snug">
                  Type a brand-new region name to shape the Realm map organically, or pick an existing crew region:
                </p>
                {existingRegions.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-1.5">
                    {existingRegions.map((reg) => {
                      const active = album.trim().toUpperCase() === reg;
                      return (
                        <button
                          key={reg}
                          type="button"
                          onClick={() => setAlbum(reg)}
                          className={`px-2 py-0.5 text-[10px] font-mono uppercase border cursor-pointer transition-colors ${
                            active
                              ? "bg-[#152014] border-[#6BC349] text-[#6BC349]"
                              : "bg-[#121216] border-[#26262E] text-[#9CA3AF] hover:border-white/25 hover:text-[#F3F4F6]"
                          }`}
                        >
                          {reg}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
              <div>
                <label className="micro-label block mb-1">Story / Caption</label>
                <textarea
                  rows={2}
                  maxLength={800}
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  placeholder="What happened here?"
                  className="ore-input w-full px-3 py-2 text-xs font-mono"
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="micro-label block mb-1">{alsoLogPin ? "X *" : "X (Opt)"}</label>
                  <input
                    type="number"
                    step="1"
                    required={alsoLogPin}
                    value={xStr}
                    onChange={(e) => setXStr(e.target.value)}
                    placeholder="915"
                    className="ore-input w-full px-2.5 py-2 text-xs font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="micro-label block mb-1">
                    {alsoLogPin ? "Y (Default 64)" : "Y (Opt)"}
                  </label>
                  <input
                    type="number"
                    step="1"
                    value={yStr}
                    onChange={(e) => setYStr(e.target.value)}
                    placeholder="64"
                    className="ore-input w-full px-2.5 py-2 text-xs font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="micro-label block mb-1">{alsoLogPin ? "Z *" : "Z (Opt)"}</label>
                  <input
                    type="number"
                    step="1"
                    required={alsoLogPin}
                    value={zStr}
                    onChange={(e) => setZStr(e.target.value)}
                    placeholder="-295"
                    className="ore-input w-full px-2.5 py-2 text-xs font-mono tabular-nums"
                  />
                </div>
              </div>
              <p className="text-[10px] font-mono text-[#6B7280] -mt-1">
                Adding X / Z coordinates plots your Region Name directly onto the World Atlas.
              </p>

              {/* Optional Simultaneous Atlas Pin */}
              <div
                className={`ore-slot p-3 flex flex-col gap-2.5 ${
                  alsoLogPin ? "border-[#6BC349]" : ""
                }`}
              >
                <label className="flex items-start justify-between gap-3 cursor-pointer select-none">
                  <span className="flex items-start gap-2.5 min-w-0">
                    <input
                      type="checkbox"
                      checked={alsoLogPin}
                      onChange={(e) => setAlsoLogPin(e.target.checked)}
                      className="mt-0.5 accent-[#6BC349] cursor-pointer shrink-0"
                    />
                    <span className="min-w-0">
                      <span className="block font-mono text-xs text-[#F3F4F6]">
                        Also log as a Pin on World Atlas
                      </span>
                      <span className="block font-mono text-[10px] text-[#9CA3AF] tabular-nums mt-0.5">
                        {alsoLogPin
                          ? `Syncs pin to exact same coordinates (${xStr.trim() || "?"}, ${yStr.trim() || "64"}, ${zStr.trim() || "?"})`
                          : "Syncs pin to exact same coordinates using Title & Story"}
                      </span>
                    </span>
                  </span>
                  {me?.canClaimAtlasBonus && (
                    <span className="font-mono text-[10px] text-[#E2FD52] whitespace-nowrap shrink-0">
                      +25 EM · +1 SPIN
                    </span>
                  )}
                </label>

                {alsoLogPin && (
                  <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-[#26262E]">
                    <div>
                      <label className="micro-label block mb-1">Pin Category</label>
                      <select
                        value={pinCategory}
                        onChange={(e) => setPinCategory(e.target.value as PinCategory)}
                        className="ore-input w-full px-2.5 py-2 text-xs font-mono"
                      >
                        <option value="BASE">Base</option>
                        <option value="FARM">Farm</option>
                        <option value="PORTAL">Nether Portal</option>
                        <option value="HUB">Shared Hub</option>
                        <option value="POI">Point of Interest</option>
                      </select>
                    </div>
                    <div>
                      <label className="micro-label block mb-1">Dimension</label>
                      <select
                        value={pinDimension}
                        onChange={(e) => setPinDimension(e.target.value as PinDimension)}
                        className="ore-input w-full px-2.5 py-2 text-xs font-mono"
                      >
                        <option value="OVERWORLD">Overworld</option>
                        <option value="NETHER">Nether</option>
                        <option value="END">The End</option>
                      </select>
                    </div>
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={
                  saving || uploading || !imageUrl || (alsoLogPin && (!xStr.trim() || !zStr.trim()))
                }
                className="ore-btn ore-btn-primary w-full py-2.5 font-mono text-xs font-bold tracking-[0.04em] uppercase mt-1"
              >
                {saving
                  ? "Publishing..."
                  : alsoLogPin
                  ? "Publish Photo + Log Atlas Pin"
                  : "Publish to Archive"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function RealmArchivePage() {
  return (
    <Suspense
      fallback={
        <div className="ore-panel p-8 text-center font-mono text-xs text-[#9CA3AF]">
          Loading Realm Archive...
        </div>
      }
    >
      <RealmArchiveInner />
    </Suspense>
  );
}
