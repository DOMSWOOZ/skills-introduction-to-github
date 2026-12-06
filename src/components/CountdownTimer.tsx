"use client";

import React, { useEffect, useRef, useState } from "react";
import { formatCountdown } from "@/lib/slot-engine";

interface CountdownTimerProps {
  targetIso: string | null | undefined;
  prefix?: string;
  className?: string;
  onExpire?: () => void;
}

/**
 * Live 1-second ticking 24-hour reset timer (HH:MM:SS).
 * Calls onExpire once when the countdown hits 00:00:00 so buttons flip back to READY automatically.
 */
export function CountdownTimer({
  targetIso,
  prefix = "",
  className = "",
  onExpire,
}: CountdownTimerProps) {
  const [remainingMs, setRemainingMs] = useState<number | null>(null);
  const expiredFiredRef = useRef(false);
  const onExpireRef = useRef(onExpire);

  useEffect(() => {
    onExpireRef.current = onExpire;
  }, [onExpire]);

  useEffect(() => {
    expiredFiredRef.current = false;
    if (!targetIso) {
      setRemainingMs(null);
      return;
    }
    const targetMs = Date.parse(targetIso);
    if (!Number.isFinite(targetMs)) {
      setRemainingMs(null);
      return;
    }

    const tick = () => {
      const diff = Math.max(0, targetMs - Date.now());
      setRemainingMs(diff);
      if (diff <= 0 && !expiredFiredRef.current) {
        expiredFiredRef.current = true;
        onExpireRef.current?.();
      }
    };

    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [targetIso]);

  if (!targetIso || remainingMs === null || remainingMs <= 0) {
    return null;
  }

  return (
    <span className={`font-mono tabular-nums ${className}`} suppressHydrationWarning>
      {prefix}
      {formatCountdown(remainingMs)}
    </span>
  );
}
