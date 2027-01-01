import { Link } from "@tanstack/react-router";
import { BrandBars } from "@/components/BrandBars";
import { useAccess } from "@/lib/billing/use-access";

/** Diskreten uredniški footer prisoten na naslovnici in v igrah. */
export function EditorialFooter() {
  const { enabled } = useAccess();
  const links: Array<[string, string]> = [
    ["/o-nas", "O Top5ob5"],
    ["/kako-igrati", "Kako igrati"],
    ["/kontakt", "Pišite nam"],
    ["/zasebnost", "Zasebnost"],
    ["/pogoji", "Pogoji"],
    ...(enabled
      ? ([
          ["/cenik", "Cenik"],
          ["/narocnina", "Moja naročnina"],
          ["/vracila", "Vračila in odstop"],
        ] as Array<[string, string]>)
      : []),
  ];
  return (
    <footer className="mx-auto mt-12 max-w-[1180px] px-6 pb-10 pt-7 md:px-10 xl:mt-16 xl:px-0">
      <div className="mb-5 flex items-center justify-center gap-3">
        <span aria-hidden className="h-px flex-1 bg-border" />
        <BrandBars variant="static" size="sm" className="opacity-45" />
        <span aria-hidden className="h-px flex-1 bg-border" />
      </div>
      <nav className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2.5 text-xs text-muted-foreground">
        {links.map(([to, label]) => (
          <Link key={to} to={to} className="hover:text-foreground">
            {label}
          </Link>
        ))}
      </nav>
    </footer>
  );
}
