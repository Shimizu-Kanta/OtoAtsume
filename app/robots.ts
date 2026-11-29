import type { MetadataRoute } from "next";

import { siteUrl } from "@/lib/site-url";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow: ["/admin", "/api"] },
      // 大量にページを取得していく SEO 系クローラーは止める。
      // 検索エンジン(Googlebot・Bingbot など)と AI 検索系のクローラーは流入があるため止めない。
      { userAgent: ["SemrushBot", "DataForSeoBot", "PageIndexer"], disallow: "/" }
    ],
    sitemap: `${siteUrl}/sitemap.xml`
  };
}
