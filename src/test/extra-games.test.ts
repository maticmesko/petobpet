import { test, expect } from "vitest";
import * as J from "@/lib/extra/sestavljanka";
import * as S from "@/lib/extra/stopnice";
import * as N from "@/lib/extra/nit";
import * as L from "@/lib/extra/lestvica";
import * as G from "@/lib/extra/games";
import * as Cv from "@/lib/extra/cvetober";
import * as A from "@/lib/billing/access";
import * as O from "@/lib/billing/offers";
import * as C from "@/lib/billing/checkout";
import * as P from "@/lib/billing/stripe.server";
import { mergePromo, billingProblems, isPurchasable } from "@/lib/promo-config";
import { seededRandom } from "@/lib/extra/random";
import { createHmac } from "node:crypto";
const day = (i: number) => new Date(Date.UTC(2026, 11, 18) + i * 864e5).toISOString().slice(0, 10);

test("Sestavljanka: 1000 dni, kosi pokrijejo sliko, samo z namigi se sestavi do konca", () => {
  const imgs = new Set<string>();
  for (let d = 0; d < 1000; d++) {
    const p = J.generateJigsaw(day(d));
    imgs.add(p.image);
    const r = seededRandom(d);
    expect(p.order.length).toBe(p.pieces.length);
    expect(new Set(p.order).size).toBe(p.pieces.length);
    const area = p.pieces.reduce((n, q) => {
      let a = 0;
      q.poly.forEach((u, k) => {
        const v = q.poly[(k + 1) % q.poly.length];
        a += u[0] * v[1] - v[0] * u[1];
      });
      return n + Math.abs(a / 2);
    }, 0);
    expect(Math.abs(area - J.PICTURE ** 2)).toBeLessThan(1);
    expect(J.generateJigsaw(day(d)).image).toBe(p.image);
    let s = J.initialJigsaw(p),
      hints = 0,
      guard = 0;
    expect(J.isJigsawState(s, p)).toBe(true);
    while (!J.isComplete(p, s)) {
      if (++guard > 200) throw new Error("zanka " + day(d));
      const h = J.hintJigsaw(p, s, null);
      if (!h) throw new Error("ni namiga " + day(d));
      hints++;
      const h2 = J.hintJigsaw(p, h.state, null)!;
      const res = J.drop(p, h2.state, h2.moved!, r);
      if (!res.joins.length) throw new Error("ni zaskočilo " + day(d));
      s = res.state;
      for (let i = 0; i < p.pieces.length; i++)
        if (s.grp[i] >= 0) {
          const q = p.pieces[i],
            x = s.pos[i][0] - q.hx + q.x0,
            y = s.pos[i][1] - q.hy + q.y0;
          if (x < -1 || y < -1 || x + q.w > J.FIELD_W + 1 || y + q.h > J.FIELD_H + 1)
            throw new Error(`kos zunaj plošče ${day(d)} ${x} ${y}`);
        }
    }
    expect(s.grp.every((g) => g === s.grp[0])).toBe(true);
    // kosi so med sabo res poravnani
    for (let i = 1; i < p.pieces.length; i++) {
      const a = p.pieces[0],
        b = p.pieces[i];
      if (
        Math.hypot(
          s.pos[i][0] - s.pos[0][0] - (b.hx - a.hx),
          s.pos[i][1] - s.pos[0][1] - (b.hy - a.hy),
        ) > 0.5
      )
        throw new Error("zamik " + day(d));
    }
  }
  expect(imgs.size).toBe(1000);
});
test("Sestavljanka: razmetavanje ohrani skupine in ploščo", () => {
  for (let d = 0; d < 200; d++) {
    const p = J.generateJigsaw(day(d)),
      r = seededRandom(d);
    let s = J.initialJigsaw(p);
    for (let k = 0; k < 3; k++) {
      const h = J.hintJigsaw(p, s, null);
      if (!h) break;
      const h2 = J.hintJigsaw(p, h.state, null)!;
      s = J.drop(p, h2.state, h2.moved!, r).state;
    }
    const t = J.scatter(p, s, r);
    expect(t.grp).toEqual(s.grp);
    expect(t.next).toBe(s.next);
    expect(t.pos.every((c) => c.every(Number.isFinite))).toBe(true);
  }
});
const st: S.StopnicePuzzle = {
  chain: ["MIZA", "MIRA", "VIRA", "VIDA", "VODA", "VOLA", "KOLA"],
  clues: { MIRA: "a", VIRA: "b", VIDA: "c", VODA: "d", VOLA: "e" },
  combo: "primer",
};
test("Stopnice: tipkanje, razkritje, razvrščanje", () => {
  expect(S.isStopnicePuzzle(st)).toBeNull();
  const r = seededRandom(3);
  let s = S.initialStopnice(st, r);
  for (let i = 0; i < 5; i++) {
    const w = s.sel;
    for (const c of w) s = S.typeLetter(st, s, c).state;
    expect(s.solved[w]).toBe("sam");
  }
  expect(S.allSolved(st, s)).toBe(true);
  for (let i = 0; i < 6 && !s.won; i++) s = S.hintStopnice(st, s);
  expect(s.won).toBe(true);
  let q = S.initialStopnice(st, r);
  for (let i = 0; i < 60 && !q.won; i++) q = S.hintStopnice(st, q);
  expect(q.won).toBe(true);
  const bad = S.typeLetter(
    st,
    S.typeLetter(
      st,
      S.typeLetter(st, S.typeLetter(st, S.initialStopnice(st, r), "Ž").state, "Ž").state,
      "Ž",
    ).state,
    "Ž",
  );
  expect(bad.wrong).toBe(true);
  expect(
    S.isStopnicePuzzle({ ...st, chain: ["MIZA", "MIRA", "VIDA", "VIRA", "VODA", "VOLA", "KOLA"] }),
  ).not.toBeNull();
});
const ni: N.NitPuzzle = {
  words: ["Ena", "Dva", "Tri", "Štiri", "Pet"],
  answer: "So števila",
  keys: ["stevil"],
  decoys: [{ keys: ["okrog"], reply: "Blizu." }],
};
test("Nit", () => {
  expect(N.isNitPuzzle(ni)).toBeNull();
  let s = N.initialNit();
  let r = N.guessNit(ni, s, "okroglo")!;
  expect(r.kind).toBe("near");
  expect(r.state.open).toBe(2);
  s = r.state;
  expect(N.guessNit(ni, s, "Okroglo")!.kind).toBe("repeat");
  expect(N.guessNit(ni, s, "vse so ŠTEVILA")!.kind).toBe("won");
  for (const g of ["x1", "x2", "x3", "x4"]) {
    r = N.guessNit(ni, s, g)!;
    s = r.state;
  }
  expect(r.over).toBe(true);
  expect(s.miss).toBe(5);
  let h = N.initialNit();
  for (let i = 0; i < 9; i++) h = N.hintNit(ni, h) ?? h;
  expect(h.miss).toBe(4);
  expect(h.open).toBe(5);
});
const le: L.LestvicaPuzzle = {
  headline: "h",
  question: "q",
  source: "s",
  top: [
    { name: "Bayern München", alias: ["Bayern"] },
    { name: "AC Milan" },
    { name: "Liverpool" },
    { name: "Real Madrid" },
    { name: "Barcelona" },
  ],
  near: [{ name: "Inter Milano", alias: ["Inter"], rank: 6 }],
};
test("Lestvica", () => {
  expect(L.isLestvicaPuzzle(le)).toBeNull();
  let s = L.initialLestvica();
  for (const g of ["bayern munchen", "milan", "liverpol", "real", "barselona"]) {
    const r = L.guessLestvica(le, s, g)!;
    if (r.reply.kind !== "good" && g !== "real") throw new Error(g + " " + r.reply.text);
    s = r.state;
  }
  expect(L.guessLestvica(le, L.initialLestvica(), "inter")!.reply.kind).toBe("near");
  let q = L.initialLestvica(),
    over = false;
  for (const g of ["qqqq", "wwww", "eeee", "rrrr", "tttt"]) {
    const r = L.guessLestvica(le, q, g)!;
    q = r.state;
    over = r.over;
  }
  expect(over).toBe(true);
});
test("Razpored: dnevi objave", () => {
  expect(G.isoWeekday("2026-12-18")).toBe(5);
  const t = new Set<string>();
  const out: string[] = [];
  for (let i = 0; i < 4; i++) {
    const d = G.nextFreeDate("lestvica", t, "2026-12-18");
    t.add(d);
    out.push(d);
  }
  expect(out).toEqual(["2027-01-15", "2027-01-18", "2027-01-20", "2027-01-22"]);
});
const off = mergePromo({});
const on = mergePromo({
  billing: { enabled: true, environment: "sandbox", lockArchive: true, lockStats: true },
  offers: { osnovno: { yearPriceId: "price_y", monthPriceId: "price_m" }, trial: { mode: "off" } },
} as never);
const g = (key: string, date = "2026-12-18") => ({ kind: "game" as const, key, date });
test("Dostop: izklopljeno je vse odprto", () => {
  for (const k of ["nit", "mozaik", "povezave", "mini"])
    for (const d of ["2026-12-18", "2026-11-01"])
      expect(A.isLocked(off, false, "2026-12-18", g(k, d))).toBe(false);
  expect(A.isLocked(off, false, "2026-12-18", { kind: "stats" })).toBe(false);
  expect(billingProblems(off).length).toBe(1);
  expect(billingProblems(on)).toEqual([]);
});
test("Dostop: vklopljeno", () => {
  const T = "2026-12-18";
  expect(A.isLocked(on, false, T, g("mozaik"))).toBe(true);
  expect(A.isLocked(on, true, T, g("mozaik"))).toBe(false);
  expect(A.isLocked(on, false, T, g("povezave"))).toBe(false);
  expect(A.isLocked(on, false, T, g("povezave", "2026-12-17"))).toBe(true);
  expect(A.isLocked(on, false, T, g("kraljice"))).toBe(false);
  expect(A.isLocked(on, false, T, { kind: "stats" })).toBe(true);
  const fw = mergePromo({
    ...on,
    offers: {
      ...on.offers,
      freeweek: { ...on.offers.freeweek, mode: "auto", from: T, to: "2026-12-20" },
    },
  });
  expect(A.isLocked(fw, false, T, g("mozaik"))).toBe(false);
  expect(A.isLocked(fw, false, "2026-12-21", g("mozaik"))).toBe(true);
  for (const [s, v] of [
    ["active", true],
    ["trialing", true],
    ["past_due", true],
    ["canceled", false],
    ["paused", false],
  ] as const)
    expect(A.subscriptionActive({ status: s })).toBe(v);
});
test("Ponudbe", () => {
  const T = "2026-12-18",
    now = Date.parse(T),
    f = O.NO_FACTS;
  expect(O.pickOffer(on, T, now, f).key).toBe("osnovno");
  const set = (k: string, o: object) =>
    mergePromo({
      ...on,
      offers: { ...on.offers, [k]: { ...((on.offers as never)[k] as object), ...o } },
    } as never);
  expect(O.pickOffer(set("trial", { mode: "force" }), T, now, f).key).toBe("trial"); // Stripe: preizkus uporabi osnovni ceni
  const tr = set("trial", { mode: "force", yearPriceId: "a", monthPriceId: "b" });
  expect(O.pickOffer(tr, T, now, f).key).toBe("trial");
  expect(O.pickOffer(tr, T, now, { ...f, hadSubscription: true }).key).toBe("osnovno");
  expect(C.checkoutItem(tr, "trial", "year")).toEqual({ priceId: "a" });
  const nd = set("nedodi", { mode: "force", discountId: "dsc" });
  expect(O.shouldStartDontgo(nd, T, now, { ...f, closes: 2 })).toBe(false);
  expect(O.shouldStartDontgo(nd, T, now, { ...f, closes: 3 })).toBe(true);
  expect(O.pickOffer(nd, T, now, { ...f, dontgoAt: now - 1000 }).key).toBe("nedodi");
  expect(O.pickOffer(nd, T, now, { ...f, dontgoAt: now - 25 * 36e5 }).key).toBe("osnovno");
  expect(C.checkoutItem(nd, "nedodi", "month")).toEqual({ priceId: "price_m", discountId: "dsc" });
  expect(O.isAnniversaryWeek("2025-12-15", T)).toBe(true);
  expect(O.isAnniversaryWeek("2025-12-01", T)).toBe(false);
  expect(O.isAnniversaryWeek("2026-12-15", T)).toBe(false);
  expect(O.isAnniversaryWeek("2025-12-30", "2027-01-02")).toBe(true);
  expect(O.isAnniversaryWeek("2026-12-30", "2027-01-02")).toBe(false);
  const v = O.sheetView(on, O.pickOffer(on, T, now, f), { ctx: "banner" }, now);
  expect(v.plans[0].note).toBe("2,50 € na mesec · prihraniš 16 %");
});
test("Stripe podpis", async () => {
  const raw = '{"a":1}',
    secret = "whsec_s3",
    ts = "1700000000",
    h = createHmac("sha256", secret).update(`${ts}.${raw}`).digest("hex"),
    now = 1700000010_000,
    hd = `t=${ts},v1=${h}`;
  expect(await P.verifySignature(raw, hd, secret, now)).toBe(true);
  expect(await P.verifySignature(raw, `t=${ts},v1=00,v1=${h}`, secret, now)).toBe(true);
  expect(await P.verifySignature(raw + " ", hd, secret, now)).toBe(false);
  expect(await P.verifySignature(raw, hd, "", now)).toBe(false);
  expect(await P.verifySignature(raw, hd, secret, now + 400_000)).toBe(false);
  expect(await P.verifySignature(raw, null, secret, now)).toBe(false);
});

test("Cvetober: redka beseda prinese točke, za konec, namig in vrh pa ni potrebna", () => {
  const words = [
    ["abcdefg", 7],
    ["bada", 1],
    ["beda", 1],
    ["cada", 1],
    ["dada", 1],
    ["fada", 1],
    ["gada", 1],
    ["adac", 1],
    ["adeb", 1],
    ["adeg", 1],
  ].map(([k, p]) => ({ k: k as string, p: p as number, f: [k as string] }));
  const p: Cv.CvetoberPuzzle = {
    center: "a",
    letters: ["b", "c", "d", "e", "f", "g"],
    words: [...words, { k: "agab", p: 1, f: ["agab", "agaba"], b: true }],
    rare: [],
    max: 0,
  };
  p.max = Cv.maxPoints(p.words);
  expect(p.max).toBe(23);
  expect(Cv.isCvetoberPuzzle(p)).toBe(null);
  expect(Cv.mainCount(p)).toBe(10);
  let s = Cv.initialCvetober(p);
  const r = Cv.enterWord(p, s, "agaba");
  s = r.state;
  expect(r.reply.text).toBe("Redka beseda! agaba · +1");
  expect(Cv.enterWord(p, s, "agab").reply.text).toBe(
    "To je druga oblika besede »agaba«. Šteje enkrat.",
  );
  expect(Cv.foundMain(p, s)).toBe(0);
  expect(Cv.hintCvetober(p, s)).toContain("Manjka beseda");
  for (const w of words) s = Cv.enterWord(p, s, w.k).state;
  expect(Cv.foundMain(p, s)).toBe(10);
  expect(Cv.hintCvetober(p, s)).toBe(null);
  expect(Cv.pointsOf(p, s)).toBe(24);
  expect(Cv.RANKS[Cv.rankOf(p, 24)][1]).toBe("Matica");
  expect(
    Cv.isCvetoberPuzzle({ ...p, words: [...p.words, { k: "bada", p: 1, f: ["bada"], b: true }] }),
  ).toBe("Ista oblika je pri dveh besedah.");
});
test("Stripe kuponi po paketih", () => {
  const c = mergePromo({
    offers: {
      osnovno: { yearPriceId: "py", monthPriceId: "pm" },
      uvod: { monthDiscountId: "T5-PRVI-MESEC" },
      sezona: { yearDiscountId: "T5-POL-50" },
    },
  } as never);
  expect(C.checkoutItem(c, "uvod", "month")).toEqual({
    priceId: "pm",
    discountId: "T5-PRVI-MESEC",
  });
  expect(C.checkoutItem(c, "uvod", "year")).toEqual({ priceId: "py" });
  expect(C.checkoutItem(c, "sezona", "year")).toEqual({ priceId: "py", discountId: "T5-POL-50" });
  expect(C.checkoutItem(c, "trial", "month")).toEqual({ priceId: "pm" });
  expect(isPurchasable(c, "trial")).toBe(true);
});
