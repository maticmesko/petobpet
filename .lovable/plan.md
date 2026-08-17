# Popravek podvojenih logotipov iger

## Kaj se dogaja

Nove ikone so slike (`<img>`), ki imajo v `GameIcon` trdo zapisan `style={{ display: "block" }}`. Inline stil premaga Tailwind razreda `hidden` / `sm:hidden`, zato se na kartici igre prikažeta **obe** različici ikone (mobilna 40 px in namizna 52 px) hkrati. Ker mreža kartice pričakuje 4 stolpce, peti element vse zamakne — od tod podvojitev in razmetana postavitev.

## Popravek

1. `src/components/icons/GameIcon.tsx` — odstrani `display: "block"` iz inline stila (uporabi razred `block` znotraj privzetega `className`), da lahko `hidden` / `sm:hidden` spet delujeta. Velikost naj še naprej določata `width`/`height`.
2. `src/components/GameCard.tsx` — namesto dveh ikon renderiraj eno samo z odzivno velikostjo (40 px na mobilnem, 52 px od `sm` naprej, prek razredov), da ni več dvojnega elementa v mreži.
3. Preveri še ostala mesta (`GameShell`, `ResultModal`, `kako-igrati`, `druzbe`, `InteractiveGameExplainer`), da so ikone poravnane in pravilno velike po popravku.

## Preverjanje

Ogled domače strani in glave igre na mobilni in namizni širini — po ena ikona na kartico, poravnana postavitev.
