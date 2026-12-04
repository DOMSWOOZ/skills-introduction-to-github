import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { getDb, hasPostgresConfigured } from "@/db";
import * as schema from "@/db/schema";

export function hasDiscordAuthConfigured(): boolean {
  return Boolean(
    hasPostgresConfigured() &&
      process.env.DISCORD_CLIENT_ID &&
      process.env.DISCORD_CLIENT_SECRET
  );
}

function createAuthInstance() {
  const db = getDb();
  return betterAuth({
    database: drizzleAdapter(db, {
      provider: "pg",
      schema,
    }),
    secret:
      process.env.BETTER_AUTH_SECRET ||
      "dev-insecure-fallback-replace-in-production-32chars",
    baseURL: process.env.BETTER_AUTH_URL,
    socialProviders: {
      discord: {
        clientId: process.env.DISCORD_CLIENT_ID || "",
        clientSecret: process.env.DISCORD_CLIENT_SECRET || "",
      },
    },
    session: {
      cookieCache: {
        enabled: true,
        maxAge: 5 * 60,
      },
    },
    plugins: [nextCookies()],
  });
}

let _auth: ReturnType<typeof createAuthInstance> | null = null;

export function getAuth() {
  if (!_auth) {
    _auth = createAuthInstance();
  }
  return _auth;
}
