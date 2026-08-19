import { Link } from "@tanstack/react-router";
import { BrandBars } from "@/components/BrandBars";

/** Diskreten uredniški footer prisoten na naslovnici in v igrah. */
export function EditorialFooter() {
  return (
    <footer className="mx-auto mt-14 max-w-md sm:max-w-2xl md:max-w-3xl lg:max-w-3xl px-5 md:px-8 pb-10 pt-7 border-t border-border">
      <div className="mb-5 flex items-center justify-center gap-3">
        <span aria-hidden className="h-px flex-1 bg-border" />
        <BrandBars variant="static" size="sm" className="opacity-45" />
        <span aria-hidden className="h-px flex-1 bg-border" />
      </div>
      <nav className="flex flex-wrap items-center justify-center gap-x-3 gap-y-2 text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
        <Link to="/o-nas" className="hover:text-foreground">O Top5ob5</Link>
        <span aria-hidden className="text-border">·</span>
        <Link to="/kako-igrati" className="hover:text-foreground">Kako igrati</Link>
        <span aria-hidden className="text-border">·</span>
        <Link to="/kontakt" className="hover:text-foreground">Pišite nam</Link>
        <span aria-hidden className="text-border">·</span>
        <Link to="/zasebnost" className="hover:text-foreground">Zasebnost</Link>
        <span aria-hidden className="text-border">·</span>
        <Link to="/pogoji" className="hover:text-foreground">Pogoji</Link>
      </nav>

    </footer>
  );
}

