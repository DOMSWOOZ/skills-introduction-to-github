"use client";

import React from "react";

interface CurrencyProps {
  amount: number;
  signed?: boolean;
  prefix?: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const SIZE_CLASS = {
  sm: "w-3.5 h-3.5",
  md: "w-4 h-4",
  lg: "w-5 h-5",
};

export function EmeraldAmount({
  amount,
  signed = false,
  prefix = "",
  size = "md",
  className = "",
}: CurrencyProps) {
  const n = Number(amount || 0);
  const absStr = Math.abs(n).toLocaleString();
  const sign = signed ? (n >= 0 ? "+" : "-") : n < 0 ? "-" : "";
  return (
    <span className={`inline-flex items-center gap-1 font-mojangles tabular-nums ${className}`}>
      <span>
        {sign}
        {prefix}
        {absStr}
      </span>
      <img
        src="/assets/casino-kit/loot-emerald.svg"
        alt="Emeralds"
        className={`inline-block shrink-0 object-contain pixel-art ${SIZE_CLASS[size]}`}
      />
    </span>
  );
}

export function SpaceCoinAmount({
  amount,
  prefix = "",
  size = "md",
  className = "",
}: CurrencyProps) {
  const n = Number(amount || 0);
  return (
    <span className={`inline-flex items-center gap-1 font-mojangles tabular-nums ${className}`}>
      <span>
        {prefix}
        {Math.abs(n).toLocaleString()}
      </span>
      <img
        src="/assets/casino-kit/loot-woolong.svg"
        alt="Space Coins"
        className={`inline-block shrink-0 object-contain pixel-art ${SIZE_CLASS[size]}`}
      />
    </span>
  );
}
