import type { ResultInfo } from "@/components/ResultModal";
import type { GameKey } from "@/lib/game-config";

export interface ResultPresentation {
  title: string;
  subtitle: string;
  thirdLabel: string;
  thirdValue: string;
  imprintCount: number;
}

export function adaptResult(game: GameKey | string, result: ResultInfo): ResultPresentation {
  const title = result.solved ? "Rešeno." : "Tokrat ne.";
  if (game === "povezave") return {
    title,
    subtitle: result.solved && result.mistakes === 0 ? "Brez ene same napake." : result.solved ? "Vse skupine najdene." : "Rešitev je razkrita.",
    thirdLabel: "Napake",
    thirdValue: String(result.mistakes),
    imprintCount: 16,
  };
  if (game === "casovnica") return { title, subtitle: result.solved ? "Vse ob svojem času." : "Pravilni vrstni red je razkrit.", thirdLabel: "Preverjanja", thirdValue: String(result.mistakes + 1), imprintCount: 5 };
  if (game === "vijuga") return { title, subtitle: result.solved ? "Vse besede najdene." : "Pot skozi mrežo je razkrita.", thirdLabel: "Besede", thirdValue: result.solved ? "3/3" : "—", imprintCount: 3 };
  if (game === "odmev") return { title, subtitle: result.solved ? "Odmev zadet." : "Skladba je razkrita.", thirdLabel: "Odlomek", thirdValue: result.metric?.title?.split(" · ")[0] ?? "—", imprintCount: 5 };
  if (game === "planinka") return { title, subtitle: result.solved ? "Na vrhu." : "Pot do vrha je razkrita.", thirdLabel: "Ponastavitve", thirdValue: String(result.mistakes), imprintCount: 5 };
  return { title, subtitle: result.solved ? "Uganka je rešena." : "Rešitev je razkrita.", thirdLabel: "Namigi", thirdValue: String(result.hintsUsed), imprintCount: 5 };
}