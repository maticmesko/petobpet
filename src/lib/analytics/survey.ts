/**
 * Anketa po uspešno rešeni uganki.
 *
 * Pravila:
 * - Vsak igralec dobi na dan anketo za NAJVEČ eno igro.
 * - Igro sistem naključno določi vnaprej (ena od petih dnevnih), zato se med
 *   vsemi igralci isti dan testirajo vse igre.
 * - Vrstni red vprašanj je naključen 50/50 (težavnost prva ali všečnost prva),
 *   da vrstni red ne vpliva na odgovore.
 * - Anketa ni modalno okno in ne blokira nadaljevanja.
 */
import { DAILY_GAME_ORDER } from "@/lib/game-config";
import { environment, isInternalTraffic, sessionSnapshot, track } from "./client";

const STORAGE_KEY = "t5:survey:v1";
const ENDPOINT = "/api/public/anketa";
const PLAYER_KEY = "top5-player";

export type Difficulty = "too_easy" | "just_right" | "too_hard";
export type Enjoyment = "love" | "dislike";
export type Reason = "unclear" | "not_fun" | "too_easy" | "too_hard" | "technical" | "other";

interface SurveyState {
  date: string;
  gameKey: string;
  enjoymentFirst: boolean;
  difficulty?: Difficulty;
  enjoyment?: Enjoyment;
  reason?: Reason;
  done?: boolean;
}

function read(): SurveyState | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SurveyState;
    return parsed?.date && parsed?.gameKey ? parsed : null;
  } catch {
    return null;
  }
}

function write(state: SurveyState) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* ignore */
  }
}

/** Dnevna dodelitev: ena naključna igra in naključni vrstni red vprašanj. */
export function surveyState(date: string): SurveyState | null {
  if (typeof window === "undefined") return null;
  const existing = read();
  if (existing && existing.date === date) return existing;
  const games = DAILY_GAME_ORDER as readonly string[];
  const state: SurveyState = {
    date,
    gameKey: games[Math.floor(Math.random() * games.length)] ?? games[0]!,
    enjoymentFirst: Math.random() < 0.5,
  };
  write(state);
  return state;
}

/** Ali za to igro danes pokažemo anketo. */
export function surveyPlan(gameKey: string, date: string): { enjoymentFirst: boolean } | null {
  const state = surveyState(date);
  if (!state) return null;
  if (state.gameKey !== gameKey) return null;
  if (state.done) return null;
  return { enjoymentFirst: state.enjoymentFirst };
}

export interface SurveyContext {
  gameKey: string;
  editionDate: string;
  puzzleId?: string | null;
  puzzleNumber?: number | null;
}

/** Takojšnje shranjevanje delnega odgovora (brez gumba »Pošlji«). */
export async function saveSurveyAnswer(
  ctx: SurveyContext,
  answer: { difficulty?: Difficulty; enjoyment?: Enjoyment; reason?: Reason; done?: boolean },
) {
  if (typeof window === "undefined") return;
  const state = read();
  if (state && state.date === ctx.editionDate) {
    write({ ...state, ...answer });
  }

  let anonymousId: string | null = null;
  try {
    const raw = window.localStorage.getItem(PLAYER_KEY);
    if (raw) anonymousId = (JSON.parse(raw) as { id?: string }).id ?? null;
  } catch {
    /* ignore */
  }

  track(
    "feedback_submitted",
    { ...answer },
    {
      gameKey: ctx.gameKey,
      puzzleId: ctx.puzzleId ?? null,
      puzzleNumber: ctx.puzzleNumber ?? null,
      editionDate: ctx.editionDate,
    },
  );

  const body = JSON.stringify({
    sessionId: sessionSnapshot()?.sessionId ?? null,
    anonymousId,
    gameKey: ctx.gameKey,
    editionDate: ctx.editionDate,
    puzzleId: ctx.puzzleId ?? null,
    difficulty: answer.difficulty ?? null,
    enjoyment: answer.enjoyment ?? null,
    reason: answer.reason ?? null,
    environment: environment(),
    isInternal: isInternalTraffic(),
  });

  try {
    await fetch(ENDPOINT, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body,
      keepalive: true,
    });
  } catch {
    /* tiho — anketa ne sme motiti igre */
  }
}
