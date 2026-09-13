import { Moon, Sun } from "lucide-react";
import { useTheme } from "@/lib/theme";

export function ThemeToggle({ className = "" }: { className?: string }) {
  const { isDark, toggle } = useTheme();
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={isDark ? "Preklopi na svetli videz" : "Preklopi na temni videz"}
      title={isDark ? "Svetli videz" : "Temni videz"}
      className={`grid size-8 shrink-0 place-items-center rounded-full text-muted-foreground hover:text-foreground transition-colors ${className}`}
    >
      {isDark ? <Sun className="h-4 w-4" aria-hidden /> : <Moon className="h-4 w-4" aria-hidden />}
    </button>
  );
}
