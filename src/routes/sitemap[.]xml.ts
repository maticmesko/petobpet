import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";

const BASE_URL = "https://5ob5.si";

interface SitemapEntry {
  path: string;
  changefreq?:
    | "always"
    | "hourly"
    | "daily"
    | "weekly"
    | "monthly"
    | "yearly"
    | "never";
  priority?: string;
  lastmod?: string;
}

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async () => {
        const entries: SitemapEntry[] = [
          {
            path: "/",
            changefreq: "daily",
            priority: "1.0",
          },

          {
            path: "/igra/povezave",
            changefreq: "daily",
            priority: "0.9",
          },
          {
            path: "/igra/casovnica",
            changefreq: "daily",
            priority: "0.9",
          },
          {
            path: "/igra/vijuga",
            changefreq: "daily",
            priority: "0.9",
          },
          {
            path: "/igra/odmev",
            changefreq: "daily",
            priority: "0.9",
          },
          {
            path: "/igra/planinka",
            changefreq: "daily",
            priority: "0.9",
          },
          {
            path: "/igra/flux",
            changefreq: "daily",
            priority: "0.8",
          },
          ...["kraljice", "puscice", "sudoku", "mozaik", "sestavljanka"].map((game): SitemapEntry => ({
            path: `/igra/${game}`,
            changefreq: "daily",
            priority: "0.8",
          })),

          {
            path: "/kako-igrati",
            changefreq: "monthly",
            priority: "0.8",
          },
          {
            path: "/o-nas",
            changefreq: "monthly",
            priority: "0.6",
          },
          {
            path: "/kontakt",
            changefreq: "yearly",
            priority: "0.5",
          },
          {
            path: "/pogoji",
            changefreq: "yearly",
            priority: "0.3",
          },
          {
            path: "/zasebnost",
            changefreq: "yearly",
            priority: "0.3",
          },
        ];

        const urls = entries.map((entry) =>
          [
            "  <url>",
            `    <loc>${BASE_URL}${entry.path}</loc>`,
            entry.lastmod
              ? `    <lastmod>${entry.lastmod}</lastmod>`
              : null,
            entry.changefreq
              ? `    <changefreq>${entry.changefreq}</changefreq>`
              : null,
            entry.priority
              ? `    <priority>${entry.priority}</priority>`
              : null,
            "  </url>",
          ]
            .filter(Boolean)
            .join("\n"),
        );

        const xml = [
          '<?xml version="1.0" encoding="UTF-8"?>',
          '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
          ...urls,
          "</urlset>",
        ].join("\n");

        return new Response(xml, {
          headers: {
            "Content-Type": "application/xml; charset=utf-8",
            "Cache-Control": "public, max-age=3600",
          },
        });
      },
    },
  },
});