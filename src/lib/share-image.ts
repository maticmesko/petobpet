/**
 * Izris deljivih slik za čestitko 5/5 (Story 9:16 in kvadrat 1:1).
 * Brez razkritja odgovorov — samo imena iger, časi, skupni čas in niz.
 */
export interface ShareRow {
  key: string;
  name: string;
  time: string;
  color: string;
}

export interface ShareImageInput {
  date: string; // že oblikovan, npr. "30. 9. 2026"
  total: string; // npr. "6:53"
  streak: number;
  rows: ShareRow[];
}

const SERIF = "'Source Serif 4', Georgia, serif";
const SANS = "'Libre Franklin', system-ui, sans-serif";

function cssVar(name: string, fallback: string): string {
  if (typeof document === "undefined") return fallback;
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || fallback;
}

function logo(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, color: string) {
  ctx.fillStyle = color;
  ctx.textBaseline = "alphabetic";
  ctx.font = `900 ${size}px ${SERIF}`;
  ctx.fillText("Top5", x, y);
  let w = ctx.measureText("Top5").width;
  ctx.font = `italic 400 ${size}px ${SERIF}`;
  ctx.fillText("ob", x + w, y);
  w += ctx.measureText("ob").width;
  ctx.font = `900 ${size}px ${SERIF}`;
  ctx.fillText("5", x + w, y);
}

function rounded(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}

function niz(streak: number, short = false) {
  if (streak <= 0) return "";
  return short ? ` · niz ${streak}` : ` · niz ${streak} ${streak === 1 ? "dan" : "dni"}`;
}

export async function renderShareImage(
  kind: "story" | "square",
  d: ShareImageInput,
): Promise<Blob | null> {
  if (typeof document === "undefined") return null;
  try {
    await document.fonts?.ready;
  } catch {
    /* ignore */
  }
  const W = 1080;
  const H = kind === "story" ? 1920 : 1080;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d");
  if (!ctx) return null;

  if (kind === "story") {
    // Temna kartica kot v prototipu.
    ctx.fillStyle = "#0B0D12";
    ctx.fillRect(0, 0, W, H);
    const pad = 100;
    logo(ctx, pad, 210, 108, "#FFFFFF");
    ctx.fillStyle = "rgba(255,255,255,0.6)";
    ctx.font = `700 50px ${SANS}`;
    ctx.fillText(d.date.toUpperCase(), pad, 300);
    ctx.fillStyle = "#FFFFFF";
    ctx.font = `900 400px ${SERIF}`;
    ctx.fillText("5/5", pad - 10, 760);
    ctx.fillStyle = "rgba(255,255,255,0.7)";
    ctx.font = `400 62px ${SANS}`;
    ctx.fillText(`v ${d.total}${niz(d.streak)}`, pad, 870);
    const rowH = 120;
    let y = H - 220 - rowH * d.rows.length;
    for (const r of d.rows) {
      ctx.fillStyle = r.color;
      rounded(ctx, pad, y - 50, 54, 54, 10);
      ctx.fillStyle = "#FFFFFF";
      ctx.font = `600 60px ${SANS}`;
      ctx.fillText(r.name, pad + 90, y);
      ctx.fillStyle = "rgba(255,255,255,0.7)";
      ctx.font = `400 60px ${SANS}`;
      const tw = ctx.measureText(r.time).width;
      ctx.fillText(r.time, W - pad - tw, y);
      y += rowH;
    }
    ctx.fillStyle = "rgba(255,255,255,0.6)";
    ctx.font = `700 50px ${SANS}`;
    ctx.fillText("5ob5.si", pad, H - 120);
  } else {
    const card = cssVar("--card", "#FFFFFF");
    const ink = cssVar("--foreground", "#1A1A1A");
    const muted = cssVar("--muted-foreground", "#6B6B6B");
    ctx.fillStyle = card;
    ctx.fillRect(0, 0, W, H);
    const pad = 84;
    logo(ctx, pad, 160, 76, ink);
    ctx.fillStyle = muted;
    ctx.font = `700 40px ${SANS}`;
    const dw = ctx.measureText(d.date.toUpperCase()).width;
    ctx.fillText(d.date.toUpperCase(), W - pad - dw, 155);
    ctx.fillStyle = ink;
    ctx.font = `900 250px ${SERIF}`;
    ctx.fillText("5/5", pad - 6, 440);
    const fw = ctx.measureText("5/5").width;
    ctx.fillStyle = muted;
    ctx.font = `400 50px ${SANS}`;
    ctx.fillText(`${d.total}${niz(d.streak, true)}`, pad + fw + 30, 440);
    const gap = 26;
    const cell = (W - pad * 2 - gap * 4) / 5;
    const top = H - 120 - 70 - cell;
    d.rows.forEach((r, i) => {
      const x = pad + i * (cell + gap);
      ctx.fillStyle = r.color;
      rounded(ctx, x, top, cell, cell, 24);
      ctx.fillStyle = ink;
      ctx.font = `700 40px ${SANS}`;
      const tw = ctx.measureText(r.time).width;
      ctx.fillText(r.time, x + (cell - tw) / 2, top + cell + 60);
    });
    ctx.fillStyle = muted;
    ctx.font = `700 40px ${SANS}`;
    ctx.fillText("5ob5.si", pad, H - 70);
  }

  return new Promise((resolve) => c.toBlob((b) => resolve(b), "image/png"));
}

export function resolveGameColor(key: string, fallback = "#888888") {
  return cssVar(`--${key}`, fallback);
}
