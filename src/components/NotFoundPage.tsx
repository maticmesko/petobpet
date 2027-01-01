import { Link } from "@tanstack/react-router";
import { PageHeader, PageNav, PageShell } from "@/components/layout/PageShell";
import { EditorialFooter } from "@/components/EditorialFooter";

/** Stran, ki je ni: ista glava in noga kot ostale strani, nikoli gola bela stran. */
export function NotFoundPage({
  eyebrow = "Napaka 404",
  title = "Te strani ni.",
  text = "Ta uganka je še na poti ali pa je bila premaknjena.",
}: {
  eyebrow?: string;
  title?: string;
  text?: string;
}) {
  return (
    <>
      <PageShell width="narrow">
        <PageNav />
        <PageHeader eyebrow={eyebrow} title={title} subtitle={text} />
        <div className="mt-8 flex flex-wrap gap-3">
          <Link
            to="/"
            className="inline-flex h-12 items-center justify-center rounded-[var(--r-btn)] bg-foreground px-6 text-[15px] font-bold text-background"
          >
            Na današnje uganke
          </Link>
          <Link
            to="/arhiv"
            className="inline-flex h-12 items-center justify-center rounded-[var(--r-btn)] border-[1.5px] border-foreground px-6 text-[15px] font-bold"
          >
            Arhiv
          </Link>
        </div>
      </PageShell>
      <EditorialFooter />
    </>
  );
}
