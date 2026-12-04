import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { syncPatreonMembership } from "@/lib/data-store";

interface PatreonIncludedItem {
  id?: string;
  type?: string;
  attributes?: {
    email?: string | null;
    title?: string | null;
    social_connections?: {
      discord?: {
        user_id?: string | null;
      } | null;
    } | null;
  };
}

interface PatreonWebhookPayload {
  data?: {
    id?: string;
    attributes?: {
      email?: string | null;
      patron_status?: string | null;
      currently_entitled_amount_cents?: number | null;
    };
  };
  included?: PatreonIncludedItem[];
}

function getWebhookSecret(): string | null {
  const configured = process.env.PATREON_WEBHOOK_SECRET?.trim();
  if (configured) return configured;
  if (process.env.NODE_ENV !== "production" || process.env.CHIBI_ALLOW_LOCAL_DEV_STORE === "1") {
    return "dev-patreon-webhook-secret";
  }
  return null;
}

function verifyPatreonSignature(rawBody: string, signatureHeader: string | null, secret: string): boolean {
  if (!signatureHeader) return false;
  const expectedHex = crypto.createHmac("md5", secret).update(rawBody, "utf8").digest("hex");
  const cleanSig = signatureHeader.trim().toLowerCase();
  if (cleanSig.length !== expectedHex.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(cleanSig, "hex"), Buffer.from(expectedHex, "hex"));
  } catch {
    return false;
  }
}

export async function POST(req: Request) {
  try {
    const secret = getWebhookSecret();
    if (!secret) {
      return NextResponse.json(
        { ok: false, error: "PATREON_WEBHOOK_SECRET is not configured on the server." },
        { status: 503 }
      );
    }

    const rawBody = await req.text();
    const signature = req.headers.get("x-patreon-signature");
    if (!verifyPatreonSignature(rawBody, signature, secret)) {
      return NextResponse.json({ ok: false, error: "Invalid Patreon webhook signature." }, { status: 401 });
    }

    const eventType = (req.headers.get("x-patreon-event") || "").toLowerCase();
    const payload = JSON.parse(rawBody) as PatreonWebhookPayload;
    const attrs = payload.data?.attributes || {};
    const included = Array.isArray(payload.included) ? payload.included : [];

    const includedUser = included.find((i) => i.type === "user");
    const includedTier = included.find((i) => i.type === "tier");

    const discordId = includedUser?.attributes?.social_connections?.discord?.user_id || null;
    const email = attrs.email || includedUser?.attributes?.email || null;
    const patreonMemberId = payload.data?.id || null;
    const tierTitle = includedTier?.attributes?.title || "Realm Supporter";

    const isDeleteEvent = eventType.includes("delete");
    const patronStatus = (attrs.patron_status || "").toLowerCase();
    const active = isDeleteEvent
      ? false
      : patronStatus
      ? patronStatus === "active_patron"
      : Number(attrs.currently_entitled_amount_cents || 0) > 0;

    const result = await syncPatreonMembership({
      active,
      patreonMemberId,
      discordId,
      email,
      tierTitle,
    });

    return NextResponse.json({
      ok: true,
      event: eventType || "unknown",
      ...result,
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Patreon webhook processing failed." },
      { status: 400 }
    );
  }
}
