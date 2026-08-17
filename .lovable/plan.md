# Centralni Retention Prompt Manager

Ena sama točka odločanja: "Kaj je danes naslednja najbolj primerna akcija za tega uporabnika?" Vrne največ eno akcijo, vse pogoje, cooldowne in beleženje pa hrani na enem mestu — namesto razpršenih `if streak == 3` po komponentah.

## Kaj bo sistem znal

Akcije (v tem prioritetnem vrstnem redu):

```text
SAVE_STREAK  >  INSTALL_PWA  >  ENABLE_REMINDER  >  INVITE_GROUP  >  NONE
```

Za vsako akcijo velja: pogoji upravičenosti (eligibility), globalni cooldown (največ en poziv na igralni dan), lasten cooldown po zavrnitvi, in trajna izključitev, ko je akcija izvedena (npr. app že nameščen, opomniki že vklopljeni, uporabnik že v družbi).

Beleži se: `shown_at`, `dismissed_at`, `completed_at`, `snooze_until`, števec prikazov — po akciji.

## Pravila po akciji (začetne vrednosti)

- SAVE_STREAK — niz ≥ 2 in danes še ni kvalificiran (niz je v nevarnosti). Cooldown po zavrnitvi: isti dan.
- INSTALL_PWA — ni standalone, ni namenščen, ≥ 3 aktivni dnevi. Po zavrnitvi 7 dni mir (obstoječe pravilo se ohrani).
- ENABLE_REMINDER — prijavljen uporabnik brez vklopljenih dnevnih opomnikov, ≥ 3 aktivni dnevi. Po zavrnitvi 14 dni.
- INVITE_GROUP — 5/5 rešeno danes in uporabnik še ni v nobeni družbi. Po zavrnitvi 10 dni.

Sistem nikoli ne prikaže poziva med igro, med 5/5 animacijo ali med "Slika dneva" overlayem — vedno šele po zaključku prikaza.

## Kako se to pokaže uporabniku

Ena sama enotna kartica na dnu zaslona (v obstoječem Top5ob5 slogu, kot zdaj InstallPrompt): naslov, kratko besedilo, primarni gumb akcije, sekundarni "Ne zdaj". Vsebina se prilagodi izbrani akciji; iOS namestitev ohrani obstoječa navodila Deli → Na začetni zaslon.

## Tehnična izvedba

- `src/lib/retention/actions.ts` — tipi `RetentionAction`, register pravil (prioriteta, eligibility, cooldown, kopija besedila).
- `src/lib/retention/state.ts` — persistenca v `localStorage` (`t5.retention.v1`): po akciji `shownAt`, `dismissedAt`, `completedAt`, `count`; plus globalni `lastPromptDay` (igralni dan po 5:00 Ljubljana, isti `gameDayKey` kot zdaj). Migracija obstoječih PWA ključev (`t5.pwa.*`), da že zavrnjeni/namenščeni uporabniki ne dobijo poziva znova.
- `src/lib/retention/manager.ts` — `pickNextAction(ctx)`: čista funkcija nad kontekstom (streak mirror, aktivni dnevi, standalone/iOS, signedIn, remindersEnabled, groupsCount, solvedDaily) → `RetentionAction | "NONE"`. Plus `markShown/markDismissed/markCompleted`.
- `src/lib/retention/useRetentionPrompt.ts` — hook, ki sestavi kontekst iz obstoječih virov (`readStreakMirror`, `install-state`, Supabase session, `listMyGroups`, `getAccountEmailPrefs`) in vrne aktivno akcijo + handlerje.
- `src/components/RetentionPrompt.tsx` — enotna kartica, mountana enkrat v `src/routes/__root.tsx` na mestu današnjega `<InstallPrompt />`.
- `InstallPrompt.tsx` se odstrani; njegova UI logika (beforeinstallprompt, iOS navodila) se preseli v INSTALL_PWA renderer znotraj nove kartice. Ostane preview način prek `?preview-install=` in doda se `?retention-preview=SAVE_STREAK|INSTALL_PWA|...` za admin/dev testiranje.
- Analitika: `retention_prompt_shown` / `_dismissed` / `_completed` z `action` in `reason` prek obstoječega `track()`, da je učinkovitost merljiva v admin Analitiki. Vsi dogodki gredo skozi manager, nikjer drugje.

Brez sprememb v bazi — stanje je per-naprava v `localStorage`, merjenje pa prek obstoječega analytics pipelinea.
