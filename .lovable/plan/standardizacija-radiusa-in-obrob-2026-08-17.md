# Standardizacija radiusa in obrob

Cilj: en sam sistem zaobljenosti (3 vrednosti) in ena sama logika obrob, da produkt neha izgledati kot demo knjižnice komponent. Največji vizualni dvig: obe križanki (tipkovnica in kontrole).

## 1. Trije radiusi, nič drugega

Tokeni v `src/styles.css` se prevežejo na tri vrednosti:

```text
--r-sm    6px   male elemente: čipi, značke, zoom/+/expand kontrole, tipke
--r-cell 10px   celice, gumbi, inputi
--r-card 14px   velike kartice in modalna okna
```

Konkretno:
- `--r-cell` iz 8 → 10 px, `--r-card` iz 16 → 14 px, `--r-input` in `--r-btn` se poravnata na 10 px, doda se `--r-sm: 6px`.
- Povezave: tiles s trenutnega card/pill videza na 10 px (`--r-cell`), kartica okoli grida 14 px.
- Odmev: card ni več pretirano zaobljen (14 px), audio/play gumbi iz `rounded-2xl` na 10 px; ostanejo okrogli le waveform črtice in številski indikatorji.
- Planinka, Preklop, Časovnica: celice na 10 px, ovoj plošče na 14 px.
- Vsi veliki akcijski gumbi v igrah (`rounded-2xl` v Povezave, Planinka, Vijuga, Časovnica, Odmev, prijava) → 10 px.
- Progress trakovi in avatar/točkovne pike ostanejo `rounded-full` (namensko okrogli, ne del sistema).

## 2. En border sistem

Pravilo: vse strukturne obrobe so 1 px subtilno sive (`border-border`). Debela skoraj črna obroba (`border-[1.5px] border-foreground`) ostane samo za zunanji okvir mreže križanke in urednike ločnice — ne za posamezne kontrole.

- Križankarske kontrole (zoom −/+ in expand v `SkandiGrid.tsx`): 1 px siva obroba, 6 px radius, namesto trenutnih popolnoma kvadratnih črnih polj.
- Gumbi z `border-[1.5px] border-foreground` v igrah dobijo 1 px sivo obrobo (razen primarnega CTA, ki je polnjen z barvo igre).

## 3. Tipkovnica križank (največji dvig)

`src/components/crossword/CrosswordKeyboard.tsx`:
- Tipke: 1 px siva obroba (`border-border`), radius 7 px, svetla podlaga kartice, aktivno stanje kot rahlo potemnjenje — brez težkega črnega okvirja.
- Razmiki: gap 1 → ~3 px vodoravno in ~5 px navpično (nekoliko tesnejši, enakomeren ritem).
- Delete: navadna tipka enake višine in podobne širine kot črkovna (ne 2.6× siv pravokotnik), z ikono ⌫ in manjšim napisom „Zbriši“ pod/ob ikoni, ista obroba in radius kot ostale tipke.
- Vrhnja ločnica tipkovnice ostane, a se poravna na isto subtilno sivo kot ostale ločnice.

## Tehnične opombe

- Vse spremembe so predstavitvene: tokeni v `src/styles.css` plus zamenjava Tailwind `rounded-*` in `border-*` razredov v `src/games/*.tsx`, `src/components/crossword/*.tsx`, `src/components/explainer/demos/*.tsx`, `src/components/ResultModal.tsx` in `src/routes/prijava.tsx`.
- Kjer je radius že podan prek `var(--r-cell)` / `var(--r-card)`, sprememba pride sama s tokeni; ročno se popravijo le trdo kodirani `rounded-2xl` / `rounded-xl` / kvadratni primeri.
- Brez sprememb igralne logike, timerjev, točkovanja ali podatkov.
- Preverjanje: pogled Mini in Skandi križanke, Povezav, Odmeva in Planinke na mobilnem viewportu (402 px) po spremembi.
