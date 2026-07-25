## Štirje popravki na naslovnici

### 1. Enako dolge barvne črtice pri karticah iger
`src/components/GameCard.tsx` — zamenjaj `self-stretch` s fiksno višino `h-16 md:h-20` in `self-center`. Črtica bo enako dolga ne glede na višino kartice.

### 2. Odstranitev peterčka pod glavnim logotipom
`src/routes/index.tsx` — v mastheadu odstrani blok:
```
<div className="mt-2 flex justify-center">
  <BrandBars variant="static" size="md" />
</div>
```

### 3. Splash: pet barvnih črtic namesto sliding črte
`src/components/SplashScreen.tsx` — odstrani `<BrandBars variant="static" size="lg" />` in spodnji sliding progress `<div>`. Nadomesti s peterčkom petih `<span>` črtic (28×4 px, gap 10 px), vsak v svoji barvi (`var(--{gameKey})` iz `DAILY_GAME_KEYS`), z animacijo `splash-pulse` (opacity 0.25 ↔ 1) in staggered `animation-delay` po 120 ms. Odstrani stari `splash-slide` keyframe.

### 4. Odstranitev "Igra ŠT. N" napisa
`src/components/GameCard.tsx` — v eyebrow vrstici odstrani "Igra ŠT. {index}". Prikaži eyebrow samo kadar je stanje `done` (»Rešeno«) ali `inProg` (»V teku«); sicer ničesar. `index` in `hideMeta` prop-a ostaneta v tipu za združljivost s klicalcem.

### Tehnično
- Sprememba je izključno v `GameCard.tsx`, `SplashScreen.tsx` in mastheadu `routes/index.tsx`.
- Brez sprememb na drugih ekranih ali v igralni logiki.
