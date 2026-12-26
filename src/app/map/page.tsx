"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Camera, Copy, Crosshair, Globe2, Grid3x3, MapPin, MapPinOff, MapPinPlus, Plus, Trash2, Upload, X } from "lucide-react";
import { useRealm } from "@/components/RealmProvider";
import { EmeraldAmount } from "@/components/CurrencyDisplay";
import { VoxelSwoosh } from "@/components/VoxelMotifs";
import {
  WorldTileViewport,
  type WorldTileViewportHandle,
} from "@/components/WorldTileViewport";
import type {
  ArchiveMemoryDto,
  AtlasPinDto,
  MapSnapshotDto,
  PinCategory,
  PinDimension,
} from "@/lib/data-store";

const CATEGORY_META: Record<PinCategory, { label: string; color: string; icon: string }> = {
  BASE: { label: "Base", color: "#6BC349", icon: "/assets/chest.png" },
  FARM: { label: "Farm", color: "#E2FD52", icon: "/assets/water-block.png" },
  PORTAL: { label: "Portal", color: "#C084FC", icon: "/assets/ender-chest.png" },
  HUB: { label: "Hub", color: "#38BDF8", icon: "/assets/conduit-128.png" },
  POI: { label: "POI", color: "#F59E0B", icon: "/assets/star-golden.png" },
};

function WorldAtlasInner() {
  const searchParams = useSearchParams();
  const { me, refreshMe, notify } = useRealm();
  const [pins, setPins] = useState<AtlasPinDto[]>([]);
  const [memories, setMemories] = useState<ArchiveMemoryDto[]>([]);
  const [mapSnapshot, setMapSnapshot] = useState<MapSnapshotDto>({
    imageUrl: "/assets/map/overworld-day.webp",
    updatedAt: null,
    sourceLabel: "Bundled Snapshot",
  });
  const [showPins, setShowPins] = useState(true);
  const [showRegions, setShowRegions] = useState(true);
  const [showGrid, setShowGrid] = useState(false);
  const [pickMode, setPickMode] = useState(false);
  const [zoomPpb, setZoomPpb] = useState(0.75);
  const [categoryFilter, setCategoryFilter] = useState<"ALL" | PinCategory>("ALL");
  const [search, setSearch] = useState("");
  const [selectedPinId, setSelectedPinId] = useState<string | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const mapRef = useRef<WorldTileViewportHandle>(null);

  const handleZoomChange = useCallback((ppb: number) => {
    setZoomPpb(ppb);
  }, []);

  // New pin + optional Archive combo form state
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<PinCategory>("BASE");
  const [dimension, setDimension] = useState<PinDimension>("OVERWORLD");
  const [xInput, setXInput] = useState("915");
  const [yInput, setYInput] = useState("64");
  const [zInput, setZInput] = useState("-295");
  const [notes, setNotes] = useState("");
  const [alsoPostArchive, setAlsoPostArchive] = useState(false);
  const [archiveImageUrl, setArchiveImageUrl] = useState("");
  const [archiveRegion, setArchiveRegion] = useState("");
  const [uploadingImage, setUploadingImage] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadPins = useCallback(async () => {
    const [atlasRes, archiveRes] = await Promise.all([
      fetch("/api/atlas", { cache: "no-store" }),
      fetch("/api/archive", { cache: "no-store" }),
    ]);
    const atlasData = await atlasRes.json().catch(() => ({}));
    if (atlasData.ok && Array.isArray(atlasData.pins)) {
      setPins(atlasData.pins);
    }
    if (atlasData.ok && atlasData.mapSnapshot?.imageUrl) {
      setMapSnapshot(atlasData.mapSnapshot);
    }
    const archiveData = await archiveRes.json().catch(() => ({}));
    if (archiveData.ok && Array.isArray(archiveData.memories)) {
      setMemories(archiveData.memories);
    }
  }, []);

  // Organic player-named regions derived directly from Archive photo coordinates
  const organicRegions = useMemo(() => {
    const groups = new Map<string, { sumX: number; sumZ: number; count: number }>();
    memories.forEach((m) => {
      if (m.x === null || m.z === null) return;
      const name = (m.album || "").trim().toUpperCase();
      if (!name) return;
      const g = groups.get(name) || { sumX: 0, sumZ: 0, count: 0 };
      g.sumX += m.x;
      g.sumZ += m.z;
      g.count += 1;
      groups.set(name, g);
    });
    return Array.from(groups.entries()).map(([name, g]) => ({
      name,
      x: Math.round(g.sumX / g.count),
      z: Math.round(g.sumZ / g.count),
      count: g.count,
    }));
  }, [memories]);

  useEffect(() => {
    loadPins();
  }, [loadPins]);

  const focusCoords = useCallback((wx: number, wz: number, targetPpb = 2.4) => {
    mapRef.current?.focusCoords(wx, wz, targetPpb);
  }, []);

  // Support deep links /map?x=855&z=-340 or /map?x=915&z=-295&zoom=4
  useEffect(() => {
    const qx = searchParams.get("x");
    const qz = searchParams.get("z");
    const qzoom = searchParams.get("zoom");
    if (qx !== null && qz !== null) {
      const nx = Number(qx);
      const nz = Number(qz);
      const nzZoom = qzoom !== null ? Number(qzoom) : 2.4;
      if (Number.isFinite(nx) && Number.isFinite(nz)) {
        focusCoords(nx, nz, Number.isFinite(nzZoom) ? nzZoom : 2.4);
      }
    }
  }, [searchParams, focusCoords]);

  const filteredPins = useMemo(() => {
    const q = search.trim().toLowerCase();
    return pins.filter((p) => {
      if (categoryFilter !== "ALL" && p.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.ownerGamertag.toLowerCase().includes(q) ||
        p.notes.toLowerCase().includes(q)
      );
    });
  }, [pins, categoryFilter, search]);

  const overworldPinCount = useMemo(
    () => filteredPins.filter((p) => p.dimension === "OVERWORLD").length,
    [filteredPins]
  );

  const selectedPin = useMemo(
    () => pins.find((p) => p.id === selectedPinId) || filteredPins[0] || null,
    [pins, selectedPinId, filteredPins]
  );

  const existingRegions = useMemo(() => {
    const names = new Set<string>();
    memories.forEach((m) => {
      const name = (m.album || "REALM").trim().toUpperCase();
      if (name) names.add(name);
    });
    return Array.from(names);
  }, [memories]);

  const selectedPinMemory = useMemo(
    () =>
      selectedPin
        ? memories.find((m) => m.x === selectedPin.x && m.z === selectedPin.z) || null
        : null,
    [memories, selectedPin]
  );

  function copyCoords(pin: AtlasPinDto) {
    const str = `${pin.x}, ${pin.y}, ${pin.z}`;
    navigator.clipboard?.writeText(str).catch(() => {});
    notify(`Copied coordinates: ${str}`, "emerald");
  }

  async function handleArchiveFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImage(true);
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
      setArchiveImageUrl(data.url);
      notify("Screenshot uploaded!", "emerald");
    } catch {
      notify("Network error while uploading screenshot. Please try again.", "error");
    } finally {
      setUploadingImage(false);
    }
  }

  async function handleCreatePin(e: React.FormEvent) {
    e.preventDefault();
    const resolvedX = Number(xInput);
    const resolvedY = yInput.trim() === "" ? 64 : Number(yInput);
    const resolvedZ = Number(zInput);

    if (alsoPostArchive) {
      if (!archiveImageUrl) {
        notify("Upload a screenshot for the Realm Archive first.", "error");
        return;
      }
      if (archiveRegion.trim().length < 2) {
        notify("Enter or select a Region Name (at least 2 characters).", "error");
        return;
      }
    }

    setSaving(true);
    try {
      const res = await fetch("/api/atlas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          category,
          dimension,
          x: resolvedX,
          y: resolvedY,
          z: resolvedZ,
          notes,
          ...(alsoPostArchive
            ? {
                alsoArchive: {
                  imageUrl: archiveImageUrl,
                  album: archiveRegion.trim(),
                  caption: notes,
                },
              }
            : {}),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        notify(data.error || "Could not add pin.", "error");
        return;
      }
      setShowAddModal(false);
      setTitle("");
      setNotes("");
      setAlsoPostArchive(false);
      setArchiveImageUrl("");
      setArchiveRegion("");
      await loadPins();
      await refreshMe();
      setSelectedPinId(data.pin.id);
      if (data.pin.dimension === "OVERWORLD") focusCoords(data.pin.x, data.pin.z);
      if (alsoPostArchive) {
        notify(
          data.emeraldsAwarded > 0
            ? `Pin + Archive photo posted at (${data.pin.x}, ${data.pin.y}, ${data.pin.z})! Earned +${data.emeraldsAwarded} Emeralds & +${data.spinTokensAwarded} Spin ${data.spinTokensAwarded === 1 ? "Token" : "Tokens"}.`
            : `Pin + Archive photo posted with synced coordinates (${data.pin.x}, ${data.pin.y}, ${data.pin.z})!`,
          "emerald"
        );
      } else {
        notify(
          data.bonusAwarded
            ? "Pin logged! Earned daily Atlas bonus (+25 Emeralds & +1 Spin Token)."
            : "Coordinates saved to the World Atlas!",
          "emerald"
        );
      }
    } catch {
      notify("Network error while saving pin. Please try again.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function handleDeletePin(pinId: string) {
    const res = await fetch(`/api/atlas/${encodeURIComponent(pinId)}`, { method: "DELETE" });
    const data = await res.json();
    if (!res.ok) {
      notify(data.error || "Unable to remove pin.", "error");
      return;
    }
    await loadPins();
    notify("Removed coordinate pin.", "volt");
  }

  const profile = me?.profile || null;

  return (
    <div className="flex flex-col gap-5">
      {/* Header Bar */}
      <div className="flex flex-wrap items-end justify-between gap-4 pb-2">
        <div>
          <h1 className="font-mc-ten text-2xl sm:text-3xl uppercase text-[#F3F4F6] leading-none">
            WORLD ATLAS
          </h1>
          <VoxelSwoosh color="#6BC349" highlight="#A3E4B7" width={205} className="mt-1.5" />
          <p className="text-xs text-[#9CA3AF] mt-1.5">
            Shared Overworld &amp; Nether coordinates with organic player-named regions.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {me?.canClaimAtlasBonus && profile?.inviteVerified && (
            <span className="hidden sm:inline-flex vx-keycap-dark text-[#E2FD52]">
              <span>DAILY PIN BONUS ·</span>
              <EmeraldAmount amount={25} prefix="+" size="sm" className="text-[#6BC349]" />
              <span>+1 SPIN</span>
            </span>
          )}
          <button
            type="button"
            disabled={!profile?.inviteVerified}
            onClick={() => setShowAddModal(true)}
            className="ore-btn ore-btn-primary px-4 py-2 font-mono text-xs font-bold tracking-[0.04em] uppercase"
          >
            <Plus className="w-4 h-4" />
            <span>Log Coordinates</span>
          </button>
        </div>
      </div>

      {/* Main Split: 8-Col Armored Map Chassis + 4-Col Coordinate Directory */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-8 flex flex-col gap-3.5">
          <div className="vx-chassis umi-corners">
            {/* Map & Zoom Controls */}
            <div className="vx-armor-bar-stone px-3 py-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  aria-pressed={showPins}
                  onClick={() => setShowPins((p) => !p)}
                  className={
                    showPins
                      ? "vx-keycap vx-keycap-emerald !text-[10px] cursor-pointer"
                      : "ore-btn !py-1 !pb-1.5 !px-2.5 !text-[10px] font-mojangles uppercase text-[#9CA3AF]"
                  }
                  title={showPins ? "Hide logged pins on the map" : "Show logged pins on the map"}
                >
                  {showPins ? <MapPin className="w-3 h-3" /> : <MapPinOff className="w-3 h-3" />}
                  <span>Pins ({overworldPinCount})</span>
                </button>
                <button
                  type="button"
                  aria-pressed={showRegions}
                  onClick={() => setShowRegions((r) => !r)}
                  className={
                    showRegions
                      ? "vx-keycap vx-keycap-volt !text-[10px] cursor-pointer"
                      : "ore-btn !py-1 !pb-1.5 !px-2.5 !text-[10px] font-mojangles uppercase text-[#9CA3AF]"
                  }
                >
                  Regions ({organicRegions.length})
                </button>
                <button
                  type="button"
                  aria-pressed={showGrid}
                  onClick={() => setShowGrid((g) => !g)}
                  className={
                    showGrid
                      ? "vx-keycap vx-keycap-emerald !text-[10px] cursor-pointer"
                      : "ore-btn !py-1 !pb-1.5 !px-2.5 !text-[10px] font-mojangles uppercase text-[#9CA3AF]"
                  }
                  title="Toggle Minecraft chunk/region coordinate grid"
                >
                  <Grid3x3 className="w-3 h-3" />
                  <span>Grid</span>
                </button>
                {profile?.inviteVerified && (
                  <button
                    type="button"
                    onClick={() => setPickMode((p) => !p)}
                    className={
                      pickMode
                        ? "vx-keycap vx-keycap-volt !text-[10px] cursor-pointer"
                        : "ore-btn !py-1 !pb-1.5 !px-2.5 !text-[10px] font-mojangles uppercase text-[#9CA3AF]"
                    }
                    title="Click any block on the map to pre-fill pin coordinates"
                  >
                    <MapPinPlus className="w-3 h-3" />
                    <span>{pickMode ? "Picking..." : "Pick Pin"}</span>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => focusCoords(915, -295, 2.4)}
                  className="ore-btn px-2.5 py-1 pb-1.5 text-[10px] font-mojangles uppercase text-[#6BC349]"
                >
                  <Crosshair className="w-3.5 h-3.5" />
                  <span>SWOOZ-MAHAL</span>
                </button>
                <button
                  type="button"
                  onClick={() => mapRef.current?.fitWorld()}
                  className="ore-btn px-2.5 py-1 pb-1.5 text-[10px] font-mojangles uppercase text-[#EDEBE4]"
                  title="Zoom out to show the entire explored Realm continent"
                >
                  <Globe2 className="w-3.5 h-3.5" />
                  <span>Full World</span>
                </button>
                <button
                  type="button"
                  onClick={() => mapRef.current?.zoomBy(1 / 1.5)}
                  className="ore-btn px-2 py-1 pb-1.5 text-xs font-mojangles"
                  aria-label="Zoom out"
                  title="Zoom out (or scroll down on map)"
                >
                  −
                </button>
                <span className="vx-keycap-dark !text-[10px] !px-2 tabular-nums">
                  {zoomPpb >= 1 ? `${zoomPpb.toFixed(1)}×` : `${Math.round(zoomPpb * 100)}%`}
                </span>
                <button
                  type="button"
                  onClick={() => mapRef.current?.zoomBy(1.5)}
                  className="ore-btn px-2 py-1 pb-1.5 text-xs font-mojangles"
                  aria-label="Zoom in"
                  title="Zoom in down to individual blocks (or scroll up on map)"
                >
                  +
                </button>
              </div>
            </div>

            {/* Interactive Multi-Zoom Tile Viewport */}
            <WorldTileViewport
              ref={mapRef}
              mapSnapshot={mapSnapshot}
              pins={filteredPins}
              regions={organicRegions}
              categoryMeta={CATEGORY_META}
              selectedPinId={selectedPin?.id || null}
              showPins={showPins}
              showRegions={showRegions}
              showGrid={showGrid}
              pickMode={pickMode}
              onSelectPin={(id) => setSelectedPinId(id)}
              onZoomChange={handleZoomChange}
              onPickCoords={(x, z) => {
                if (!profile?.inviteVerified) {
                  notify("Sign in and verify your invite to log Atlas pins.", "error");
                  setPickMode(false);
                  return;
                }
                setXInput(String(x));
                setZInput(String(z));
                setDimension("OVERWORLD");
                setPickMode(false);
                setShowAddModal(true);
              }}
            />

          {/* Organic Player-Named Regions Strip (inside armored map chassis footer) */}
          {organicRegions.length > 0 && (
            <div className="px-3.5 py-2.5 bg-[#111114] flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="micro-label text-[10px]">REGIONS:</span>
                {organicRegions.map((reg, idx) => (
                  <div
                    key={reg.name}
                    className={
                      idx === 0
                        ? "vx-keycap !p-0 overflow-hidden"
                        : "vx-keycap-dark !p-0 overflow-hidden"
                    }
                  >
                    <button
                      type="button"
                      onClick={() => focusCoords(reg.x, reg.z)}
                      className="px-2 py-1 uppercase cursor-pointer hover:opacity-85 transition-opacity"
                      title={`Focus map on ${reg.name} (${reg.x}, ${reg.z})`}
                    >
                      {reg.name}
                    </button>
                    <Link
                      href={`/archive?region=${encodeURIComponent(reg.name)}`}
                      className={`px-1.5 py-1 border-l-2 border-[#09090A] tabular-nums ${
                        idx === 0 ? "text-[#1D4D13]" : "text-[#6BC349]"
                      }`}
                      title={`View ${reg.count} Archive photo(s) in ${reg.name}`}
                    >
                      {reg.count} →
                    </Link>
                  </div>
                ))}
              </div>
              <Link
                href="/archive"
                className="font-mojangles text-[10px] text-[#6BC349] hover:text-[#A3E4B7] uppercase"
              >
                + Name a Region in Archive
              </Link>
            </div>
          )}
          </div>

          {/* Selected Pin Telemetry Strip */}
          {selectedPin && (
            <div className="vx-chassis p-4 flex flex-wrap items-center justify-between gap-4">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span
                    className="vx-keycap !text-[10px] !py-0.5 !pb-1"
                    style={{
                      backgroundColor: CATEGORY_META[selectedPin.category].color,
                      color: "#09090A",
                    }}
                  >
                    {selectedPin.category} · {selectedPin.dimension}
                  </span>
                  <span className="font-mono text-[11px] text-[#9CA3AF]">
                    by {selectedPin.ownerGamertag}
                  </span>
                </div>
                <h2 className="font-mc-ten text-lg uppercase text-[#F3F4F6] mt-1.5">
                  {selectedPin.title}
                </h2>
                {selectedPin.notes && (
                  <p className="text-xs text-[#9CA3AF] mt-1">{selectedPin.notes}</p>
                )}
              </div>

              <div className="flex items-center gap-2.5 flex-wrap">
                <div className="vx-slot px-3 py-2 font-mojangles text-xs tabular-nums">
                  <div className="text-[9px] font-mono text-[#9CA3AF] uppercase">
                    {selectedPin.dimension}
                  </div>
                  <div className="text-[#6BC349] font-semibold mt-0.5">
                    {selectedPin.x}, {selectedPin.y}, {selectedPin.z}
                  </div>
                </div>
                {selectedPin.dimension === "OVERWORLD" && (
                  <div className="vx-slot px-3 py-2 font-mojangles text-xs tabular-nums">
                    <div className="text-[9px] font-mono text-[#C084FC] uppercase">Nether ÷8 Link</div>
                    <div className="text-[#EDEBE4] font-semibold mt-0.5">
                      X:{Math.round(selectedPin.x / 8)} Z:{Math.round(selectedPin.z / 8)}
                    </div>
                  </div>
                )}
                {selectedPinMemory && (
                  <Link
                    href={`/archive?region=${encodeURIComponent(selectedPinMemory.album)}`}
                    className="ore-btn px-3 py-2 text-xs font-mono uppercase text-[#E2FD52]"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>Archive Photo</span>
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => copyCoords(selectedPin)}
                  className="ore-btn ore-btn-primary px-3 py-2 text-xs font-mono uppercase"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Right 4-Col Armored Coordinate Directory */}
        <div className="lg:col-span-4 vx-chassis flex flex-col">
          <div className="vx-armor-bar px-4 py-2 flex items-center justify-between gap-2">
            <span className="font-mojangles text-xs text-white uppercase [text-shadow:1px_1px_0_#1D4D13]">
              COORDINATE DIRECTORY
            </span>
            <span className="vx-keycap !text-[10px] !py-0.5 !pb-1">
              {filteredPins.length} {filteredPins.length === 1 ? "PIN" : "PINS"}
            </span>
          </div>

          <div className="p-3.5 flex flex-col gap-3">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search bases, farms, builders..."
              className="ore-input w-full px-3 py-2 text-xs font-mono"
            />

            <div className="flex flex-wrap gap-1.5">
              {(["ALL", "BASE", "FARM", "PORTAL", "HUB", "POI"] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={
                    categoryFilter === cat
                      ? "vx-keycap vx-keycap-emerald !text-[9px] !py-0.5 !pb-1 cursor-pointer"
                      : "vx-keycap-dark !text-[9px] !py-0.5 !pb-1 hover:bg-[#26282E] cursor-pointer"
                  }
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="flex flex-col gap-2 max-h-[540px] overflow-y-auto pr-0.5">
              {filteredPins.map((pin) => {
                const meta = CATEGORY_META[pin.category];
                const isSelected = selectedPin?.id === pin.id;
                const canDelete =
                  profile?.role === "OPERATOR" ||
                  (profile && pin.createdByUserId === profile.userId);
                return (
                  <div
                    key={pin.id}
                    onClick={() => {
                      setSelectedPinId(pin.id);
                      if (pin.dimension === "OVERWORLD") focusCoords(pin.x, pin.z);
                    }}
                    className="p-3 cursor-pointer transition-colors"
                    style={
                      isSelected
                        ? {
                            background: "linear-gradient(180deg, #1B2C18 0%, #121E12 100%)",
                            border: "2px solid #6BC349",
                            boxShadow: "inset 0 2px 0 #A3E4B7",
                          }
                        : {
                            background: "#141418",
                            border: "2px solid #09090A",
                            boxShadow: "inset 2px 2px 0 #26272B, inset -2px -2px 0 #09090A",
                          }
                    }
                  >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <img src={meta.icon} alt="" className="w-4 h-4 pixel-art shrink-0" />
                      <span className="text-xs font-semibold text-[#F3F4F6] truncate">
                        {pin.title}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          copyCoords(pin);
                        }}
                        className="p-1 text-[#9CA3AF] hover:text-[#6BC349]"
                        title="Copy coordinates"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      {canDelete && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeletePin(pin.id);
                          }}
                          className="p-1 text-[#9CA3AF] hover:text-[#DF4601]"
                          title="Delete pin"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="mt-1.5 flex items-center justify-between gap-2 font-mono text-[11px] tabular-nums">
                    <span className="text-[#6BC349]">
                      {pin.x}, {pin.y}, {pin.z}
                    </span>
                    <span className="text-[#9CA3AF] text-[10px]">{pin.ownerGamertag}</span>
                  </div>
                </div>
              );
            })}
              {filteredPins.length === 0 && (
                <div className="vx-slot p-5 text-center text-xs font-mono text-[#9CA3AF]">
                  No pins match that filter yet.
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Add Coordinate Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-[#0A0A0C]/85 flex items-center justify-center p-4 overflow-y-auto">
          <div className="ore-panel max-w-md w-full p-5 my-auto">
            <div className="flex items-center justify-between border-b border-[#26262E] pb-3">
              <h2 className="font-mc-ten text-lg uppercase text-[#F3F4F6]">
                LOG ATLAS COORDINATES
              </h2>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-1 text-[#9CA3AF] hover:text-[#F3F4F6] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreatePin} className="mt-4 flex flex-col gap-3">
              <div>
                <label className="micro-label block mb-1">Location Name *</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Iron Farm / West Mountain Base"
                  className="ore-input w-full px-3 py-2 text-xs font-mono"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="micro-label block mb-1">Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as PinCategory)}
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
                    value={dimension}
                    onChange={(e) => setDimension(e.target.value as PinDimension)}
                    className="ore-input w-full px-2.5 py-2 text-xs font-mono"
                  >
                    <option value="OVERWORLD">Overworld</option>
                    <option value="NETHER">Nether</option>
                    <option value="END">The End</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="micro-label block mb-1">X *</label>
                  <input
                    type="number"
                    step="1"
                    required
                    value={xInput}
                    onChange={(e) => setXInput(e.target.value)}
                    className="ore-input w-full px-2.5 py-2 text-xs font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="micro-label block mb-1">Y</label>
                  <input
                    type="number"
                    step="1"
                    value={yInput}
                    onChange={(e) => setYInput(e.target.value)}
                    className="ore-input w-full px-2.5 py-2 text-xs font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="micro-label block mb-1">Z *</label>
                  <input
                    type="number"
                    step="1"
                    required
                    value={zInput}
                    onChange={(e) => setZInput(e.target.value)}
                    className="ore-input w-full px-2.5 py-2 text-xs font-mono tabular-nums"
                  />
                </div>
              </div>
              <div>
                <label className="micro-label block mb-1">Notes</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="How to reach it, what farm drops are free to use..."
                  className="ore-input w-full px-3 py-2 text-xs font-mono"
                />
              </div>

              {/* Optional Simultaneous Archive Photo */}
              <div
                className={`ore-slot p-3 flex flex-col gap-2.5 ${
                  alsoPostArchive ? "border-[#6BC349]" : ""
                }`}
              >
                <label className="flex items-start justify-between gap-3 cursor-pointer select-none">
                  <span className="flex items-start gap-2.5 min-w-0">
                    <input
                      type="checkbox"
                      checked={alsoPostArchive}
                      onChange={(e) => setAlsoPostArchive(e.target.checked)}
                      className="mt-0.5 accent-[#6BC349] cursor-pointer shrink-0"
                    />
                    <span className="min-w-0">
                      <span className="block font-mono text-xs text-[#F3F4F6]">
                        Also post screenshot to Realm Archive
                      </span>
                      <span className="block font-mono text-[10px] text-[#9CA3AF] tabular-nums mt-0.5">
                        Uses these exact X, Y, Z coordinates ({xInput || "0"},{" "}
                        {yInput.trim() || "64"}, {zInput || "0"})
                      </span>
                    </span>
                  </span>
                  {me?.canClaimArchiveBonus && (
                    <span className="font-mono text-[10px] text-[#E2FD52] whitespace-nowrap shrink-0">
                      +25 EM · +1 SPIN
                    </span>
                  )}
                </label>

                {alsoPostArchive && (
                  <div className="flex flex-col gap-2.5 pt-2 border-t border-[#26262E]">
                    <div>
                      <label className="micro-label block mb-1">
                        Screenshot Upload (PNG / JPG / WebP) *
                      </label>
                      <label className="ore-slot p-3 flex flex-col items-center justify-center gap-1.5 cursor-pointer hover:border-[#6BC349] transition-colors">
                        {archiveImageUrl ? (
                          <img
                            src={archiveImageUrl}
                            alt="Archive preview"
                            className="max-h-28 object-contain"
                          />
                        ) : (
                          <>
                            <Upload className="w-4 h-4 text-[#6BC349]" />
                            <span className="font-mono text-[11px] text-[#9CA3AF]">
                              {uploadingImage
                                ? "Uploading to cloud storage..."
                                : "Tap to choose screenshot (max 5 MB)"}
                            </span>
                          </>
                        )}
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          onChange={handleArchiveFileSelect}
                          className="hidden"
                        />
                      </label>
                    </div>
                    <div>
                      <label className="micro-label block mb-1">Region Name *</label>
                      <input
                        type="text"
                        required={alsoPostArchive}
                        minLength={2}
                        maxLength={64}
                        value={archiveRegion}
                        onChange={(e) => setArchiveRegion(e.target.value)}
                        placeholder="e.g. SWOOZ-MAHAL, Spawn Bay..."
                        className="ore-input w-full px-3 py-2 text-xs font-mono uppercase"
                      />
                      {existingRegions.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-1.5">
                          {existingRegions.map((reg) => {
                            const active = archiveRegion.trim().toUpperCase() === reg;
                            return (
                              <button
                                key={reg}
                                type="button"
                                onClick={() => setArchiveRegion(reg)}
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
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={saving || uploadingImage || (alsoPostArchive && !archiveImageUrl)}
                className="ore-btn ore-btn-primary w-full py-2.5 font-mono text-xs font-bold tracking-[0.04em] uppercase mt-1"
              >
                {saving
                  ? "Saving..."
                  : alsoPostArchive
                  ? "Save Pin + Post to Archive"
                  : "Save Pin to World Atlas"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function WorldAtlasPage() {
  return (
    <Suspense
      fallback={
        <div className="ore-panel p-8 text-center font-mono text-xs text-[#9CA3AF]">
          Loading World Atlas...
        </div>
      }
    >
      <WorldAtlasInner />
    </Suspense>
  );
}
