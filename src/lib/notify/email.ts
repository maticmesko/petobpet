/**
 * E-poštni opomniki — vsak tip svoj dizajn:
 *  - dnevni: časopisna naslovnica (glavna zgodba + stolpci iger)
 *  - niz: cela kartica v ognjeni barvi z ogromno številko
 *  - nova igra: velika tipografija v barvi igre
 *  - vikend skandinavka: črna vikend izdaja z mrežo
 *  - po premoru: velika številka »toliko ugank od zadnjič«
 *  - zadnji: tiho pismo uredništva
 * Skupni so logotip, pisave in noga (src/lib/email/kit.ts).
 */
import { DAILY_GAME_KEYS, GAMES, type GameKey } from "@/lib/game-config";
import { EXTRA_GAMES, isExtraKey } from "@/lib/extra/games";
import { formatDateSlovenian, puzzleNumber } from "@/lib/time";
import {
  C,
  GAME_COLOR,
  SANS,
  SERIF,
  SITE,
  bar,
  button,
  card,
  esc,
  eyebrow,
  frame,
  h1,
  lead,
  logo,
  noLink,
  pill,
  row,
  rule,
  spacer,
} from "@/lib/email/kit";
import { dniWord, type NotifyCopy } from "./copy";
import { hash32, type NewsInfo, type NotifyKind } from "./schedule";

export { esc };

function withUtm(url: string): string {
  const abs = url.startsWith("http") ? url : `${SITE}${url}`;
  return `${abs}${abs.includes("?") ? "&" : "?"}utm_source=opomnik&utm_medium=email`;
}

function dateLong(day: string): string {
  const d = formatDateSlovenian(day);
  return `${d.charAt(0).toUpperCase()}${d.slice(1)} ${day.slice(0, 4)}`;
}

export function editionLine(day: string): string {
  return `${dateLong(day)} · št. ${puzzleNumber(day)}`;
}

function game(key: GameKey) {
  return GAMES.find((x) => x.key === key);
}

// ───────────────────────── 1. Dnevni: časopisna naslovnica ─────────────────────────

function newsCell(key: GameKey, assetBase: string): string {
  const g = game(key);
  if (!g) return "";
  const [color] = GAME_COLOR[key];
  return `<a href="${esc(withUtm(g.route))}" style="display:block;text-decoration:none;color:${C.ink};">
    ${bar(color, 36, 4, 2)}
    <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-top:10px;"><tr>
      <td width="28" style="width:28px;padding-right:9px;vertical-align:top;"><img src="${assetBase}/email/igre/${key}.png" width="28" height="28" alt="" style="display:block;width:28px;height:28px;border:0;"></td>
      <td style="vertical-align:top;font-family:${SERIF};font-size:19px;line-height:24px;font-weight:900;color:${C.ink};">${esc(g.name)}</td>
    </tr></table>
    <div style="padding-top:6px;font-family:${SANS};font-size:13px;line-height:18px;color:${C.muted};">${esc(g.shortHow)}</div>
    <div style="padding-top:8px;font-family:${SANS};font-size:12px;line-height:16px;font-weight:700;color:${color};">Igraj &rsaquo;</div>
  </a>`;
}

function dailyEmail(o: ReminderEmailInput, assetBase: string): Built {
  const featured = DAILY_GAME_KEYS.find((k) => o.copy.url === `/igra/${k}`) ?? DAILY_GAME_KEYS[0];
  const rest = DAILY_GAME_KEYS.filter((k) => k !== featured);
  const fg = game(featured)!;
  const [fColor, fSoft] = GAME_COLOR[featured];
  const isGameCopy = o.copy.url === `/igra/${featured}`;
  const subject = isGameCopy || o.copy.title === "Top5ob5" ? o.copy.body : o.copy.title;
  const title =
    isGameCopy || o.copy.title === "Top5ob5" ? "Današnja izdaja je izšla" : o.copy.title;
  const story = isGameCopy ? o.copy.body : `${o.copy.body} ${fg.shortHow}`;
  const dateline = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
    <td style="padding:8px 0;font-family:${SANS};font-size:10px;line-height:12px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:${C.ink};text-align:left;">Št. ${puzzleNumber(o.day)}</td>
    <td style="padding:8px 0;font-family:${SANS};font-size:10px;line-height:12px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:${C.ink};text-align:center;">${noLink(dateLong(o.day))}</td>
    <td style="padding:8px 0;font-family:${SANS};font-size:10px;line-height:12px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:${C.ink};text-align:right;">5 ugank</td>
  </tr></table>`;
  const grid = [0, 2]
    .map(
      (i) => `<tr>
      <td width="50%" style="width:50%;padding:0 10px 22px 0;vertical-align:top;text-align:left;">${newsCell(rest[i], assetBase)}</td>
      <td width="50%" style="width:50%;padding:0 0 22px 10px;vertical-align:top;text-align:left;">${rest[i + 1] ? newsCell(rest[i + 1], assetBase) : ""}</td>
    </tr>`,
    )
    .join("");
  const inner = [
    row(logo(assetBase, "crn", 270, { bars: false }), { pad: "32px 36px 14px" }),
    row(`${rule(C.ink, 3)}${spacer(2)}${rule(C.ink, 1)}${dateline}${rule(C.ink, 1)}`),
    row(
      `${eyebrow("Današnja izdaja", C.muted, "left")}${spacer(8)}${h1(title, { size: 38, align: "left" })}`,
      { pad: "26px 36px 0", align: "left" },
    ),
    row(
      `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;"><tr><td bgcolor="${fSoft}" style="background-color:${fSoft};border-radius:14px;padding:20px;text-align:left;">
        <a href="${esc(withUtm(fg.route))}" style="display:block;text-decoration:none;color:${C.ink};">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
          <td width="52" style="width:52px;vertical-align:top;padding-right:14px;"><img src="${assetBase}/email/igre/${featured}.png" width="52" height="52" alt="" style="display:block;width:52px;height:52px;border:0;"></td>
          <td style="vertical-align:top;">
            ${pill("Izpostavljeno", fColor)}
            <div style="padding-top:8px;font-family:${SERIF};font-size:26px;line-height:28px;font-weight:900;color:${C.ink};">${esc(fg.name)}</div>
            <div style="padding-top:6px;font-family:${SERIF};font-style:italic;font-size:17px;line-height:24px;color:${C.body};">${esc(story)}</div>
          </td>
        </tr></table></a>
      </td></tr></table>`,
      { pad: "20px 36px 0", align: "left" },
    ),
    row(
      `${eyebrow("Tudi v tej izdaji", C.ink, "left")}${spacer(8)}${rule(C.ink, 1)}${spacer(16)}<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${grid}</table>`,
      {
        pad: "26px 36px 0",
        align: "left",
      },
    ),
    row(button("Odpri današnjo izdajo", withUtm(o.copy.url), { full: true }), {
      pad: "6px 36px 34px",
    }),
  ].join("");
  return {
    subject,
    preheader: isGameCopy ? title : o.copy.body,
    title,
    lead: story,
    inner,
    cardBg: C.paper,
  };
}

// ───────────────────────── 2. Niz: ognjena kartica ─────────────────────────

const DOW = ["N", "P", "T", "S", "Č", "P", "S"];

function dayCircle(n: number, kind: "played" | "today" | "empty"): string {
  const bg = kind === "played" ? "#FFFFFF" : kind === "today" ? C.flame : "#EF8A55";
  const border = kind === "played" ? "#FFFFFF" : kind === "today" ? "#FFFFFF" : "#EF8A55";
  const color = kind === "played" ? C.flame : "#FFFFFF";
  return `<table role="presentation" align="center" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;margin:0 auto;"><tr><td width="32" height="32" align="center" bgcolor="${bg}" style="width:32px;height:32px;background-color:${bg};border:2px ${kind === "today" ? "dashed" : "solid"} ${border};border-radius:18px;font-family:${SANS};font-size:13px;line-height:32px;font-weight:800;color:${color};text-align:center;">${n}</td></tr></table>`;
}

function streakEmail(o: ReminderEmailInput, assetBase: string): Built {
  const cells: string[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(
      Date.UTC(+o.day.slice(0, 4), +o.day.slice(5, 7) - 1, +o.day.slice(8, 10)) - i * 86400000,
    );
    const kind = i === 0 ? "today" : i <= o.streak ? "played" : "empty";
    cells.push(`<td align="center" style="padding:0 3px;">
      <div style="padding-bottom:6px;font-family:${SANS};font-size:10px;line-height:12px;font-weight:700;letter-spacing:.08em;color:#FFFFFF;">${DOW[d.getUTCDay()]}</div>
      ${dayCircle(d.getUTCDate(), kind)}
    </td>`);
  }
  const inner = [
    row(logo(assetBase, "bel", 150), { pad: "32px 36px 0" }),
    row(eyebrow("Tvoj niz", "#FFE3D3"), { pad: "30px 36px 0" }),
    row(
      `<div class="t5-big" style="font-family:${SERIF};font-size:150px;line-height:150px;font-weight:900;letter-spacing:-.05em;color:#FFFFFF;">${o.streak}</div>`,
      { pad: "4px 36px 0" },
    ),
    row(
      `<div style="font-family:${SANS};font-size:13px;line-height:16px;font-weight:800;letter-spacing:.24em;text-transform:uppercase;color:#FFFFFF;">${esc(dniWord(o.streak))} zapored</div>`,
      { pad: "4px 36px 0" },
    ),
    row(
      `${h1(o.copy.title, { size: 30, color: "#FFFFFF" })}${spacer(10)}${lead(o.copy.body, { color: "#FFF1E8" })}`,
      { pad: "28px 36px 0" },
    ),
    row(
      `<table role="presentation" align="center" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto;"><tr>${cells.join("")}</tr></table>`,
      { pad: "26px 20px 0" },
    ),
    row(
      `<div style="font-family:${SANS};font-size:13px;line-height:18px;color:#FFE3D3;">Danes je na vrsti ${o.streak + 1}. dan. Čas je do 5.00 zjutraj.</div>`,
      { pad: "14px 36px 0" },
    ),
    row(button("Ena igra za niz", withUtm(o.copy.url), { bg: "#FFFFFF", color: C.flame }), {
      pad: "26px 36px 36px",
    }),
  ].join("");
  return {
    subject: o.copy.title,
    preheader: o.copy.body,
    title: o.copy.title,
    lead: o.copy.body,
    inner,
    cardBg: C.flame,
    cardBorder: C.flame,
  };
}

// ───────────────────────── 3. Nova igra: velika tipografija ─────────────────────────

function releaseEmail(
  o: ReminderEmailInput,
  news: Extract<NewsInfo, { type: "release" }>,
  assetBase: string,
): Built {
  const [color, soft] = GAME_COLOR[news.gameKey] ?? [C.ink, C.bg];
  const meta = isExtraKey(news.gameKey) ? EXTRA_GAMES[news.gameKey].meta : "";
  const name = news.gameName.toUpperCase();
  const size = name.length <= 7 ? 72 : name.length <= 9 ? 58 : 44;
  const chips = meta
    .split("·")
    .map((m) => m.trim())
    .filter(Boolean)
    .map(
      (m) => `<td style="padding:0 6px 6px 0;">${pill(m, C.card, { size: 11, color: C.ink })}</td>`,
    )
    .join("");
  const leadText = "Do danes je čakala pod ključavnico na naslovnici. Zdaj je odklenjena.";
  const inner = [
    row(
      `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
        <td style="text-align:left;">${logo(assetBase, "crn", 120, { align: "left" })}</td>
        <td align="right" style="text-align:right;vertical-align:middle;">${pill("Nova igra", color, { size: 10 })}</td>
      </tr></table>`,
      { pad: "28px 32px 0", align: "left" },
    ),
    row(
      `<div style="font-family:${SERIF};font-size:${size}px;line-height:${Math.round(size * 0.98)}px;font-weight:900;letter-spacing:-.035em;color:${C.ink};word-break:break-word;">${esc(name)}</div>`,
      {
        pad: "40px 32px 0",
        align: "left",
      },
    ),
    row(bar(color, 84, 8, 4), { pad: "18px 32px 0", align: "left" }),
    row(
      `${news.teaser ? `<div style="font-family:${SERIF};font-style:italic;font-size:24px;line-height:32px;color:${C.ink};">${esc(news.teaser)}</div>${spacer(12)}` : ""}${lead(leadText, { align: "left", size: 16 })}`,
      { pad: "22px 32px 0", align: "left" },
    ),
    chips
      ? row(
          `<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>${chips}</tr></table>`,
          { pad: "18px 32px 0", align: "left" },
        )
      : "",
    row(button(`Preizkusi ${news.gameName}`, withUtm(news.route), { bg: color, full: true }), {
      pad: "26px 32px 34px",
    }),
  ].join("");
  return {
    subject: o.copy.title,
    preheader: news.teaser || leadText,
    title: o.copy.title,
    lead: leadText,
    inner,
    cardBg: soft,
    cardBorder: soft,
  };
}

// ───────────────────────── 4. Vikend skandinavka: črna vikend izdaja ─────────────────────────

function skandiGrid(): string {
  const violet = GAME_COLOR.skandi[0];
  const letters: Record<string, string> = {
    "2,1": "V",
    "2,2": "I",
    "2,3": "K",
    "2,4": "E",
    "2,5": "N",
    "2,6": "D",
    "1,2": "Z",
    "3,2": "M",
    "4,2": "A",
    "1,5": "S",
    "3,5": "E",
    "4,5": "G",
  };
  const arrows: Record<string, string> = { "2,0": "&#9656;", "0,2": "&#9662;", "0,5": "&#9662;" };
  const blanks = new Set(["0,0", "4,0", "0,6", "4,4"]);
  let html = "";
  for (let r = 0; r < 5; r++) {
    html += "<tr>";
    for (let c = 0; c < 7; c++) {
      const k = `${r},${c}`;
      const inWord = r === 2 && c >= 1;
      const isClue = k in arrows || blanks.has(k);
      const bg = isClue ? "#3A3A3A" : inWord ? violet : C.card;
      const txt = isClue
        ? `<span style="font-family:${SANS};font-size:12px;color:#BDBDBD;">${arrows[k] ?? "&nbsp;"}</span>`
        : `<span style="font-family:${SERIF};font-size:19px;font-weight:900;color:${inWord ? "#FFFFFF" : C.ink};">${letters[k] ?? "&nbsp;"}</span>`;
      html += `<td align="center" width="38" height="38" bgcolor="${bg}" style="width:38px;height:38px;background-color:${bg};border:2px solid ${C.ink};line-height:38px;">${txt}</td>`;
    }
    html += "</tr>";
  }
  return `<table role="presentation" align="center" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;margin:0 auto;">${html}</table>`;
}

function skandiEmail(o: ReminderEmailInput, assetBase: string): Built {
  const violet = GAME_COLOR.skandi[0];
  const inner = [
    row(logo(assetBase, "bel", 150), { pad: "32px 36px 0" }),
    row(
      `${rule("#3A3A3A", 1)}<div style="padding:10px 0;font-family:${SANS};font-size:10px;line-height:12px;font-weight:700;letter-spacing:.2em;text-transform:uppercase;color:#C9B3F5;text-align:center;">Vikend izdaja · sobota in nedelja</div>${rule("#3A3A3A", 1)}`,
      {
        pad: "22px 36px 0",
      },
    ),
    row(
      `${h1(o.copy.title, { size: 36, color: "#FFFFFF" })}${spacer(12)}${lead(o.copy.body, { color: "#D6D6D6" })}`,
      { pad: "26px 36px 0" },
    ),
    row(skandiGrid(), { pad: "28px 20px 0" }),
    row(
      `<div style="font-family:${SERIF};font-style:italic;font-size:15px;line-height:20px;color:#BDBDBD;">Velika vikend skandinavka · ${noLink(dateLong(o.day).replace(/^./, (c) => c.toLowerCase()))}</div>`,
      { pad: "14px 36px 0" },
    ),
    row(button("Reši skandinavko", withUtm(o.copy.url), { bg: violet }), { pad: "26px 36px 36px" }),
  ].join("");
  return {
    subject: o.copy.title,
    preheader: o.copy.body,
    title: o.copy.title,
    lead: o.copy.body,
    inner,
    cardBg: C.ink,
    cardBorder: C.ink,
  };
}

// ───────────────────────── 5. Po premoru: velika številka ─────────────────────────

function winbackEmail(o: ReminderEmailInput, assetBase: string): Built {
  const count = Math.max(1, o.daysAway) * 5;
  const names = DAILY_GAME_KEYS.map(
    (k) =>
      `<span style="white-space:nowrap;"><span style="color:${GAME_COLOR[k][0]};">&#9679;</span>&nbsp;${esc(game(k)?.name ?? k)}</span>`,
  ).join(" &nbsp; ");
  const inner = [
    row(logo(assetBase, "crn", 110, { align: "left" }), { pad: "30px 36px 0", align: "left" }),
    row(
      `<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
        <td class="t5-big" style="font-family:${SERIF};font-size:140px;line-height:130px;font-weight:900;letter-spacing:-.05em;color:${C.ink};vertical-align:bottom;padding-right:14px;">${count}</td>
        <td style="vertical-align:bottom;padding-bottom:14px;font-family:${SANS};font-size:15px;line-height:20px;font-weight:700;color:${C.ink};">novih ugank<br><span style="font-weight:400;color:${C.muted};">od zadnjič</span></td>
      </tr></table>`,
      { pad: "34px 36px 0", align: "left" },
    ),
    row(rule(C.ink, 2), { pad: "18px 36px 0" }),
    row(
      `${eyebrow("Sveža izdaja", C.muted, "left")}${spacer(8)}${h1(o.copy.title, { size: 34, align: "left" })}${spacer(10)}${lead(o.copy.body, { align: "left" })}`,
      {
        pad: "22px 36px 0",
        align: "left",
      },
    ),
    row(
      `<div style="font-family:${SANS};font-size:14px;line-height:24px;font-weight:600;color:${C.ink};">${names}</div>`,
      { pad: "20px 36px 0", align: "left" },
    ),
    row(button("Odpri današnjo izdajo", withUtm(o.copy.url), { full: true }), {
      pad: "26px 36px 34px",
    }),
  ].join("");
  return {
    subject: o.copy.title,
    preheader: o.copy.body,
    title: o.copy.title,
    lead: o.copy.body,
    inner,
    cardBg: C.card,
  };
}

// ───────────────────────── 6. Zadnji opomnik: tiho pismo ─────────────────────────

function lastEmail(o: ReminderEmailInput, assetBase: string): Built {
  const inner = [
    row(logo(assetBase, "crn", 96, { bars: false }), { pad: "44px 44px 0" }),
    row(bar(C.ink, 28, 1), { pad: "26px 44px 0" }),
    row(h1(o.copy.title, { size: 34, italic: true, weight: 400 }), { pad: "28px 44px 0" }),
    row(
      `<p style="margin:0 0 16px;font-family:${SERIF};font-size:19px;line-height:30px;color:${C.body};">${esc(o.copy.body)}</p>
       <p style="margin:0 0 16px;font-family:${SERIF};font-size:19px;line-height:30px;color:${C.body};">Hvala za vse rešene uganke doslej.</p>
       <p style="margin:0;font-family:${SERIF};font-style:italic;font-size:17px;line-height:26px;color:${C.muted};text-align:right;">— Uredništvo Top5ob5</p>`,
      { pad: "26px 44px 0", align: "left" },
    ),
    row(button("Odpri današnjo izdajo", withUtm(o.copy.url), { outline: C.ink }), {
      pad: "34px 44px 46px",
    }),
  ].join("");
  return {
    subject: o.copy.title,
    preheader: o.copy.body,
    title: o.copy.title,
    lead: o.copy.body,
    inner,
    cardBg: C.paper,
  };
}

// ───────────────────────── Dnevni: dodatne podobe ─────────────────────────

function featuredOf(o: ReminderEmailInput): { key: GameKey; isGameCopy: boolean } {
  const f = DAILY_GAME_KEYS.find((k) => o.copy.url === `/igra/${k}`);
  return { key: f ?? DAILY_GAME_KEYS[0], isGameCopy: !!f };
}

function dailyTexts(o: ReminderEmailInput) {
  const { key, isGameCopy } = featuredOf(o);
  // Zadeva »Top5ob5« od pošiljatelja Top5ob5 ne pove ničesar — vzemi stavek.
  const subject = isGameCopy || o.copy.title === "Top5ob5" ? o.copy.body : o.copy.title;
  // Pod velikim logotipom naslov »Top5ob5« ne pove ničesar.
  const title =
    isGameCopy || o.copy.title === "Top5ob5" ? "Današnja izdaja je izšla" : o.copy.title;
  /** Uvod pod naslovom: vedno besedilo opomnika. */
  const intro = o.copy.body;
  /** Besedilo ob izpostavljeni igri. */
  const story = isGameCopy ? o.copy.body : (game(key)?.shortHow ?? "");
  return { key, isGameCopy, subject, title, intro, story };
}

/** 2. Igra dneva: kartica v barvi izpostavljene igre z veliko ikono. */
function dailyGameOfDay(o: ReminderEmailInput, assetBase: string): Built {
  const t = dailyTexts(o);
  const g = game(t.key)!;
  const [color, soft] = GAME_COLOR[t.key];
  const others = DAILY_GAME_KEYS.filter((k) => k !== t.key)
    .map((k, i) => {
      const og = game(k)!;
      return `<tr><td style="padding:12px 0;${i ? `border-top:1px solid ${C.hair};` : ""}text-align:left;"><a href="${esc(withUtm(og.route))}" style="text-decoration:none;color:${C.ink};font-family:${SANS};font-size:15px;line-height:20px;font-weight:700;"><span style="color:${GAME_COLOR[k][0]};">&#9679;</span>&nbsp; ${esc(og.name)}</a></td><td align="right" style="padding:12px 0;${i ? `border-top:1px solid ${C.hair};` : ""}font-family:${SANS};font-size:22px;line-height:20px;font-weight:700;color:${C.faint};">&rsaquo;</td></tr>`;
    })
    .join("");
  const inner = [
    row(logo(assetBase, "crn", 120), { pad: "30px 36px 0" }),
    row(
      `<img src="${assetBase}/email/igre/${t.key}.png" width="96" height="96" alt="" style="display:block;margin:0 auto;width:96px;height:96px;border:0;">`,
      { pad: "30px 36px 0" },
    ),
    row(pill("Igra dneva", color, { size: 10, center: true }), { pad: "16px 36px 0" }),
    row(
      `<div style="font-family:${SERIF};font-size:48px;line-height:50px;font-weight:900;letter-spacing:-.03em;color:${C.ink};">${esc(g.name)}</div>`,
      { pad: "12px 36px 0" },
    ),
    row(
      `<div style="font-family:${SERIF};font-style:italic;font-size:20px;line-height:28px;color:${C.body};">${esc(t.story)}</div>`,
      { pad: "12px 40px 0" },
    ),
    row(button(`Igraj ${g.name}`, withUtm(g.route), { bg: color }), { pad: "24px 36px 0" }),
    row(
      card(
        `${eyebrow("Še v današnji izdaji", C.muted, "left")}${spacer(6)}<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${others}</table>`,
        { pad: "18px 20px 8px", border: C.card },
      ),
      {
        pad: "28px 28px 32px",
      },
    ),
  ].join("");
  return {
    subject: t.subject,
    preheader: t.isGameCopy ? t.title : o.copy.body,
    title: t.title,
    lead: t.story,
    inner,
    cardBg: soft,
    cardBorder: soft,
  };
}

/** 3. Velika petica: ogromna številka in imena iger v njihovih barvah. */
function dailyBigFive(o: ReminderEmailInput, assetBase: string): Built {
  const t = dailyTexts(o);
  const names = DAILY_GAME_KEYS.map((k) => {
    const g = game(k)!;
    return `<tr><td style="padding:6px 0;border-top:1px solid ${C.hair};text-align:left;"><a href="${esc(withUtm(g.route))}" style="text-decoration:none;font-family:${SERIF};font-size:34px;line-height:40px;font-weight:900;letter-spacing:-.02em;color:${GAME_COLOR[k][0]};">${esc(g.name)}</a></td><td align="right" style="padding:6px 0;border-top:1px solid ${C.hair};font-family:${SANS};font-size:26px;line-height:40px;font-weight:700;color:${GAME_COLOR[k][0]};">&rsaquo;</td></tr>`;
  }).join("");
  const inner = [
    row(logo(assetBase, "crn", 110, { align: "left" }), { pad: "30px 36px 0", align: "left" }),
    row(
      `<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
        <td class="t5-big" style="font-family:${SERIF};font-size:170px;line-height:150px;font-weight:900;letter-spacing:-.05em;color:${C.ink};vertical-align:bottom;padding-right:14px;">5</td>
        <td style="vertical-align:bottom;padding-bottom:18px;font-family:${SANS};font-size:16px;line-height:21px;font-weight:700;color:${C.ink};">ugank te čaka<br><span style="font-weight:400;color:${C.muted};">${noLink(dateLong(o.day))}</span></td>
      </tr></table>`,
      { pad: "26px 36px 0", align: "left" },
    ),
    row(
      `${h1(t.title, { size: 30, align: "left" })}${spacer(8)}${lead(t.intro, { align: "left", size: 16 })}`,
      { pad: "18px 36px 0", align: "left" },
    ),
    row(
      `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${names}</table>${rule(C.hair, 1)}`,
      { pad: "22px 36px 0", align: "left" },
    ),
    row(button("Odpri današnjo izdajo", withUtm(o.copy.url), { full: true }), {
      pad: "26px 36px 34px",
    }),
  ].join("");
  return {
    subject: t.subject,
    preheader: t.isGameCopy ? t.title : o.copy.body,
    title: t.title,
    lead: t.intro,
    inner,
    cardBg: C.card,
  };
}

/** 4. Kazalo: kot kazalo revije, oštevilčeno. */
function dailyContents(o: ReminderEmailInput, assetBase: string): Built {
  const t = dailyTexts(o);
  const items = DAILY_GAME_KEYS.map((k, i) => {
    const g = game(k)!;
    const [color] = GAME_COLOR[k];
    return `<tr>
      <td width="52" style="width:52px;padding:16px 0;${i ? `border-top:1px solid ${C.border};` : ""}vertical-align:top;font-family:${SERIF};font-size:30px;line-height:30px;font-weight:900;color:${color};text-align:left;">0${i + 1}</td>
      <td style="padding:16px 0;${i ? `border-top:1px solid ${C.border};` : ""}vertical-align:top;text-align:left;"><a href="${esc(withUtm(g.route))}" style="text-decoration:none;color:${C.ink};"><div style="font-family:${SERIF};font-size:21px;line-height:26px;font-weight:900;">${esc(g.name)}${k === t.key && t.isGameCopy ? ` <span style="font-family:${SANS};font-size:10px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:${color};">&nbsp;Za začetek</span>` : ""}</div><div style="padding-top:3px;font-family:${SANS};font-size:13px;line-height:18px;color:${C.muted};">${esc(g.shortHow)}</div></a></td>
      <td width="24" align="right" style="width:24px;padding:16px 0;${i ? `border-top:1px solid ${C.border};` : ""}vertical-align:top;font-family:${SANS};font-size:24px;line-height:26px;color:${C.faint};">&rsaquo;</td>
    </tr>`;
  }).join("");
  const inner = [
    row(logo(assetBase, "crn", 210, { bars: false }), { pad: "34px 36px 0" }),
    row(
      `<div style="font-family:${SANS};font-size:10px;line-height:12px;font-weight:700;letter-spacing:.24em;text-transform:uppercase;color:${C.muted};">Izdaja št. ${puzzleNumber(o.day)} · ${noLink(dateLong(o.day))}</div>`,
      { pad: "14px 36px 0" },
    ),
    row(`${h1(t.title, { size: 34 })}${spacer(10)}${lead(t.intro)}`, { pad: "26px 36px 0" }),
    row(
      `<div style="font-family:${SERIF};font-style:italic;font-size:22px;line-height:26px;color:${C.ink};text-align:left;">Kazalo</div>${spacer(8)}${rule(C.ink, 2)}<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${items}</table>${rule(C.ink, 2)}`,
      {
        pad: "28px 36px 0",
        align: "left",
      },
    ),
    row(button("Odpri današnjo izdajo", withUtm(o.copy.url), { full: true }), {
      pad: "26px 36px 34px",
    }),
  ].join("");
  return {
    subject: t.subject,
    preheader: t.isGameCopy ? t.title : o.copy.body,
    title: t.title,
    lead: t.intro,
    inner,
    cardBg: C.paper,
  };
}

/** 5. Mozaik: pet barvnih ploščic, ena za vsako igro. */
function dailyMosaic(o: ReminderEmailInput, assetBase: string): Built {
  const t = dailyTexts(o);
  const tile = (k: GameKey, wide = false) => {
    const g = game(k)!;
    const [color] = GAME_COLOR[k];
    return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;"><tr><td bgcolor="${color}" height="${wide ? 120 : 132}" style="height:${wide ? 120 : 132}px;background-color:${color};border-radius:14px;padding:16px;vertical-align:bottom;text-align:left;">
      <a href="${esc(withUtm(g.route))}" style="display:block;text-decoration:none;color:#FFFFFF;">
        ${k === t.key ? `<div style="padding-bottom:8px;">${pill("Za začetek", "#FFFFFF", { color })}</div>` : ""}
        <div style="font-family:${SERIF};font-size:${wide ? 30 : 22}px;line-height:${wide ? 32 : 26}px;font-weight:900;color:#FFFFFF;">${esc(g.name)}</div>
        <div style="padding-top:4px;font-family:${SANS};font-size:12px;line-height:16px;color:#FFFFFF;">${esc(g.shortHow)}</div>
      </a>
    </td></tr></table>`;
  };
  const order = [t.key, ...DAILY_GAME_KEYS.filter((k) => k !== t.key)];
  const grid = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
    <tr><td colspan="2" style="padding:0 0 10px;">${tile(order[0], true)}</td></tr>
    <tr><td width="50%" style="width:50%;padding:0 5px 10px 0;vertical-align:top;">${tile(order[1])}</td><td width="50%" style="width:50%;padding:0 0 10px 5px;vertical-align:top;">${tile(order[2])}</td></tr>
    <tr><td width="50%" style="width:50%;padding:0 5px 0 0;vertical-align:top;">${tile(order[3])}</td><td width="50%" style="width:50%;padding:0 0 0 5px;vertical-align:top;">${tile(order[4])}</td></tr>
  </table>`;
  const inner = [
    row(logo(assetBase, "crn", 130), { pad: "30px 36px 0" }),
    row(
      `${eyebrow(`Izdaja št. ${puzzleNumber(o.day)}`)}${spacer(8)}${h1(t.title, { size: 32 })}${spacer(10)}${lead(t.intro)}`,
      { pad: "24px 36px 0" },
    ),
    row(grid, { pad: "24px 24px 0" }),
    row(button("Odpri današnjo izdajo", withUtm(o.copy.url), { full: true }), {
      pad: "22px 24px 30px",
    }),
  ].join("");
  return {
    subject: t.subject,
    preheader: t.isGameCopy ? t.title : o.copy.body,
    title: t.title,
    lead: t.intro,
    inner,
    cardBg: C.paper,
  };
}

// ───────────────────────── Niz: dodatne podobe ─────────────────────────

function streakDayCells(day: string, streak: number, count: number) {
  const out: Array<{ d: Date; kind: "played" | "today" | "empty" }> = [];
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(
      Date.UTC(+day.slice(0, 4), +day.slice(5, 7) - 1, +day.slice(8, 10)) - i * 86400000,
    );
    out.push({ d, kind: i === 0 ? "today" : i <= streak ? "played" : "empty" });
  }
  return out;
}

function sq(n: number, kind: "played" | "today" | "empty", size = 36): string {
  const bg = kind === "played" ? C.flame : kind === "today" ? C.card : C.bg;
  const border =
    kind === "today" ? `2px dashed ${C.ink}` : `2px solid ${kind === "played" ? C.flame : C.bg}`;
  const color = kind === "played" ? "#FFFFFF" : kind === "today" ? C.ink : C.faint;
  return `<table role="presentation" align="center" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;margin:0 auto;"><tr><td width="${size}" height="${size}" align="center" bgcolor="${bg}" style="width:${size}px;height:${size}px;background-color:${bg};border:${border};border-radius:8px;font-family:${SANS};font-size:12px;line-height:${size}px;font-weight:700;color:${color};text-align:center;">${n}</td></tr></table>`;
}

/** 2. Koledar: zadnji trije tedni, dnevi niza v ognjeni barvi. */
function streakCalendar(o: ReminderEmailInput, assetBase: string): Built {
  // Začni s ponedeljkom, da so stolpci pravi dnevi v tednu.
  const today = new Date(Date.UTC(+o.day.slice(0, 4), +o.day.slice(5, 7) - 1, +o.day.slice(8, 10)));
  const dow = (today.getUTCDay() + 6) % 7; // 0 = ponedeljek
  const total = 14 + dow + 1;
  const cells = streakDayCells(o.day, o.streak, total);
  const head = ["P", "T", "S", "Č", "P", "S", "N"]
    .map(
      (d) =>
        `<td align="center" style="padding:0 3px 6px;font-family:${SANS};font-size:10px;line-height:12px;font-weight:700;letter-spacing:.08em;color:${C.faint};">${d}</td>`,
    )
    .join("");
  const weeks: string[] = [];
  for (let i = 0; i < cells.length; i += 7) {
    const wk = cells.slice(i, i + 7);
    weeks.push(
      `<tr>${wk.map((c) => `<td style="padding:3px;">${sq(c.d.getUTCDate(), c.kind)}</td>`).join("")}${"<td></td>".repeat(7 - wk.length)}</tr>`,
    );
  }
  const inner = [
    row(
      `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
        <td style="text-align:left;">${logo(assetBase, "crn", 110, { align: "left" })}</td>
        <td align="right" style="text-align:right;">${pill("Tvoj niz", C.flame, { size: 10 })}</td>
      </tr></table>`,
      { pad: "28px 32px 0", align: "left" },
    ),
    row(
      `<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
        <td style="font-family:${SERIF};font-size:96px;line-height:90px;font-weight:900;letter-spacing:-.04em;color:${C.flame};vertical-align:bottom;padding-right:12px;">${o.streak}</td>
        <td style="vertical-align:bottom;padding-bottom:12px;font-family:${SANS};font-size:15px;line-height:20px;font-weight:700;color:${C.ink};">${esc(dniWord(o.streak))}<br>zapored</td>
      </tr></table>`,
      { pad: "26px 32px 0", align: "left" },
    ),
    row(
      `${h1(o.copy.title, { size: 30, align: "left" })}${spacer(8)}${lead(o.copy.body, { align: "left", size: 16 })}`,
      { pad: "18px 32px 0", align: "left" },
    ),
    row(
      card(
        `<table role="presentation" align="center" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto;"><tr>${head}</tr>${weeks.join("")}</table>`,
        { pad: "18px 8px 14px" },
      ),
      { pad: "22px 32px 0" },
    ),
    row(
      `<div style="font-family:${SANS};font-size:13px;line-height:18px;color:${C.muted};">Črtkano okence je današnji dan. Čas je do 5.00 zjutraj.</div>`,
      { pad: "12px 32px 0" },
    ),
    row(button("Ena igra za niz", withUtm(o.copy.url), { bg: C.flame, full: true }), {
      pad: "22px 32px 34px",
    }),
  ].join("");
  return {
    subject: o.copy.title,
    preheader: o.copy.body,
    title: o.copy.title,
    lead: o.copy.body,
    inner,
    cardBg: C.paper,
  };
}

/** 3. Nočna: črna kartica, številka v ognjeni barvi. */
function streakNight(o: ReminderEmailInput, assetBase: string): Built {
  const inner = [
    row(logo(assetBase, "bel", 130), { pad: "32px 36px 0" }),
    row(
      `<div class="t5-big" style="font-family:${SERIF};font-size:170px;line-height:160px;font-weight:900;letter-spacing:-.05em;color:${C.flame};">${o.streak}</div>`,
      { pad: "26px 36px 0" },
    ),
    row(bar(C.flame, 64, 4, 2), { pad: "6px 36px 0" }),
    row(
      `<div style="font-family:${SANS};font-size:12px;line-height:16px;font-weight:800;letter-spacing:.26em;text-transform:uppercase;color:#FFFFFF;">${esc(dniWord(o.streak))} brez premora</div>`,
      { pad: "16px 36px 0" },
    ),
    row(
      `${h1(o.copy.title, { size: 30, color: "#FFFFFF" })}${spacer(10)}${lead(o.copy.body, { color: "#CFCFCF" })}`,
      { pad: "26px 36px 0" },
    ),
    row(
      `<div style="font-family:${SERIF};font-style:italic;font-size:16px;line-height:22px;color:#9A9A9A;">Uganke počakajo do 5.00 zjutraj.</div>`,
      { pad: "14px 36px 0" },
    ),
    row(button("Ena igra za niz", withUtm(o.copy.url), { bg: C.flame }), { pad: "24px 36px 38px" }),
  ].join("");
  return {
    subject: o.copy.title,
    preheader: o.copy.body,
    title: o.copy.title,
    lead: o.copy.body,
    inner,
    cardBg: C.ink,
    cardBorder: C.ink,
  };
}

/** 4. Kronika: časopisna stran o nizu. */
function streakChronicle(o: ReminderEmailInput, assetBase: string): Built {
  const cells = streakDayCells(o.day, o.streak, Math.min(o.streak, 4) + 1);
  const list = cells
    .map((c, i) => {
      const label = c.kind === "today" ? "čaka" : "rešeno";
      const color = c.kind === "today" ? C.ink : C.flame;
      const date = `${DOW_LONG[c.d.getUTCDay()]}, ${c.d.getUTCDate()}. ${c.d.getUTCMonth() + 1}.`;
      return `<tr>
        <td style="padding:11px 0;${i ? `border-top:1px dotted ${C.border};` : ""}font-family:${SERIF};font-size:17px;line-height:22px;color:${C.ink};text-align:left;">${noLink(date)}</td>
        <td align="right" style="padding:11px 0;${i ? `border-top:1px dotted ${C.border};` : ""}font-family:${SANS};font-size:12px;line-height:22px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:${color};text-align:right;">${c.kind === "today" ? "&#9675;" : "&#9679;"} ${label}</td>
      </tr>`;
    })
    .join("");
  const inner = [
    row(logo(assetBase, "crn", 220, { bars: false }), { pad: "32px 36px 12px" }),
    row(
      `${rule(C.ink, 3)}${spacer(2)}${rule(C.ink, 1)}<div style="padding:8px 0;font-family:${SANS};font-size:10px;line-height:12px;font-weight:700;letter-spacing:.2em;text-transform:uppercase;color:${C.ink};text-align:center;">Kronika niza · ${noLink(dateLong(o.day))}</div>${rule(C.ink, 1)}`,
    ),
    row(
      `<div style="font-family:${SANS};font-size:11px;line-height:14px;font-weight:800;letter-spacing:.2em;text-transform:uppercase;color:${C.flame};">${o.streak + 1}. dan na vidiku</div>${spacer(8)}${h1(o.copy.title, { size: 38, align: "left" })}${spacer(10)}<div style="font-family:${SERIF};font-style:italic;font-size:19px;line-height:27px;color:${C.body};">${esc(o.copy.body)}</div>`,
      { pad: "26px 36px 0", align: "left" },
    ),
    row(
      `${eyebrow("Zadnji dnevi", C.ink, "left")}${spacer(6)}${rule(C.ink, 1)}<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${list}</table>${rule(C.ink, 1)}`,
      {
        pad: "26px 36px 0",
        align: "left",
      },
    ),
    row(button("Ena igra za niz", withUtm(o.copy.url), { full: true }), { pad: "24px 36px 34px" }),
  ].join("");
  return {
    subject: o.copy.title,
    preheader: o.copy.body,
    title: o.copy.title,
    lead: o.copy.body,
    inner,
    cardBg: C.paper,
  };
}

const DOW_LONG = ["nedelja", "ponedeljek", "torek", "sreda", "četrtek", "petek", "sobota"];
const MILESTONES = [3, 7, 14, 21, 30, 50, 75, 100, 150, 200, 250, 300, 365, 500, 750, 1000];

/** 5. Mejnik: koliko še do naslednjega okroglega niza. */
function streakMilestone(o: ReminderEmailInput, assetBase: string): Built {
  const next = MILESTONES.find((m) => m > o.streak) ?? Math.ceil((o.streak + 1) / 100) * 100;
  const left = next - o.streak;
  const pct = Math.max(4, Math.min(100, Math.round((o.streak / next) * 100)));
  const soft = "#FDE6D8";
  const progress = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;"><tr>
    <td width="${pct}%" height="14" bgcolor="${C.flame}" style="width:${pct}%;height:14px;background-color:${C.flame};border-radius:7px 0 0 7px;font-size:0;line-height:14px;">&nbsp;</td>
    <td height="14" bgcolor="#F5C9AE" style="height:14px;background-color:#F5C9AE;border-radius:0 7px 7px 0;font-size:0;line-height:14px;">&nbsp;</td>
  </tr></table>`;
  const inner = [
    row(logo(assetBase, "crn", 120), { pad: "30px 36px 0" }),
    row(eyebrow("Naslednji mejnik", C.flame), { pad: "30px 36px 0" }),
    row(
      `<div style="font-family:${SERIF};font-size:110px;line-height:104px;font-weight:900;letter-spacing:-.05em;color:${C.ink};">${next}</div>`,
      { pad: "6px 36px 0" },
    ),
    row(
      `<div style="font-family:${SANS};font-size:13px;line-height:16px;font-weight:800;letter-spacing:.22em;text-transform:uppercase;color:${C.ink};">${esc(dniWord(next))} zapored</div>`,
      { pad: "4px 36px 0" },
    ),
    row(
      card(
        `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
          <td style="font-family:${SANS};font-size:13px;line-height:18px;font-weight:700;color:${C.muted};text-align:left;">Zdaj: <span style="color:${C.flame};font-size:16px;">${o.streak}</span></td>
          <td align="right" style="font-family:${SANS};font-size:13px;line-height:18px;font-weight:700;color:${C.muted};text-align:right;">Še ${left} ${esc(dniWord(left))}</td>
        </tr></table>${spacer(10)}${progress}`,
        { pad: "18px 18px", border: C.card },
      ),
      { pad: "24px 32px 0" },
    ),
    row(`${h1(o.copy.title, { size: 28 })}${spacer(8)}${lead(o.copy.body, { size: 16 })}`, {
      pad: "24px 36px 0",
    }),
    row(button("Ena igra za niz", withUtm(o.copy.url), { bg: C.ink }), { pad: "24px 36px 34px" }),
  ].join("");
  return {
    subject: o.copy.title,
    preheader: o.copy.body,
    title: o.copy.title,
    lead: o.copy.body,
    inner,
    cardBg: soft,
    cardBorder: soft,
  };
}

const DAILY_DESIGNS = [
  { name: "casopisna-naslovnica", fn: dailyEmail },
  { name: "igra-dneva", fn: dailyGameOfDay },
  { name: "velika-petica", fn: dailyBigFive },
  { name: "kazalo", fn: dailyContents },
  { name: "mozaik", fn: dailyMosaic },
] as const;

const STREAK_DESIGNS = [
  { name: "ognjena-kartica", fn: streakEmail },
  { name: "koledar", fn: streakCalendar },
  { name: "nocna", fn: streakNight },
  { name: "kronika", fn: streakChronicle },
  { name: "mejnik", fn: streakMilestone },
] as const;

/** Katera podoba: isti igralec in dan vedno isto, med dnevi se vrti. */
function variantIndex(o: ReminderEmailInput, count: number): number {
  if (typeof o.variant === "number") return ((o.variant % count) + count) % count;
  return hash32(`${o.playerId ?? ""}|${o.copy.key}|${o.day}|podoba`) % count;
}

export const REMINDER_VARIANTS = { daily: DAILY_DESIGNS.length, streak: STREAK_DESIGNS.length };

// ───────────────────────── skupno ─────────────────────────

interface Built {
  subject: string;
  preheader: string;
  title: string;
  lead: string;
  inner: string;
  cardBg: string;
  cardBorder?: string;
}

export interface ReminderEmailInput {
  kind: NotifyKind;
  copy: NotifyCopy;
  day: string;
  streak: number;
  daysAway: number;
  news: NewsInfo | null;
  unsubscribeUrl: string;
  /** Kje so slike (privzeto https://5ob5.si); za lokalni predogled. */
  assetBase?: string;
  /** Vsili podobo (za predogled); sicer se izbere sama in se vrti po dnevih. */
  variant?: number;
  /** Za vrtenje podob med igralci (neobvezno). */
  playerId?: string;
}

export interface RenderedEmail {
  subject: string;
  preheader: string;
  html: string;
  text: string;
}

export function reminderEmail(o: ReminderEmailInput): RenderedEmail {
  const assetBase = o.assetBase ?? SITE;
  let b: Built;
  let cta = "Odpri današnjo izdajo";
  if (o.kind === "streak") {
    b = STREAK_DESIGNS[variantIndex(o, STREAK_DESIGNS.length)].fn(o, assetBase);
    cta = "Ena igra za niz";
  } else if (o.kind === "news" && o.news?.type === "release") {
    b = releaseEmail(o, o.news, assetBase);
    cta = `Preizkusi ${o.news.gameName}`;
  } else if (o.kind === "news") {
    b = skandiEmail(o, assetBase);
    cta = "Reši skandinavko";
  } else if (o.kind === "winback") {
    b = o.daysAway >= 21 ? lastEmail(o, assetBase) : winbackEmail(o, assetBase);
  } else {
    b = DAILY_DESIGNS[variantIndex(o, DAILY_DESIGNS.length)].fn(o, assetBase);
  }
  const settings = `${SITE}/opomniki`;
  const ctaHref = withUtm(
    o.kind === "news" && o.news?.type === "release" ? o.news.route : o.copy.url,
  );
  const html = frame({
    subject: b.subject,
    preheader: b.preheader,
    inner: b.inner,
    cardBg: b.cardBg,
    cardBorder: b.cardBorder,
    footer: {
      line: "Največ en opomnik na dan.",
      links: [
        { label: "Uredi opomnike", href: settings },
        { label: "Odjava od opomnikov", href: o.unsubscribeUrl },
      ],
    },
  });
  const text = `${b.title}\n\n${b.lead}\n\n${cta}: ${ctaHref}\n\n—\nTop5ob5 · 5ob5.si\nUredi opomnike: ${settings}\nOdjava: ${o.unsubscribeUrl}`;
  return { subject: b.subject, preheader: b.preheader, html, text };
}

/** Za teste in admin: kateri dizajn dobi opomnik. */
export function reminderDesign(
  kind: NotifyKind,
  news: NewsInfo | null,
  daysAway: number,
  variant = 0,
): string {
  if (kind === "streak") return STREAK_DESIGNS[variant % STREAK_DESIGNS.length].name;
  if (kind === "news") return news?.type === "release" ? "velika-tipografija" : "vikend-izdaja";
  if (kind === "winback") return daysAway >= 21 ? "pismo" : "velika-stevilka";
  return DAILY_DESIGNS[variant % DAILY_DESIGNS.length].name;
}
