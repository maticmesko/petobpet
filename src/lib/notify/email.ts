/**
 * E-poštni opomniki v skupni postavitvi Top5ob5 (src/lib/email/kit.ts):
 * velik logotip, naslov na sredini, kartica (igre, niz, nova igra, skandinavka),
 * velik gumb. Brez strežniških odvisnosti (za predogled in teste).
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
  card,
  esc,
  eyebrow,
  shell,
  spacer,
} from "@/lib/email/kit";
import { dniWord, type NotifyCopy } from "./copy";
import type { NewsInfo, NotifyKind } from "./schedule";

export { esc };

function withUtm(url: string): string {
  const abs = url.startsWith("http") ? url : `${SITE}${url}`;
  return `${abs}${abs.includes("?") ? "&" : "?"}utm_source=opomnik&utm_medium=email`;
}

export function editionLine(day: string): string {
  const d = formatDateSlovenian(day);
  return `${d.charAt(0).toUpperCase()}${d.slice(1)} ${day.slice(0, 4)} · št. ${puzzleNumber(day)}`;
}

function gameRow(key: GameKey, assetBase: string, badge?: string): string {
  const g = GAMES.find((x) => x.key === key);
  if (!g) return "";
  const [color, soft] = GAME_COLOR[key] ?? [C.ink, C.bg];
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;margin:0 0 10px;">
  <tr><td bgcolor="${soft}" style="background:${soft};border-radius:14px;padding:0;">
    <a href="${esc(withUtm(g.route))}" style="display:block;text-decoration:none;color:${C.ink};">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
      <tr>
        <td width="3" style="width:3px;padding:16px 0 16px 14px;">
          <div style="width:3px;height:52px;border-radius:2px;background:${color};font-size:0;line-height:52px;">&nbsp;</div>
        </td>
        <td width="44" style="width:44px;padding:16px 0 16px 14px;">
          <img src="${assetBase}/email/igre/${key}.png" width="44" height="44" alt="" style="display:block;width:44px;height:44px;border:0;">
        </td>
        <td style="padding:16px 8px 16px 14px;text-align:left;">
          ${
            badge
              ? `<div style="padding-bottom:6px;"><span style="display:inline-block;padding:4px 7px;border-radius:6px;background:${C.ink};font-family:${SANS};font-size:9px;line-height:10px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:#FFFFFF;">${esc(badge)}</span></div>`
              : ""
          }
          <div style="font-family:${SERIF};font-size:20px;line-height:22px;font-weight:900;color:${C.ink};">${esc(g.name)}</div>
          <div style="padding-top:4px;font-family:${SANS};font-size:13px;line-height:17px;color:${C.muted};">${esc(g.shortHow)}</div>
        </td>
        <td width="30" align="right" style="width:30px;padding:16px 16px 16px 0;font-family:${SANS};font-size:28px;line-height:28px;font-weight:700;color:${C.muted};">&rsaquo;</td>
      </tr>
    </table>
    </a>
  </td></tr></table>`;
}

const DOW = ["N", "P", "T", "S", "Č", "P", "S"];

function streakCard(day: string, streak: number): string {
  const cells: string[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(
      Date.UTC(+day.slice(0, 4), +day.slice(5, 7) - 1, +day.slice(8, 10)) - i * 86400000,
    );
    const isToday = i === 0;
    const played = !isToday && i <= streak;
    const style = isToday
      ? `border:2px dashed ${C.ink};color:${C.ink};background:${C.card};`
      : played
        ? `border:2px solid ${C.flame};background:${C.flame};color:#FFFFFF;`
        : `border:2px solid ${C.bg};background:${C.bg};color:${C.faint};`;
    cells.push(`<td align="center" style="padding:0 3px;">
      <div style="padding-bottom:6px;font-family:${SANS};font-size:10px;line-height:12px;font-weight:700;letter-spacing:.08em;color:${isToday ? C.ink : C.faint};">${DOW[d.getUTCDay()]}</div>
      <div style="width:32px;height:32px;border-radius:18px;${style}font-family:${SANS};font-size:13px;line-height:32px;font-weight:700;text-align:center;">${d.getUTCDate()}</div>
    </td>`);
  }
  return card(
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
      <td style="font-family:${SANS};font-size:15px;line-height:20px;font-weight:700;color:${C.muted};text-align:left;">Trenutni niz</td>
      <td align="right" style="font-family:${SERIF};font-size:34px;line-height:36px;font-weight:900;color:${C.flame};white-space:nowrap;">${streak} <span style="font-family:${SANS};font-size:12px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:${C.ink};">${esc(dniWord(streak))}</span></td>
    </tr></table>
    <table role="presentation" align="center" cellpadding="0" cellspacing="0" border="0" style="margin:18px auto 0;"><tr>${cells.join("")}</tr></table>
    <div style="padding-top:14px;text-align:center;font-family:${SANS};font-size:13px;line-height:18px;color:${C.muted};">Danes je na vrsti ${streak + 1}. dan. Čas je do 5.00 zjutraj.</div>`,
  );
}

function releaseCard(news: Extract<NewsInfo, { type: "release" }>): string {
  const [color, soft] = GAME_COLOR[news.gameKey] ?? [C.ink, C.bg];
  const meta = isExtraKey(news.gameKey) ? EXTRA_GAMES[news.gameKey].meta : "";
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;">
  <tr><td bgcolor="${soft}" align="center" style="background:${soft};border-radius:16px;border-top:5px solid ${color};padding:26px 22px 24px;text-align:center;">
    <span style="display:inline-block;padding:5px 9px;border-radius:6px;background:${color};font-family:${SANS};font-size:10px;line-height:10px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:#FFFFFF;">Nova igra</span>
    <div style="padding-top:14px;font-family:${SERIF};font-size:40px;line-height:42px;font-weight:900;letter-spacing:-.02em;color:${C.ink};">${esc(news.gameName)}</div>
    ${news.teaser ? `<div style="padding-top:10px;font-family:${SERIF};font-style:italic;font-size:18px;line-height:26px;color:${C.body};">${esc(news.teaser)}</div>` : ""}
    ${meta ? `<div style="padding-top:14px;font-family:${SANS};font-size:13px;line-height:17px;font-weight:600;color:${C.muted};">${esc(meta)}</div>` : ""}
  </td></tr></table>`;
}

/** Okrasna mreža skandinavke: VIKEND vodoravno, ZIMA in SNEG navpično. */
function skandiCard(): string {
  const [color, soft] = GAME_COLOR.skandi;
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
      const bg = isClue ? C.bg : inWord ? soft : C.card;
      const txt = isClue
        ? `<span style="font-family:${SANS};font-size:12px;color:${C.faint};">${arrows[k] ?? "&nbsp;"}</span>`
        : `<span style="font-family:${SERIF};font-size:18px;font-weight:900;color:${inWord ? color : C.ink};">${letters[k] ?? "&nbsp;"}</span>`;
      html += `<td align="center" width="36" height="36" bgcolor="${bg}" style="width:36px;height:36px;background:${bg};border:1px solid ${C.ink};line-height:36px;">${txt}</td>`;
    }
    html += "</tr>";
  }
  return card(
    `<table role="presentation" align="center" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;margin:0 auto;">${html}</table>
    <div style="padding-top:14px;text-align:center;font-family:${SANS};font-size:13px;line-height:18px;color:${C.muted};">Velika vikend skandinavka · sobota in nedelja</div>`,
    { pad: "22px 12px 18px" },
  );
}

function todayCard(): string {
  const items = DAILY_GAME_KEYS.map((k) => {
    const g = GAMES.find((x) => x.key === k);
    return `<td style="padding:0 7px 8px;white-space:nowrap;font-family:${SANS};font-size:14px;line-height:18px;font-weight:600;color:${C.ink};"><span style="display:inline-block;width:9px;height:9px;border-radius:5px;background:${GAME_COLOR[k][0]};margin-right:6px;"></span>${esc(g?.name ?? k)}</td>`;
  });
  return card(
    `<div style="text-align:center;">${eyebrow("Danes v izdaji")}</div>
    <table role="presentation" align="center" cellpadding="0" cellspacing="0" border="0" style="margin:12px auto 0;"><tr>${items.slice(0, 3).join("")}</tr></table>
    <table role="presentation" align="center" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto;"><tr>${items.slice(3).join("")}</tr></table>`,
    { pad: "18px 12px 10px" },
  );
}

export interface ReminderEmailInput {
  kind: NotifyKind;
  copy: NotifyCopy;
  day: string;
  streak: number;
  daysAway: number;
  news: NewsInfo | null;
  unsubscribeUrl: string;
  /** Kje so slike ikon (privzeto https://5ob5.si); za lokalni predogled. */
  assetBase?: string;
}

export interface RenderedEmail {
  subject: string;
  preheader: string;
  html: string;
  text: string;
}

export function reminderEmail(o: ReminderEmailInput): RenderedEmail {
  const assetBase = o.assetBase ?? SITE;
  const ctaHref = withUtm(o.copy.url);
  let subject = o.copy.title;
  let title = o.copy.title;
  let lead = o.copy.body;
  let label = "Današnja izdaja";
  let content = "";
  let cta = "Odpri današnjo izdajo";

  if (o.kind === "streak") {
    label = "Tvoj niz";
    content = streakCard(o.day, o.streak);
    cta = "Ena igra za niz";
  } else if (o.kind === "news" && o.news?.type === "release") {
    label = "Novo v Top5ob5";
    content = releaseCard(o.news);
    lead = "Do danes je čakala pod ključavnico na naslovnici. Zdaj je odklenjena.";
    cta = `Preizkusi: ${o.news.gameName}`;
  } else if (o.kind === "news") {
    label = "Vikend skandinavka";
    content = skandiCard();
    cta = "Reši skandinavko";
  } else if (o.kind === "winback") {
    label = o.daysAway >= 21 ? "Zadnji opomnik" : "Sveža izdaja";
    content = todayCard();
  } else {
    const featured = DAILY_GAME_KEYS.find((k) => o.copy.url === `/igra/${k}`);
    if (featured) {
      // V nabiralniku je stavek boljša zadeva kot samo ime igre.
      subject = o.copy.body;
      title = "Današnja izdaja je zunaj";
    }
    content = `${spacer(2)}${DAILY_GAME_KEYS.map((k) => gameRow(k, assetBase, k === featured ? "Za začetek" : undefined)).join("")}`;
  }

  const preheader = subject === lead ? title : lead;
  const settings = `${SITE}/opomniki`;
  const html = shell({
    subject,
    preheader,
    date: editionLine(o.day),
    eyebrow: label,
    title,
    lead,
    content,
    cta: { label: cta, href: ctaHref },
    footer: {
      line: "Največ en opomnik na dan, nikoli po igri.",
      links: [
        { label: "Uredi opomnike", href: settings },
        { label: "Odjava od opomnikov", href: o.unsubscribeUrl },
      ],
    },
  });
  const text = `${title}\n\n${lead}\n\n${cta}: ${ctaHref}\n\n—\nTop5ob5 · 5ob5.si\nUredi opomnike: ${settings}\nOdjava: ${o.unsubscribeUrl}`;
  return { subject, preheader, html, text };
}
