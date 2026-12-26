export { GET } from "@/lib/sitemap";

// статический экспорт требует эту строку, а cacheComponents её запрещает — поэтому файлов два (pageExtensions в next.config.ts)
export const dynamic = "force-static";
