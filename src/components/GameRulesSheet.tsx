import { useEffect, useRef, type ReactNode } from "react";
import type { GameMeta } from "@/lib/game-config";
import { getGame } from "@/lib/game-config";
import { GameIcon } from "@/components/icons/GameIcon";
import { ACTION_BTN } from "@/components/HintButton";
import { Button } from "@/components/ui/button";

const RULES: Partial<Record<GameMeta["key"], [string, string, string]>> = {
  povezave: [
    "Izberi štiri besede s skupno temo in pritisni Potrdi.",
    "Pazi na vabe: ena beseda lahko na videz sodi v dve skupini.",
    "Poskušaš lahko neomejeno. Namig ti pomaga poiskati skupino.",
  ],
  casovnica: [
    "Razporedi pet dogodkov od najstarejšega do najnovejšega.",
    "Preveri vrstni red; pravilno postavljeni dogodki se zaklenejo.",
    "Namig razkrije letnico in smer za en napačno postavljen dogodek.",
  ],
  vijuga: [
    "Poveži sosednje črke v besedo; pot lahko zavija tudi diagonalno.",
    "Vsako polje uporabi enkrat, vse iskane besede pa porabijo celo mrežo.",
    "Spusti prst in potrdi besedo, ko je pot končana.",
  ],
  odmev: [
    "Poslušaj kratek odlomek in izberi pravilno skladbo.",
    "Če ne veš, preskoči na daljši odlomek.",
    "Krajši odlomek in hitrejši odgovor prineseta več točk.",
  ],
  planinka: [
    "Začni pri markaciji 1 in poveži sosednja polja z eno potjo.",
    "Markacije obišči po vrsti in stopi na vsako prosto polje.",
    "Na vrh stopi zadnji; potezo lahko razveljaviš ali ponastaviš.",
  ],
  flux: [
    "Z dotikom preklopiš izbrano polje in njegove sosede.",
    "Poišči zaporedje potez, ki prižge vsa polja.",
    "Poteze lahko razveljaviš ali ploščo začneš znova.",
  ],
};

export function GameRulesSheet({
  game,
  startLabel,
  onClose,
  onConfirm,
  icon,
  rules: customRules,
}: {
  game: Omit<GameMeta, "key"> & { key: string };
  startLabel: string;
  onClose: () => void;
  onConfirm: () => void;
  icon?: ReactNode;
  rules?: readonly string[];
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const knownGame = getGame(game.key);
  const rules = customRules ??
    (knownGame ? RULES[knownGame.key] : undefined) ?? [
      game.shortHow,
      game.tagline,
      "Reši uganko in preveri svoj rezultat.",
    ];

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panelRef.current?.focus();
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-dim md:items-center md:p-6"
      onMouseDown={onClose}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={`Pravila igre ${game.name}`}
        onMouseDown={(event) => event.stopPropagation()}
        className="w-full rounded-t-[14px] border-t border-border bg-background px-5 pb-[max(2.125rem,env(safe-area-inset-bottom))] pt-3 md:max-w-[500px] md:rounded-[18px] md:border"
      >
        <div className="mx-auto h-1 w-9 rounded-sm bg-border" aria-hidden />
        <header className="mt-4 grid grid-cols-[3px_40px_minmax(0,1fr)] items-center gap-3 border-b border-foreground pb-3">
          <span
            className="h-10 rounded-sm"
            style={{ backgroundColor: `var(--${game.color})` }}
            aria-hidden
          />
          {icon ??
            (knownGame && (
              <GameIcon game={knownGame.key} size={40} className="shrink-0 text-foreground" />
            ))}
          <div className="min-w-0">
            <p className="eyebrow text-muted-foreground">Kako igrati</p>
            <h2 className="truncate font-serif text-[28px] font-bold leading-none">{game.name}</h2>
          </div>
        </header>
        <ol className="my-4 space-y-3.5">
          {rules.map((rule, index) => (
            <li
              key={rule}
              className="grid grid-cols-[28px_minmax(0,1fr)] gap-2.5 text-[15px] leading-[1.45]"
            >
              <span
                className="font-serif text-[22px] font-black"
                style={{ color: `var(--${game.color})` }}
              >
                {index + 1}
              </span>
              <span>{rule}</span>
            </li>
          ))}
        </ol>
        <Button
          size="xl"
          className={`w-full ${game.key !== "odmev" ? ACTION_BTN : ""}`}
          onClick={onConfirm}
        >
          {startLabel}
        </Button>
      </div>
    </div>
  );
}
