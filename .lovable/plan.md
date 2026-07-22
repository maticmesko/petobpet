
# Top5 ob 5 — načrt implementacije

Spletna aplikacija s petimi dnevnimi ugankami v slovenščini. Vsak dan ob 5:00 (Europe/Ljubljana) izide nov komplet, enak za vse igralce. Igra brez prijave, napredek v `localStorage` + anonimen `player_id`. Admin panel varovan z geslom.

## 1. Tehnični temelji
- **Stack**: TanStack Start, Tailwind v4, Lovable Cloud (Postgres).
- **Časovni pas**: `Europe/Ljubljana`; puzzle-day zamenja ob 05:00.
- **Brez prijave**: anonimni `player_id` (UUID v `localStorage`).
- **Admin**: ena vloga, `SITE_ADMIN_PASSWORD` + `SESSION_SECRET` (Cloud secrets), server-side gate prek `useSession`.

## 2. Uvodna stran (Domov) — po zgledu screenshota
Naslov strani: **"Top5 ob 5"**, podnaslov z datumom in odštevanjem do naslednjega izida.

Pod naslovom **seznam 5 kartic**, ena vrstica na igro (kot LinkedIn Puzzle Games):
- levo: barvna ikona/mini-preview igre (🟨🟩🟦🟪 kvadrati za Povezave, koledarček za Časovnico, vijugasta črka za Vijugo, heksagonalna mreža ⬡ za FLUX, planinska koča ⛰️ za Planinko);
- sredina: ime igre + kratek slovenski opis v enem stavku (npr. "Vijuga — Vij pot skozi mrežo črk in poišči vse besede.");
- pod opisom: mikro-statistika ("danes rešilo 1.284 ljudi" / "tvoj čas 1:42");
- desno: gumb v barvi igre — **"Reši"** (neigrana), **"Odpri"** (v teku), **"✓ 1:42"** (rešena, disabled videz).

Pod seznamom: **niz 🔥 X dni**, indikator tedenske zamrznitve, in po popolnem 5/5 dnevu končni zaslon dneva.

Vsaka kartica igre je link na `/igra/{ime}`. Podrobne strani vsebujejo samo igralno površino brez chrome-a (fokus).

Design: mobile-first, čisti listing z generozno tipografijo, barvne pilule za CTA gumbe (rumena/rdeča/zelena/modra/vijolična po igrah), svetla in temna tema, semantični tokeni v `styles.css`. Design direction bom predložil v 3 variantah pred implementacijo.

## 3. Igre in **namigi**

Vsaka igra ima gumb **💡 Namig**. Namig ni brezplačen — je vezan na čas: uporaba namiga **doda 30 s kazni na končni čas** in je vidno označena na deljivi kartici (znak `💡`). Igralec lahko uporabi največ **2 namiga na igro**.

Vsebina namigov po igri:
1. **Povezave** — 1. namig: izpostavi eno besedo iz najlažje (🟨) še nerazkrite skupine. 2. namig: razkrije temo najlažje še nerazkrite skupine (npr. "Ta skupina so **Čukovi hiti**").
2. **Časovnica** — 1. namig: zaklene najstarejšo še nezaklenjeno kartico na pravilno mesto. 2. namig: zaklene še eno naslednjo v vrsti.
3. **Vijuga** — 1. namig: označi začetno celico ene naključne še neodkrite besede. 2. namig: razkrije dolžino in prvo črko naslednje besede.
4. **FLUX** — 1. namig: označi eno pravilno naslednjo celico (izračunano prek GF(2) solverja iz priloženega `flux-hint.jsx`). 2. namig: označi drugo pravilno celico.
5. **Planinka** — 1. namig: označi naslednjo pravilno celico poti (nadaljevanje od trenutne pozicije). 2. namig: označi še dve naslednji.

Namig **ne šteje kot napaka**, a **kazen +30 s** in **oznaka 💡** se prikažeta v končni statistiki ter deljivi kartici. Nadpovprečnost / percentile primerjamo z originalnim (ne-namignjenim) časom v svoji kategoriji: primerjava vedno velja proti igralcem z enakim številom namigov (0, 1 ali 2), da namigi ne skvarijo pohval.

Vse ostalo iz izvirnih pravil ostane isto (napake, gumbi razveljavi/ponastavi kjer so predvideni, mešanje pri Povezavah itd.).

## 4. Podatkovni model (Lovable Cloud)
Tabele s primernimi GRANT-i in RLS:
- `word_bank`, `connection_groups`, `timeline_items`, `wend_puzzles`, `zip_puzzles` — vsebinske baze.
- `daily_puzzles` — koledar; unique po `puzzle_date`, za vsako igro FK/JSON konfiguracija.
- `flux_boards` — predpripravljene 5×5 začetne table.
- `praise_lines` — 365 pohvalnih stavkov + 365 dnevnih citatov.
- `players` — anonimni igralci.
- `plays` — vsak poizkus: `player_id, puzzle_date, game_type, started_at, completed_at, duration_ms, mistakes, hints_used, solved, penalty_ms, raw_moves`. Unique `(player_id, puzzle_date, game_type)`.
- `streaks` — trenutni niz + tedenske zamrznitve.
- `daily_stats` — agregacije za percentile (osvežene ob solve).

`plays` in `players`: `TO anon` insert/select z omejitvami (player_id v cookie). Vsebinske tabele: javni `SELECT TO anon` samo za današnji/pretekli dan (funkcija `is_published`). Admin tabele: brez `anon`.

## 5. Dnevni format
- `getTodayPuzzles()` (server fn) vrne 5 ugank ≥ 05:00.
- `/api/public/generate-daily` (server route, secret v headerju) za scheduler; ročni override v adminu.
- Časovnik: server-side start/solve timestamps + client fallback; skrijljiv v nastavitvah.
- Ena uganka na dan, unique constraint.

## 6. Pohvalni sistem
Hierarhija po vsaki uganki: percentil (v skupini enakega števila namigov) → hitrejši od svojega povprečja → hitrejši kot včeraj → brez napake → % obupanih. <50 solverjev = 🌅 Zgodnja ptica. Nikoli negativna primerjava.

Končni zaslon dneva: skupni čas, skupni percentil, 3–5 pozitivnih kartic (najboljši del dneva, najboljša igra, dolžina niza, brez napak, osebni rekord), dnevni citat iz 365 rotacije.

Deljivi rezultat (kopira v odložišče, brez spojlerjev; z 💡 oznako pri namigih):
```
Top5 ob 5 · #127
🟨🟩🟦🟪 Povezave 1:12
📅 Časovnica 0:48
〰️ Vijuga 2:31💡
⬡ FLUX 3:04
⛰️ Planinka 1:42
━━━━━━━━━━
⏱️ 9:17 · hitrejši od 74 %
🔥 Niz: 23 dni
```

## 7. Admin panel (`/admin`)
Gated s `SITE_ADMIN_PASSWORD`. Sections:
- **Koledar objav** po dnevih z override-om.
- **Urejevalniki iger** (Povezave/Časovnica/Vijuga/FLUX/Planinka) z validatorji in preview-ji; FLUX in Planinka solver preverita rešljivost/enoličnost.
- **Baze** CRUD (word_bank, connection_groups, timeline_items, wend_puzzles, zip_puzzles, praise_lines).
- **Analitika**: DAU, solve-rate na igro, distribucija časov (percentilne krivulje), distribucija napak, delež z namigi (0/1/2 na igro), heat-mapa težavnosti, retention, dolžina nizov, drill-down po dnevu (kje ljudje obupajo, katera Povezave-skupina je najtežja, katera FLUX poteza najpogosteje razveljavljena). Grafi z Recharts.

## 8. Skupne komponente / arhitektura
- `src/lib/time.ts` (`getPuzzleDate`, `msUntilNextRelease`).
- `src/games/*` — po igri komponenta + solver.
- Deljeni: `TodayHub` (uvodni listing), `GameShell`, `Timer`, `HintButton`, `ShareCard`, `PraiseModal`, `StreakBadge`, `DailyRecap`.
- FLUX solver iz priloženega JSX portamo v TS in ga uporabimo tako za generator kot za namige.
- Planinka: DFS + memo za enoličnost in za "naslednja pravilna celica" namig.
- SEO: vsaka ruta lasten `head()`.

## 9. Vrstni red gradnje
1. Omogočim Lovable Cloud + secrete.
2. Migracije + seed manjše baze in 365 pohval/citatov.
3. Design directions (3 variante) → izbor → implementacija tokenov.
4. Uvodna stran (listing v slogu screenshota) + navigacija + StreakBadge.
5. Deljene komponente (Timer, HintButton, ShareCard, PraiseModal).
6. Igre po vrsti: Povezave → Časovnica → FLUX → Vijuga → Planinka (vsaka z namigi in solverjem, kjer je potreben).
7. Končni zaslon dneva + deljenje.
8. Admin gate + urejevalniki + baze CRUD.
9. Analitika.
10. Generator dnevnih ugank (server route) + scheduler secret.
11. QA in SEO sweep.

Ko potrdiš, začnem z omogočanjem Cloud-a in prvim design directions korakom.
