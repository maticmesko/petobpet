// Canvas render engine za Social Studio.
// Vse riše po Top5ob5 design systemu: papir, tanke črte, serifni naslovi,
// pet barvnih črt v glavi. Brez gradientov, brez "Canva" efektov.
import { BRAND, BAR_COLORS, FORMATS, type Art, type AssetSpec, type FormatKey } from "./spec";

type Ctx = CanvasRenderingContext2D;

/** Barve besed v Vijugi — enake kot v igri. */
const WORD_COLORS = [
  "#2F6E4E",
  "#B5651D",
  "#3A6EA5",
  "#8A3F8F",
  "#B03A48",
  "#4B7A3E",
  "#1F6E75",
  "#8A6B1F",
  "#5A5A9E",
];

function rr(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function wrap(ctx: Ctx, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(next).width > maxWidth && cur) {
      lines.push(cur);
      cur = w;
    } else cur = next;
  }
  if (cur) lines.push(cur);
  return lines;
}

/** Poišče največjo velikost pisave, pri kateri se besedilo zloži v maxLines. */
function fitLines(
  ctx: Ctx,
  text: string,
  opts: {
    maxWidth: number;
    maxLines: number;
    max: number;
    min: number;
    family: string;
    weight?: string;
  },
): { size: number; lines: string[] } {
  for (let size = opts.max; size >= opts.min; size -= 2) {
    ctx.font = `${opts.weight ?? "600"} ${size}px ${opts.family}`;
    const lines = wrap(ctx, text, opts.maxWidth);
    if (lines.length <= opts.maxLines) return { size, lines };
  }
  ctx.font = `${opts.weight ?? "600"} ${opts.min}px ${opts.family}`;
  return { size: opts.min, lines: wrap(ctx, text, opts.maxWidth).slice(0, opts.maxLines) };
}

function fitOneLine(
  ctx: Ctx,
  text: string,
  maxWidth: number,
  max: number,
  min: number,
  family: string,
  weight = "600",
) {
  let size = max;
  while (size > min) {
    ctx.font = `${weight} ${size}px ${family}`;
    if (ctx.measureText(text).width <= maxWidth) break;
    size -= 1;
  }
  ctx.font = `${weight} ${size}px ${family}`;
  return size;
}

function drawText(ctx: Ctx, lines: string[], x: number, y: number, lh: number) {
  lines.forEach((l, i) => ctx.fillText(l, x, y + i * lh));
}

/* --------------------------------- ART --------------------------------- */

type Box = { x: number; y: number; w: number; h: number };

function drawArt(ctx: Ctx, art: Art, b: Box, accent: string, scale: number) {
  switch (art.type) {
    case "gameList": {
      const n = art.games.length;
      const gap = 14 * scale;
      const rowH = Math.min((b.h - gap * (n - 1)) / n, 118 * scale);
      const total = rowH * n + gap * (n - 1);
      let y = b.y + (b.h - total) / 2;
      for (const g of art.games) {
        ctx.fillStyle = "#FFFFFF";
        rr(ctx, b.x, y, b.w, rowH, 6 * scale);
        ctx.fill();
        ctx.strokeStyle = BRAND.line;
        ctx.lineWidth = 1.5 * scale;
        ctx.stroke();
        ctx.fillStyle = g.color;
        rr(ctx, b.x, y, 8 * scale, rowH, 4 * scale);
        ctx.fill();
        ctx.fillStyle = BRAND.ink;
        ctx.textBaseline = "middle";
        fitOneLine(ctx, g.name, b.w - 80 * scale, rowH * 0.42, 20 * scale, BRAND.serif, "700");
        ctx.fillText(g.name, b.x + 34 * scale, y + rowH / 2);
        ctx.textBaseline = "alphabetic";
        y += rowH + gap;
      }
      break;
    }
    case "quote": {
      const f = fitLines(ctx, `„${art.text}“`, {
        maxWidth: b.w,
        maxLines: 7,
        max: 74 * scale,
        min: 26 * scale,
        family: BRAND.serif,
        weight: "600",
      });
      ctx.fillStyle = BRAND.ink;
      const lh = f.size * 1.28;
      drawText(ctx, f.lines, b.x, b.y + (b.h - f.lines.length * lh) / 2 + f.size, lh);
      break;
    }
    case "poll": {
      const gap = 18 * scale;
      const rowH = Math.min(
        (b.h - gap * (art.options.length - 1)) / art.options.length,
        130 * scale,
      );
      const total = rowH * art.options.length + gap * (art.options.length - 1);
      let y = b.y + (b.h - total) / 2;
      for (const o of art.options) {
        ctx.strokeStyle = BRAND.ink;
        ctx.lineWidth = 2 * scale;
        rr(ctx, b.x, y, b.w, rowH, rowH / 2);
        ctx.stroke();
        ctx.fillStyle = BRAND.ink;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        fitOneLine(ctx, o, b.w - 60 * scale, rowH * 0.36, 18 * scale, BRAND.sans, "600");
        ctx.fillText(o, b.x + b.w / 2, y + rowH / 2);
        ctx.textAlign = "left";
        ctx.textBaseline = "alphabetic";
        y += rowH + gap;
      }
      break;
    }
    case "wordGrid": {
      const cols = 4;
      const rows = Math.ceil(art.words.length / cols);
      const gap = 10 * scale;
      const cw = (b.w - gap * (cols - 1)) / cols;
      const ch = Math.min((b.h - gap * (rows - 1)) / rows, cw * 0.72);
      const top = b.y + (b.h - (ch * rows + gap * (rows - 1))) / 2;
      art.words.forEach((w, i) => {
        const x = b.x + (i % cols) * (cw + gap);
        const y = top + Math.floor(i / cols) * (ch + gap);
        ctx.fillStyle = "#F1EEE7";
        rr(ctx, x, y, cw, ch, 6 * scale);
        ctx.fill();
        ctx.fillStyle = BRAND.ink;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        fitOneLine(
          ctx,
          w.toUpperCase(),
          cw - 12 * scale,
          30 * scale,
          11 * scale,
          BRAND.sans,
          "700",
        );
        ctx.fillText(w.toUpperCase(), x + cw / 2, y + ch / 2);
        ctx.textAlign = "left";
        ctx.textBaseline = "alphabetic";
      });
      break;
    }
    case "povezaveGroups": {
      const n = art.groups.length;
      const gap = 12 * scale;
      // Story format ima veliko večjo višino od Feed-a; omejimo višino vrstice,
      // da skupine ostanejo enake velikosti kot v postu (Feed ~160 px na vrstico).
      const maxRowH = 160 * scale;
      const rowH = Math.min((b.h - gap * (n - 1)) / n, maxRowH);
      const total = rowH * n + gap * (n - 1);
      let y = b.y + (b.h - total) / 2;
      art.groups.forEach((g, i) => {
        const gy = y + i * (rowH + gap);
        ctx.fillStyle = g.color;
        rr(ctx, b.x, gy, b.w, rowH, 8 * scale);
        ctx.fill();
        ctx.fillStyle = "#FFFFFF";
        ctx.textAlign = "center";
        const name = g.name.toUpperCase();
        fitOneLine(ctx, name, b.w - 40 * scale, rowH * 0.26, 12 * scale, BRAND.sans, "800");
        ctx.fillText(name, b.x + b.w / 2, gy + rowH * 0.4);
        const words = g.words.join(" · ").toUpperCase();
        fitOneLine(ctx, words, b.w - 36 * scale, rowH * 0.23, 10 * scale, BRAND.sans, "600");
        ctx.fillText(words, b.x + b.w / 2, gy + rowH * 0.74);
        ctx.textAlign = "left";
      });
      break;
    }
    case "timeline": {
      const n = art.items.length;
      const gap = 12 * scale;
      const rowH = Math.min((b.h - gap * (n - 1)) / n, 108 * scale);
      const total = rowH * n + gap * (n - 1);
      let y = b.y + (b.h - total) / 2;
      art.items.forEach((it, i) => {
        ctx.fillStyle = "#FFFFFF";
        rr(ctx, b.x, y, b.w, rowH, 6 * scale);
        ctx.fill();
        ctx.strokeStyle = BRAND.line;
        ctx.lineWidth = 1.5 * scale;
        ctx.stroke();
        // številka / letnica
        const badgeW = art.ordered ? 116 * scale : 58 * scale;
        ctx.fillStyle = accent;
        rr(ctx, b.x, y, badgeW, rowH, 6 * scale);
        ctx.fill();
        ctx.fillStyle = "#FFFFFF";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        const badge = art.ordered ? String(it.year ?? i + 1) : String(i + 1);
        fitOneLine(ctx, badge, badgeW - 16 * scale, rowH * 0.4, 12 * scale, BRAND.serif, "800");
        ctx.fillText(badge, b.x + badgeW / 2, y + rowH / 2);
        ctx.textAlign = "left";
        ctx.fillStyle = BRAND.ink;
        const f = fitLines(ctx, it.label, {
          maxWidth: b.w - badgeW - 44 * scale,
          maxLines: 2,
          max: rowH * 0.3,
          min: 12 * scale,
          family: BRAND.sans,
          weight: "600",
        });
        const lh = f.size * 1.24;
        f.lines.forEach((l, li) =>
          ctx.fillText(
            l,
            b.x + badgeW + 22 * scale,
            y + rowH / 2 - ((f.lines.length - 1) * lh) / 2 + li * lh,
          ),
        );
        ctx.textBaseline = "alphabetic";
        y += rowH + gap;
      });
      break;
    }
    case "letterGrid": {
      const rows = art.grid.length;
      const cols = Math.max(...art.grid.map((r) => r.length));
      const names = art.words ?? [];
      // rezerviran prostor za seznam besed (kot v igri, pod mrežo)
      const listH = names.length
        ? Math.min(b.h * 0.24, 28 * scale * Math.ceil(names.length / 3) + 24 * scale)
        : 0;
      const gridH = b.h - listH;
      const cell = Math.min(b.w / cols, gridH / rows);
      const gx = b.x + (b.w - cell * cols) / 2;
      const gy = b.y + (gridH - cell * rows) / 2;
      const colorOf = (i: number) => WORD_COLORS[i % WORD_COLORS.length]!;
      // barva posamezne celice glede na besedo
      const cellColor = new Map<string, string>();
      if (art.paths?.length) {
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        art.paths.forEach((p, wi) => {
          const col = colorOf(wi);
          ctx.strokeStyle = `${col}44`;
          ctx.lineWidth = cell * 0.6;
          ctx.beginPath();
          p.forEach(([r, c], i) => {
            cellColor.set(`${r}:${c}`, col);
            const x = gx + c * cell + cell / 2;
            const y = gy + r * cell + cell / 2;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          });
          ctx.stroke();
        });
      }
      ctx.lineWidth = 1.4 * scale;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const x = gx + c * cell;
          const y = gy + r * cell;
          const col = cellColor.get(`${r}:${c}`);
          ctx.strokeStyle = col ? `${col}88` : BRAND.line;
          ctx.strokeRect(x, y, cell, cell);
          const ch = art.grid[r]?.[c] ?? "";
          if (!ch) continue;
          ctx.fillStyle = col ?? BRAND.ink;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.font = `${col ? "800" : "700"} ${cell * 0.46}px ${BRAND.sans}`;
          ctx.fillText(ch.toUpperCase(), x + cell / 2, y + cell / 2 + cell * 0.02);
          ctx.textAlign = "left";
          ctx.textBaseline = "alphabetic";
        }
      }
      // seznam besed v barvah
      if (names.length) {
        const perRow = names.length <= 4 ? 2 : 3;
        const lineH = Math.min(30 * scale, listH / Math.ceil(names.length / perRow));
        const top = gy + cell * rows + 20 * scale;
        ctx.textBaseline = "middle";
        names.forEach((w, i) => {
          const colIdx = i % perRow;
          const rowIdx = Math.floor(i / perRow);
          const colW = b.w / perRow;
          const cx = b.x + colIdx * colW + colW / 2;
          ctx.fillStyle = colorOf(i);
          ctx.textAlign = "center";
          fitOneLine(
            ctx,
            w.toUpperCase(),
            colW - 16 * scale,
            lineH * 0.62,
            10 * scale,
            BRAND.sans,
            "800",
          );
          ctx.fillText(w.toUpperCase(), cx, top + rowIdx * lineH + lineH / 2);
        });
        ctx.textAlign = "left";
        ctx.textBaseline = "alphabetic";
      }
      break;
    }

    case "peakGrid": {
      const size = art.size;
      const cell = Math.min(b.w, b.h) / size;
      const gx = b.x + (b.w - cell * size) / 2;
      const gy = b.y + (b.h - cell * size) / 2;
      if (art.path?.length) {
        ctx.strokeStyle = accent;
        ctx.lineWidth = cell * 0.22;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.beginPath();
        art.path.forEach(([r, c], i) => {
          const x = gx + c * cell + cell / 2;
          const y = gy + r * cell + cell / 2;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.stroke();
      }
      ctx.strokeStyle = BRAND.line;
      ctx.lineWidth = 1.2 * scale;
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) ctx.strokeRect(gx + c * cell, gy + r * cell, cell, cell);
      }
      // Gore — nedostopna polja (kot v igri: sivo polje z ikono vrha).
      for (const [r, c] of art.blocked ?? []) {
        const x = gx + c * cell;
        const y = gy + r * cell;
        ctx.fillStyle = "#DCD7CD";
        ctx.fillRect(x, y, cell, cell);
        ctx.strokeStyle = "#9A948A";
        ctx.lineWidth = 1.2 * scale;
        ctx.strokeRect(x, y, cell, cell);
        const s = cell * 0.52;
        const bx = x + (cell - s) / 2;
        const by = y + (cell + s * 0.85) / 2;
        ctx.fillStyle = "rgba(20,20,20,0.55)";
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + s / 2, by - s * 0.85);
        ctx.lineTo(bx + s, by);
        ctx.closePath();
        ctx.fill();
        // snežna kapa
        ctx.fillStyle = "#FFFFFF";
        ctx.beginPath();
        ctx.moveTo(bx + s / 2, by - s * 0.85);
        ctx.lineTo(bx + s * 0.32, by - s * 0.54);
        ctx.lineTo(bx + s / 2, by - s * 0.62);
        ctx.lineTo(bx + s * 0.68, by - s * 0.54);
        ctx.closePath();
        ctx.fill();
      }
      // Pregrade med sosednjima poljema.
      if (art.walls?.length) {
        ctx.strokeStyle = BRAND.ink;
        ctx.lineWidth = Math.max(3 * scale, cell * 0.09);
        ctx.lineCap = "butt";
        for (const [r1, c1, r2, c2] of art.walls) {
          ctx.beginPath();
          if (r1 === r2) {
            const x = gx + Math.max(c1, c2) * cell;
            const y = gy + r1 * cell;
            ctx.moveTo(x, y);
            ctx.lineTo(x, y + cell);
          } else {
            const x = gx + c1 * cell;
            const y = gy + Math.max(r1, r2) * cell;
            ctx.moveTo(x, y);
            ctx.lineTo(x + cell, y);
          }
          ctx.stroke();
        }
      }
      for (const k of art.cells) {
        const x = gx + k.c * cell;
        const y = gy + k.r * cell;
        ctx.fillStyle = "#FFFFFF";
        ctx.beginPath();
        ctx.arc(x + cell / 2, y + cell / 2, cell * 0.32, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = accent;
        ctx.lineWidth = 3 * scale;
        ctx.stroke();
        ctx.fillStyle = BRAND.ink;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.font = `800 ${cell * 0.32}px ${BRAND.sans}`;
        ctx.fillText(String(k.n), x + cell / 2, y + cell / 2);
        ctx.textAlign = "left";
        ctx.textBaseline = "alphabetic";
      }
      break;
    }
    case "lightsGrid": {
      const rows = art.rows.length;
      const cols = art.rows[0]?.length ?? rows;
      const gap = 8 * scale;
      const cell = Math.min((b.w - gap * (cols - 1)) / cols, (b.h - gap * (rows - 1)) / rows);
      const gx = b.x + (b.w - (cell * cols + gap * (cols - 1))) / 2;
      const gy = b.y + (b.h - (cell * rows + gap * (rows - 1))) / 2;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const x = gx + c * (cell + gap);
          const y = gy + r * (cell + gap);
          const on = art.rows[r]?.[c] === true;
          ctx.fillStyle = on ? accent : "#EFEBE3";
          rr(ctx, x, y, cell, cell, 8 * scale);
          ctx.fill();
        }
      }
      break;
    }
    case "song": {
      const cx = b.x + b.w / 2;
      const r = Math.min(b.w, b.h) * 0.22;
      const cy = b.y + b.h * 0.34;
      ctx.strokeStyle = accent;
      ctx.lineWidth = 6 * scale;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.18, 0, Math.PI * 2);
      ctx.fillStyle = accent;
      ctx.fill();
      ctx.textAlign = "center";
      ctx.fillStyle = BRAND.ink;
      const t = fitLines(ctx, art.title, {
        maxWidth: b.w,
        maxLines: 2,
        max: 60 * scale,
        min: 22 * scale,
        family: BRAND.serif,
        weight: "700",
      });
      drawText(ctx, t.lines, cx, cy + r + 90 * scale, t.size * 1.2);
      ctx.fillStyle = BRAND.inkSoft;
      fitOneLine(ctx, art.artist, b.w, 38 * scale, 16 * scale, BRAND.sans, "500");
      ctx.fillText(
        art.artist,
        cx,
        cy + r + 90 * scale + t.size * 1.2 * t.lines.length + 22 * scale,
      );
      ctx.textAlign = "left";
      break;
    }
    case "crossword": {
      const rows = art.pattern.length;
      const cols = Math.max(...art.pattern.map((r) => r.length));
      const cell = Math.min(b.w / cols, b.h / rows);
      const gx = b.x + (b.w - cell * cols) / 2;
      const gy = b.y + (b.h - cell * rows) / 2;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const x = gx + c * cell;
          const y = gy + r * cell;
          const p = art.pattern[r]?.[c] ?? "#";
          const block = p === "#";
          ctx.fillStyle = block ? "#DFDBD2" : "#FFFFFF";
          ctx.fillRect(x, y, cell, cell);
          ctx.strokeStyle = BRAND.ink;
          ctx.lineWidth = 1.4 * scale;
          ctx.strokeRect(x, y, cell, cell);
          const sol = art.solution?.[r]?.[c];
          if (!block && sol && sol !== " ") {
            ctx.fillStyle = BRAND.ink;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.font = `700 ${cell * 0.5}px ${BRAND.sans}`;
            ctx.fillText(sol.toUpperCase(), x + cell / 2, y + cell / 2 + cell * 0.02);
            ctx.textAlign = "left";
            ctx.textBaseline = "alphabetic";
          }
        }
      }
      break;
    }
    case "stats": {
      const n = art.rows.length;
      const gap = 16 * scale;
      const rowH = Math.min((b.h - gap * (n - 1)) / n, 150 * scale);
      const total = rowH * n + gap * (n - 1);
      let y = b.y + (b.h - total) / 2;
      for (const row of art.rows) {
        ctx.fillStyle = BRAND.ink;
        fitOneLine(ctx, row.label, b.w * 0.62, rowH * 0.3, 14 * scale, BRAND.sans, "600");
        ctx.fillText(row.label, b.x, y + rowH * 0.36);
        ctx.textAlign = "right";
        ctx.fillStyle = accent;
        fitOneLine(ctx, row.value, b.w * 0.34, rowH * 0.4, 16 * scale, BRAND.serif, "800");
        ctx.fillText(row.value, b.x + b.w, y + rowH * 0.38);
        ctx.textAlign = "left";
        const barY = y + rowH * 0.62;
        const barH = Math.max(8 * scale, rowH * 0.14);
        ctx.fillStyle = "#EAE6DE";
        rr(ctx, b.x, barY, b.w, barH, barH / 2);
        ctx.fill();
        if (row.pct !== null) {
          ctx.fillStyle = accent;
          rr(
            ctx,
            b.x,
            barY,
            Math.max(barH, (b.w * Math.min(100, Math.max(0, row.pct))) / 100),
            barH,
            barH / 2,
          );
          ctx.fill();
        }
        y += rowH + gap;
      }
      break;
    }
    case "bigNumber": {
      ctx.textAlign = "center";
      ctx.fillStyle = accent;
      const size = fitOneLine(
        ctx,
        art.value,
        b.w,
        Math.min(b.h * 0.55, 360 * scale),
        60 * scale,
        BRAND.serif,
        "800",
      );
      ctx.fillText(art.value, b.x + b.w / 2, b.y + b.h / 2 + size * 0.2);
      ctx.fillStyle = BRAND.inkSoft;
      const f = fitLines(ctx, art.caption, {
        maxWidth: b.w,
        maxLines: 3,
        max: 40 * scale,
        min: 16 * scale,
        family: BRAND.sans,
        weight: "500",
      });
      drawText(ctx, f.lines, b.x + b.w / 2, b.y + b.h / 2 + size * 0.55, f.size * 1.28);
      ctx.textAlign = "left";
      break;
    }
  }
}

/* ------------------------------ FRAME ------------------------------ */

/** Značilni logotip: Top5 (serif, bold) + ob (italic light) + 5. */
function drawWordmark(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  ctx.save();
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = BRAND.ink;
  let cx = x;
  const part = (text: string, font: string) => {
    ctx.font = font;
    ctx.fillText(text, cx, y);
    cx += ctx.measureText(text).width;
  };
  part("Top5", `800 ${size}px ${BRAND.serif}`);
  part("ob", `italic 400 ${size}px ${BRAND.serif}`);
  part("5", `800 ${size}px ${BRAND.serif}`);
  ctx.restore();
}

/* ----------------------------- SLIKE ----------------------------- */

const imgCache = new Map<string, HTMLImageElement>();

/** Naloži sliko prek fetch → blob URL, da platno ostane "clean" za izvoz. */
async function loadImage(url: string): Promise<HTMLImageElement | null> {
  const hit = imgCache.get(url);
  if (hit) return hit;
  try {
    const res = await fetch(url, { mode: "cors" });
    if (!res.ok) return null;
    const blob = await res.blob();
    const objUrl = URL.createObjectURL(blob);
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error("Slike ni bilo mogoče naložiti."));
      i.src = objUrl;
    });
    imgCache.set(url, img);
    return img;
  } catch {
    return null;
  }
}

/** Nariše sliko v okvir po načinu "cover". */
function drawCover(ctx: Ctx, img: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const ar = img.width / img.height;
  const boxAr = w / h;
  let sw = img.width;
  let sh = img.height;
  let sx = 0;
  let sy = 0;
  if (ar > boxAr) {
    sw = img.height * boxAr;
    sx = (img.width - sw) / 2;
  } else {
    sh = img.width / boxAr;
    sy = (img.height - sh) / 2;
  }
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

/** Nariše cel asset v dani format. Kliči po document.fonts.ready. */

export async function renderAsset(
  canvas: HTMLCanvasElement,
  spec: AssetSpec,
  format: FormatKey,
): Promise<void> {
  const F = FORMATS[format];
  canvas.width = F.w;
  canvas.height = F.h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const scale = F.w / 1080;
  const wide = format === "fb";

  ctx.fillStyle = BRAND.paper;
  ctx.fillRect(0, 0, F.w, F.h);

  /* --- full-screen slika: samo barvne črte, ostalo slika --- */
  if (spec.layout === "fullPhoto") {
    const barH = 12 * scale;
    const segW = F.w / BAR_COLORS.length;
    BAR_COLORS.forEach((c, i) => {
      ctx.fillStyle = c;
      ctx.fillRect(i * segW, 0, segW, barH);
    });

    const top = barH;
    const img = spec.photoUrl ? await loadImage(spec.photoUrl) : null;
    if (img) drawCover(ctx, img, 0, top, F.w, F.h - top);
    else {
      ctx.fillStyle = "#EFEBE3";
      ctx.fillRect(0, top, F.w, F.h - top);
    }

    const text = (spec.sub ?? "").trim();
    if (text) {
      const pad = 72 * scale;
      const maxW = F.w - pad * 2;
      const f = fitLines(ctx, text, {
        maxWidth: maxW,
        maxLines: 4,
        max: 52 * scale,
        min: 24 * scale,
        family: BRAND.serif,
        weight: "600",
      });
      const lh = f.size * 1.26;
      const blockH = lh * f.lines.length;
      const baseY = F.h - pad - blockH + f.size;
      // temen preliv za berljivost
      const gradTop = Math.max(top, F.h - pad * 2 - blockH);
      const g = ctx.createLinearGradient(0, gradTop, 0, F.h);
      g.addColorStop(0, "rgba(0,0,0,0)");
      g.addColorStop(1, "rgba(0,0,0,0.72)");
      ctx.fillStyle = g;
      ctx.fillRect(0, gradTop, F.w, F.h - gradTop);
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      ctx.fillStyle = "#FFFFFF";
      drawText(ctx, f.lines, pad, baseY, lh);
    }
    return;
  }

  const pad = wide ? 56 : 84 * scale;
  const barH = wide ? 8 : 12 * scale;
  const seg = (F.w - pad * 2) / BAR_COLORS.length;
  const top = wide ? 44 : 96 * scale;
  BAR_COLORS.forEach((c, i) => {
    ctx.fillStyle = c;
    ctx.fillRect(pad + i * seg, top, seg - (wide ? 5 : 8 * scale), barH);
  });

  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";

  // wordmark — značilni logotip Top5ob5 (majhen, diskreten)
  let y = top + barH + (wide ? 40 : 70 * scale);
  drawWordmark(ctx, pad, y, (wide ? 26 : 32) * (wide ? 1 : scale));

  // eyebrow
  y += wide ? 44 : 70 * scale;
  ctx.fillStyle = spec.accent;
  ctx.font = `700 ${(wide ? 18 : 24) * (wide ? 1 : scale)}px ${BRAND.sans}`;
  ctx.letterSpacing = "2px";
  ctx.fillText(spec.eyebrow.toUpperCase(), pad, y);
  ctx.letterSpacing = "0px";

  // headline
  const maxW = F.w - pad * 2;
  const hl = fitLines(ctx, spec.headline, {
    maxWidth: maxW,
    maxLines: wide ? 2 : 3,
    max: wide ? 48 : 64 * scale,
    min: wide ? 26 : 34 * scale,
    family: BRAND.serif,
    weight: "600",
  });
  ctx.fillStyle = BRAND.ink;
  y += (wide ? 40 : 54 * scale) + hl.size;
  drawText(ctx, hl.lines, pad, y, hl.size * 1.18);
  y += hl.size * 1.18 * (hl.lines.length - 1);

  y += hl.size * 1.1 * (hl.lines.length - 1);

  if (spec.sub) {
    const sf = fitLines(ctx, spec.sub, {
      maxWidth: maxW,
      maxLines: 3,
      max: wide ? 30 : 40 * scale,
      min: wide ? 18 : 22 * scale,
      family: BRAND.sans,
      weight: "500",
    });
    ctx.fillStyle = BRAND.inkSoft;
    y += (wide ? 26 : 40 * scale) + sf.size;
    drawText(ctx, sf.lines, pad, y, sf.size * 1.3);
    y += sf.size * 1.3 * (sf.lines.length - 1);
  }

  // footer
  const footY = F.h - (wide ? 46 : 96 * scale);
  ctx.strokeStyle = BRAND.line;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(pad, footY - (wide ? 30 : 54 * scale));
  ctx.lineTo(F.w - pad, footY - (wide ? 30 : 54 * scale));
  ctx.stroke();
  ctx.fillStyle = BRAND.ink;
  ctx.font = `700 ${(wide ? 24 : 32) * (wide ? 1 : scale)}px ${BRAND.sans}`;
  ctx.fillText(BRAND.site, pad, footY);
  if (spec.footnote) {
    ctx.textAlign = "right";
    ctx.fillStyle = BRAND.inkSoft;
    ctx.font = `500 ${(wide ? 20 : 28) * (wide ? 1 : scale)}px ${BRAND.sans}`;
    ctx.fillText(spec.footnote, F.w - pad, footY);
    ctx.textAlign = "left";
  }

  if (spec.art) {
    const artTop = y + (wide ? 30 : 52 * scale);
    const artBottom = footY - (wide ? 66 : 84 * scale);
    const box: Box = { x: pad, y: artTop, w: maxW, h: Math.max(80, artBottom - artTop) };
    drawArt(ctx, spec.art, box, spec.accent, scale);
  }
}

export function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((res, rej) =>
    canvas.toBlob((b) => (b ? res(b) : rej(new Error("Izvoz ni uspel."))), "image/png"),
  );
}

function isIOS(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  return /iP(hone|ad|od)/.test(ua) || (/Macintosh/.test(ua) && (navigator.maxTouchPoints ?? 0) > 1);
}

/**
 * Izvoz PNG. Na iOS Safari atribut `download` ne dela zanesljivo,
 * zato uporabimo deljenje (Share sheet → Shrani v Slike), sicer nov zavihek.
 */
export async function downloadCanvas(canvas: HTMLCanvasElement, filename: string): Promise<void> {
  const blob = await canvasToBlob(canvas);
  const nav = navigator as Navigator & {
    canShare?: (d: unknown) => boolean;
    share?: (d: unknown) => Promise<void>;
  };

  if (isIOS()) {
    try {
      const file = new File([blob], filename, { type: "image/png" });
      if (nav.canShare?.({ files: [file] }) && nav.share) {
        await nav.share({ files: [file] });
        return;
      }
    } catch (err) {
      if ((err as { name?: string })?.name === "AbortError") return;
    }
    const url = URL.createObjectURL(blob);
    const win = window.open(url, "_blank");
    if (!win) window.location.href = url;
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    return;
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
