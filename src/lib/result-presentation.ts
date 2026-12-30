import type { ResultInfo } from "@/components/ResultModal";
import type { GameKey } from "@/lib/game-config";

export interface ResultPresentation {
  title: string;
  subtitle: string;
  secondLabel: string;
  secondValue?: string;
  thirdLabel: string;
  thirdValue: string;
}

export function adaptResult(game: GameKey | string, result: ResultInfo): ResultPresentation {
  const title = result.solved ? "Rešeno." : "Tokrat ne.";
  if (game === "puscice")
    return {
      title: "Razpleteno.",
      subtitle:
        !result.mistakes && !result.hintsUsed
          ? "Brez napake in brez namiga. Vse puščice so na prostem."
          : `Vse puščice na prostem. Napak: ${result.mistakes}, namigov: ${result.hintsUsed}.`,
      secondLabel: "Čas",
      secondValue: (() => {
        const t = Math.round(result.totalMs / 1000);
        return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
      })(),
      thirdLabel: "Napake",
      thirdValue: String(result.mistakes),
    };
  if (game === "mozaik")
    return {
      title: "Počiščeno.",
      subtitle: result.metric?.body ?? "Vse plasti so odstranjene.",
      secondLabel: "Čas",
      thirdLabel: "Veriga",
      thirdValue: result.metric?.title ?? "—",
    };
  if (game === "nit")
    return {
      title,
      subtitle: result.metric?.body ?? "",
      secondLabel: "Čas",
      thirdLabel: "Odkrite besede",
      thirdValue: result.metric?.title ?? "—",
    };
  if (game === "lestvica")
    return {
      title: result.solved ? "Vseh pet." : "Tokrat ne.",
      subtitle: result.metric?.body ?? "",
      secondLabel: "Čas",
      thirdLabel: "Najdenih",
      thirdValue: result.metric?.title ?? "—",
    };
  if (game === "stopnice")
    return {
      title: result.solved ? "Lestev drži." : "Tokrat ne.",
      subtitle: result.metric?.body ?? "",
      secondLabel: "Čas",
      thirdLabel: "Namigi",
      thirdValue: String(result.hintsUsed),
    };
  if (game === "cvetober")
    return {
      title: result.headline ?? title,
      subtitle: result.metric?.body ?? "",
      secondLabel: "Čas",
      thirdLabel: "V cvetu",
      thirdValue: result.metric?.title ?? "—",
    };
  if (game === "sestavljanka")
    return {
      title: "Sestavljeno.",
      subtitle: result.metric?.body ?? "",
      secondLabel: "Čas",
      thirdLabel: "Kosi",
      thirdValue: result.metric?.title ?? "—",
    };
  if (game === "kraljice")
    return {
      title,
      subtitle: "Vseh šest kraljic na svojem mestu.",
      secondLabel: "Čas",
      thirdLabel: "Kraljice",
      thirdValue: "6/6",
    };
  if (["mini", "midi", "skandi"].includes(game))
    return {
      title,
      subtitle: result.solved ? "Vsa gesla najdena." : "Rešitev je razkrita.",
      secondLabel: "Čas",
      thirdLabel: "Namigi",
      thirdValue: String(result.hintsUsed),
    };
  if (game === "povezave")
    return {
      title,
      subtitle: result.solved ? "Vse skupine najdene." : "Rešitev je razkrita.",
      secondLabel: "Čas",
      thirdLabel: "Namigi",
      thirdValue: String(result.hintsUsed),
    };
  if (game === "casovnica")
    return {
      title,
      subtitle: result.solved ? "Vse ob svojem času." : "Pravilni vrstni red je razkrit.",
      secondLabel: "Čas",
      thirdLabel: "Preverjanja",
      thirdValue: String(result.mistakes + (result.solved ? 1 : 0)),
    };
  if (game === "vijuga")
    return {
      title,
      subtitle: result.solved ? "Vse besede najdene." : "Pot skozi mrežo je razkrita.",
      secondLabel: "Čas",
      thirdLabel: "Besede",
      thirdValue: result.metric?.title ?? "—",
    };
  if (game === "odmev") {
    const stages = ["0,1 s", "0,5 s", "1 s", "2 s", "5 s", "10 s"];
    const attempt = Math.min(stages.length, Math.max(1, result.mistakes + result.hintsUsed + 1));
    return {
      title,
      subtitle: result.solved ? "Odmev zadet." : "Skladba je razkrita.",
      secondLabel: "Odlomek",
      secondValue: stages[attempt - 1],
      thirdLabel: "Poskus",
      thirdValue: `${attempt}/${stages.length}`,
    };
  }
  if (game === "planinka")
    return {
      title,
      subtitle: result.solved ? "Na vrhu." : "Pot do vrha je razkrita.",
      secondLabel: "Čas",
      thirdLabel: "Napake",
      thirdValue: String(result.mistakes),
    };
  if (game === "sudoku")
    return {
      title: "Rešeno.",
      subtitle: result.hintsUsed
        ? `Mreža ${result.metric?.title ?? ""} je izpolnjena.`
        : `Mreža ${result.metric?.title ?? ""} brez namigov.`,
      secondLabel: "Čas",
      thirdLabel: "Namigi",
      thirdValue: String(result.hintsUsed),
    };
  return {
    title,
    subtitle: result.solved ? "Uganka je rešena." : "Rešitev je razkrita.",
    secondLabel: result.metric ? "Rezultat" : "Čas",
    secondValue: result.metric?.title,
    thirdLabel: "Namigi",
    thirdValue: String(result.hintsUsed),
  };
}
