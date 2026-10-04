import { useTheme } from "@/lib/theme";

export function ThemeToggle({ className = "" }: { className?: string }) {
  const { isDark, toggle } = useTheme();
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={isDark ? "Preklopi na svetli videz" : "Preklopi na temni videz"}
      title={isDark ? "Svetli videz" : "Temni videz"}
      className={`grid size-8 shrink-0 place-items-center text-muted-foreground hover:text-foreground transition-colors ${className}`}
    >
      <span
        aria-hidden
        className="block size-4 rounded-full border-[1.5px] border-current"
        style={{ background: "linear-gradient(90deg, currentColor 50%, transparent 50%)" }}
      />
    </button>
  );
}
