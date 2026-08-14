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
    <div className="border-t border-border bg-background px-1 pt-2 pb-safe select-none">
      {QWERTZ_ROWS.map((row, ri) => (
        <div key={ri} className="mb-1.5 flex justify-center gap-1">
          {row.map((ch) => (
            <button
              key={ch}
              type="button"
              disabled={disabled}
              onClick={() => onLetter(ch)}
              className="h-11 flex-1 max-w-[3rem] rounded-[3px] border border-border bg-card font-serif text-lg leading-none active:bg-muted disabled:opacity-40"
            >
              {ch}
            </button>
          ))}
          {ri === 2 && (
            <button
              type="button"
              disabled={disabled}
              onClick={onDelete}
              className="h-11 flex-[2.6] max-w-[9rem] rounded-[3px] border border-border bg-muted font-sans text-[13px] text-muted-foreground active:opacity-70 disabled:opacity-40"
            >
              ⌫ Zbriši
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
