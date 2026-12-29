/** Primeri vseh vrst opomnikov (admin predogled v nabiralniku in lokalni posnetki). */
import { EXTRA_GAMES, RELEASE_DATES, RELEASE_TEASERS, type ExtraKey } from "@/lib/extra/games";
import { notifyCopy } from "./copy";
import type { ReminderEmailInput } from "./email";
import type { NewsInfo, NotifyKind } from "./schedule";

const SAMPLE_PLAYER = "00000000-0000-4000-8000-000000000005";

export function reminderSamples(
  day: string,
): Omit<ReminderEmailInput, "unsubscribeUrl" | "assetBase">[] {
  const [releaseKey] = (Object.keys(RELEASE_DATES) as ExtraKey[]).slice(1, 2);
  const g = EXTRA_GAMES[releaseKey ?? "stopnice"];
  const release: NewsInfo = {
    type: "release",
    gameKey: g.key,
    gameName: g.name,
    teaser: RELEASE_TEASERS[g.key] ?? "",
    route: g.route,
  };
  const cases: Array<{
    kind: NotifyKind;
    streak: number;
    daysAway: number;
    news: NewsInfo | null;
    game?: boolean;
  }> = [
    { kind: "daily", streak: 0, daysAway: 1, news: null, game: true },
    { kind: "streak", streak: 14, daysAway: 1, news: null },
    { kind: "news", streak: 0, daysAway: 1, news: release },
    { kind: "news", streak: 0, daysAway: 1, news: { type: "skandi" } },
    { kind: "winback", streak: 0, daysAway: 7, news: null },
    { kind: "winback", streak: 0, daysAway: 21, news: null },
  ];
  return cases.map((c) => {
    let copy = notifyCopy({
      kind: c.kind,
      playerId: SAMPLE_PLAYER,
      day,
      streak: c.streak,
      daysAway: c.daysAway,
      news: c.news,
    });
    if (c.game) {
      // Pokaži različico, ki namigne na eno od iger.
      for (let i = 0; i < 60 && copy.url === "/"; i++) {
        copy = notifyCopy({
          kind: "daily",
          playerId: `${SAMPLE_PLAYER}${i}`,
          day,
          streak: 0,
          daysAway: 1,
          news: null,
        });
      }
    }
    return { kind: c.kind, copy, day, streak: c.streak, daysAway: c.daysAway, news: c.news };
  });
}
