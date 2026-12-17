"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ExternalLink, X } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { useRealm } from "./RealmProvider";
import { EmeraldAmount } from "./CurrencyDisplay";
import { ArrivalDropShowcase } from "./ArrivalDropShowcase";

const NAV_ITEMS = [
  { href: "/", label: "Home", icon: "/assets/star-golden.png" },
  { href: "/map", label: "World Atlas", icon: "/assets/conduit-128.png" },
  { href: "/archive", label: "Archive", icon: "/assets/workbench.png" },
  { href: "/play", label: "Loot Reel", icon: "/assets/casino-kit/loot-emerald.svg" },
  { href: "/market", label: "Market", icon: "/assets/marketplace-icon.png" },
  { href: "/about", label: "About", icon: "/assets/enchanted-book.png" },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { me, loading, refreshMe, notify, switchDevProfile } = useRealm();
  const [inviteCode, setInviteCode] = useState("");
  const [gamertag, setGamertag] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [editTag, setEditTag] = useState("");
  const [savingTag, setSavingTag] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(false);

  useEffect(() => {
    try {
      if (window.sessionStorage.getItem("chibi_arrival_banner_v1") === "1") {
        setBannerDismissed(true);
      }
    } catch {
      // Ignore restricted storage environments
    }
  }, []);

  function dismissBanner() {
    setBannerDismissed(true);
    try {
      window.sessionStorage.setItem("chibi_arrival_banner_v1", "1");
    } catch {
      // Ignore
    }
  }

  const profile = me?.profile || null;
  const isOperator = profile?.role === "OPERATOR";
  const needsOnboarding = Boolean(me?.authenticated && profile && !profile.inviteVerified);
  const missingGamertag = Boolean(
    me?.authenticated && profile && profile.inviteVerified && !profile.gamertag?.trim()
  );
  const showArrivalBanner = !bannerDismissed && !pathname?.startsWith("/admin");
  const patreonUrl = me?.supporterConfig?.patreonUrl || "https://www.patreon.com/CHiBiZONE";
  const patreonPrice = me?.supporterConfig?.tierPriceUsd || 5;

  async function handleDiscordSignIn() {
    if (me?.authMode === "dev-preview") {
      await switchDevProfile("dev-domswooz");
      return;
    }
    setAuthBusy(true);
    try {
      await authClient.signIn.social({
        provider: "discord",
        callbackURL: pathname || "/",
      });
    } catch {
      notify("Discord OAuth sign-in failed. Check Discord credentials.", "error");
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleSignOut() {
    setMenuOpen(false);
    if (me?.authMode === "dev-preview") {
      await switchDevProfile("signed-out");
      return;
    }
    await authClient.signOut();
    await refreshMe();
    notify("Signed out.", "emerald");
  }

  async function handleSaveGamertag(e: React.FormEvent) {
    e.preventDefault();
    const nextTag = editTag.trim();
    if (nextTag.length < 2) {
      notify("Enter your Minecraft Gamertag (2–24 chars).", "error");
      return;
    }
    setSavingTag(true);
    try {
      const res = await fetch("/api/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ gamertag: nextTag }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || "Could not update gamertag.", "error");
        return;
      }
      await refreshMe();
      notify(`Gamertag updated to ${data.profile.gamertag}!`, "emerald");
    } finally {
      setSavingTag(false);
    }
  }

  async function handleCompleteOnboarding(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ inviteCode, gamertag }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || "Invalid invite code.", "error");
        return;
      }
      setInviteCode("");
      setGamertag("");
      await refreshMe();
      notify(`Welcome to CHiBi ZONE REALM, ${data.profile.gamertag}!`, "emerald");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#0A0A0C] text-[#F3F4F6] pb-16 md:pb-0">
      {/* Ultra-Clean Minimal Stepped-Voxel Sticky Header */}
      <header className="sticky top-0 z-40 bg-[#0D0D10]/95 backdrop-blur-sm border-b border-[#26262E]">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 py-2 xl:py-0 xl:h-[86px] grid grid-cols-[1fr_auto] xl:grid-cols-[auto_1fr_auto] items-center gap-x-3 sm:gap-x-4 gap-y-2">
          <div className="flex items-center gap-3.5 shrink-0 min-w-0">
            {/* CHiBi ZONE REALM Stepped-Voxel Logo */}
            <Link href="/" className="flex items-center shrink-0 select-none py-0.5">
              <img
                src="/assets/chibizone-realm-logo-nav.svg"
                alt="CHiBi ZONE REALM"
                className="h-12 sm:h-14 xl:h-[68px] w-auto object-contain block"
              />
            </Link>

            <div className="hidden xl:block w-[1px] h-9 bg-[#26262E] shrink-0" />
          </div>

          {/* Tablet/Portrait-Monitor Row 2 & Desktop Row 1 Navigation */}
          <nav
            aria-label="Primary Navigation"
            className="hidden md:flex col-span-2 xl:col-span-1 order-3 xl:order-2 items-center gap-1 2xl:gap-1.5 overflow-x-auto no-scrollbar border-t border-[#26262E]/80 pt-2 pb-0.5 xl:border-t-0 xl:pt-0 xl:pb-0 min-w-0"
          >
            {NAV_ITEMS.map((item) => {
              const active =
                item.href === "/" ? pathname === "/" : pathname?.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`h-8 px-2.5 2xl:px-3 shrink-0 whitespace-nowrap inline-flex items-center justify-center gap-1.5 text-[11px] 2xl:text-xs font-mono uppercase tracking-[0.04em] leading-none select-none outline-none border transition-colors ${
                    active
                      ? "bg-[#152014] border-[#6BC349] text-[#F3F4F6]"
                      : "bg-transparent border-transparent text-[#9CA3AF] hover:text-[#F3F4F6] hover:bg-[#18181C] hover:border-[#26262E] focus-visible:border-[#6BC349]"
                  }`}
                >
                  <img src={item.icon} alt="" className="w-4 h-4 pixel-art object-contain shrink-0 block" />
                  <span className="whitespace-nowrap leading-none">{item.label}</span>
                </Link>
              );
            })}

            {isOperator && (
              <Link
                href="/admin"
                className={`h-8 px-2.5 2xl:px-3 shrink-0 whitespace-nowrap inline-flex items-center justify-center gap-1.5 text-[11px] 2xl:text-xs font-mono uppercase tracking-[0.04em] leading-none select-none outline-none border transition-colors ${
                  pathname?.startsWith("/admin")
                    ? "bg-[#22250F] border-[#E2FD52] text-[#E2FD52]"
                    : "bg-transparent border-transparent text-[#E2FD52]/80 hover:text-[#E2FD52] hover:bg-[#18181C] hover:border-[#26262E] focus-visible:border-[#E2FD52]"
                }`}
              >
                <img src="/assets/anvil.png" alt="" className="w-4 h-4 pixel-art object-contain shrink-0 block" />
                <span className="whitespace-nowrap leading-none">Admin</span>
              </Link>
            )}
          </nav>

          {/* Right Live Balance + Auth Controls */}
          <div className="order-2 xl:order-3 flex items-center justify-end gap-1.5 sm:gap-2 shrink-0">
            {profile && profile.inviteVerified && (
              <div className="hidden sm:flex items-center gap-1.5 shrink-0">
                <Link
                  href="/market"
                  className="px-2.5 py-1 bg-[#121214] border border-[#26262E] hover:border-[#6BC349] text-xs text-[#6BC349] transition-colors inline-flex items-center shrink-0 whitespace-nowrap"
                  title="Emerald Balance — Open Marketplace"
                >
                  <EmeraldAmount amount={profile.emeraldBalance} size="sm" />
                </Link>
                <Link
                  href="/play"
                  className="px-2.5 py-1 bg-[#121214] border border-[#26262E] hover:border-[#E2FD52] font-mojangles text-xs text-[#E2FD52] tabular-nums transition-colors inline-flex items-center shrink-0 whitespace-nowrap"
                  title="Available Loot Reel Spin Tokens"
                >
                  {profile.spinTokens} {profile.spinTokens === 1 ? "SPIN" : "SPINS"}
                </Link>
              </div>
            )}

            {loading ? (
              <div className="w-24 h-8 bg-[#18181C] border border-[#26262E]" />
            ) : me?.authenticated && profile ? (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setEditTag(profile.gamertag || "");
                    setMenuOpen((o) => !o);
                  }}
                  className="ore-btn px-2.5 py-1.5 text-xs font-mono"
                >
                  <img
                    src={profile.avatarUrl || "/assets/creeper-128.png"}
                    alt=""
                    className="w-5 h-5 pixel-art object-cover border border-[#26262E]"
                  />
                  <span className="max-w-[92px] sm:max-w-[116px] truncate text-[#F3F4F6]">
                    {profile.gamertag || profile.discordUsername}
                  </span>
                </button>

                {menuOpen && (
                  <div className="absolute right-0 mt-1.5 w-64 ore-panel p-2.5 z-50 flex flex-col gap-2">
                    <div className="px-1.5 py-1 border-b border-[#26262E]">
                      <div className="text-xs font-mono text-[#F3F4F6] truncate">
                        {profile.gamertag || "Set Your Gamertag Below"}
                      </div>
                      <div className="text-[11px] font-mono text-[#9CA3AF] truncate">
                        @{profile.discordUsername} · {profile.role}
                      </div>
                    </div>

                    <form onSubmit={handleSaveGamertag} className="flex flex-col gap-1.5 px-1">
                      <label className="micro-label text-[9px] text-[#9CA3AF]">
                        Minecraft Gamertag
                      </label>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          minLength={2}
                          maxLength={24}
                          value={editTag}
                          onChange={(e) => setEditTag(e.target.value)}
                          placeholder="e.g. DOMSWOOZ"
                          className={`ore-input flex-1 min-w-0 px-2 py-1 text-xs font-mono ${
                            !profile.gamertag ? "border-[#E2FD52]" : ""
                          }`}
                        />
                        <button
                          type="submit"
                          disabled={savingTag}
                          className="ore-btn ore-btn-primary px-2 py-1 text-[10px] font-mono uppercase shrink-0"
                        >
                          {savingTag ? "..." : "Save"}
                        </button>
                      </div>
                    </form>

                    <div className="sm:hidden flex items-center justify-between px-2 py-1 text-xs">
                      <EmeraldAmount amount={profile.emeraldBalance} size="sm" className="text-[#6BC349]" />
                      <span className="font-mojangles text-[#E2FD52]">{profile.spinTokens} SPINS</span>
                    </div>

                    {isOperator && (
                      <Link
                        href="/admin"
                        onClick={() => setMenuOpen(false)}
                        className="md:hidden ore-btn px-2.5 py-1.5 text-xs font-mono justify-start text-[#E2FD52]"
                      >
                        Operator Admin Panel
                      </Link>
                    )}

                    {me.authMode === "dev-preview" && (
                      <div className="border-t border-[#26262E] pt-1.5 flex flex-col gap-1">
                        <span className="px-2 micro-label text-[10px]">Local Preview Switch</span>
                        <button
                          type="button"
                          onClick={() => {
                            setMenuOpen(false);
                            switchDevProfile("dev-domswooz");
                          }}
                          className="ore-btn px-2 py-1 text-[11px] font-mono justify-start"
                        >
                          Operator (DOMSWOOZ)
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setMenuOpen(false);
                            switchDevProfile("dev-member");
                          }}
                          className="ore-btn px-2 py-1 text-[11px] font-mono justify-start"
                        >
                          Member (BruthaManD)
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setMenuOpen(false);
                            switchDevProfile("dev-newcomer");
                          }}
                          className="ore-btn px-2 py-1 text-[11px] font-mono justify-start"
                        >
                          Newcomer (Invite Gate)
                        </button>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={handleSignOut}
                      className="ore-btn px-2.5 py-1.5 text-xs font-mono text-[#DF4601] border-t border-[#26262E] mt-1"
                    >
                      Sign Out
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <button
                type="button"
                disabled={authBusy}
                onClick={handleDiscordSignIn}
                className="ore-btn ore-btn-primary px-3 py-1.5 text-xs font-mono uppercase tracking-wider"
              >
                {authBusy ? "Connecting..." : "Sign in with Discord"}
              </button>
            )}
          </div>
        </div>
      </header>

      {profile?.accountStatus === "FROZEN" && (
        <div className="bg-[#22110C] border-b border-[#DF4601] px-4 py-2.5">
          <div className="max-w-7xl mx-auto text-xs font-mono text-[#F3F4F6] flex flex-wrap items-center justify-between gap-2">
            <span>
              <strong className="text-[#DF4601] uppercase">Account Frozen:</strong>{" "}
              {profile.frozenReason || "Flagged duplicate / alt account under Operator review."}{" "}
              Check-ins, Loot Reel spins, and Marketplace redemptions are paused.
            </span>
            <Link href="/about#support" className="text-[#E2FD52] underline uppercase text-[11px]">
              Contact Operators →
            </Link>
          </div>
        </div>
      )}

      {/* Arrival Realm Perks / Marketplace & Patreon Info Banner */}
      {showArrivalBanner && profile?.accountStatus !== "FROZEN" && (
        missingGamertag ? (
          <div className="bg-[#1B1D10] border-b border-[#E2FD52]/45 px-4 py-2">
            <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="px-1.5 py-0.5 bg-[#E2FD52] text-[#09090A] font-mojangles text-[10px] uppercase tracking-wider shrink-0">
                  FINISH SETUP
                </span>
                <span className="text-[#F3F4F6] font-mono text-[11px]">
                  Add your Minecraft Gamertag to track Check-In Streaks, unlock Free Spins &amp; claim Marketplace drops.
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setEditTag("");
                    setMenuOpen(true);
                  }}
                  className="px-2.5 py-1 bg-[#E2FD52] text-[#09090A] font-mojangles text-[10px] uppercase tracking-wider hover:brightness-110 transition-all cursor-pointer"
                >
                  Set Gamertag →
                </button>
                <button
                  type="button"
                  onClick={dismissBanner}
                  aria-label="Dismiss announcement"
                  className="p-1 text-[#9CA3AF] hover:text-[#F3F4F6] transition-colors cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        ) : (
          <ArrivalDropShowcase
            pathname={pathname}
            patreonUrl={patreonUrl}
            patreonPrice={patreonPrice}
            isSupporter={Boolean(profile?.isSupporter)}
            onDismiss={dismissBanner}
          />
        )
      )}

      {/* Main Content */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 py-6">{children}</main>

      {/* Global Realm & Community Footer */}
      <footer className="border-t border-[#26262E] bg-[#0B0B0E] mt-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3 text-[11px] font-mono">
          <div className="flex items-center gap-2 text-[#9CA3AF]">
            <span className="w-2 h-2 bg-[#6BC349] inline-block shrink-0" />
            <span className="text-[#EDEBE4] font-semibold">CHiBi ZONE REALM</span>
            <span className="text-[#6B7280]">·</span>
            <span>SWOOZY WORLD ORDER</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={patreonUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-2.5 py-1 bg-[#1A1C10] border border-[#E2FD52]/50 text-[#E2FD52] hover:border-[#E2FD52] uppercase inline-flex items-center gap-1 transition-colors"
            >
              <span>Patreon</span>
              <ExternalLink className="w-3 h-3" />
            </a>
            <Link
              href="/vault"
              className="px-2.5 py-1 bg-[#121318] border border-[#26262E] text-[#9CA3AF] hover:text-[#F3F4F6] hover:border-white/25 uppercase transition-colors"
            >
              3D Vault
            </Link>
            <Link
              href="/books"
              className="px-2.5 py-1 bg-[#121318] border border-[#26262E] text-[#9CA3AF] hover:text-[#F3F4F6] hover:border-white/25 uppercase transition-colors"
            >
              Dev Books
            </Link>
            <Link
              href="/about"
              className="px-2.5 py-1 bg-[#121318] border border-[#26262E] text-[#9CA3AF] hover:text-[#F3F4F6] hover:border-white/25 uppercase transition-colors"
            >
              Guide
            </Link>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Tab Bar (< md) */}
      <nav
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-[#0D0D10]/95 backdrop-blur-sm border-t border-[#26262E] grid grid-cols-6 pb-[env(safe-area-inset-bottom)]"
        aria-label="Mobile Navigation"
      >
        {NAV_ITEMS.map((item) => {
          const active = item.href === "/" ? pathname === "/" : pathname?.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`py-2 flex flex-col items-center justify-center gap-1 text-[9px] font-mono uppercase border-t-2 transition-colors min-w-0 ${
                active
                  ? "border-[#6BC349] text-[#F3F4F6] bg-[#141A14]"
                  : "border-transparent text-[#9CA3AF]"
              }`}
            >
              <img src={item.icon} alt="" className="w-4 h-4 pixel-art object-contain shrink-0" />
              <span className="truncate max-w-full px-0.5 leading-none">
                {item.label === "World Atlas"
                  ? "Atlas"
                  : item.label === "Loot Reel"
                  ? "Reel"
                  : item.label === "Marketplace"
                  ? "Market"
                  : item.label}
              </span>
            </Link>
          );
        })}
      </nav>

      {/* First-Time Realm Invite Code & Gamertag Gate */}
      {needsOnboarding && (
        <div className="fixed inset-0 z-50 bg-[#0A0A0C]/90 flex items-center justify-center p-4">
          <div className="ore-panel max-w-md w-full p-6 border-[#6BC349]">
            <div className="flex flex-col items-center text-center pb-4 border-b border-[#26262E]">
              <img
                src="/assets/chibizone-realm-logo-showcase.png"
                alt="CHiBi ZONE REALM"
                className="h-24 w-auto object-contain border border-[#26262E] mb-3"
              />
              <div className="micro-label text-[#6BC349]">REALM MEMBER VERIFICATION</div>
              <h2 className="font-mc-ten text-lg uppercase text-[#F3F4F6] mt-0.5">
                ENTER INVITE CODE
              </h2>
            </div>
            <p className="text-xs text-[#9CA3AF] mt-4 leading-relaxed">
              Enter the Realm Invite Code and your Minecraft Gamertag to join.
            </p>
            <form onSubmit={handleCompleteOnboarding} className="mt-4 flex flex-col gap-3">
              <div>
                <label className="micro-label block mb-1.5">Realm Invite Code</label>
                <input
                  type="text"
                  required
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value)}
                  placeholder="e.g. CHIBI-7K9M2A or Realm code"
                  className="ore-input w-full px-3 py-2 text-sm font-mono uppercase"
                />
              </div>
              <div>
                <label className="micro-label block mb-1.5">Minecraft Gamertag</label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={24}
                  value={gamertag}
                  onChange={(e) => setGamertag(e.target.value)}
                  placeholder="Your in-game Bedrock name"
                  className="ore-input w-full px-3 py-2 text-sm font-mono"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="ore-btn ore-btn-primary w-full py-2.5 mt-1 font-mc-ten text-sm uppercase"
              >
                {submitting ? "Verifying..." : "Unlock Realm Access"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
