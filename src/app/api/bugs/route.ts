import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentSession } from "@/lib/session";
import { createBugReport, listBugReports } from "@/lib/data-store";

const CreateBugSchema = z.object({
  category: z
    .enum(["BUG", "UI_VISUAL", "ACCOUNT_AUTH", "MARKET_ORDER", "OTHER"])
    .default("BUG"),
  severity: z.enum(["LOW", "NORMAL", "HIGH"]).default("NORMAL"),
  pagePath: z.string().trim().max(80).default("/"),
  title: z.string().trim().min(3, "Add a short summary (at least 3 characters).").max(120),
  description: z
    .string()
    .trim()
    .min(10, "Describe what happened (at least 10 characters).")
    .max(2000),
  reporterGamertag: z.string().trim().max(48).optional().default(""),
  reporterDiscord: z.string().trim().max(64).optional().default(""),
  reporterEmail: z
    .string()
    .trim()
    .max(160)
    .refine((v) => v === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), "Invalid email address")
    .optional()
    .default(""),
});

export async function GET() {
  try {
    const sess = await getCurrentSession();
    if (!sess.authenticated || sess.profile?.role !== "OPERATOR") {
      return NextResponse.json({ ok: false, error: "Operator access required." }, { status: 403 });
    }
    const reports = await listBugReports();
    return NextResponse.json({ ok: true, reports });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Failed to load bug reports." },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const sess = await getCurrentSession();
    const body = await req.json().catch(() => null);
    const parsed = CreateBugSchema.safeParse(body);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      return NextResponse.json(
        { ok: false, error: firstIssue?.message || "Invalid bug report details." },
        { status: 400 }
      );
    }

    const profile = sess.profile;
    const report = await createBugReport({
      category: parsed.data.category,
      severity: parsed.data.severity,
      pagePath: parsed.data.pagePath,
      title: parsed.data.title,
      description: parsed.data.description,
      reporterUserId: profile?.userId || null,
      reporterGamertag: parsed.data.reporterGamertag || profile?.gamertag || "Guest",
      reporterDiscord: parsed.data.reporterDiscord || profile?.discordUsername || "",
      reporterEmail: parsed.data.reporterEmail || "",
    });

    return NextResponse.json({ ok: true, report }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Could not submit bug report." },
      { status: 500 }
    );
  }
}
