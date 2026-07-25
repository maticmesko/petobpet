## Uredniški slog za oba banner-ja

**1. AlertDialog "Razkrij rešitev" (`src/components/GameShell.tsx`, vrstice 117–133)**
Trenutno uporablja shadcn defaults z `sm:rounded-lg`, standardnimi shadcn gumbi (pill / outline) in `text-lg font-semibold` sans naslovom — kar se ne ujema z uredniško podobo.

Popravek — brez spreminjanja `alert-dialog.tsx` primitiva, samo prek `className` override-ov na klicu:
- `AlertDialogContent`: `sm:rounded-none rounded-none border-2 border-foreground shadow-none max-w-sm p-6` — ravni robovi, debela črna obroba.
- `AlertDialogTitle`: dodam `font-serif text-2xl font-black tracking-tight` (serifni uredniški naslov).
- Nad naslovom dodam eyebrow oznako `RAZKRIJ REŠITEV` v barvi trenutne igre (`var(--{color})`), naslov spremenim v kratek serifni H: "Si prepričan?".
- `AlertDialogDescription`: prestavim v `text-sm leading-snug text-muted-foreground`, ohranim vsebino.
- `AlertDialogFooter`: layout v dve tekstovni akciji (brez pill gumbov):
  - `AlertDialogCancel` z `className` override → `eyebrow text-muted-foreground hover:text-foreground bg-transparent border-0 shadow-none h-auto px-0` = "Prekliči"
  - `AlertDialogAction` z override → `eyebrow border-b border-foreground bg-transparent text-foreground hover:bg-transparent shadow-none h-auto px-0` = "RAZKRIJ →"
  - Postavljena v `flex justify-between items-baseline` s tanko ločnico `border-t border-border pt-4 mt-2` nad njima.

**2. ResultModal "Bravo!" (`src/components/ResultModal.tsx`, celotna sekcija render 118–220)**
Trenutne stvari, ki niso uredniške: `rounded-3xl`, `shadow-2xl`, radialni gradient v ozadju, konfeti, emoji ⏱️🏅⚡📊🚀🧠💡🐦👥, `rounded-full` "pill" gumba (`Zapri` / `Naprej`) z barvnim ozadjem in `hover:scale-105`.

Popravek — vizualni sloj (ohrani `ResultInfo`, zvok, vibracijo, `buildFacts()` logiko):
- **Overlay & container**: overlay ostane `bg-black/60`, kartica gre v `rounded-none border-2 border-foreground shadow-none bg-background max-w-md p-6` z ravnimi robovi. Odstranim `overflow-hidden` gradient blob (140–148) in radialni sij.
- **Konfeti**: umaknem barvni HSL konfeti; nadomestim s subtilnim uredniškim efektom — kratek fade-in črne oznake `+` znakov v ozadju **ali** kar odstranim. Načrtno odstranim za čist videz.
- **Icon + header** (150–160): ostane centrirano; `h2` zamenjam v `font-serif text-4xl font-black tracking-tight` in ohranim tekst ("Bravo!" / "Naslednjič lažje" / "Zaključeno"). Ime igre v `eyebrow` obstaja — ohranim, ampak dodam še tanko `border-t border-b border-foreground py-3 mt-3` okvir okoli naslovnega bloka (podoba masthead-a).
- **BrandBars** (162–166): ostane.
- **Fact list** (168–184): preoblikujem v uredniški "notice" seznam:
  - Kontejner: `divide-y divide-border border-t border-b border-border` (brez gradienta, brez shadow, brez rounded).
  - Vsaka postavka: `flex items-baseline gap-3 py-3`
    - levo: **številka `01`, `02`…** v `eyebrow tabular-nums text-muted-foreground w-6` (nadomesti emoji ikono),
    - desno: naslov v `font-serif text-base font-bold leading-tight`, opis pod njim v `mt-0.5 eyebrow text-muted-foreground` (uppercase, tanjše).
  - Fact objektov (v `buildFacts`) **ne diram** za icon polje — samo prenehamo ga renderirati (renderer ignore-ira `f.icon`). To ohrani obstoječi datamodel in extraFacts.
- **Akcije** (186–200):
  - Kontejner: `mt-6 flex items-baseline justify-between` (brez pill-ov).
  - `Zapri`: `eyebrow text-muted-foreground hover:text-foreground` (tekstovni gumb).
  - `Naprej` (Link to "/"): `eyebrow border-b border-foreground text-foreground` → "NAPREJ →" (brez ozadja, brez scale hover).
- **`<style>` blok**: odstranim `factSlide` in `confettiFall` keyframe-je; ohranim `popIn` (ali celo poenostavim ikono na navaden fade-in za bolj uredniški občutek — **ohranim popIn** za drobno šarmiranje, ker uporabnik dovoljuje animacije v Bravo trenutku).

Ne diram: `submitPlay`/`ResultInfo` logika, `buildFacts` vsebine, zvok, vibracija, `DAILY_GAME_KEYS` gate za `BrandBars`, in `alert-dialog.tsx` primitiv (samo class override na klicu).
