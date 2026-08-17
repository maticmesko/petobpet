export const SITE_URL = "https://petobpet.lovable.app";

/**
 * Enotna glava strani (meta + canonical). Vse strani jo uporabljajo,
 * da og/twitter oznake nikjer ne manjkajo in se ne podvajajo.
 */
export function pageHead(opts: {
  path: string;
  title: string;
  description: string;
  ogTitle?: string;
  ogDescription?: string;
  noindex?: boolean;
  canonical?: boolean;
}) {
  const url = `${SITE_URL}${opts.path}`;
  const meta: Array<Record<string, string>> = [
    { title: opts.title },
    { name: "description", content: opts.description },
    { property: "og:title", content: opts.ogTitle ?? opts.title },
    { property: "og:description", content: opts.ogDescription ?? opts.description },
    { property: "og:type", content: "website" },
    { property: "og:url", content: url },
    { name: "twitter:card", content: "summary" },
  ];
  if (opts.noindex) meta.push({ name: "robots", content: "noindex" });
  return {
    meta,
    links: opts.noindex || opts.canonical === false ? [] : [{ rel: "canonical", href: url }],
  };
}
