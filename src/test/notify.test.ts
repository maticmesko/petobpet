import { describe, expect, it } from "vitest";
import {
  b64urlDecode,
  b64urlEncode,
  encryptPayload,
  generateVapidKeys,
  vapidAuthorization,
} from "@/lib/notify/webpush";
import {
  dailyJitter,
  dailySlot,
  decide,
  DEFAULT_PREFS,
  normalizePrefs,
  typicalMinute,
  type Moment,
  type PlayerSnapshot,
} from "@/lib/notify/schedule";
import { ALL_LINES, dniWord, notifyCopy } from "@/lib/notify/copy";
import { isAllowedPushEndpoint } from "@/lib/notify/notify.functions";

describe("web push šifriranje (RFC 8291)", () => {
  it("ustreza testnemu vektorju iz dodatka A", async () => {
    const body = await encryptPayload(
      new TextEncoder().encode("When I grow up, I want to be a watermelon"),
      "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4",
      "BTBZMqHH6r4Tts7J_aSIgg",
      {
        asPublic:
          "BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8",
        asPrivate: "yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw",
        salt: "DGv6ra1nlYgDCS1FRnbzlw",
      },
    );
    expect(b64urlEncode(body)).toBe(
      "DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN",
    );
  });

  it("brez fiksnih ključev da vsakič drugo telo", async () => {
    const ua =
      "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4";
    const a = await encryptPayload(new TextEncoder().encode("x"), ua, "BTBZMqHH6r4Tts7J_aSIgg");
    const b = await encryptPayload(new TextEncoder().encode("x"), ua, "BTBZMqHH6r4Tts7J_aSIgg");
    expect(b64urlEncode(a)).not.toBe(b64urlEncode(b));
    expect(a.length).toBe(16 + 4 + 1 + 65 + 2 + 16);
  });
});

describe("VAPID", () => {
  it("podpiše JWT, ki ga javni ključ potrdi", async () => {
    const keys = await generateVapidKeys();
    expect(b64urlDecode(keys.publicKey).length).toBe(65);
    const header = await vapidAuthorization(
      "https://fcm.googleapis.com/fcm/send/abc",
      keys,
      "mailto:info@5ob5.si",
      1_800_000_000,
    );
    const m = /^vapid t=([^.]+)\.([^.]+)\.([^,]+), k=(.+)$/.exec(header);
    expect(m).not.toBeNull();
    const [, h, p, sig, k] = m!;
    expect(k).toBe(keys.publicKey);
    const payload = JSON.parse(new TextDecoder().decode(b64urlDecode(p)));
    expect(payload).toEqual({
      aud: "https://fcm.googleapis.com",
      exp: 1_800_000_000 + 12 * 3600,
      sub: "mailto:info@5ob5.si",
    });
    const pub = await crypto.subtle.importKey(
      "raw",
      b64urlDecode(keys.publicKey) as BufferSource,
      { name: "ECDSA", namedCurve: "P-256" },
      false,
      ["verify"],
    );
    const ok = await crypto.subtle.verify(
      { name: "ECDSA", hash: "SHA-256" },
      pub,
      b64urlDecode(sig) as BufferSource,
      new TextEncoder().encode(`${h}.${p}`),
    );
    expect(ok).toBe(true);
  });

  it("pošilja samo na znane push storitve", () => {
    expect(isAllowedPushEndpoint("https://fcm.googleapis.com/fcm/send/x")).toBe(true);
    expect(isAllowedPushEndpoint("https://web.push.apple.com/abc")).toBe(true);
    expect(isAllowedPushEndpoint("https://updates.push.services.mozilla.com/wpush/v2/x")).toBe(
      true,
    );
    expect(isAllowedPushEndpoint("https://db5p.notify.windows.com/w/?token=x")).toBe(true);
    expect(isAllowedPushEndpoint("http://fcm.googleapis.com/x")).toBe(false);
    expect(isAllowedPushEndpoint("https://169.254.169.254/latest")).toBe(false);
    expect(isAllowedPushEndpoint("https://fcm.googleapis.com.evil.si/x")).toBe(false);
  });
});

const base = (over: Partial<PlayerSnapshot> = {}): PlayerSnapshot => ({
  playerId: "11111111-1111-4111-8111-111111111111",
  prefs: { ...DEFAULT_PREFS },
  playedToday: false,
  lastPlayDay: "2027-01-05",
  subscribedDay: "2026-12-01",
  streak: 0,
  firstPlayMinutes: [7 * 60 + 40, 7 * 60 + 35, 7 * 60 + 50, 8 * 60],
  sentToday: [],
  ...over,
});
const at = (minute: number, over: Partial<Moment> = {}): Moment => ({
  day: "2027-01-06",
  minute,
  news: null,
  ...over,
});
/** Prvi termin v dnevu, ob katerem igralec dobi opomnik (15-min koraki kot cron). */
function firstSend(p: PlayerSnapshot, m: Partial<Moment> = {}) {
  for (let t = 0; t < 1440; t += 15) {
    const d = decide(p, at(t, m));
    if (d) return { t, d };
  }
  return null;
}

describe("razpored opomnikov", () => {
  it("nauči se običajne ure (mediana, dan se začne ob 5.00)", () => {
    expect(typicalMinute([460, 470, 480])).toBe(470);
    expect(typicalMinute([])).toBe(8 * 60);
    // 1.30 ponoči šteje kot pozno zvečer, ne kot zgodnje jutro.
    expect(typicalMinute([22 * 60, 90, 23 * 60])).toBe(23 * 60);
  });

  it("vsak dan malo drugače, a za isti dan vedno enako", () => {
    const id = "11111111-1111-4111-8111-111111111111";
    const xs = ["2027-01-04", "2027-01-05", "2027-01-06", "2027-01-07", "2027-01-08"].map((d) =>
      dailyJitter(id, d),
    );
    expect(new Set(xs).size).toBeGreaterThan(1);
    for (const x of xs) expect(Math.abs(x)).toBeLessThanOrEqual(20);
    expect(dailyJitter(id, "2027-01-06")).toBe(dailyJitter(id, "2027-01-06"));
  });

  it("dnevni opomnik pride okoli običajne ure", () => {
    const r = firstSend(base());
    expect(r?.d.kind).toBe("daily");
    expect(r!.t).toBeGreaterThanOrEqual(7 * 60 + 25);
    expect(r!.t).toBeLessThanOrEqual(8 * 60 + 15);
  });

  it("ročno izbrana ura ima prednost in nima zamika", () => {
    const p = base({ prefs: { ...DEFAULT_PREFS, time: 18 * 60 } });
    expect(dailySlot(p.playerId, "2027-01-06", p.prefs, p.firstPlayMinutes)).toBe(18 * 60);
    expect(firstSend(p)?.t).toBe(18 * 60);
  });

  it("ponoči nikoli", () => {
    const p = base({ firstPlayMinutes: [6 * 60, 6 * 60, 6 * 60] });
    expect(firstSend(p)!.t).toBeGreaterThanOrEqual(7 * 60 + 30);
    const late = base({ firstPlayMinutes: [23 * 60 + 30, 23 * 60 + 40, 60] });
    const r = firstSend(late)!;
    expect(r.t).toBeLessThanOrEqual(21 * 60 + 30);
  });

  it("nič, če je danes že igral", () => {
    expect(firstSend(base({ playedToday: true, streak: 10 }))).toBeNull();
  });

  it("največ dvakrat na dan in nikoli dvakrat glavni opomnik", () => {
    const p = base({ sentToday: [{ kind: "daily", minute: 470 }] });
    expect(decide(p, at(8 * 60))).toBeNull();
    const two = base({
      streak: 5,
      sentToday: [
        { kind: "daily", minute: 470 },
        { kind: "news", minute: 600 },
      ],
    });
    expect(decide(two, at(20 * 60))).toBeNull();
  });

  it("večerni opomnik za niz 3+ ob 20.00, za krajši niz ne", () => {
    const p = base({ streak: 14, sentToday: [{ kind: "daily", minute: 470 }] });
    expect(decide(p, at(20 * 60))?.kind).toBe("streak");
    expect(decide(p, at(19 * 60 + 45))).toBeNull();
    expect(
      decide(base({ streak: 2, sentToday: [{ kind: "daily", minute: 470 }] }), at(20 * 60)),
    ).toBeNull();
  });

  it("niz ne pride tik za dnevnim opomnikom", () => {
    const p = base({ streak: 9, sentToday: [{ kind: "daily", minute: 19 * 60 + 30 }] });
    expect(decide(p, at(20 * 60))).toBeNull();
  });

  it("na dan nove igre novica zamenja dnevni opomnik", () => {
    const news = {
      type: "release" as const,
      gameKey: "nit",
      gameName: "Rdeča nit",
      teaser: "Pet besed.",
      route: "/igra/nit",
    };
    expect(firstSend(base(), { news })?.d.kind).toBe("news");
    const noNews = base({ prefs: { ...DEFAULT_PREFS, news: false } });
    expect(firstSend(noNews, { news })?.d.kind).toBe("daily");
  });

  it("po odsotnosti 3, 7 in 21 dni, vmes in potem tišina", () => {
    const away = (n: number) => {
      const d = new Date(Date.UTC(2027, 0, 6) - n * 86400000).toISOString().slice(0, 10);
      return firstSend(base({ lastPlayDay: d }))?.d.kind ?? null;
    };
    expect(away(1)).toBe("daily");
    expect(away(2)).toBe("daily");
    expect(away(3)).toBe("winback");
    expect(away(4)).toBeNull();
    expect(away(7)).toBe("winback");
    expect(away(10)).toBeNull();
    expect(away(21)).toBe("winback");
    expect(away(22)).toBeNull();
    expect(away(60)).toBeNull();
  });

  it("vikend skandinavka ne zbudi dolgo odsotnih, nova igra pa", () => {
    const p = base({ lastPlayDay: "2027-01-01" }); // 5 dni
    expect(firstSend(p, { news: { type: "skandi" } })).toBeNull();
    const news = {
      type: "release" as const,
      gameKey: "nit",
      gameName: "Rdeča nit",
      teaser: "",
      route: "/igra/nit",
    };
    expect(firstSend(p, { news })?.d.kind).toBe("news");
  });

  it("e-pošta največ enkrat na dan", () => {
    const p = base({ streak: 7, sentToday: [{ kind: "daily", minute: 470 }] });
    expect(decide(p, at(20 * 60), 1)).toBeNull();
  });

  it("poskusno obvestilo se ne šteje v omejitev", () => {
    const p = base({
      sentToday: [
        { kind: "test", minute: 300 },
        { kind: "test", minute: 310 },
      ],
    });
    expect(firstSend(p)?.d.kind).toBe("daily");
  });

  it("nastavitve iz baze so vedno popolne", () => {
    expect(normalizePrefs(null)).toEqual(DEFAULT_PREFS);
    expect(normalizePrefs({ daily: false, time: 1400 })).toEqual({
      ...DEFAULT_PREFS,
      daily: false,
      time: null,
    });
    expect(normalizePrefs({ time: 1200 }).time).toBe(1200);
  });
});

describe("besedila", () => {
  const id = "22222222-2222-4222-8222-222222222222";
  it("ni krivde in pasivne agresivnosti", () => {
    const all = JSON.stringify(ALL_LINES).toLowerCase();
    for (const bad of [
      "zamudil",
      "pogrešamo",
      "žalost",
      "razočar",
      "izgubil",
      "sram",
      "jok",
      "!",
    ]) {
      expect(all).not.toContain(bad);
    }
  });

  it("niz uporabi pravo obliko besede »dan«", () => {
    expect([1, 2, 3, 4, 5, 11, 103].map(dniWord)).toEqual([
      "dan",
      "dneva",
      "dnevi",
      "dnevi",
      "dni",
      "dni",
      "dnevi",
    ]);
    for (let d = 1; d <= 28; d++) {
      const c = notifyCopy({
        kind: "streak",
        playerId: id,
        day: `2027-02-${String(d).padStart(2, "0")}`,
        streak: 3,
        daysAway: 1,
        news: null,
      });
      expect(c.title + c.body).not.toMatch(/\{/);
      expect(c.title).not.toContain("3 dni");
    }
  });

  it("nova igra pove ime in vodi na igro", () => {
    const c = notifyCopy({
      kind: "news",
      playerId: id,
      day: "2027-01-01",
      streak: 0,
      daysAway: 1,
      news: {
        type: "release",
        gameKey: "nit",
        gameName: "Rdeča nit",
        teaser: "Pet besed misli na isto.",
        route: "/igra/nit",
      },
    });
    expect(c.title).toBe("Nova igra: Rdeča nit");
    expect(c.url).toBe("/igra/nit");
  });

  it("dnevni opomniki vodijo na obstoječe poti in so kratki", () => {
    for (let d = 1; d <= 31; d++) {
      const c = notifyCopy({
        kind: "daily",
        playerId: id,
        day: `2027-01-${String(d).padStart(2, "0")}`,
        streak: 0,
        daysAway: 1,
        news: null,
      });
      expect(
        c.url === "/" || /^\/igra\/(casovnica|povezave|vijuga|odmev|planinka)$/.test(c.url),
      ).toBe(true);
      expect(c.title.length).toBeLessThanOrEqual(40);
      expect(c.body.length).toBeLessThanOrEqual(110);
    }
  });

  it("zadnji opomnik po 21 dneh pove, da je zadnji", () => {
    const c = notifyCopy({
      kind: "winback",
      playerId: id,
      day: "2027-01-22",
      streak: 0,
      daysAway: 21,
      news: null,
    });
    expect(c.body.toLowerCase()).toMatch(/zadnji|ne bomo več/);
  });
});

describe("e-poštni opomniki", async () => {
  const { reminderEmail } = await import("@/lib/notify/email");
  const { reminderSamples } = await import("@/lib/notify/samples");
  const unsub = "https://5ob5.si/api/public/odjava?token=abc&vrsta=opomniki";

  it("vse vrste in podobe se izrišejo z logotipom, gumbom in odjavo", () => {
    const samples = reminderSamples("2027-01-09");
    expect(samples).toHaveLength(14);
    for (const s of samples) {
      const r = reminderEmail({ ...s, unsubscribeUrl: unsub });
      expect(r.subject.length).toBeGreaterThan(3);
      expect(r.html).toMatch(/\/email\/(logo|napis)-(crn|bel)\.png/);
      expect(r.html).toContain(unsub.replace(/&/g, "&amp;"));
      expect(r.html).toContain("https://5ob5.si/opomniki");
      expect(r.html).toContain("utm_source=opomnik");
      expect(r.html).not.toMatch(/\{n\}|\{dni\}|undefined|NaN/);
      expect(r.text).toContain(unsub);
    }
  });

  it("dnevni opomnik pokaže vseh pet iger, niz pa pravi niz", () => {
    const all = reminderSamples("2027-01-06");
    const daily = all.find((x) => x.kind === "daily" && x.variant === 0)!;
    const streak = all.find((x) => x.kind === "streak" && x.variant === 0)!;
    const d = reminderEmail({ ...daily, unsubscribeUrl: unsub }).html;
    for (const n of ["Povezave", "Časovnica", "Vijuga", "Odmev", "Planinka"])
      expect(d).toContain(n);
    expect(d).toContain("Izpostavljeno");
    expect(d.replace(/&zwnj;/g, "")).toContain("Št. 169");
    expect(d).toContain("Tudi v tej izdaji");
    const s = reminderEmail({ ...streak, unsubscribeUrl: unsub }).html;
    expect(s).toMatch(/>14<\/div>/);
    expect(s).toContain("dni zapored");
    expect(s).toContain("Danes je na vrsti 15. dan.");
  });

  it("besedilo je vedno varno vstavljeno", () => {
    const r = reminderEmail({
      kind: "daily",
      copy: { key: "x", title: "<b>Hej</b>", body: "A & B", url: "/" },
      day: "2027-01-06",
      streak: 0,
      daysAway: 1,
      news: null,
      unsubscribeUrl: unsub,
    });
    expect(r.html).toContain("&lt;b&gt;Hej&lt;/b&gt;");
    expect(r.html).toContain("A &amp; B");
  });
});

describe("vsi e-maili Top5ob5", async () => {
  const { emailSamples } = await import("@/lib/email/samples");
  it("imajo isto glavo, nogo in nič neizpolnjenega", () => {
    const all = emailSamples("2027-01-08");
    expect(all.length).toBe(23);
    expect(new Set(all.map((s) => s.key)).size).toBe(all.length);
    for (const s of all) {
      expect(s.html).toMatch(/\/email\/(logo|napis)-(crn|bel)\.png/);
      expect(s.html).toContain("Top5ob5</b> · 5ob5.si");
      expect(s.html).toContain('content="light only"');
      expect(s.html).not.toMatch(/undefined|NaN|\$\{|po igri/);
      expect(s.subject.trim().length).toBeGreaterThan(3);
      expect(s.text.trim().length).toBeGreaterThan(10);
    }
  });
});

describe("vsak tip ima svoj dizajn", async () => {
  const { reminderDesign } = await import("@/lib/notify/email");
  const { emailSamples } = await import("@/lib/email/samples");
  it("opomniki dobijo šest različnih podob", () => {
    const designs = new Set([
      reminderDesign("daily", null, 1),
      reminderDesign("streak", null, 1),
      reminderDesign(
        "news",
        { type: "release", gameKey: "nit", gameName: "Rdeča nit", teaser: "", route: "/igra/nit" },
        1,
      ),
      reminderDesign("news", { type: "skandi" }, 1),
      reminderDesign("winback", null, 7),
      reminderDesign("winback", null, 21),
    ]);
    expect(designs.size).toBe(6);
  });
  it("e-maili se med sabo razlikujejo (ozadje kartice ali postavitev)", () => {
    const all = emailSamples("2027-01-09");
    const card = (h: string) => /class="t5-card"[^>]*bgcolor="([^"]+)"/.exec(h)?.[1] ?? "";
    const backgrounds = new Set(all.map((s) => card(s.html)));
    expect(backgrounds.size).toBeGreaterThanOrEqual(6);
  });
});

describe("več podob za dnevni opomnik in niz", async () => {
  const { reminderEmail, REMINDER_VARIANTS } = await import("@/lib/notify/email");
  const { notifyCopy } = await import("@/lib/notify/copy");
  const unsub = "https://5ob5.si/odjava";
  it("pet podob za vsakega in vse so različne", () => {
    expect(REMINDER_VARIANTS.daily).toBeGreaterThanOrEqual(5);
    expect(REMINDER_VARIANTS.streak).toBeGreaterThanOrEqual(5);
    for (const kind of ["daily", "streak"] as const) {
      const copy = notifyCopy({
        kind,
        playerId: "p",
        day: "2027-01-06",
        streak: 12,
        daysAway: 1,
        news: null,
      });
      const htmls = Array.from(
        { length: 5 },
        (_, v) =>
          reminderEmail({
            kind,
            copy,
            day: "2027-01-06",
            streak: 12,
            daysAway: 1,
            news: null,
            unsubscribeUrl: unsub,
            variant: v,
          }).html,
      );
      expect(new Set(htmls).size).toBe(5);
      for (const h of htmls) expect(h).not.toMatch(/undefined|NaN|po igri/);
    }
  });
  it("podoba se med dnevi vrti, za isti dan pa je vedno ista", () => {
    const picks = new Set<string>();
    for (let d = 1; d <= 20; d++) {
      const day = `2027-02-${String(d).padStart(2, "0")}`;
      const copy = notifyCopy({
        kind: "streak",
        playerId: "p",
        day,
        streak: 12,
        daysAway: 1,
        news: null,
      });
      const a = reminderEmail({
        kind: "streak",
        copy,
        day,
        streak: 12,
        daysAway: 1,
        news: null,
        unsubscribeUrl: unsub,
        playerId: "p",
      }).html;
      const b = reminderEmail({
        kind: "streak",
        copy,
        day,
        streak: 12,
        daysAway: 1,
        news: null,
        unsubscribeUrl: unsub,
        playerId: "p",
      }).html;
      expect(a).toBe(b);
      picks.add(
        /class="t5-card"[^>]*bgcolor="([^"]+)"/.exec(a)?.[1] +
          (a.includes("Kronika niza") ? "k" : "") +
          (a.includes("Naslednji mejnik") ? "m" : ""),
      );
    }
    expect(picks.size).toBeGreaterThanOrEqual(3);
  });
});
