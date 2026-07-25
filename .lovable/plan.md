## 1) Družbe — vidnost današnjih rezultatov

Podatki obstajajo (9 zapisov za 25. 7.), a se ne prikažejo. Popravki:

- `getGroupDashboard` uporablja `profiles!inner(...)` — člani brez `profiles` vrstice izpadejo. Zamenjam z `profiles(...)` (left join), fallback ime "Igralec".
- Prikaz danes razdelim v dva bloka:
  1. **Skupno danes** — vrstica na igralca s skupno vsoto točk in skupnim časom (`duration_ms + penalty_ms`), razvrščeno po točkah.
  2. **Po igrah** — za vsako od 5 dnevnih iger (Povezave, Časovnica, Vijuga, Planinka, Odmev) mini razpredelnica: igralec → točke + čas.
- Odstranim opombo "Rezultatov drugih ne vidiš, dokler danes ne odigraš vseh svojih ugank." (RLS to že dovoli).
- Brez migracij.

## 2) Prijava z e-pošto — enkratna koda (OTP)

Namesto gesla: uporabnik vpiše e-pošto, prejme 6-mestno kodo, jo vpiše.

- `supabase--configure_auth`: auto-confirm izklopljen, tako da prva prijava tudi registrira.
- V `src/routes/prijava.tsx` preklop **Google | E-pošta**. E-poštni tok:
  1. Vnos e-pošte → `supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: true } })`.
  2. Vnos 6-mestne kode → `supabase.auth.verifyOtp({ email, token, type: "email" })`; obstoječi `onAuthStateChange` naredi redirect na `next`.
- Gumb "Pošlji novo kodo" z 60 s cooldown.
- Brez `/reset-password` — geslo se ne uporablja.
- Preverim, da obstoječi trigger za `profiles` pokrije tudi OTP signup; če ne, ga dopolnim.

## 3) Splash / loading buffer

Nova `src/components/SplashScreen.tsx`: full-screen overlay na `bg-background` z logotipom "Top5ob5" (ista tipografija kot masthead) + tanek indikator. V `src/routes/__root.tsx` `useState`, ki po **2000 ms** odklopi overlay ob vsakem mountu. Reduced-motion varianta brez animacij.

## 4) Naslovnica — kompaktnejša glava + dinamični blok + CTA po stanju

Glava:

```
SOBOTA, 25. JULIJA                       Moje družbe
──────────────────────────────────────────
              Top5 ob 5
DNEVNA IZDAJA №4 · Danes pripravil: Ime
──────────────────────────────────────────
        [ dinamični status blok ]
──────────────────────────────────────────
Današnje uganke                    5 iger
1  Povezave                       IGRAJ →
```

Konkretno:

- Masthead skrčen na `py-3`; ena kompaktna meta vrstica `DNEVNA IZDAJA №{n} · Danes pripravil: {ime}`.
- Countdown pomaknjen nižje z manjšimi vertikalnimi razmiki.
- Dinamični status blok nad odštevalnikom:
  - **Rešenih < 5**: menjava vsakih 5 s med **"Nova izdaja čez:"** ↔ **"Današnja uganka na voljo še:"** (isti odštevalnik do 05:00).
  - **Rešenih = 5**: zaključni blok namesto odštevalnika:
    ```
    5/5 REŠENO · SKUPNI ČAS 4:32
    🔥 6 DNI ZAPORED           (če obstaja niz)
    [ DELI REZULTAT ]
    Nova izdaja čez (odštevalnik)
    ```
    Deljenje prek `navigator.share` (fallback clipboard).
- **CTA po stanju** v `GameCard`:
  - nerešena → `IGRAJ →`
  - začeta → `NADALJUJ →`
  - rešena / predana → `REZULTAT →`

## 5) Responzivnost za tablice in računalnike — večje za starejše

Ohranim mobile-first postavitev in vsebino; na širših zaslonih **povečam velikosti**, ne dodajam stolpcev. Pravilo: pri `md:` (≥768 px) skočimo v "confort" velikost, pri `lg:` (≥1024 px) v "senior" velikost. Vsebina ostane centrirana, ker je linearni bralni tok najbolj prijazen starejšim uporabnikom.

Konkretni ukrepi (uporabljeni skozi vse strani in igre):

- **Širina vsebnika**: obstoječ `max-w-md` v `src/routes/index.tsx`, `src/routes/igra.$game.tsx`, `src/routes/_authenticated/druzbe.$id.tsx`, `src/routes/prijava.tsx`, `src/components/GameShell.tsx` zamenjam z `max-w-md md:max-w-2xl lg:max-w-3xl`, `px-5 md:px-8`.
- **Osnovna tipografija**: v `src/styles.css` nastavim `html { font-size: 16px }` z `md:` (18px) in `lg:` (20px) prek media query-ja — vse `rem` mere se skalirajo enotno.
- **Igre — celice/kartice**:
  - Povezave: mreža 4×N s celicami `h-16 md:h-20 lg:h-24`, besedilo `text-base md:text-lg lg:text-xl`.
  - Časovnica: kartice `p-4 md:p-6`, `text-lg md:text-xl lg:text-2xl`.
  - Vijuga: črke mreža `text-xl md:text-2xl lg:text-3xl`, tap target ≥ 48 px.
  - Planinka: SVG viewBox nespremenjen, kontejner `max-w-xs md:max-w-md lg:max-w-lg` (SVG se sam skalira).
  - Odmev: input `text-base md:text-lg`, gumbi `h-14 md:h-16`.
  - Preklop (FLUX): mreža celic `h-14 md:h-16 lg:h-20`.
- **`GameButton`**: dopolnim variante — `h-14 md:h-16 lg:h-18`, `text-[18px] md:text-xl lg:text-2xl`, ohranim polmer 16 px. Tap target ostane ≥ 48 px na mobitelu, ≥ 56 px na tablici.
- **`GameShell` header grid** (fiksni 3-stolpčni raster): višja utility vrstica na `md:` (naslov igre `text-2xl md:text-3xl lg:text-4xl`), časovnik `text-lg md:text-xl`.
- **Naslovnica**: `Top5ob5` masthead `text-5xl md:text-7xl lg:text-8xl`; `GameCard` naslovi iger `text-2xl md:text-3xl lg:text-4xl`, ikona iger `size={44}` → `size={56}` na `md:` in `size={72}` na `lg:` (prop postane responziven prek dveh instanc — mobilna skrita `md:hidden`, večja `hidden md:block`).
- **ResultModal / GameExplainer**: povečana besedila (`text-base md:text-lg lg:text-xl`), večja glavna ikona.
- **Družbe dashboard**: imena in točke `text-lg md:text-xl`, sekcijski naslovi `text-xl md:text-2xl`.
- **Admin panel**: **ostane nespremenjen** — namenjen je uredniku, ne končnim uporabnikom.
- **Skalirano razporejanje**: povsod uporabljam `grid-cols-[minmax(0,1fr)_auto]` + `min-w-0` / `shrink-0` / `truncate` (kot v `responsive-layout-patterns`), da se glave in vrstice s podaljšanim besedilom pri večjih pisavah ne prelomijo.
- Kontrast in fokus: v `src/styles.css` `:focus-visible { outline: 3px solid var(--color-primary); outline-offset: 3px }` (bolj vidno starejšim uporabnikom).

## Datoteke

- `src/lib/druzbe.functions.ts` — `profiles!inner` → `profiles`; agregat totalTime + per-game breakdown.
- `src/routes/_authenticated/druzbe.$id.tsx` — "Skupno" + "Po igrah" prikaz; odstrani opombo; večje tipografije.
- `src/routes/prijava.tsx` — Google/E-pošta preklop, OTP dvokoračni obrazec; večje inputi in gumbi.
- `src/components/SplashScreen.tsx` — nova komponenta.
- `src/routes/__root.tsx` — 2 s splash mount.
- `src/routes/index.tsx` — kompaktna glava, dinamični blok, zaključni blok, responzivne velikosti.
- `src/components/GameCard.tsx` — CTA po stanju, večje pisave in ikone od `md:`.
- `src/components/GameShell.tsx` — večji header od `md:`, širši kontejner.
- `src/components/ui/GameButton.tsx` — večje višine in besedilo od `md:`.
- `src/components/ResultModal.tsx`, `src/components/GameExplainer.tsx` — responzivna tipografija.
- `src/games/*.tsx` — večje celice/kartice/besedila od `md:`.
- `src/styles.css` — root font-size media queries, `:focus-visible`.
- `supabase--configure_auth` — email OTP omogočen.
