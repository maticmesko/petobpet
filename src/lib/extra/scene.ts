import { seededRandom, type Rand } from "./random";
// Dnevna slika za Sestavljanko: iz datuma sestavljena ploska ilustracija 600 × 600.

export interface Scene {
  svg: string;
  title: string;
}
interface Light {
  name: string;
  sky: string[];
  sun: string;
  glow: string;
  far: string[];
  hill: string[];
  tree: string;
  water: string[];
  cloud: string;
  night: boolean;
}
const LIGHTS: Light[] = [
  {
    name: "zjutraj",
    sky: ["#6FA8D8", "#BFD8E8", "#FBE3C0"],
    sun: "#FFF0BE",
    glow: "#FFE3A6",
    far: ["#A9B9D6", "#7F95BB"],
    hill: ["#6E9C58", "#4F8046", "#3B6639"],
    tree: "#2C5534",
    water: ["#8FC1CF", "#3B87A2"],
    cloud: "#FFFFFF",
    night: false,
  },
  {
    name: "opoldne",
    sky: ["#4E9BDB", "#A6D4F0", "#E4F4FB"],
    sun: "#FFF3B0",
    glow: "#FFF8D4",
    far: ["#97A9C8", "#6C86AE"],
    hill: ["#9CC95A", "#74AC42", "#4C8A37"],
    tree: "#2F6B38",
    water: ["#6FC3DA", "#2478A6"],
    cloud: "#FFFFFF",
    night: false,
  },
  {
    name: "v večerni zarji",
    sky: ["#4A4A8C", "#C8607A", "#FBC583"],
    sun: "#FFE2A6",
    glow: "#FFD08A",
    far: ["#8A6E9E", "#5F4E85"],
    hill: ["#7C6A4E", "#5A5640", "#3E4636"],
    tree: "#2E3A30",
    water: ["#E88A6A", "#3D4C86"],
    cloud: "#F4B9A6",
    night: false,
  },
  {
    name: "ponoči",
    sky: ["#141B3C", "#2B3A6B", "#56689A"],
    sun: "#F6F0D8",
    glow: "#C9D2F0",
    far: ["#4B5C8C", "#34436F"],
    hill: ["#3A5A5A", "#2B4649", "#1F3539"],
    tree: "#16282C",
    water: ["#4A6496", "#17264E"],
    cloud: "#7C8BB5",
    night: true,
  },
];
const f = (n: number) => String(Math.round(n * 10) / 10);
const pick = <T>(r: Rand, a: readonly T[]) => a[Math.floor(r() * a.length)];
const span = (r: Rand, a: number, b: number) => a + r() * (b - a);
const grad = (id: string, stops: string[]) =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">${stops.map((c, i) => `<stop offset="${f(i / (stops.length - 1))}" stop-color="${c}"/>`).join("")}</linearGradient>`;
const rect = (x: number, y: number, w: number, h: number, c: string, rx = 0) =>
  `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" fill="${c}"${rx ? ` rx="${rx}"` : ""}/>`;
const path = (d: string, c: string, o = 1) =>
  `<path d="${d}" fill="${c}"${o < 1 ? ` opacity="${o}"` : ""}/>`;
const line = (d: string, c: string, w: number, o = 1) =>
  `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${o < 1 ? ` opacity="${o}"` : ""}/>`;
const disc = (x: number, y: number, r: number, c: string, o = 1) =>
  `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${c}"${o < 1 ? ` opacity="${o}"` : ""}/>`;

function sky(r: Rand, l: Light, sunY = 130): string {
  const x = span(r, 110, 490),
    y = span(r, sunY - 45, sunY + 45),
    R = span(r, 30, 44);
  let s = `<rect width="600" height="600" fill="url(#sky)"/>${disc(x, y, R * 2.1, l.glow, 0.25)}${disc(x, y, R, l.sun)}`;
  if (l.night) {
    s += disc(x + R * 0.42, y - R * 0.2, R * 0.86, "#26345F");
    for (let i = 0; i < 34; i++)
      s += disc(span(r, 8, 592), span(r, 8, 250), span(r, 1.2, 2.8), "#FFFFFF", 0.85);
  }
  for (let i = 0, n = 2 + Math.floor(r() * 3); i < n; i++) {
    const cx = 60 + ((i * 190 + span(r, 0, 120)) % 520),
      cy = span(r, 34, 190),
      w = span(r, 34, 60),
      o = l.night ? 0.35 : 0.92;
    s += `<g fill="${l.cloud}" opacity="${o}"><ellipse cx="${f(cx)}" cy="${f(cy)}" rx="${f(w)}" ry="${f(w * 0.27)}"/><ellipse cx="${f(cx + w * 0.35)}" cy="${f(cy - w * 0.18)}" rx="${f(w * 0.55)}" ry="${f(w * 0.33)}"/><ellipse cx="${f(cx - w * 0.4)}" cy="${f(cy - w * 0.12)}" rx="${f(w * 0.42)}" ry="${f(w * 0.26)}"/></g>`;
  }
  return s;
}
function birds(r: Rand, l: Light): string {
  const x = span(r, 90, 470),
    y = span(r, 70, 210);
  return [0, 1, 2]
    .map((i) => {
      const a = x + i * span(r, 24, 40),
        b = y + (i % 2 ? 22 : 0),
        w = span(r, 9, 14);
      return line(
        `M${f(a - w)} ${f(b)}q${f(w / 2)} ${f(-w * 0.6)} ${f(w)} 0q${f(w / 2)} ${f(-w * 0.6)} ${f(w)} 0`,
        l.night ? "#0D142C" : "#2F3B52",
        3,
      );
    })
    .join("");
}
function range(
  r: Rand,
  base: number,
  height: number,
  color: string,
  peaks: number,
  snow: boolean,
): string {
  const pts: [number, number][] = [[0, base - span(r, 0.35, 0.7) * height]],
    step = 600 / peaks;
  for (let i = 0; i < peaks; i++) {
    pts.push(
      [step * (i + span(r, 0.32, 0.6)), base - span(r, 0.72, 1) * height],
      [step * (i + 1), base - span(r, 0.25, 0.5) * height],
    );
  }
  let s = path(
    `M0 ${f(base)}${pts.map(([x, y]) => `L${f(x)} ${f(y)}`).join("")}V${f(base)}Z`,
    color,
  );
  if (snow)
    for (let i = 1; i < pts.length; i += 2) {
      const [x, y] = pts[i],
        [lx, ly] = pts[i - 1],
        [rx, ry] = pts[i + 1],
        k = 0.26;
      s += path(
        `M${f(x)} ${f(y)}L${f(x + (rx - x) * k)} ${f(y + (ry - y) * k)}L${f(x + (rx - x) * k * 0.4)} ${f(y + (ry - y) * k * 0.8)}L${f(x - 2)} ${f(y + height * 0.14)}L${f(x + (lx - x) * k * 0.5)} ${f(y + (ly - y) * k * 0.7)}L${f(x + (lx - x) * k)} ${f(y + (ly - y) * k)}Z`,
        "#FFFFFF",
        0.95,
      );
    }
  return s;
}
/** Valovit hrib; vrne tudi višino pobočja na izbranem mestu. */
function hill(r: Rand, y: number, amp: number, color: string, to = 600) {
  const a = span(r, 0, 6.28),
    k = span(r, 0.008, 0.014),
    at = (x: number) => y + Math.sin(a + x * k) * amp + Math.sin(a * 2 + x * k * 2.3) * amp * 0.35;
  let d = `M0 ${to}V${f(at(0))}`;
  for (let x = 20; x <= 600; x += 20) d += `L${x} ${f(at(x))}`;
  return { svg: path(`${d}V${to}Z`, color), at };
}
const spruce = (x: number, y: number, h: number, c: string, snow = false) =>
  rect(x - h * 0.05, y - h * 0.12, h * 0.1, h * 0.14, "#5A3A20") +
  [0, 1, 2]
    .map((i) => {
      const w = h * (0.34 - i * 0.07),
        b = y - h * (0.1 + i * 0.25);
      return (
        path(`M${f(x - w)} ${f(b)}L${f(x)} ${f(b - h * 0.4)}L${f(x + w)} ${f(b)}Z`, c) +
        (snow
          ? path(
              `M${f(x - w * 0.5)} ${f(b - h * 0.2)}L${f(x)} ${f(b - h * 0.4)}L${f(x + w * 0.5)} ${f(b - h * 0.2)}L${f(x)} ${f(b - h * 0.25)}Z`,
              "#FFFFFF",
              0.9,
            )
          : "")
      );
    })
    .join("");
const round = (x: number, y: number, h: number, c: string) =>
  rect(x - h * 0.06, y - h * 0.4, h * 0.12, h * 0.42, "#6B4A2E") +
  disc(x, y - h * 0.62, h * 0.32, c) +
  disc(x - h * 0.2, y - h * 0.46, h * 0.22, c) +
  disc(x + h * 0.21, y - h * 0.48, h * 0.23, c) +
  disc(x - h * 0.08, y - h * 0.7, h * 0.12, "#FFFFFF", 0.12);
const ROOFS = ["#C9573A", "#B5442C", "#A5482F", "#D06A3E"],
  WALLS = ["#F2E3CC", "#F6EBDD", "#EFD9A8", "#E8C9B0", "#DDE3DC", "#F3D7C6"];
function house(
  r: Rand,
  l: Light,
  x: number,
  y: number,
  w: number,
  h: number,
  wall = pick(r, WALLS),
): string {
  const lit = l.night ? "#FFD36B" : "#3E4A5E",
    cols = w > 60 ? 3 : 2,
    rows = h > 62 ? 2 : 1;
  let s =
    rect(x, y - h, w, h, wall) +
    path(
      `M${f(x - w * 0.09)} ${f(y - h)}L${f(x + w / 2)} ${f(y - h - w * 0.42)}L${f(x + w * 1.09)} ${f(y - h)}Z`,
      pick(r, ROOFS),
    );
  for (let i = 0; i < cols; i++)
    for (let j = 0; j < rows; j++)
      s += rect(
        x + w * ((i + 0.5) / cols) - w * 0.07,
        y - h + (h * (j + 0.3)) / rows,
        w * 0.14,
        Math.min(h * 0.26, 17),
        l.night && r() < 0.25 ? "#2B3554" : lit,
        1.5,
      );
  return s;
}
function church(r: Rand, l: Light, x: number, y: number, k: number): string {
  const roof = pick(r, ROOFS),
    win = l.night ? "#FFD36B" : "#3E4A5E";
  return (
    rect(x, y - 46 * k, 70 * k, 46 * k, "#F6EBDD") +
    path(
      `M${f(x - 5 * k)} ${f(y - 46 * k)}L${f(x + 12 * k)} ${f(y - 74 * k)}H${f(x + 62 * k)}L${f(x + 75 * k)} ${f(y - 46 * k)}Z`,
      roof,
    ) +
    rect(x - 26 * k, y - 100 * k, 28 * k, 100 * k, "#FFF8EC") +
    path(
      `M${f(x - 30 * k)} ${f(y - 100 * k)}L${f(x - 12 * k)} ${f(y - 150 * k)}L${f(x + 6 * k)} ${f(y - 100 * k)}Z`,
      roof,
    ) +
    rect(x - 17 * k, y - 88 * k, 10 * k, 17 * k, win, 5) +
    [14, 34, 54].map((d) => rect(x + d * k, y - 34 * k, 8 * k, 18 * k, win, 4)).join("")
  );
}
const water = (y: number, r: Rand, l: Light) =>
  rect(0, y, 600, 600 - y, "url(#water)") +
  Array.from({ length: 15 }, (_, i) => {
    const yy = y + 14 + i * ((580 - y) / 15),
      w = span(r, 26, 110);
    return rect(span(r, 0, 560), yy, w, 3, l.cloud, 1.5).replace("/>", ' opacity=".4"/>');
  }).join("");
function sailboat(x: number, y: number, k: number, sail: string): string {
  return (
    line(`M${f(x)} ${f(y)}V${f(y - 78 * k)}`, "#5A3A20", 3 * k) +
    path(
      `M${f(x + 4 * k)} ${f(y - 76 * k)}Q${f(x + 46 * k)} ${f(y - 34 * k)} ${f(x + 42 * k)} ${f(y - 8 * k)}H${f(x + 4 * k)}Z`,
      sail,
    ) +
    path(
      `M${f(x - 4 * k)} ${f(y - 66 * k)}L${f(x - 30 * k)} ${f(y - 8 * k)}H${f(x - 4 * k)}Z`,
      "#FFFFFF",
      0.95,
    ) +
    path(
      `M${f(x - 38 * k)} ${f(y)}H${f(x + 48 * k)}L${f(x + 34 * k)} ${f(y + 16 * k)}H${f(x - 26 * k)}Z`,
      "#7A3B26",
    ) +
    rect(x - 38 * k, y - 1, 86 * k, 4 * k, "#F2E3CC")
  );
}
const SAILS = ["#E2574C", "#F2B134", "#3F8FB5", "#E88A3A", "#5C9C6C"];

type Draw = (r: Rand, l: Light) => { title: string; body: string };
const lake: Draw = (r, l) => {
  const y = span(r, 320, 365),
    shore = hill(r, y - 24, 12, l.hill[1], y + 6);
  let s =
    sky(r, l) +
    range(r, y, span(r, 190, 240), l.far[0], 3, true) +
    range(r, y, span(r, 95, 130), l.far[1], 4, false) +
    shore.svg +
    birds(r, l);
  for (let i = 0; i < 11; i++) {
    const x = 20 + i * 56 + span(r, -14, 14);
    s += spruce(x, shore.at(x) + 6, span(r, 28, 48), l.tree);
  }
  s += water(y, r, l);
  const ix = span(r, 190, 380),
    iy = span(r, 440, 480);
  if (r() < 0.55)
    s +=
      `<ellipse cx="${f(ix + 12)}" cy="${f(iy)}" rx="104" ry="22" fill="${l.hill[2]}"/>` +
      round(ix - 62, iy + 2, 62, l.tree) +
      church(r, l, ix, iy + 4, 0.8) +
      round(ix + 88, iy + 4, 54, l.tree);
  else
    s +=
      sailboat(ix, iy, 1.15, pick(r, SAILS)) +
      sailboat(ix > 285 ? ix - 160 : ix + 160, iy - 62, 0.6, pick(r, SAILS));
  const near = hill(r, 576, 9, l.hill[2]);
  s +=
    near.svg +
    [40, 92, 540].map((x) => spruce(x + span(r, -12, 12), 594, span(r, 84, 128), l.tree)).join("");
  return { title: "Jezero pod gorami", body: s };
};
const village: Draw = (r, l) => {
  let s = sky(r, l) + range(r, 350, span(r, 170, 215), l.far[0], 3, r() < 0.6) + birds(r, l);
  const a = hill(r, 322, 20, l.hill[2]),
    b = hill(r, 388, 18, l.hill[1]),
    c = hill(r, 492, 14, l.hill[0]);
  s += a.svg;
  for (let i = 0; i < 9; i++) {
    const x = 24 + i * 68 + span(r, -16, 16);
    s += spruce(x, a.at(x) + 5, span(r, 30, 52), l.tree);
  }
  s += b.svg;
  const cx = span(r, 250, 350);
  let x = 22;
  while (x < 560) {
    const w = span(r, 46, 72);
    if (x + w < cx - 44 || x > cx + 92) s += house(r, l, x, b.at(x) + 36, w, span(r, 44, 70));
    x += w + span(r, 14, 30);
  }
  s += church(r, l, cx, b.at(cx) + 34, 1.12) + c.svg;
  s +=
    line(`M${f(cx + 30)} 600Q${f(cx - 70)} 545 ${f(cx + 20)} ${f(c.at(cx) + 8)}`, "#D8C196", 26) +
    [50, 130, 470, 552]
      .map((t) =>
        round(t + span(r, -14, 14), c.at(t) + 34, span(r, 62, 96), pick(r, [l.hill[1], l.tree])),
      )
      .join("");
  return { title: "Vas pod hribi", body: s };
};
const sea: Draw = (r, l) => {
  const y = span(r, 270, 310),
    left = r() < 0.5,
    m = (x: number) => (left ? x : 600 - x);
  let s =
    sky(r, l, 150) +
    birds(r, l) +
    water(y, r, l) +
    path(`M${m(0)} ${f(y - 46)}Q${m(130)} ${f(y - 70)} ${m(250)} ${f(y)}H${m(0)}Z`, l.hill[2]) +
    path(
      `M${m(0)} ${f(y + 130)}Q${m(90)} ${f(y + 80)} ${m(176)} ${f(y + 150)}Q${m(210)} ${f(y + 230)} ${m(150)} 600H${m(0)}Z`,
      "#8B7B68",
    ) +
    path(
      `M${m(0)} ${f(y + 118)}Q${m(90)} ${f(y + 72)} ${m(166)} ${f(y + 134)}Q${m(96)} ${f(y + 118)} ${m(0)} ${f(y + 150)}Z`,
      l.hill[0],
    );
  const tx = m(84),
    ty = y + 108;
  let stripes = "";
  for (let i = 0; i < 6; i++) {
    const w0 = 25 - i * 2,
      w1 = 23 - i * 2;
    stripes += path(
      `M${f(tx - w0)} ${f(ty - i * 26)}L${f(tx - w1)} ${f(ty - i * 26 - 26)}H${f(tx + w1)}L${f(tx + w0)} ${f(ty - i * 26)}Z`,
      i % 2 ? "#FFFFFF" : "#D9483B",
    );
  }
  if (l.night)
    s += path(`M${f(tx)} ${f(ty - 172)}L${m(600)} ${f(y - 190)}V${f(y - 60)}Z`, "#FFE9A6", 0.28);
  s +=
    stripes +
    rect(tx - 18, ty - 160, 36, 5, "#3E4A5E") +
    rect(tx - 11, ty - 184, 22, 24, "#FFE08A") +
    path(
      `M${f(tx - 16)} ${f(ty - 184)}L${f(tx)} ${f(ty - 204)}L${f(tx + 16)} ${f(ty - 184)}Z`,
      "#3E4A5E",
    );
  s +=
    sailboat(m(span(r, 350, 440)), span(r, 400, 440), 1.25, pick(r, SAILS)) +
    sailboat(m(span(r, 250, 290)), y + 52, 0.55, pick(r, SAILS)) +
    sailboat(m(span(r, 490, 530)), y + 66, 0.7, pick(r, SAILS));
  s +=
    line(`M${m(230)} 556q20 -14 40 0t40 0t40 0t40 0`, "#FFFFFF", 4, 0.5) +
    line(`M${m(380)} 520q18 -12 36 0t36 0t36 0`, "#FFFFFF", 4, 0.45);
  return { title: "Svetilnik ob morju", body: s };
};
const winter: Draw = (r, l) => {
  const snow = l.night ? ["#C7D3EC", "#DCE5F6", "#EEF3FC"] : ["#D3E0EF", "#E6EEF8", "#FFFFFF"];
  let s = sky(r, l) + range(r, 360, span(r, 190, 240), l.far[0], 3, true);
  const a = hill(r, 330, 18, snow[0]),
    b = hill(r, 418, 20, snow[1]),
    c = hill(r, 530, 12, snow[2]);
  s += a.svg;
  for (let i = 0; i < 12; i++) {
    const x = 12 + i * 52 + span(r, -12, 12);
    s += spruce(x, a.at(x) + 8, span(r, 40, 70), l.tree, true);
  }
  s += b.svg;
  const x = span(r, 210, 330),
    y = b.at(x) + 56,
    lit = "#FFD36B";
  s +=
    rect(x, y - 68, 124, 68, "#7A4A2B") +
    [0, 1, 2, 3].map((i) => line(`M${f(x)} ${f(y - 14 - i * 15)}h124`, "#5F3820", 2)).join("") +
    path(
      `M${f(x - 18)} ${f(y - 64)}L${f(x + 62)} ${f(y - 128)}L${f(x + 142)} ${f(y - 64)}Z`,
      "#5A3320",
    ) +
    path(
      `M${f(x - 20)} ${f(y - 70)}L${f(x + 62)} ${f(y - 138)}L${f(x + 144)} ${f(y - 70)}L${f(x + 132)} ${f(y - 68)}L${f(x + 62)} ${f(y - 118)}L${f(x - 8)} ${f(y - 68)}Z`,
      "#FFFFFF",
    ) +
    rect(x + 92, y - 134, 16, 34, "#8B5A3C") +
    rect(x + 90, y - 138, 20, 7, "#FFFFFF", 3) +
    line(`M${f(x + 100)} ${f(y - 146)}q-14 -16 2 -30t-4 -32`, "#FFFFFF", 9, 0.55) +
    rect(x + 16, y - 48, 24, 22, lit, 2) +
    rect(x + 84, y - 48, 24, 22, lit, 2) +
    rect(x + 50, y - 46, 24, 46, "#4A2A18", 2);
  s +=
    c.svg +
    [58, 128, 486, 556]
      .map((t) => spruce(t + span(r, -14, 14), c.at(t) + 22, span(r, 120, 178), l.tree, true))
      .join("");
  const sx = x > 270 ? 190 : 420,
    sy = 560;
  s +=
    disc(sx, sy - 26, 30, "#FFFFFF") +
    disc(sx, sy - 70, 22, "#FFFFFF") +
    disc(sx, sy - 103, 16, "#FFFFFF") +
    disc(sx - 6, sy - 106, 2.4, "#22304A") +
    disc(sx + 6, sy - 106, 2.4, "#22304A") +
    path(`M${sx} ${sy - 101}l19 5l-19 3Z`, "#E88A3A") +
    rect(sx - 18, sy - 90, 36, 8, "#D9483B", 4) +
    rect(sx - 14, sy - 136, 28, 20, "#2B3554", 2) +
    rect(sx - 21, sy - 119, 42, 5, "#2B3554", 2);
  for (let i = 0; i < 46; i++)
    s += disc(span(r, 4, 596), span(r, 10, 590), span(r, 1.6, 3.6), "#FFFFFF", 0.8);
  return { title: "Koča v snegu", body: s };
};
const vineyard: Draw = (r, l) => {
  let s = sky(r, l) + range(r, 320, span(r, 90, 130), l.far[0], 4, false) + birds(r, l);
  const a = hill(r, 296, 26, l.hill[2]),
    b = hill(r, 366, 24, l.hill[1]);
  s += a.svg;
  for (let i = 0; i < 7; i++) {
    const x = 30 + i * 90 + span(r, -18, 18);
    s += round(x, a.at(x) + 8, span(r, 28, 44), l.tree);
  }
  s += b.svg;
  const x = span(r, 220, 330),
    y = b.at(x) + 16;
  s +=
    house(r, l, x, y, 96, 58) +
    rect(x + 104, y - 112, 34, 112, "#E8D5B5") +
    path(
      `M${f(x + 98)} ${f(y - 112)}L${f(x + 121)} ${f(y - 146)}L${f(x + 144)} ${f(y - 112)}Z`,
      ROOFS[1],
    ) +
    rect(x + 115, y - 96, 12, 18, l.night ? "#FFD36B" : "#3E4A5E", 6);
  for (const t of [x - 62, x - 34, x + 166, x + 194])
    s += path(
      `M${f(t)} ${f(b.at(t) + 12)}Q${f(t - 15)} ${f(b.at(t) - 30)} ${f(t)} ${f(b.at(t) - 84)}Q${f(t + 15)} ${f(b.at(t) - 30)} ${f(t)} ${f(b.at(t) + 12)}Z`,
      l.tree,
    );
  s += path("M0 462Q300 396 600 452V600H0Z", l.hill[0]);
  for (let i = 0; i < 11; i++) {
    const top = 130 + i * 34,
      bot = -260 + i * 112;
    const yt = 462 - 0.22 * top + 0.00034 * top * top - 4;
    s += line(`M${top} ${f(yt)}L${bot} 620`, l.tree, 5 + Math.abs(i - 5) * 0.6, 0.9);
    for (let k = 1; k < 6; k++) {
      const q = k / 6,
        px = top + (bot - top) * q * q,
        py = yt + (620 - yt) * q * q;
      if (px > -10 && px < 610)
        s +=
          disc(px, py - 4 - q * 5, 5 + q * 10, l.hill[1]) +
          disc(px + 3, py + 2 + q * 3, 1.5 + q * 3, "#7A3B76");
    }
  }
  return { title: "Vinogradi na griču", body: s };
};
const balloons: Draw = (r, l) => {
  let s = sky(r, l, 90) + range(r, 440, span(r, 90, 140), l.far[0], 3, false);
  const a = hill(r, 428, 18, l.hill[2]),
    b = hill(r, 486, 16, l.hill[0]);
  s += a.svg;
  for (let i = 0; i < 10; i++) {
    const x = 20 + i * 62 + span(r, -14, 14);
    s += round(x, a.at(x) + 10, span(r, 26, 46), l.tree);
  }
  s += b.svg;
  for (let i = 0; i < 6; i++)
    s += path(
      `M${i * 120 - 60} 600L${i * 92 + 40} ${f(b.at(i * 92 + 40) + 6)}H${i * 92 + 84}L${i * 120 + 20} 600Z`,
      i % 2 ? "#E8C55A" : l.hill[1],
      0.85,
    );
  s += house(r, l, span(r, 60, 440), 520, 64, 44);
  const set = [
      ["#E2574C", "#FBE3C0"],
      ["#F2B134", "#E2574C"],
      ["#3F8FB5", "#FFFFFF"],
      ["#5C9C6C", "#F2E3CC"],
      ["#8A5FA8", "#F2B134"],
    ],
    off = Math.floor(r() * 5);
  [
    [span(r, 150, 220), span(r, 225, 260), 92],
    [span(r, 400, 470), span(r, 150, 190), 66],
    [span(r, 300, 350), span(r, 330, 350), 44],
    [span(r, 520, 548), span(r, 320, 345), 36],
  ].forEach(([x, y, R], i) => {
    const [c1, c2] = set[(i + off) % 5],
      body = (w: number, c: string) =>
        path(
          `M${f(x)} ${f(y - R)}C${f(x + w * 1.34)} ${f(y - R)} ${f(x + w * 1.3)} ${f(y + R * 0.3)} ${f(x + w * 0.24)} ${f(y + R * 1.12)}H${f(x - w * 0.24)}C${f(x - w * 1.3)} ${f(y + R * 0.3)} ${f(x - w * 1.34)} ${f(y - R)} ${f(x)} ${f(y - R)}Z`,
          c,
        );
    s +=
      body(R, c1) +
      body(R * 0.66, c2) +
      body(R * 0.3, c1) +
      line(
        `M${f(x - R * 0.2)} ${f(y + R * 1.1)}L${f(x - R * 0.14)} ${f(y + R * 1.4)}M${f(x + R * 0.2)} ${f(y + R * 1.1)}L${f(x + R * 0.14)} ${f(y + R * 1.4)}`,
        "#5A3A20",
        2,
      ) +
      rect(x - R * 0.17, y + R * 1.38, R * 0.34, R * 0.25, "#8A5A34", 3);
  });
  return { title: "Baloni nad polji", body: s };
};
const river: Draw = (r, l) => {
  const y = 398;
  let s = sky(r, l) + range(r, 350, span(r, 70, 110), l.far[0], 3, false) + birds(r, l),
    x = -8,
    row = "";
  const cols = ["#E7A77C", "#F0CF8E", "#D98C78", "#C9D4C0", "#EBDCC2", "#B9C9D6", "#E5B9A8"];
  let last = -1;
  while (x < 600) {
    const w = span(r, 58, 92),
      h = span(r, 128, 204);
    let c = Math.floor(r() * cols.length);
    if (c === last) c = (c + 1) % cols.length;
    last = c;
    row +=
      rect(x, y - h, w, h, cols[c]) +
      (r() < 0.55
        ? path(
            `M${f(x - 4)} ${f(y - h)}L${f(x + w * 0.18)} ${f(y - h - 30)}H${f(x + w * 0.82)}L${f(x + w + 4)} ${f(y - h)}Z`,
            pick(r, ROOFS),
          )
        : path(
            `M${f(x - 4)} ${f(y - h)}L${f(x + w / 2)} ${f(y - h - w * 0.5)}L${f(x + w + 4)} ${f(y - h)}Z`,
            pick(r, ROOFS),
          ));
    const n = w > 74 ? 3 : 2;
    for (let j = 0; j < Math.floor((h - 48) / 34); j++)
      for (let i = 0; i < n; i++)
        row += rect(
          x + w * ((i + 0.5) / n) - 6.5,
          y - h + 14 + j * 34,
          13,
          20,
          l.night ? (r() < 0.7 ? "#FFD36B" : "#2B3554") : "#46546B",
          1.5,
        );
    row += rect(x + w / 2 - 9, y - 30, 18, 30, "#5A3A20", 2);
    x += w;
  }
  s +=
    row +
    rect(0, y, 600, 16, "#B9AA92") +
    rect(0, y + 16, 600, 200, "url(#water)") +
    Array.from({ length: 16 }, () =>
      rect(
        span(r, 0, 540),
        span(r, y + 30, 590),
        span(r, 30, 90),
        4,
        l.night ? "#FFD36B" : "#FFFFFF",
        2,
      ).replace("/>", ' opacity=".35"/>'),
    ).join("");
  const by = 462;
  s +=
    path(
      `M-10 ${by + 6}Q300 ${by - 74} 610 ${by + 6}V${by + 62}H560Q520 ${by - 8} 440 ${by + 62}H400Q300 ${by - 52} 200 ${by + 62}H160Q80 ${by - 8} 40 ${by + 62}H-10Z`,
      "#D8C9AE",
    ) +
    line(`M-10 ${by + 2}Q300 ${by - 78} 610 ${by + 2}`, "#A8977C", 8) +
    [70, 185, 300, 415, 530]
      .map((t) => {
        const q = t / 600,
          yy = by + 2 - 2 * 80 * q * (1 - q);
        return (
          rect(t - 2.5, yy - 46, 5, 46, "#4A4A4A") +
          disc(t, yy - 50, 8, l.night ? "#FFE08A" : "#F6F0DF")
        );
      })
      .join("");
  s +=
    path(`M${f((x = span(r, 240, 330)))} 552q52 22 104 0l-14 24h-76Z`, "#8A4A2E") +
    line(`M${f(x + 30)} 552l46 34`, "#C9A36B", 4);
  return { title: "Hiše ob reki", body: s };
};
const meadow: Draw = (r, l) => {
  let s =
    sky(r, l) +
    range(r, 330, span(r, 170, 220), l.far[0], 3, true) +
    range(r, 330, 84, l.far[1], 5, false) +
    birds(r, l);
  const a = hill(r, 318, 18, l.hill[2]),
    b = hill(r, 382, 14, l.hill[0]);
  s += a.svg;
  for (let i = 0; i < 11; i++) {
    const x = 16 + i * 57 + span(r, -14, 14);
    s += spruce(x, a.at(x) + 6, span(r, 34, 60), l.tree);
  }
  s += b.svg;
  const x = span(r, 90, 230),
    y = 486,
    n = 4;
  s +=
    path(`M${f(x - 20)} ${y - 150}L${f(x + 135)} ${y - 206}L${f(x + 290)} ${y - 150}Z`, "#8A5A34") +
    line(
      `M${f(x - 22)} ${y - 149}L${f(x + 135)} ${y - 207}L${f(x + 292)} ${y - 149}`,
      "#5A3A20",
      7,
    );
  for (let j = 0; j < 4; j++)
    for (let i = 0; i < n - 1; i++)
      s +=
        rect(x + 6 + i * 88, y - 136 + j * 32, 82, 20, (i + j) % 3 ? "#E8C55A" : "#D9AE42") +
        line(`M${f(x + 8 + i * 88)} ${y - 126 + j * 32}h78`, "#B98F2E", 2);
  for (let i = 0; i < n; i++) s += rect(x - 6 + i * 88, y - 152, 15, 156, "#6B4226");
  for (let i = 0; i < 44; i++) {
    const fx = span(r, 6, 594),
      fy = span(r, 505, 592),
      c = pick(r, ["#E2574C", "#FFFFFF", "#F2B134", "#8A5FA8"]);
    s +=
      line(`M${f(fx)} ${f(fy + 14)}V${f(fy)}`, l.hill[2], 2) +
      disc(fx, fy, span(r, 3.5, 6), c) +
      disc(fx, fy, 1.6, "#FCE9A8");
  }
  s += round(x > 160 ? 46 : 548, 480, 108, l.tree);
  return { title: "Kozolec na travniku", body: s };
};
const DRAWS: Draw[] = [lake, sea, village, balloons, vineyard, river, meadow, winter];

export function dailyScene(day: number): Scene {
  const r = seededRandom(day * 2654435761 + 41);
  // Motiv se ponovi šele po osmih dneh, luč pa se zamika, da se par motiv + luč ponovi po 32 dneh.
  const n = DRAWS.length,
    l = LIGHTS[(day + Math.floor(day / n)) % LIGHTS.length],
    { title, body } = DRAWS[day % n](r, l);
  return {
    title: `${title} ${l.name}`,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600" width="600" height="600"><defs>${grad("sky", l.sky)}${grad("water", l.water)}</defs>${body}</svg>`,
  };
}
