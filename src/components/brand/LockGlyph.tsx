/** Ena sama ključavnica za vsebino za naročnike. Siva, narisana v CSS, brez emojija. */
export function LockGlyph({
  label = "Za naročnike",
  className = "",
}: {
  label?: string | null;
  className?: string;
}) {
  return (
    <span
      role={label ? "img" : undefined}
      aria-label={label ?? undefined}
      aria-hidden={label ? undefined : true}
      className={`inline-flex w-4 shrink-0 flex-col items-center ${className}`}
    >
      <span className="h-[6px] w-[8px] rounded-t-[6px] border-2 border-b-0 border-muted-foreground" />
      <span className="h-[10px] w-[14px] rounded-[3px] bg-muted-foreground" />
    </span>
  );
}
