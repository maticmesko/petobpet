/**
 * Neobvezna anketa po uspešno rešeni uganki.
 * Ni modalno okno, ne blokira nadaljevanja, vsak odgovor se shrani takoj.
 */
import { useEffect, useMemo, useState } from "react";
import type { GameMeta } from "@/lib/game-config";
import {
  saveSurveyAnswer,
  surveyPlan,
  type Difficulty,
  type Enjoyment,
  type Reason,
} from "@/lib/analytics/survey";

const DIFFICULTY: Array<{ value: Difficulty; label: string }> = [
  { value: "too_easy", label: "Prelahka" },
  { value: "just_right", label: "Ravno prav" },
  { value: "too_hard", label: "Pretežka" },
];

const REASONS: Array<{ value: Reason; label: string }> = [
  { value: "unclear", label: "Nejasna ali nelogična" },
  { value: "not_fun", label: "Ni bila zabavna" },
  { value: "too_easy", label: "Prelahka" },
  { value: "too_hard", label: "Pretežka" },
  { value: "technical", label: "Tehnična težava" },
  { value: "other", label: "Drugo" },
];

type Step = "first" | "second" | "reason" | "done";

export function PuzzleSurvey({
  game,
  date,
  puzzleId,
  puzzleNumber,
  onFinished,
}: {
  game: GameMeta;
  date: string;
  puzzleId?: string | null;
  puzzleNumber?: number | null;
  /** Sporoči, da anketa ne potrebuje več pozornosti (odgovorjena ali skrita). */
  onFinished?: () => void;
}) {
  const plan = useMemo(() => surveyPlan(game.key, date), [game.key, date]);
  const [step, setStep] = useState<Step>("first");

  useEffect(() => {
    if (!plan) onFinished?.();
  }, [plan, onFinished]);

  useEffect(() => {
    if (step === "done") {
      const t = setTimeout(() => onFinished?.(), 900);
      return () => clearTimeout(t);
    }
  }, [step, onFinished]);

  if (!plan) return null;

  const ctx = { gameKey: game.key, editionDate: date, puzzleId, puzzleNumber };

  function answerDifficulty(value: Difficulty, isFirst: boolean) {
    void saveSurveyAnswer(ctx, { difficulty: value, done: !isFirst });
    setStep(isFirst ? "second" : "done");
  }

  function answerEnjoyment(value: Enjoyment, isFirst: boolean) {
    void saveSurveyAnswer(ctx, { enjoyment: value, done: !isFirst && value === "love" });
    if (value === "dislike") setStep("reason");
    else setStep(isFirst ? "second" : "done");
  }

  function answerReason(value: Reason) {
    void saveSurveyAnswer(ctx, { reason: value, done: true });
    setStep("done");
  }


  const difficultyBlock = (isFirst: boolean) => (
    <>
      <div className="font-serif text-base font-bold leading-snug">
        Kakšna se ti je zdela današnja {game.name}?
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {DIFFICULTY.map((o) => (
          <button
            key={o.value}
            onClick={() => answerDifficulty(o.value, isFirst)}
            className="border-[1.5px] border-foreground px-3 py-1.5 eyebrow"
          >
            {o.label}
          </button>
        ))}
      </div>
    </>
  );

  const enjoymentBlock = (isFirst: boolean) => (
    <>
      <div className="font-serif text-base font-bold leading-snug">
        Ti je bila današnja igra {game.name} všeč?
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          onClick={() => answerEnjoyment("love", isFirst)}
          className="border-[1.5px] border-foreground px-3 py-1.5 eyebrow"
        >
          👍 Da
        </button>
        <button
          onClick={() => answerEnjoyment("dislike", isFirst)}
          className="border-[1.5px] border-foreground px-3 py-1.5 eyebrow"
        >
          👎 Ne
        </button>
      </div>
    </>
  );

  const enjoymentFirst = plan.enjoymentFirst;

  return (
    <div className="mt-6 border-t border-b border-foreground py-4">
      <div className="eyebrow text-muted-foreground normal-case">Neobvezno · anonimno</div>
      <div className="mt-2">
        {step === "first" &&
          (enjoymentFirst ? enjoymentBlock(true) : difficultyBlock(true))}
        {step === "second" &&
          (enjoymentFirst ? difficultyBlock(false) : enjoymentBlock(false))}
        {step === "reason" && (
          <>
            <div className="font-serif text-base font-bold leading-snug">Kaj ni bilo v redu?</div>
            <div className="mt-3 flex flex-wrap gap-2">
              {REASONS.map((o) => (
                <button
                  key={o.value}
                  onClick={() => answerReason(o.value)}
                  className="border-[1.5px] border-foreground px-3 py-1.5 eyebrow"
                >
                  {o.label}
                </button>
              ))}
            </div>
            <button
              onClick={() => setStep(enjoymentFirst ? "second" : "done")}
              className="mt-3 eyebrow text-muted-foreground hover:text-foreground"
            >
              Preskoči
            </button>
          </>
        )}
        {step === "done" && (
          <div className="font-serif text-base font-bold leading-snug">Hvala za oceno.</div>
        )}
      </div>
    </div>
  );
}
