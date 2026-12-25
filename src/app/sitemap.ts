import type { MetadataRoute } from "next";
import { PAGES, READY, SITE } from "@/lib/site";

export default (): MetadataRoute.Sitemap => [...PAGES, ...[...READY.keys()].map((id) => `/school/${id}`)].map((path) => ({ url: SITE + path }));
