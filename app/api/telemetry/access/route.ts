import { NextResponse } from "next/server";

import { db } from "@/lib/db";
import { clientIdentityHash, rateLimitPresets } from "@/lib/rate-limit/http";
import { checkRateLimit } from "@/lib/rate-limit/persistent";
import { isLikelyBotUserAgent } from "@/lib/telemetry/bot-filter";
import { isVisitorId } from "@/lib/telemetry/visitor-id";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    // ボットと名乗っている UA や UA の無いリクエストは記録しない。
    // レート制限の記録も増やさないよう、制限より前で弾く。クライアント側の動作には影響させない。
    if (isLikelyBotUserAgent(request.headers.get("user-agent"))) {
      return NextResponse.json({ ok: true });
    }

    // 無制限に書き込めると集計の水増しや DB の肥大化につながるため、IP 単位で制限する。
    // 超過時もクライアント側の動作には影響させず、記録だけを捨てる。
    const limit = await checkRateLimit(
      `api:telemetry:access:${clientIdentityHash(request.headers, "api:telemetry:access")}`,
      rateLimitPresets.accessLog
    );

    if (!limit.allowed) {
      return NextResponse.json({ ok: true });
    }

    const { path, visitorId } = (await request.json().catch(() => ({}))) as {
      path?: unknown;
      visitorId?: unknown;
    };

    if (typeof path !== "string" || !isPublicPagePath(path)) {
      return NextResponse.json({ ok: true });
    }

    await db.siteAccessLog.create({
      data: {
        path: normalizePath(path),
        // UUID 形式のときだけ保存する。それ以外（未送信・改ざん）は null にして、記録自体は残す。
        visitorId: isVisitorId(visitorId) ? visitorId.toLowerCase() : null
      }
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Access log failed", error);
    return NextResponse.json({ ok: true });
  }
}

function normalizePath(path: string) {
  return path.split("?")[0].slice(0, 300);
}

function isPublicPagePath(path: string) {
  if (!path.startsWith("/")) {
    return false;
  }

  if (
    path.startsWith("/api") ||
    path.startsWith("/admin") ||
    path.startsWith("/_next") ||
    path.startsWith("/favicon") ||
    path.startsWith("/robots") ||
    path.startsWith("/sitemap")
  ) {
    return false;
  }

  return true;
}