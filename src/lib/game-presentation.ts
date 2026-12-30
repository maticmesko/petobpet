import { useQuery } from "@tanstack/react-query";
import { getShelvesConfig } from "@/lib/shelves.functions";
import { puzzleTitle } from "@/lib/shelves";

export function usePuzzleTitle(game: string, date: string | null, title?: string | null) {
  const config = useQuery({
    queryKey: ["shelves-config"],
    queryFn: () => getShelvesConfig(),
    staleTime: 60_000,
  });
  return date ? puzzleTitle(config.data, game, date, title || undefined) : title;
}
