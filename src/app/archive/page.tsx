"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { MapPin, Plus, Trash2, Upload, X } from "lucide-react";
import { useRealm } from "@/components/RealmProvider";
import { EmeraldAmount } from "@/components/CurrencyDisplay";
import type { ArchiveMemoryDto } from "@/lib/data-store";

export default function RealmArchivePage() {
  const { me, refreshMe, notify } = useRealm();
  const [memories, setMemories] = useState<ArchiveMemoryDto[]>([]);
  const [albumFilter, setAlbumFilter] = useState("ALL");
  const [activeMemory, setActiveMemory] = useState<ArchiveMemoryDto | null>(null);
  const [showUploadModal, setShowUploadModal] = useState(false);

  const [title, setTitle] = useState("");
  const [album, setAlbum] = useState("NORTH LAGOON");
  const [caption, setCaption] = useState("");
  const [xStr, setXStr] = useState("");
  const [yStr, setYStr] = useState("");
  const [zStr, setZStr] = useState("");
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

  const albums = useMemo(() => {
    const set = new Set<string>();
    memories.forEach((m) => set.add(m.album || "REALM"));
    return ["ALL", ...Array.from(set)];
  }, [memories]);

  const visible = useMemo(
    () => (albumFilter === "ALL" ? memories : memories.filter((m) => m.album === albumFilter)),
    [memories, albumFilter]
  );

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
    setSaving(true);
    try {
      const res = await fetch("/api/archive", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          album,
          caption,
          imageUrl,
          x: xStr.trim() ? Number(xStr) : null,
          y: yStr.trim() ? Number(yStr) : null,
          z: zStr.trim() ? Number(zStr) : null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        notify(data.error || "Could not post memory.", "error");
        return;
      }
      setShowUploadModal(false);
      setTitle("");
      setCaption("");
      setImageUrl("");
      setXStr("");
      setYStr("");
      setZStr("");
      await loadMemories();
      await refreshMe();
      notify(
        data.bonusAwarded
          ? "Memory posted! Earned daily Archive bonus (+25 Emeralds & +1 Spin Token)."
          : "Memory added to the Realm Archive!",
        "emerald"
      );
    } catch {
      notify("Network error while publishing memory. Please try again.", "error");
    } finally {
      setSaving(false);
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

  return (
    <div className="flex flex-col gap-5">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#26262E] pb-4">
        <div>
          <div className="micro-label text-[#6BC349]">SHARED REALM MEMORIES &amp; BUILDS</div>
          <h1 className="font-mc-ten text-2xl sm:text-3xl uppercase text-[#F3F4F6] mt-1">
            REALM ARCHIVE
          </h1>
          <p className="text-xs text-[#9CA3AF] mt-1">
            Upload screenshots of your builds, funny signs, and crew sessions linked to World Atlas coordinates.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {me?.canClaimArchiveBonus && profile?.inviteVerified && (
            <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 ore-slot text-[11px] font-mono text-[#E2FD52]">
              <span>DAILY POST BONUS:</span>
              <EmeraldAmount amount={25} prefix="+" size="sm" className="text-[#6BC349]" />
              <span>+1 SPIN</span>
            </span>
          )}
          <button
            type="button"
            disabled={!profile?.inviteVerified}
            onClick={() => setShowUploadModal(true)}
            className="ore-btn ore-btn-primary px-4 py-2 font-mc-ten text-xs uppercase"
          >
            <Plus className="w-4 h-4" />
            <span>Share Memory</span>
          </button>
        </div>
      </div>

      {/* Album Filter Strip */}
      <div className="flex flex-wrap items-center gap-1.5">
        {albums.map((alb) => (
          <button
            key={alb}
            type="button"
            onClick={() => setAlbumFilter(alb)}
            className={`px-3 py-1.5 text-xs font-mono uppercase border cursor-pointer transition-colors ${
              albumFilter === alb
                ? "bg-[#152014] border-[#6BC349] text-[#F3F4F6]"
                : "bg-[#121214] border-[#26262E] text-[#9CA3AF] hover:text-[#F3F4F6]"
            }`}
          >
            {alb}
          </button>
        ))}
      </div>

      {/* Sharp-Grid Photo Gallery */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {visible.map((mem) => (
          <article
            key={mem.id}
            onClick={() => setActiveMemory(mem)}
            className="ore-panel hover:border-[#6BC349] transition-colors cursor-pointer flex flex-col overflow-hidden"
          >
            <div className="relative aspect-[16/10] bg-[#0B0B0D] border-b border-[#26262E] overflow-hidden">
              <img
                src={mem.imageUrl}
                alt={mem.title}
                className="w-full h-full object-cover transition-transform duration-300 hover:scale-[1.02]"
              />
              <span className="absolute top-2 left-2 max-w-[calc(100%-1rem)] truncate px-2 py-0.5 bg-[#0A0A0C]/85 border border-[#26262E] font-mono text-[10px] uppercase text-[#E2FD52]">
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
              <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-[#26262E] font-mono text-[11px]">
                <span className="text-[#9CA3AF]">{mem.authorGamertag}</span>
                {mem.x !== null && mem.z !== null && (
                  <span className="text-[#6BC349] tabular-nums">
                    {mem.x}, {mem.y ?? 64}, {mem.z}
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
            <div className="flex items-center justify-between px-4 py-3 border-b border-[#26262E]">
              <span className="font-mono text-xs uppercase text-[#E2FD52]">
                {activeMemory.album} · BY {activeMemory.authorGamertag}
              </span>
              <button
                type="button"
                onClick={() => setActiveMemory(null)}
                className="p-1 text-[#9CA3AF] hover:text-[#F3F4F6]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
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

                {(profile?.role === "OPERATOR" ||
                  (profile && activeMemory.createdByUserId === profile.userId)) && (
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
                className="p-1 text-[#9CA3AF] hover:text-[#F3F4F6]"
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
                <label className="micro-label block mb-1">Album / Zone</label>
                <input
                  type="text"
                  maxLength={64}
                  value={album}
                  onChange={(e) => setAlbum(e.target.value)}
                  placeholder="NORTH LAGOON"
                  className="ore-input w-full px-3 py-2 text-xs font-mono uppercase"
                />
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
                  <label className="micro-label block mb-1">X (Opt)</label>
                  <input
                    type="number"
                    value={xStr}
                    onChange={(e) => setXStr(e.target.value)}
                    placeholder="915"
                    className="ore-input w-full px-2.5 py-2 text-xs font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="micro-label block mb-1">Y (Opt)</label>
                  <input
                    type="number"
                    value={yStr}
                    onChange={(e) => setYStr(e.target.value)}
                    placeholder="64"
                    className="ore-input w-full px-2.5 py-2 text-xs font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="micro-label block mb-1">Z (Opt)</label>
                  <input
                    type="number"
                    value={zStr}
                    onChange={(e) => setZStr(e.target.value)}
                    placeholder="-295"
                    className="ore-input w-full px-2.5 py-2 text-xs font-mono tabular-nums"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={saving || uploading || !imageUrl}
                className="ore-btn ore-btn-primary w-full py-2.5 font-mc-ten text-xs uppercase mt-1"
              >
                {saving ? "Publishing..." : "Publish to Archive"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
