import { QWERTZ_ROWS } from "@/lib/crossword/engine";

export function CrosswordKeyboard({
  onLetter,
  onDelete,
  disabled,
}: {
  onLetter: (ch: string) => void;
  onDelete: () => void;
  disabled?: boolean;
}) {
  return (
    <div className="rule-top bg-background px-1 pt-2 pb-safe select-none">
      <div className="mx-auto w-full max-w-md sm:max-w-lg">
      {QWERTZ_ROWS.map((row, ri) => (
        <div key={ri} className="mb-1.5 flex justify-center gap-1">
          {row.map((ch) => (
            <button
              key={ch}
              type="button"
              disabled={disabled}
              onClick={() => onLetter(ch)}
              className="h-11 flex-1 max-w-[3rem] border-[1.5px] border-foreground bg-card font-sans font-extrabold text-lg leading-none active:bg-muted disabled:opacity-40"
            >
              {ch}
            </button>
          ))}
          {ri === 2 && (
            <button
              type="button"
              disabled={disabled}
              onClick={onDelete}
              className="h-11 flex-[2.6] max-w-[9rem] border-[1.5px] border-foreground bg-muted eyebrow normal-case tracking-normal text-muted-foreground active:opacity-70 disabled:opacity-40"
            >
              ⌫ Zbriši
            </button>
          )}
        </div>
      ))}
      </div>
    </div>
  );
}
