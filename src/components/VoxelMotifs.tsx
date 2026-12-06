"use client";

import React from "react";

/**
 * Reusable Stepped-Voxel Ore UI x SWOOZ hardware SVG motifs.
 * Strictly 2px crisp-edge pixel-staircase geometry (shape-rendering="crispEdges").
 */

export function VoxelSwoosh({
  color = "#6BC349",
  highlight = "#A3E4B7",
  width = 220,
  className = "",
}: {
  color?: string;
  highlight?: string;
  width?: number;
  className?: string;
}) {
  return (
    <svg
      width={width}
      height={14}
      viewBox="0 0 220 14"
      fill="none"
      shapeRendering="crispEdges"
      aria-hidden="true"
      className={`block max-w-full ${className}`}
    >
      <path
        d="M0 10 H12 V8 H28 V6 H52 V4 H96 V2 H164 V4 H204 V6 H220 V8 H172 V10 H112 V12 H36 V14 H10 V12 H0 Z"
        fill="#09090A"
      />
      <path
        d="M4 10 H16 V8 H34 V6 H62 V4 H110 V3 H178 V5 H214 V7 H168 V9 H104 V11 H34 V12 H14 V11 H4 Z"
        fill={color}
      />
      <path
        d="M16 8 H34 V6 H62 V4 H110 V3 H178 V4 H110 V5 H62 V7 H34 V9 H16 Z"
        fill={highlight}
      />
    </svg>
  );
}

export function VoxelTrsPlug({
  direction = "left",
  className = "",
}: {
  direction?: "left" | "right";
  className?: string;
}) {
  return (
    <svg
      width={76}
      height={24}
      viewBox="0 0 76 24"
      fill="none"
      shapeRendering="crispEdges"
      aria-hidden="true"
      className={`block shrink-0 ${className}`}
    >
      <g transform={direction === "left" ? "scale(-1,1) translate(-76,0)" : undefined}>
        <rect x="0" y="9" width="14" height="6" fill="#09090A" />
        <rect x="0" y="10" width="14" height="4" fill="#262729" />
        <rect x="2" y="10" width="10" height="1" fill="#6BC349" />
        <rect x="14" y="6" width="10" height="12" fill="#09090A" />
        <rect x="15" y="8" width="8" height="8" fill="#1E1E20" />
        <rect x="17" y="8" width="2" height="8" fill="#09090A" />
        <rect x="21" y="8" width="2" height="8" fill="#09090A" />
        <rect x="24" y="4" width="24" height="16" fill="#09090A" />
        <rect x="26" y="6" width="20" height="12" fill="#D97706" />
        <rect x="26" y="6" width="20" height="3" fill="#FDE047" />
        <rect x="26" y="15" width="20" height="3" fill="#92400E" />
        <rect x="30" y="6" width="2" height="12" fill="#92400E" />
        <rect x="36" y="6" width="2" height="12" fill="#92400E" />
        <rect x="42" y="6" width="2" height="12" fill="#92400E" />
        <rect x="48" y="8" width="26" height="8" fill="#09090A" />
        <rect x="48" y="9" width="14" height="6" fill="#D0D1D4" />
        <rect x="48" y="9" width="14" height="2" fill="#FFFFFF" />
        <rect x="62" y="9" width="2" height="6" fill="#09090A" />
        <rect x="64" y="9" width="4" height="6" fill="#EDEBE4" />
        <rect x="68" y="9" width="2" height="6" fill="#09090A" />
        <path d="M70 9 H74 V10 H76 V14 H74 V15 H70 Z" fill="#EDEBE4" />
        <rect x="70" y="9" width="4" height="2" fill="#FFFFFF" />
      </g>
    </svg>
  );
}

export function VoxelCoiledCable({ className = "" }: { className?: string }) {
  return (
    <svg
      width={108}
      height={34}
      viewBox="0 0 112 36"
      fill="none"
      shapeRendering="crispEdges"
      aria-hidden="true"
      className={`block shrink-0 ${className}`}
    >
      <path
        d="M0 16 H14 V10 H24 V24 H34 V8 H46 V26 H58 V10 H70 V24 H82 V14 H112"
        stroke="#09090A"
        strokeWidth="8"
      />
      <path
        d="M0 16 H14 V10 H24 V24 H34 V8 H46 V26 H58 V10 H70 V24 H82 V14 H112"
        stroke="#262729"
        strokeWidth="4"
      />
      <path
        d="M2 14 H12 V9 H22 M36 7 H44 M60 9 H68 M84 12 H110"
        stroke="#6BC349"
        strokeWidth="2"
      />
      <rect x="106" y="12" width="4" height="4" fill="#6BC349" />
      <rect x="0" y="14" width="4" height="4" fill="#EF4444" />
    </svg>
  );
}

export function VoxelUmiLouvers({
  count = 5,
  className = "",
}: {
  count?: number;
  className?: string;
}) {
  const height = count * 5;
  return (
    <svg
      width={26}
      height={height}
      viewBox={`0 0 26 ${height}`}
      fill="none"
      shapeRendering="crispEdges"
      aria-hidden="true"
      className={`block shrink-0 ${className}`}
    >
      {Array.from({ length: count }).map((_, i) => (
        <React.Fragment key={i}>
          <rect x="0" y={i * 5} width="26" height="2" fill="#09090A" />
          <rect x="0" y={i * 5 + 2} width="26" height="1" fill="#2E2F33" />
        </React.Fragment>
      ))}
    </svg>
  );
}

export function VoxelRedstoneTrace({
  width = 110,
  nodeColor = "#6BC349",
  className = "",
}: {
  width?: number;
  nodeColor?: string;
  className?: string;
}) {
  const mid = Math.round(width * 0.45);
  const mid2 = Math.round(width * 0.72);
  return (
    <svg
      width={width}
      height={16}
      viewBox={`0 0 ${width} 16`}
      fill="none"
      shapeRendering="crispEdges"
      aria-hidden="true"
      className={`block shrink-0 ${className}`}
    >
      <path
        d={`M4 8 H${mid} V3 H${mid2} V12 H${width - 6}`}
        stroke="#09090A"
        strokeWidth="4"
      />
      <path
        d={`M4 8 H${mid} V3 H${mid2} V12 H${width - 6}`}
        stroke="#2A2B30"
        strokeWidth="2"
      />
      <rect x="0" y="6" width="6" height="6" fill="#09090A" />
      <rect x="1" y="7" width="4" height="4" fill={nodeColor} />
      <rect x={mid - 2} y="1" width="6" height="6" fill="#09090A" />
      <rect x={mid - 1} y="2" width="4" height="4" fill="#6BC349" />
      <rect x={width - 8} y="9" width="6" height="6" fill="#09090A" />
      <rect x={width - 7} y="10" width="4" height="4" fill={nodeColor} />
    </svg>
  );
}

export function VoxelSparkle({
  color = "#E2FD52",
  size = 14,
  className = "",
}: {
  color?: string;
  size?: number;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 14 14"
      fill="none"
      shapeRendering="crispEdges"
      aria-hidden="true"
      className={`inline-block shrink-0 ${className}`}
    >
      <rect x="6" y="0" width="2" height="14" fill={color} />
      <rect x="0" y="6" width="14" height="2" fill={color} />
      <rect x="4" y="4" width="6" height="6" fill={color} />
      <rect x="6" y="6" width="2" height="2" fill="#FFFFFF" />
    </svg>
  );
}

export function VoxelSegmentBar({
  percent,
  segments = 10,
  tone = "emerald",
  height = 10,
  className = "",
}: {
  percent: number;
  segments?: number;
  tone?: "emerald" | "cyan" | "volt" | "orange";
  height?: number;
  className?: string;
}) {
  const clamped = Math.max(0, Math.min(100, percent));
  const litCount = clamped > 0 ? Math.max(1, Math.round((clamped / 100) * segments)) : 0;
  const litClass =
    tone === "cyan"
      ? "vx-seg-cyan"
      : tone === "volt"
      ? "vx-seg-volt"
      : tone === "orange"
      ? "vx-seg-orange"
      : "vx-seg-emerald";

  return (
    <div className={`vx-seg-track ${className}`} role="progressbar" aria-valuenow={Math.round(clamped)} aria-valuemin={0} aria-valuemax={100}>
      {Array.from({ length: segments }).map((_, i) => (
        <div
          key={i}
          className={`vx-seg ${i < litCount ? litClass : ""}`}
          style={{ height }}
        />
      ))}
    </div>
  );
}
