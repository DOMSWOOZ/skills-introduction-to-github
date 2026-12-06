"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Copy, Crosshair, Plus, Trash2, X } from "lucide-react";
import { useRealm } from "@/components/RealmProvider";
import { EmeraldAmount } from "@/components/CurrencyDisplay";
import { VoxelSwoosh } from "@/components/VoxelMotifs";
import type { ArchiveMemoryDto, AtlasPinDto, PinCategory, PinDimension } from "@/lib/data-store";

// Exact unmined world render bounds from export-realm-maps.bat: b(-512,-1024,2560,2560)
const MAP_ORIGIN_X = -512;
const MAP_ORIGIN_Z = -1024;
const MAP_SIZE = 2560;
const MAP_CANVAS_PX = 760;
const MIN_ZOOM = 0.65;
const MAX_ZOOM = 4.5;

function clampZoom(z: number): number {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, +z.toFixed(3)));
}

type MapLayer = "day" | "night" | "y55" | "y0";

const LAYER_SRC: Record<MapLayer, string> = {
  day: "/assets/map/overworld-day.webp",
  night: "/assets/map/overworld-night.webp",
  y55: "/assets/map/overworld-y55.webp",
  y0: "/assets/map/overworld-y0.webp",
};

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
  const [layer, setLayer] = useState<MapLayer>("day");
  const [showWater, setShowWater] = useState(false);
  const [showRegions, setShowRegions] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState<"ALL" | PinCategory>("ALL");
  const [search, setSearch] = useState("");
  const [selectedPinId, setSelectedPinId] = useState<string | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);

  // Interactive pan & zoom state (atomic so wheel/pinch/button zoom stays cursor-locked)
  const [view, setView] = useState({ zoom: 1.45, x: -75, y: 145 });
  const viewportRef = useRef<HTMLDivElement>(null);
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchStartRef = useRef<{ dist: number; zoom: number; midX: number; midY: number; origX: number; origY: number } | null>(null);
  const dragRef = useRef<{ active: boolean; pointerId: number | null; startX: number; startY: number; origX: number; origY: number }>({
    active: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });

  const zoomAtPoint = useCallback((nextZoomRaw: number, clientX?: number, clientY?: number) => {
    setView((prev) => {
      const nextZoom = clampZoom(nextZoomRaw);
      if (nextZoom === prev.zoom) return prev;
      const ratio = nextZoom / prev.zoom;
      let cx = 0;
      let cy = 0;
      if (
        typeof clientX === "number" &&
        typeof clientY === "number" &&
        viewportRef.current
      ) {
        const rect = viewportRef.current.getBoundingClientRect();
        cx = clientX - (rect.left + rect.width / 2);
        cy = clientY - (rect.top + rect.height / 2);
      }
      return {
        zoom: nextZoom,
        x: Math.round(cx - ratio * (cx - prev.x)),
        y: Math.round(cy - ratio * (cy - prev.y)),
      };
    });
  }, []);

  // Non-passive mouse-wheel & trackpad scroll zoom directly on the map viewport
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const sensitivity = e.ctrlKey ? 0.006 : 0.0014;
      const factor = Math.exp(-e.deltaY * sensitivity);
      setView((prev) => {
        const nextZoom = clampZoom(prev.zoom * factor);
        if (nextZoom === prev.zoom) return prev;
        const ratio = nextZoom / prev.zoom;
        const rect = el.getBoundingClientRect();
        const cx = e.clientX - (rect.left + rect.width / 2);
        const cy = e.clientY - (rect.top + rect.height / 2);
        return {
          zoom: nextZoom,
          x: Math.round(cx - ratio * (cx - prev.x)),
          y: Math.round(cy - ratio * (cy - prev.y)),
        };
      });
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  // New pin form state
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<PinCategory>("BASE");
  const [dimension, setDimension] = useState<PinDimension>("OVERWORLD");
  const [xInput, setXInput] = useState("915");
  const [yInput, setYInput] = useState("64");
  const [zInput, setZInput] = useState("-295");
  const [notes, setNotes] = useState("");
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

  const focusCoords = useCallback((wx: number, wz: number) => {
    const nx = (wx - MAP_ORIGIN_X) / MAP_SIZE;
    const nz = (wz - MAP_ORIGIN_Z) / MAP_SIZE;
    const targetZoom = 1.9;
    setView({
      zoom: targetZoom,
      x: Math.round((0.5 - nx) * MAP_CANVAS_PX * targetZoom),
      y: Math.round((0.5 - nz) * MAP_CANVAS_PX * targetZoom),
    });
  }, []);

  // Support deep link /map?x=855&z=-340 from Archive memories
  useEffect(() => {
    const qx = searchParams.get("x");
    const qz = searchParams.get("z");
    if (qx !== null && qz !== null) {
      const nx = Number(qx);
      const nz = Number(qz);
      if (Number.isFinite(nx) && Number.isFinite(nz)) {
        focusCoords(nx, nz);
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

  const selectedPin = useMemo(
    () => pins.find((p) => p.id === selectedPinId) || filteredPins[0] || null,
    [pins, selectedPinId, filteredPins]
  );

  function copyCoords(pin: AtlasPinDto) {
    const str = `${pin.x}, ${pin.y}, ${pin.z}`;
    navigator.clipboard?.writeText(str).catch(() => {});
    notify(`Copied coordinates: ${str}`, "emerald");
  }

  async function handleCreatePin(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/atlas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          category,
          dimension,
          x: Number(xInput),
          y: Number(yInput),
          z: Number(zInput),
          notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || "Could not add pin.", "error");
        return;
      }
      setShowAddModal(false);
      setTitle("");
      setNotes("");
      await loadPins();
      await refreshMe();
      setSelectedPinId(data.pin.id);
      focusCoords(data.pin.x, data.pin.z);
      notify(
        data.bonusAwarded
          ? "Pin logged! Earned daily Atlas bonus (+25 Emeralds & +1 Spin Token)."
          : "Coordinates saved to the World Atlas!",
        "emerald"
      );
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
            className="ore-btn ore-btn-primary px-4 py-2 pb-2.5 font-mc-ten text-xs uppercase"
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
            {/* Layer & Zoom Controls */}
            <div className="vx-armor-bar-stone px-3 py-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 flex-wrap">
                {(["day", "night", "y55", "y0"] as MapLayer[]).map((l) => (
                  <button
                    key={l}
                    type="button"
                    onClick={() => setLayer(l)}
                    className={`px-2.5 py-1 pb-1.5 text-[10px] font-mojangles uppercase transition-colors cursor-pointer ${
                      layer === l
                        ? "ore-btn ore-btn-primary !py-1 !pb-1.5 !text-[10px]"
                        : "ore-btn !py-1 !pb-1.5 !text-[10px] text-[#9CA3AF]"
                    }`}
                  >
                    {l === "day" ? "Surface" : l === "night" ? "Night" : l.toUpperCase()}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setShowWater((w) => !w)}
                  className={
                    showWater
                      ? "vx-keycap vx-keycap-cyan !text-[10px] cursor-pointer"
                      : "ore-btn !py-1 !pb-1.5 !px-2.5 !text-[10px] font-mojangles uppercase text-[#38BDF8]"
                  }
                >
                  Water
                </button>
                <button
                  type="button"
                  onClick={() => setShowRegions((r) => !r)}
                  className={
                    showRegions
                      ? "vx-keycap vx-keycap-volt !text-[10px] cursor-pointer"
                      : "ore-btn !py-1 !pb-1.5 !px-2.5 !text-[10px] font-mojangles uppercase text-[#9CA3AF]"
                  }
                >
                  Regions ({organicRegions.length})
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => focusCoords(915, -295)}
                  className="ore-btn px-2.5 py-1 pb-1.5 text-[10px] font-mojangles uppercase text-[#6BC349]"
                >
                  <Crosshair className="w-3.5 h-3.5" />
                  <span>SWOOZ-MAHAL</span>
                </button>
                <button
                  type="button"
                  onClick={() => zoomAtPoint(view.zoom / 1.25)}
                  className="ore-btn px-2 py-1 pb-1.5 text-xs font-mojangles"
                  aria-label="Zoom out"
                  title="Zoom out (or scroll down on map)"
                >
                  −
                </button>
                <span className="vx-keycap-dark !text-[10px] !px-2">
                  {view.zoom.toFixed(2)}×
                </span>
                <button
                  type="button"
                  onClick={() => zoomAtPoint(view.zoom * 1.25)}
                  className="ore-btn px-2 py-1 pb-1.5 text-xs font-mojangles"
                  aria-label="Zoom in"
                  title="Zoom in (or scroll up on map)"
                >
                  +
                </button>
              </div>
            </div>

            {/* Interactive World Render Viewport */}
            <div
              ref={viewportRef}
              className="relative w-full h-[460px] sm:h-[520px] overflow-hidden bg-[#070709] border-b-2 border-[#09090A] select-none touch-none cursor-grab active:cursor-grabbing"
            onDoubleClick={(e) => {
              zoomAtPoint(view.zoom * 1.4, e.clientX, e.clientY);
            }}
            onPointerDown={(e) => {
              pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
              if (pointersRef.current.size === 2) {
                const pts = Array.from(pointersRef.current.values());
                const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) || 1;
                dragRef.current.active = false;
                pinchStartRef.current = {
                  dist,
                  zoom: view.zoom,
                  midX: (pts[0].x + pts[1].x) / 2,
                  midY: (pts[0].y + pts[1].y) / 2,
                  origX: view.x,
                  origY: view.y,
                };
              } else {
                pinchStartRef.current = null;
                dragRef.current = {
                  active: true,
                  pointerId: e.pointerId,
                  startX: e.clientX,
                  startY: e.clientY,
                  origX: view.x,
                  origY: view.y,
                };
              }
            }}
            onPointerMove={(e) => {
              if (!pointersRef.current.has(e.pointerId)) return;
              pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
              if (pointersRef.current.size === 2 && pinchStartRef.current && viewportRef.current) {
                const pts = Array.from(pointersRef.current.values());
                const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) || 1;
                const ps = pinchStartRef.current;
                const nextZoom = clampZoom(ps.zoom * (dist / ps.dist));
                const ratio = nextZoom / ps.zoom;
                const rect = viewportRef.current.getBoundingClientRect();
                const cx = ps.midX - (rect.left + rect.width / 2);
                const cy = ps.midY - (rect.top + rect.height / 2);
                setView({
                  zoom: nextZoom,
                  x: Math.round(cx - ratio * (cx - ps.origX)),
                  y: Math.round(cy - ratio * (cy - ps.origY)),
                });
                return;
              }
              if (!dragRef.current.active || dragRef.current.pointerId !== e.pointerId) return;
              const dx = e.clientX - dragRef.current.startX;
              const dy = e.clientY - dragRef.current.startY;
              setView((prev) => ({
                ...prev,
                x: dragRef.current.origX + dx,
                y: dragRef.current.origY + dy,
              }));
            }}
            onPointerUp={(e) => {
              pointersRef.current.delete(e.pointerId);
              if (pointersRef.current.size < 2) pinchStartRef.current = null;
              if (dragRef.current.pointerId === e.pointerId) {
                dragRef.current.active = false;
                dragRef.current.pointerId = null;
              }
            }}
            onPointerCancel={(e) => {
              pointersRef.current.delete(e.pointerId);
              pinchStartRef.current = null;
              dragRef.current.active = false;
              dragRef.current.pointerId = null;
            }}
            onPointerLeave={(e) => {
              pointersRef.current.delete(e.pointerId);
              if (pointersRef.current.size === 0) {
                pinchStartRef.current = null;
                dragRef.current.active = false;
                dragRef.current.pointerId = null;
              }
            }}
          >
            <div
              className="absolute inset-0 flex items-center justify-center"
              style={{
                transform: `translate3d(${view.x}px, ${view.y}px, 0) scale(${view.zoom})`,
                transformOrigin: "center center",
              }}
            >
              <div className="relative w-[760px] h-[760px] shrink-0">
                <img
                  src={LAYER_SRC[layer]}
                  alt="CHiBi~ZONE Overworld Map"
                  draggable={false}
                  className="w-full h-full object-cover pixel-art block"
                />
                {showWater && (
                  <img
                    src="/assets/map/overworld-water.webp"
                    alt=""
                    draggable={false}
                    className="absolute inset-0 w-full h-full object-cover pixel-art opacity-65 pointer-events-none"
                  />
                )}

                {/* Organic Player-Named Regions (from Archive photo coordinates) */}
                {showRegions &&
                  organicRegions.map((reg) => {
                    const leftPct = ((reg.x - MAP_ORIGIN_X) / MAP_SIZE) * 100;
                    const topPct = ((reg.z - MAP_ORIGIN_Z) / MAP_SIZE) * 100;
                    if (leftPct < 0 || leftPct > 100 || topPct < 0 || topPct > 100) return null;
                    return (
                      <div
                        key={`region-${reg.name}`}
                        style={{
                          left: `${leftPct}%`,
                          top: `${topPct}%`,
                          transform: `translate(-50%, -145%) scale(${1 / view.zoom})`,
                        }}
                        className="pointer-events-none absolute z-10 px-2 py-0.5 bg-[#0A0A0C]/80 border border-[#E2FD52]/55 font-mono text-[9px] font-bold tracking-[0.12em] uppercase text-[#E2FD52] whitespace-nowrap"
                      >
                        {reg.name}
                      </div>
                    );
                  })}

                {/* Plotted Coordinate Pins */}
                {filteredPins
                  .filter((p) => p.dimension === "OVERWORLD")
                  .map((pin) => {
                    const leftPct = ((pin.x - MAP_ORIGIN_X) / MAP_SIZE) * 100;
                    const topPct = ((pin.z - MAP_ORIGIN_Z) / MAP_SIZE) * 100;
                    if (leftPct < 0 || leftPct > 100 || topPct < 0 || topPct > 100) return null;
                    const meta = CATEGORY_META[pin.category];
                    const isSelected = selectedPin?.id === pin.id;
                    return (
                      <button
                        key={pin.id}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedPinId(pin.id);
                        }}
                        style={{
                          left: `${leftPct}%`,
                          top: `${topPct}%`,
                          transform: `translate(-50%, -50%) scale(${1 / view.zoom})`,
                        }}
                        className={`absolute z-20 flex items-center gap-1.5 px-2 py-1 border text-left cursor-pointer transition-colors ${
                          isSelected
                            ? "bg-[#121810] border-[#E2FD52] text-[#E2FD52] z-30"
                            : "bg-[#0D0D10]/90 border-[#26262E] text-[#F3F4F6] hover:border-[#6BC349]"
                        }`}
                      >
                        <img src={meta.icon} alt="" className="w-3.5 h-3.5 pixel-art shrink-0" />
                        <span className="font-mono text-[10px] whitespace-nowrap max-w-[140px] truncate">
                          {pin.title}
                        </span>
                      </button>
                    );
                  })}
              </div>
            </div>

            <div className="pointer-events-none absolute bottom-2.5 left-2.5 px-2.5 py-1 bg-[#0A0A0C]/85 border border-[#26262E] font-mono text-[10px] text-[#9CA3AF]">
              DRAG TO PAN · SCROLL OR PINCH TO ZOOM · DOUBLE-CLICK TO FOCUS
            </div>
          </div>

          {/* Organic Player-Named Regions Strip (inside armored map chassis footer) */}
          {organicRegions.length > 0 && (
            <div className="px-3.5 py-2.5 bg-[#111114] flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="micro-label text-[10px]">CREW-NAMED REGIONS:</span>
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
        <div className="fixed inset-0 z-50 bg-[#0A0A0C]/85 flex items-center justify-center p-4">
          <div className="ore-panel max-w-md w-full p-5">
            <div className="flex items-center justify-between border-b border-[#26262E] pb-3">
              <h2 className="font-mc-ten text-lg uppercase text-[#F3F4F6]">
                LOG ATLAS COORDINATES
              </h2>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-1 text-[#9CA3AF] hover:text-[#F3F4F6]"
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
                    value={yInput}
                    onChange={(e) => setYInput(e.target.value)}
                    className="ore-input w-full px-2.5 py-2 text-xs font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="micro-label block mb-1">Z *</label>
                  <input
                    type="number"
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
              <button
                type="submit"
                disabled={saving}
                className="ore-btn ore-btn-primary w-full py-2.5 font-mc-ten text-xs uppercase mt-1"
              >
                {saving ? "Saving..." : "Save Pin to World Atlas"}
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
