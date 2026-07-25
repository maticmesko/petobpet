## Dva popravka

**1. Poravnava "Namig" v isto vrstico kot "Domov" / "Razkrij" (`src/components/GameShell.tsx`, vrstice 73–80)**
Trenutno ima gumb `Namig` `pb-0.5` in pogojni `border-b border-foreground` pri pulse-u, kar spremeni njegovo skupno višino in ga potiska navzgor glede na sosednja elementa. Popravek:
- odstranim `pb-0.5`,
- pulse efekt naredim s `underline underline-offset-4 decoration-foreground` (namesto `border-b`), ker underline ne poveča višine elementa in ne premakne baseline-a,
- dodam `text-muted-foreground hover:text-foreground` da se ujema z ostalima "Domov" in "Razkrij",
- kontejner (`div` na vrstici 71) preklopim iz `items-center` v `items-baseline` skupaj s `flex items-baseline gap-3 eyebrow` na vrstici 67, da so vsi trije elementi (Domov, timer, Namig, Razkrij) na isti baseline-i.

**2. "Že rešeno" banner v uredniški slog (`src/routes/igra.$game.tsx`, vrstice 145–164)**
Prejšnjič spregledan. Trenutno: `rounded-xl border border-border bg-card`, emoji ✅/🔓, pill gumb `rounded-full` z barvnim ozadjem in belim tekstom.

Preoblikovanje:
- **Kontejner**: širina/pozicija poravnana s stranjo igre — `mx-auto mt-3 w-full max-w-md md:max-w-2xl lg:max-w-3xl px-5 md:px-8`.
- **Notranji blok**: `border-t border-b border-foreground py-3 flex items-baseline justify-between gap-4` (ravne črte, brez rounded, brez bg, brez emojijev).
- **Levo (info)**:
  - eyebrow oznaka v barvi trenutne igre: `REŠENO` ali `RAZKRITO` (`eyebrow` + `style={{ color: var(--{game.color}) }}`),
  - pod njo `font-serif font-bold text-base tabular-nums` s časom (`M:SS`), če je bila igra rešena in obstaja `duration_ms`,
  - pod tem manjši `eyebrow text-muted-foreground normal-case` z besedilom "Rezultat je shranjen. Igraš za vajo."
- **Desno (akcija)**: tekstovni gumb `eyebrow border-b border-foreground text-foreground hover:text-foreground` → `Igraj znova →` (brez pill-a, brez ozadja).
- Ohranim obstoječo logiko (`setReplaying`, prikaz samo če `alreadyDone && !replaying`, kalkulacija `solvedBannerMs`).

Ne spreminjam ničesar drugega.
