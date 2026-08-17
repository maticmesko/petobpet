import { Delete } from "lucide-react";
import { QWERTZ_ROWS } from "@/lib/crossword/engine";

const KEY_CLASS =
  "h-11 border border-border bg-card font-sans font-bold text-lg leading-none active:bg-muted disabled:opacity-40 transition-colors";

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
    <div className="border-t border-border bg-background px-1.5 pt-2 pb-safe select-none">
      <div className="mx-auto w-full max-w-md sm:max-w-lg">
        {QWERTZ_ROWS.map((row, ri) => (
          <div key={ri} className="mb-[5px] flex justify-center gap-[3px]">
            {row.map((ch) => (
              <button
                key={ch}
                type="button"
                disabled={disabled}
                onClick={() => onLetter(ch)}
                className={`${KEY_CLASS} flex-1 max-w-[3rem]`}
                style={{ borderRadius: "var(--r-sm)" }}
              >
                {ch}
              </button>
            ))}
            {ri === 2 && (
              <button
                type="button"
                disabled={disabled}
                onClick={onDelete}
                aria-label="Zbriši"
                className={`${KEY_CLASS} flex-1 max-w-[3.6rem] flex flex-col items-center justify-center gap-0.5 text-muted-foreground`}
                style={{ borderRadius: "var(--r-sm)" }}
              >
                <Delete className="h-4 w-4" aria-hidden />
                <span className="text-[9px] font-bold uppercase tracking-wide leading-none">Zbriši</span>
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
