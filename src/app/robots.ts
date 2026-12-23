import type { MetadataRoute } from "next";
import { isIndexable, SITE_URL } from "@/lib/env";

export const dynamic = "force-dynamic";
export default function robots(): MetadataRoute.Robots {
  if (!isIndexable()) return { rules: { userAgent: "*", disallow: "/" } };
  // Private pages carry noindex. They are not listed here, because a blocked page cannot show its noindex.
  return { rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/admin"] }, sitemap: `${SITE_URL()}/sitemap.xml` };
}
