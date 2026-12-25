import type { MetadataRoute } from "next";
import { SITE } from "@/lib/site";

export default (): MetadataRoute.Robots => ({ rules: { userAgent: "*", allow: "/" }, sitemap: `${SITE}/sitemap.xml` });
