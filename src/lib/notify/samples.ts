/** Primeri vseh vrst opomnikov (admin predogled v nabiralniku in lokalni posnetki). */
import { EXTRA_GAMES, RELEASE_DATES, RELEASE_TEASERS, type ExtraKey } from "@/lib/extra/games";
import { notifyCopy } from "./copy";
import { REMINDER_VARIANTS, type ReminderEmailInput } from "./email";
import type { NewsInfo, NotifyKind } from "./schedule";

const SAMPLE_PLAYER = "00000000-0000-4000-8000-000000000005";

export function reminderSamples(
  day: string,
): Array<Omit<ReminderEmailInput, "unsubscribeUrl" | "assetBase"> & { label: string }> {
  const [releaseKey] = (Object.keys(RELEASE_DATES) as ExtraKey[]).slice(1, 2);
  const g = EXTRA_GAMES[releaseKey ?? "stopnice"];
  const release: NewsInfo = {
    type: "release",
    gameKey: g.key,
    gameName: g.name,
    teaser: RELEASE_TEASERS[g.key] ?? "",
    route: g.route,
  };
  type Case = {
    kind: NotifyKind;
    streak: number;
    daysAway: number;
    news: NewsInfo | null;
    game?: boolean;
    variant?: number;
    label: string;
  };
  const cases: Case[] = [
    ...Array.from({ length: REMINDER_VARIANTS.daily }, (_, v) => ({
      kind: "daily" as const,
      streak: 0,
      daysAway: 1,
      news: null,
      game: v % 2 === 0,
      variant: v,
      label: `Dnevni ${v + 1}`,
    })),
    ...Array.from({ length: REMINDER_VARIANTS.streak }, (_, v) => ({
      kind: "streak" as const,
      streak: [14, 6, 23, 9, 27][v] ?? 14,
      daysAway: 1,
      news: null,
      variant: v,
      label: `Niz ${v + 1}`,
    })),
    { kind: "news", streak: 0, daysAway: 1, news: release, label: "Nova igra" },
    { kind: "news", streak: 0, daysAway: 1, news: { type: "skandi" }, label: "Vikend skandinavka" },
    { kind: "winback", streak: 0, daysAway: 7, news: null, label: "Po premoru" },
    { kind: "winback", streak: 0, daysAway: 21, news: null, label: "Zadnji opomnik" },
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
    } else if (c.kind === "daily" || c.kind === "streak") {
      // Različna besedila med primeri.
      for (let i = 0; i < 60; i++) {
        const alt = notifyCopy({
          kind: c.kind,
          playerId: `${SAMPLE_PLAYER}v${c.variant}${i}`,
          day,
          streak: c.streak,
          daysAway: 1,
          news: null,
        });
        if (c.kind === "streak" || alt.url === "/") {
          copy = alt;
          break;
        }
      }
    }
    return {
      kind: c.kind,
      copy,
      day,
      streak: c.streak,
      daysAway: c.daysAway,
      news: c.news,
      variant: c.variant,
      label: c.label,
    };
  });
}
