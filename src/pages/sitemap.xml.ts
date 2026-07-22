import { getCollection } from "astro:content";
import { getCanonicalUrl } from "@/lib/seo";

const staticPages = [
  { path: "/", lastmod: "2026-07-22" },
  { path: "/templates", lastmod: "2026-07-22" },
  { path: "/examples", lastmod: "2026-07-22" },
  { path: "/examples/software-engineer-resume", lastmod: "2026-07-22" },
  { path: "/examples/backend-engineer-resume", lastmod: "2026-07-22" },
  { path: "/markdown-resume-to-pdf", lastmod: "2026-07-22" },
  { path: "/how-to-write-a-markdown-resume", lastmod: "2026-07-22" },
  { path: "/ai-resume", lastmod: "2026-07-22" },
  { path: "/blog", lastmod: "2026-07-05" },
];

export async function GET() {
  const posts = await getCollection("blog");
  const urls = [
    ...staticPages,
    ...posts.map((post) => ({
      path: `/blog/${post.id}`,
      lastmod: post.data.publishDate.toISOString().slice(0, 10),
    })),
  ];

  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    ({ path, lastmod }) => `  <url>
    <loc>${getCanonicalUrl(path)}</loc>
    <lastmod>${lastmod}</lastmod>
  </url>`,
  )
  .join("\n")}
</urlset>`;

  return new Response(body, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
    },
  });
}
