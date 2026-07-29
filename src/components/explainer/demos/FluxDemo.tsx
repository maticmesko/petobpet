import { useState } from "react";
import { toggle, isSolved, type FluxBoard } from "@/lib/flux-solver";

const START: FluxBoard = [
  [true, false, true],
  [false, false, false],
  [true, false, true],
];

/** Preklop: en sam dotik v sredino prižge vse. Pokažemo, katera polja se preklopijo. */
export function FluxDemo({ color, onSolved }: { color: string; onSolved: () => void }) {
  const [board, setBoard] = useState<FluxBoard>(START);
  const [done, setDone] = useState(false);

  function press(r: number, c: number) {
    if (done) return;
    const next = toggle(board, r, c);
    setBoard(next);
    if (isSolved(next)) {
      setDone(true);
      onSolved();
    }
  }

  return (
    <div className="space-y-3">
      <div className="mx-auto grid max-w-[220px] grid-cols-3 gap-2">
        {board.flatMap((row, r) =>
          row.map((on, c) => {
            const isTarget = !done && r === 1 && c === 1;
            return (
              <button
                key={`${r},${c}`}
                onClick={() => press(r, c)}
                aria-label={`Polje ${r + 1},${c + 1}`}
                className="aspect-square transition-colors"
                style={{
                  backgroundColor: on ? color : "var(--muted)",
                  borderRadius: "var(--r-cell)",
                  outline: isTarget ? `2px dashed ${color}` : undefined,
                  outlineOffset: isTarget ? "3px" : undefined,
                }}
              />
            );
          }),
        )}
      </div>
      <p className="text-center text-xs text-muted-foreground">
        {done ? "Vsa polja svetijo." : "Dotakni se označenega polja."}
      </p>
    </div>
  );
}
