import { NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/session";
import { getLastOverseerAudit, runOverseerAudit } from "@/lib/overseer";

function resolveBaseUrl(req: Request): string {
  const configured = process.env.BETTER_AUTH_URL?.trim();
  if (configured && configured.startsWith("http")) {
    return configured.replace(/\/+$/, "");
  }
  try {
    const u = new URL(req.url);
    return `${u.protocol}//${u.host}`;
  } catch {
    return "https://chibizonerealm.com";
  }
}

function isAuthorizedCron(req: Request): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return false;
  const auth = req.headers.get("authorization") || "";
  return auth === `Bearer ${secret}`;
}

export async function GET(req: Request) {
  try {
    const isCron = isAuthorizedCron(req);
    if (isCron) {
      const report = await runOverseerAudit({
        baseUrl: resolveBaseUrl(req),
        trigger: "CRON",
      });
      return NextResponse.json({ ok: true, report });
    }

    const sess = await getCurrentSession();
    if (!sess.authenticated || sess.profile?.role !== "OPERATOR") {
      return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
    }

    const url = new URL(req.url);
    if (url.searchParams.get("run") === "1") {
      const report = await runOverseerAudit({
        baseUrl: resolveBaseUrl(req),
        trigger: "MANUAL",
      });
      return NextResponse.json({ ok: true, report });
    }

    const lastAudit = await getLastOverseerAudit();
    return NextResponse.json({ ok: true, report: lastAudit });
  } catch (err) {
    console.error("[overseer] GET audit failed:", err);
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Overseer audit failed." },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const isCron = isAuthorizedCron(req);
    if (!isCron) {
      const sess = await getCurrentSession();
      if (!sess.authenticated || sess.profile?.role !== "OPERATOR") {
        return NextResponse.json({ ok: false, error: "Operator access required." }, { status: 403 });
      }
    }

    const report = await runOverseerAudit({
      baseUrl: resolveBaseUrl(req),
      trigger: isCron ? "CRON" : "MANUAL",
    });
    return NextResponse.json({ ok: true, report });
  } catch (err) {
    console.error("[overseer] POST audit failed:", err);
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Overseer audit failed." },
      { status: 500 }
    );
  }
}
