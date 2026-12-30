import { Link } from "@tanstack/react-router";
import { BrandBars } from "@/components/BrandBars";
import { useAccess } from "@/lib/billing/use-access";

/** Diskreten uredniški footer prisoten na naslovnici in v igrah. */
export function EditorialFooter() {
  const { enabled } = useAccess();
  return (
    <footer className="mx-auto mt-12 max-w-[1180px] border-t border-foreground px-6 pb-10 pt-7 md:px-10 xl:mt-16 xl:px-0">
      <div className="mb-5 flex items-center justify-center gap-3">
        <span aria-hidden className="h-px flex-1 bg-border" />
        <BrandBars variant="static" size="sm" className="opacity-45" />
        <span aria-hidden className="h-px flex-1 bg-border" />
      </div>
      <nav className="flex flex-wrap items-center justify-center gap-x-3 gap-y-2 text-xs text-muted-foreground">
        <Link to="/o-nas" className="hover:text-foreground">
          O Top5ob5
        </Link>
        <span aria-hidden className="text-border">
          ·
        </span>
        <Link to="/kako-igrati" className="hover:text-foreground">
          Kako igrati
        </Link>
        <span aria-hidden className="text-border">
          ·
        </span>
        <Link to="/kontakt" className="hover:text-foreground">
          Pišite nam
        </Link>
        <span aria-hidden className="text-border">
          ·
        </span>
        <Link to="/zasebnost" className="hover:text-foreground">
          Zasebnost
        </Link>
        <span aria-hidden className="text-border">
          ·
        </span>
        <Link to="/pogoji" className="hover:text-foreground">
          Pogoji
        </Link>
        {enabled && (
          <>
            <span aria-hidden className="text-border">
              ·
            </span>
            <Link to="/cenik" className="hover:text-foreground">
              Cenik
            </Link>
            <span aria-hidden className="text-border">
              ·
            </span>
            <Link to="/narocnina" className="hover:text-foreground">
              Moja naročnina
            </Link>
            <span aria-hidden className="text-border">
              ·
            </span>
            <Link to="/vracila" className="hover:text-foreground">
              Vračila in odstop
            </Link>
          </>
        )}
      </nav>
    </footer>
  );
}
