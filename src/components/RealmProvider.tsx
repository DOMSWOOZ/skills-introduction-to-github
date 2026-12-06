"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { RealmProfileDto, SupporterConfigDto } from "@/lib/data-store";

export interface MePayload {
  authenticated: boolean;
  authMode: "discord" | "dev-preview";
  profile: RealmProfileDto | null;
  supporterConfig: SupporterConfigDto | null;
  todayKey: string;
  checkedInToday: boolean;
  canClaimAtlasBonus: boolean;
  canClaimArchiveBonus: boolean;
  checkInNextAt: string | null;
  atlasBonusNextAt: string | null;
  archiveBonusNextAt: string | null;
}

interface ToastItem {
  id: string;
  text: string;
  tone: "emerald" | "volt" | "error";
}

interface RealmContextValue {
  me: MePayload | null;
  loading: boolean;
  refreshMe: () => Promise<void>;
  notify: (text: string, tone?: "emerald" | "volt" | "error") => void;
  switchDevProfile: (userId: "dev-domswooz" | "dev-member" | "dev-newcomer" | "signed-out") => Promise<void>;
}

const RealmContext = createContext<RealmContextValue | null>(null);

export function RealmProvider({ children }: { children: React.ReactNode }) {
  const [me, setMe] = useState<MePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const notify = useCallback((text: string, tone: "emerald" | "volt" | "error" = "emerald") => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-2), { id, text, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const refreshMe = useCallback(async () => {
    try {
      const res = await fetch("/api/me", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (data.ok) {
        setMe({
          authenticated: Boolean(data.authenticated),
          authMode: data.authMode === "discord" ? "discord" : "dev-preview",
          profile: data.profile || null,
          supporterConfig: data.supporterConfig || null,
          todayKey: data.todayKey || "",
          checkedInToday: Boolean(data.checkedInToday),
          canClaimAtlasBonus: Boolean(data.canClaimAtlasBonus),
          canClaimArchiveBonus: Boolean(data.canClaimArchiveBonus),
          checkInNextAt: typeof data.checkInNextAt === "string" ? data.checkInNextAt : null,
          atlasBonusNextAt: typeof data.atlasBonusNextAt === "string" ? data.atlasBonusNextAt : null,
          archiveBonusNextAt: typeof data.archiveBonusNextAt === "string" ? data.archiveBonusNextAt : null,
        });
      }
    } catch {
      // Silent retry next interaction
    } finally {
      setLoading(false);
    }
  }, []);

  const switchDevProfile = useCallback(
    async (userId: "dev-domswooz" | "dev-member" | "dev-newcomer" | "signed-out") => {
      const res = await fetch("/api/dev-switch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId }),
      });
      if (res.ok) {
        await refreshMe();
        notify(`Switched preview account (${userId.replace("dev-", "")})`, "volt");
      }
    },
    [refreshMe, notify]
  );

  useEffect(() => {
    refreshMe();
  }, [refreshMe]);

  // Silent background timer: auto-refreshes session the moment any of the 3 player-activated 24h timers expire
  useEffect(() => {
    if (!me) return;
    const candidates = [me.checkInNextAt, me.atlasBonusNextAt, me.archiveBonusNextAt]
      .filter((iso): iso is string => Boolean(iso))
      .map((iso) => Date.parse(iso))
      .filter((ms) => Number.isFinite(ms));
    if (candidates.length === 0) return;

    const earliestMs = Math.min(...candidates);
    const delayMs = earliestMs - Date.now();
    if (delayMs <= 0) {
      refreshMe();
      return;
    }
    // Cap timer at 24h + 1s (safe within 32-bit setTimeout limit)
    const clampedDelay = Math.min(delayMs + 500, 24 * 60 * 60 * 1000 + 1000);
    const id = window.setTimeout(() => {
      refreshMe();
    }, clampedDelay);
    return () => window.clearTimeout(id);
  }, [me, refreshMe]);

  return (
    <RealmContext.Provider value={{ me, loading, refreshMe, notify, switchDevProfile }}>
      {children}

      {/* Minimal Sharp-Edged Toast Stack */}
      <div className="fixed bottom-16 md:bottom-5 right-4 z-[80] flex flex-col gap-2 max-w-sm pointer-events-none">
        {toasts.map((t) => {
          const borderCls =
            t.tone === "error"
              ? "border-[#DF4601] bg-[#1E110C] text-[#F3F4F6]"
              : t.tone === "volt"
              ? "border-[#E2FD52] bg-[#191B0E] text-[#E2FD52]"
              : "border-[#6BC349] bg-[#101A10] text-[#F3F4F6]";
          return (
            <div
              key={t.id}
              className={`pointer-events-auto border px-3.5 py-2.5 text-xs font-mono ${borderCls}`}
            >
              {t.text}
            </div>
          );
        })}
      </div>
    </RealmContext.Provider>
  );
}

export function useRealm() {
  const ctx = useContext(RealmContext);
  if (!ctx) throw new Error("useRealm must be used within RealmProvider");
  return ctx;
}
