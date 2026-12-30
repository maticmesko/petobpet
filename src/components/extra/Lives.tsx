export function Lives({ left, total }: { left: number; total: number }) {
  return (
    <span
      className="flex items-center justify-center gap-2.5 text-[13px]"
      role="img"
      aria-label={`Preostali poskusi: ${left} od ${total}`}
    >
      <span aria-hidden>Preostali poskusi</span>
      <span aria-hidden className="flex gap-1.5">
        {Array.from({ length: total }, (_, i) => (
          <span
            key={i}
            className="size-2.5 rounded-full"
            style={{ background: i < left ? "var(--foreground)" : "var(--border)" }}
          />
        ))}
      </span>
    </span>
  );
}
