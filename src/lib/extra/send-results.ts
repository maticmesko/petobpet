import { getOrCreatePlayer } from "@/lib/player";
import { markSent, unsentLocalResults, type ExtraResult } from "./results";
import { recordExtraResults } from "./results.functions";
// Pošiljanje rezultatov dodatnih iger. Napaka ne moti igranja; poskus se ponovi ob ogledu statistike.

const isUuid = (s: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
export async function sendExtraResults(items: ExtraResult[]): Promise<void> {
  const playerId = getOrCreatePlayer().id;
  if (!items.length || !isUuid(playerId)) return;
  try {
    await recordExtraResults({ data: { playerId, items } });
    markSent(items);
  } catch {
    /* poskusimo pozneje */
  }
}
export const syncLocalResults = () => sendExtraResults(unsentLocalResults());
