import { cookies, headers } from "next/headers";
import { eq } from "drizzle-orm";
import { getAuth, hasDiscordAuthConfigured } from "./auth";
import { getOrCreateProfile, type RealmProfileDto } from "./data-store";
import { hasPostgresConfigured } from "@/db";
import { ensurePostgresReady, getReadyDb } from "@/db/bootstrap";
import { account } from "@/db/schema";

export interface SessionContext {
  authenticated: boolean;
  authMode: "discord" | "dev-preview";
  profile: RealmProfileDto | null;
}

export const DEV_USER_COOKIE = "cz_dev_user";

export function isDevPreviewAuthActive(): boolean {
  if (hasDiscordAuthConfigured()) return false;
  if (process.env.NODE_ENV === "production" && process.env.CHIBI_ALLOW_LOCAL_DEV_STORE !== "1") {
    return false;
  }
  return true;
}

export async function getCurrentSession(): Promise<SessionContext> {
  if (hasDiscordAuthConfigured()) {
    await ensurePostgresReady();
    const auth = getAuth();
    const hdrs = await headers();
    const sess = await auth.api.getSession({ headers: hdrs });
    if (!sess?.user) {
      return { authenticated: false, authMode: "discord", profile: null };
    }
    let discordId: string | null = null;
    if (hasPostgresConfigured()) {
      try {
        const db = await getReadyDb();
        const [acc] = await db
          .select()
          .from(account)
          .where(eq(account.userId, sess.user.id))
          .limit(1);
        discordId = acc?.accountId || null;
      } catch {}
    }
    const profile = await getOrCreateProfile({
      userId: sess.user.id,
      discordId,
      discordUsername: sess.user.name || sess.user.email || "Member",
      avatarUrl: sess.user.image || null,
      email: sess.user.email || null,
    });
    return { authenticated: true, authMode: "discord", profile };
  }

  if (isDevPreviewAuthActive()) {
    const cookieStore = await cookies();
    const devUserId = cookieStore.get(DEV_USER_COOKIE)?.value || "dev-domswooz";
    if (devUserId === "signed-out") {
      return { authenticated: false, authMode: "dev-preview", profile: null };
    }
    const profile = await getOrCreateProfile({
      userId: devUserId,
      discordUsername: devUserId.replace(/^dev-/, ""),
    });
    return { authenticated: true, authMode: "dev-preview", profile };
  }

  return { authenticated: false, authMode: "discord", profile: null };
}
