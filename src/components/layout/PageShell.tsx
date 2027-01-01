import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";

/** Skupne širine vsebine — vse strani uporabljajo eno od teh treh. */
const WIDTHS = {
  narrow: "max-w-md sm:max-w-xl",
  prose: "max-w-md sm:max-w-2xl",
  wide: "max-w-md sm:max-w-2xl md:max-w-3xl",
} as const;

export type PageWidth = keyof typeof WIDTHS;

/**
 * Enotna postavitev vseh statičnih in računskih strani:
 * <main> z ozadjem + centriran stolpec z enakimi robovi.
 */
export function PageShell({
  width = "prose",
  className = "",
  children,
}: {
  width?: PageWidth;
  className?: string;
  children: ReactNode;
}) {
  return (
    <main className="min-h-screen bg-background">
      <div
        className={`mx-auto ${WIDTHS[width]} px-5 md:px-8 pt-6 pb-[max(4rem,env(safe-area-inset-bottom))] ${className}`}
      >
        {children}
      </div>
    </main>
  );
}

/** Vrstica nad naslovom: povratna povezava in po želji dejanje na desni. */
export function PageNav({
  to = "/",
  label = "← Domov",
  right,
}: {
  to?: string;
  label?: string;
  right?: ReactNode;
}) {
  return (
    <div className="flex items-center justify-between eyebrow text-muted-foreground">
      <Link to={to} className="hover:text-foreground">
        {label}
      </Link>
      {right ?? <span />}
    </div>
  );
}

/** Uredniška glava strani — ena sama različica za vse strani. */
export function PageHeader({
  eyebrow,
  title,
  subtitle,
  center = false,
  className = "mt-6",
  children,
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  center?: boolean;
  /** Zgornji odmik; strani brez povratne vrstice ga ne potrebujejo. */
  className?: string;
  children?: ReactNode;
}) {
  return (
    <header
      className={`border-t border-b border-foreground py-6 ${center ? "text-center" : ""} ${className}`}
    >
      {eyebrow && <div className="eyebrow text-muted-foreground">{eyebrow}</div>}
      {children}
      <h1 className="mt-1 font-serif text-4xl md:text-5xl font-black tracking-tight leading-[0.95]">
        {title}
      </h1>
      {subtitle && (
        <p className="mt-3 text-sm md:text-base text-muted-foreground leading-snug">{subtitle}</p>
      )}
    </header>
  );
}

/** Besedilni blok z uredniško tipografijo. */
export function Prose({ children }: { children: ReactNode }) {
  return <div className="mt-6 font-serif text-lg leading-relaxed space-y-4">{children}</div>;
}
