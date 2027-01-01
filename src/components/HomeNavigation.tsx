import { Link } from "@tanstack/react-router";
import { Archive, BarChart3, Grid2X2 } from "lucide-react";
import { BrandBars } from "@/components/BrandBars";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Button } from "@/components/ui/button";

export function HomeNavigation({
  streak,
  onHowTo,
  active = "today",
  hideBrand = false,
}: {
  streak?: React.ReactNode;
  onHowTo?: () => void;
  active?: "today" | "archive" | "stats";
  /** Na naslovnici je logotip že v glavi izdaje, zato ga v vrstici ne ponavljamo. */
  hideBrand?: boolean;
}) {
  return (
    <>
      <nav className="hidden h-16 grid-cols-[1fr_auto_1fr] items-center border-b border-border px-10 xl:grid">
        {hideBrand ? (
          <span aria-hidden />
        ) : (
          <Link to="/" className="flex min-w-0 items-center gap-3">
            <span className="font-serif text-2xl font-black leading-none">
              Top5<span className="font-normal italic">ob</span>5
            </span>
            <BrandBars variant="progress" size="nav" />
          </Link>
        )}
        <div className="flex h-full items-center gap-8 text-[15px]">
          <Link
            to="/"
            className={`relative flex h-full items-center ${active === "today" ? "font-bold after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-foreground" : "text-muted-foreground hover:text-foreground"}`}
          >
            Danes
          </Link>
          <Link
            to="/arhiv"
            className={`relative flex h-full items-center ${active === "archive" ? "font-bold after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-foreground" : "text-muted-foreground hover:text-foreground"}`}
          >
            Arhiv
          </Link>
          <Link
            to="/statistika"
            className={`relative flex h-full items-center ${active === "stats" ? "font-bold after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-foreground" : "text-muted-foreground hover:text-foreground"}`}
          >
            Statistika
          </Link>
        </div>
        <div className="flex items-center justify-end gap-4 eyebrow">
          {onHowTo && (
            <Button
              variant="ghost"
              onClick={onHowTo}
              className="h-auto p-0 eyebrow text-muted-foreground hover:bg-transparent hover:text-foreground"
            >
              Kako igrati
            </Button>
          )}
          {streak}
          <ThemeToggle />
          <Link
            to="/druzbe"
            className="rounded-[var(--r-btn)] border border-foreground px-3.5 py-2"
          >
            Družbe
          </Link>
        </div>
      </nav>

      <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-3 border-t border-border bg-background px-6 pt-2.5 pb-[calc(max(12px,env(safe-area-inset-bottom))+6px)] xl:hidden">
        <MobileItem to="/" label="Danes" active={active === "today"} icon={<Grid2X2 />} />
        <MobileItem to="/arhiv" label="Arhiv" active={active === "archive"} icon={<Archive />} />
        <MobileItem
          to="/statistika"
          label="Statistika"
          active={active === "stats"}
          icon={<BarChart3 />}
        />
      </nav>
    </>
  );
}

function MobileItem({
  to,
  label,
  icon,
  active = false,
}: {
  to: "/" | "/arhiv" | "/statistika";
  label: string;
  icon: React.ReactNode;
  active?: boolean;
}) {
  return (
    <Link
      to={to}
      className={`relative flex min-h-[48px] flex-col items-center justify-center gap-1 ${active ? "font-bold text-foreground" : "text-muted-foreground"}`}
    >
      {active && <span className="absolute -top-2.5 h-0.5 w-7 bg-foreground" />}
      <span className="[&_svg]:size-5" aria-hidden>
        {icon}
      </span>
      <span className="text-[11px]">{label}</span>
    </Link>
  );
}
