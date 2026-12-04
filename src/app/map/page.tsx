"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Copy, Crosshair, Plus, Trash2, X } from "lucide-react";
import { useRealm } from "@/components/RealmProvider";
import { EmeraldAmount } from "@/components/CurrencyDisplay";
import type { AtlasPinDto, PinCategory, PinDimension } from "@/lib/data-store";

// Exact unmined world render bounds from export-realm-maps.bat: b(-512,-1024,2560,2560)
const MAP_ORIGIN_X = -512;
const MAP_ORIGIN_Z = -1024;
const MAP_SIZE = 2560;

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
  const [layer, setLayer] = useState<MapLayer>("day");
  const [showWater, setShowWater] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState<"ALL" | PinCategory>("ALL");
  const [search, setSearch] = useState("");
  const [selectedPinId, setSelectedPinId] = useState<string | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);

  // Interactive pan & zoom state centered on Lakeside Citadel (915, -295)
  const [zoom, setZoom] = useState(1.45);
  const [pan, setPan] = useState({ x: -115, y: 120 });
  const dragRef = useRef<{ active: boolean; startX: number; startY: number; origX: number; origY: number }>({
    active: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });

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
    const res = await fetch("/api/atlas", { cache: "no-store" });
    const data = await res.json();
    if (data.ok && Array.isArray(data.pins)) {
      setPins(data.pins);
    }
  }, []);

  useEffect(() => {
    loadPins();
  }, [loadPins]);

  const focusCoords = useCallback((wx: number, wz: number) => {
    const nx = (wx - MAP_ORIGIN_X) / MAP_SIZE;
    const nz = (wz - MAP_ORIGIN_Z) / MAP_SIZE;
    setZoom(1.85);
    setPan({
      x: Math.round((0.5 - nx) * 760),
      y: Math.round((0.5 - nz) * 520),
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
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#26262E] pb-4">
        <div>
          <div className="micro-label text-[#6BC349]">COORDINATE DIRECTORY &amp; NETHER LINKER</div>
          <h1 className="font-mc-ten text-2xl sm:text-3xl uppercase text-[#F3F4F6] mt-1">
            WORLD ATLAS
          </h1>
          <p className="text-xs text-[#9CA3AF] mt-1">
            Shared bases, farms, and Nether ÷8 portals plotted directly on the real CHiBi~ZONE world render.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {me?.canClaimAtlasBonus && profile?.inviteVerified && (
            <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 ore-slot text-[11px] font-mono text-[#E2FD52]">
              <span>DAILY PIN BONUS:</span>
              <EmeraldAmount amount={25} prefix="+" size="sm" className="text-[#6BC349]" />
              <span>+1 SPIN</span>
            </span>
          )}
          <button
            type="button"
            disabled={!profile?.inviteVerified}
            onClick={() => setShowAddModal(true)}
            className="ore-btn ore-btn-primary px-4 py-2 font-mc-ten text-xs uppercase"
          >
            <Plus className="w-4 h-4" />
            <span>Log Coordinates</span>
          </button>
        </div>
      </div>

      {/* Main Split: 8-Col Map Canvas + 4-Col Coordinate Directory */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-8 flex flex-col gap-3">
          {/* Layer & Zoom Controls */}
          <div className="ore-panel p-2.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1 flex-wrap">
              {(["day", "night", "y55", "y0"] as MapLayer[]).map((l) => (
                <button
                  key={l}
                  type="button"
                  onClick={() => setLayer(l)}
                  className={`px-2.5 py-1 text-[11px] font-mono uppercase border transition-colors cursor-pointer ${
                    layer === l
                      ? "bg-[#152014] border-[#6BC349] text-[#F3F4F6]"
                      : "bg-[#18181C] border-[#26262E] text-[#9CA3AF] hover:text-[#F3F4F6]"
                  }`}
                >
                  {l === "day" ? "Surface" : l === "night" ? "Night" : l.toUpperCase()}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setShowWater((w) => !w)}
                className={`px-2.5 py-1 text-[11px] font-mono uppercase border transition-colors cursor-pointer ${
                  showWater
                    ? "bg-[#10202C] border-[#38BDF8] text-[#38BDF8]"
                    : "bg-[#18181C] border-[#26262E] text-[#9CA3AF]"
                }`}
              >
                Water Mask
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => focusCoords(915, -295)}
                className="ore-btn px-2.5 py-1 text-[11px] font-mono uppercase"
              >
                <Crosshair className="w-3.5 h-3.5" />
                <span>Citadel</span>
              </button>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.85, +(z - 0.25).toFixed(2)))}
                className="ore-btn px-2.5 py-1 text-xs font-mono"
                aria-label="Zoom out"
              >
                −
              </button>
              <span className="font-mono text-[11px] text-[#9CA3AF] tabular-nums w-11 text-center">
                {zoom.toFixed(2)}×
              </span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(3.2, +(z + 0.25).toFixed(2)))}
                className="ore-btn px-2.5 py-1 text-xs font-mono"
                aria-label="Zoom in"
              >
                +
              </button>
            </div>
          </div>

          {/* Interactive World Render Viewport */}
          <div
            className="ore-panel relative w-full h-[460px] sm:h-[540px] overflow-hidden bg-[#070709] select-none cursor-grab active:cursor-grabbing"
            onPointerDown={(e) => {
              dragRef.current = {
                active: true,
                startX: e.clientX,
                startY: e.clientY,
                origX: pan.x,
                origY: pan.y,
              };
            }}
            onPointerMove={(e) => {
              if (!dragRef.current.active) return;
              setPan({
                x: dragRef.current.origX + (e.clientX - dragRef.current.startX),
                y: dragRef.current.origY + (e.clientY - dragRef.current.startY),
              });
            }}
            onPointerUp={() => {
              dragRef.current.active = false;
            }}
            onPointerLeave={() => {
              dragRef.current.active = false;
            }}
          >
            <div
              className="absolute inset-0 flex items-center justify-center"
              style={{
                transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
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
                          transform: `translate(-50%, -50%) scale(${1 / zoom})`,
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
              DRAG TO PAN · CLICK ANY PIN FOR NETHER ÷8 COORDS
            </div>
          </div>

          {/* Selected Pin Telemetry Strip */}
          {selectedPin && (
            <div className="ore-panel p-4 flex flex-wrap items-center justify-between gap-4">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span
                    className="px-2 py-0.5 border font-mono text-[10px] uppercase"
                    style={{
                      borderColor: CATEGORY_META[selectedPin.category].color,
                      color: CATEGORY_META[selectedPin.category].color,
                    }}
                  >
                    {selectedPin.category} · {selectedPin.dimension}
                  </span>
                  <span className="font-mono text-[11px] text-[#9CA3AF]">
                    by {selectedPin.ownerGamertag}
                  </span>
                </div>
                <h2 className="font-mc-ten text-lg uppercase text-[#F3F4F6] mt-1">
                  {selectedPin.title}
                </h2>
                {selectedPin.notes && (
                  <p className="text-xs text-[#9CA3AF] mt-1">{selectedPin.notes}</p>
                )}
              </div>

              <div className="flex items-center gap-3 flex-wrap">
                <div className="ore-slot px-3 py-2 font-mono text-xs tabular-nums">
                  <div className="text-[10px] text-[#9CA3AF] uppercase">
                    {selectedPin.dimension}
                  </div>
                  <div className="text-[#F3F4F6] font-semibold">
                    {selectedPin.x}, {selectedPin.y}, {selectedPin.z}
                  </div>
                </div>
                {selectedPin.dimension === "OVERWORLD" && (
                  <div className="ore-slot px-3 py-2 font-mono text-xs tabular-nums">
                    <div className="text-[10px] text-[#C084FC] uppercase">Nether ÷8 Link</div>
                    <div className="text-[#EDEBE4] font-semibold">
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

        {/* Right 4-Col Directory List */}
        <div className="lg:col-span-4 ore-panel p-4 flex flex-col gap-3">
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
                className={`px-2 py-1 text-[10px] font-mono uppercase border cursor-pointer transition-colors ${
                  categoryFilter === cat
                    ? "bg-[#152014] border-[#6BC349] text-[#F3F4F6]"
                    : "bg-[#18181C] border-[#26262E] text-[#9CA3AF] hover:text-[#F3F4F6]"
                }`}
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
                  className={`p-3 border cursor-pointer transition-colors ${
                    isSelected
                      ? "bg-[#151A13] border-[#6BC349]"
                      : "bg-[#16161A] border-[#26262E] hover:border-white/25"
                  }`}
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
              <div className="ore-slot p-5 text-center text-xs font-mono text-[#9CA3AF]">
                No pins match that filter yet.
              </div>
            )}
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
