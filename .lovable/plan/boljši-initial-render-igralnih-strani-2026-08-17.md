# Boljši initial render igralnih strani

Danes vsak `/igra/$game` (in `/krizanka/$variant`) v prvem renderju vrne le naslov "Top5 ob 5" in besedilo "Nalagam…". Vsa vsebina pride šele po tem, ko se naloži JS in odgovori dnevni paket podatkov.

## Kaj bomo naredili

Vsaka igralna stran bo že v prvem (strežniškem) renderju vsebovala statični okvir, ki ga poznamo brez podatkov:

- ime igre (H1) in njeno barvo/ikono,
- kratek opis igre (`shortHow` iz konfiguracije iger),
- blagovno skladen "skeleton" igralne površine (nevtralni sivi bloki v obliki, ki jo ima ta igra),
- povezavo "← Domov" in vrstico s časom/namigom kot v pravi igri.

Ko podatki pridejo, se skeleton zamenja z dejansko igro na istem mestu — brez preskoka postavitve.

Dodatno:
- Če JS ne deluje ali uganka še ni na voljo, stran še vedno pokaže ime igre, opis in jasno sporočilo ("Današnja uganka še ni na voljo — vrni se ob 5.00"), namesto praznega zaslona.
- Enako obravnavo dobijo tudi križanke (Mini, Midi, Vikend skandinavka).

## Tehnične podrobnosti

1. Nova komponenta `src/components/GameShellStatic.tsx`:
   - Sprejme `GameMeta` (in po želji `state: "loading" | "unavailable"`).
   - Ponovno uporabi obstoječo vizualno strukturo iz `GameShell.tsx` (utility bar, glava z ikono in `BrandBars`), a brez interaktivnih delov (timer, namig, tracker).
   - Pod glavo izpiše `game.shortHow` in `<GameSkeleton game={game.key} />`.
2. Nova komponenta `src/components/GameSkeleton.tsx`:
   - Po igri prilagojene oblike: 4x4 mreža (Povezave), 5 vrstic (Časovnica), kvadratna mreža (Vijuga, Planinka, Preklop), predvajalnik + 4 možnosti (Odmev), mreža + namigi (križanke).
   - Uporabi obstoječe tokene (`bg-muted`, obrobe) in `animate-pulse`; brez trdo kodiranih barv.
3. `src/routes/igra.$game.tsx`:
   - Nadomesti trenutni `Nalagam…` blok z `<GameShellStatic game={game} state={bundle.isLoading ? "loading" : "unavailable"} />`.
   - `getGame(params.game)` je statičen, zato je ta shell na voljo že ob SSR.
4. `src/routes/krizanka.$variant.tsx`: enak vzorec za nalagalno stanje.
5. `head()` ostane nespremenjen (naslovi/opisi so že po igri).

Brez sprememb v podatkovni logiki, točkovanju ali analitiki.
