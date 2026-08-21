import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Enotne gradnike admin konzole uporabljajo vsi zavihki.
 * Namen: en videz, ena gostota, ena hierarhija naslovov.
 */

/** Bela plošča z obrobo — osnovni kontejner vsake vsebinske enote. */
export function Panel({
  title,
  description,
  actions,
  icon,
  className,
  bodyClassName,
  children,
}: {
  title?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  icon?: ReactNode;
  className?: string;
  bodyClassName?: string;
  children?: ReactNode;
}) {
  return (
    <section
      className={cn(
        "rounded-[var(--r-card)] border border-border bg-card shadow-[0_1px_2px_rgba(15,23,42,0.04)]",
        className,
      )}
    >
      {(title || actions) && (
        <header className="flex flex-wrap items-start justify-between gap-2 border-b border-border px-3 py-2.5">
          <div className="min-w-0">
            <h2 className="flex items-center gap-1.5 text-[0.8125rem] font-bold leading-tight">
              {icon}
              {title}
            </h2>
            {description && (
              <p className="mt-0.5 text-[0.6875rem] leading-snug text-muted-foreground">{description}</p>
            )}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-1.5">{actions}</div>}
        </header>
      )}
      <div className={cn("p-3", bodyClassName)}>{children}</div>
    </section>
  );
}

/** Naslov podsekcije znotraj plošče. */
export function SubHeading({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <h3 className="text-[0.6875rem] font-bold uppercase tracking-[0.08em] text-muted-foreground">
        {children}
      </h3>
      {right}
    </div>
  );
}

type BtnVariant = "primary" | "default" | "ghost" | "danger";
const BTN: Record<BtnVariant, string> = {
  primary: "bg-primary text-primary-foreground hover:opacity-90",
  default: "border border-border bg-card hover:bg-accent",
  ghost: "text-muted-foreground hover:bg-accent hover:text-foreground",
  danger: "border border-destructive/40 bg-destructive/10 text-destructive hover:bg-destructive/15",
};

/** Gumb — ena velikost, štiri različice. */
export function Btn({
  variant = "default",
  size = "md",
  className,
  type = "button",
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; size?: "sm" | "md" }) {
  return (
    <button
      type={type}
      className={cn(
        "inline-flex items-center justify-center gap-1.5 rounded-[var(--r-btn)] font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-40",
        size === "sm" ? "px-2 py-1 text-[0.6875rem]" : "px-3 py-1.5 text-xs",
        BTN[variant],
        className,
      )}
      {...rest}
    />
  );
}

/** Označeno polje obrazca z enotno oznako. */
export function Field({
  label,
  hint,
  className,
  children,
}: {
  label: ReactNode;
  hint?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <label className={cn("block", className)}>
      <span className="mb-1 block text-[0.625rem] font-bold uppercase tracking-[0.08em] text-muted-foreground">
        {label}
      </span>
      {children}
      {hint && <span className="mt-1 block text-[0.6875rem] text-muted-foreground">{hint}</span>}
    </label>
  );
}

/** Vodoravna orodna vrstica (filtri, dejanja). */
export function Toolbar({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-wrap items-end gap-2", className)}>{children}</div>
  );
}

export type Tone = "neutral" | "ok" | "warn" | "danger" | "info";
const TONE_BOX: Record<Tone, string> = {
  neutral: "border-border bg-muted/50 text-foreground",
  ok: "border-emerald-200 bg-emerald-50 text-emerald-900",
  warn: "border-amber-200 bg-amber-50 text-amber-900",
  danger: "border-red-300 bg-red-50 text-red-900",
  info: "border-sky-200 bg-sky-50 text-sky-900",
};

/** Opozorilo / obvestilo. */
export function Callout({
  tone = "info",
  title,
  children,
  className,
}: {
  tone?: Tone;
  title?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("rounded-[var(--r-card)] border p-2.5 text-xs leading-relaxed", TONE_BOX[tone], className)}>
      {title && <div className="mb-1 text-[0.6875rem] font-bold uppercase tracking-[0.08em]">{title}</div>}
      {children}
    </div>
  );
}

/** Številčna kartica za KPI mrežo. */
export function StatCard({
  label,
  value,
  sub,
  tone = "neutral",
}: {
  label: ReactNode;
  value: ReactNode;
  sub?: ReactNode;
  tone?: Tone;
}) {
  return (
    <div className={cn("rounded-[var(--r-card)] border px-3 py-2", TONE_BOX[tone])}>
      <div className="text-[0.625rem] font-bold uppercase tracking-[0.08em] opacity-70">{label}</div>
      <div className="mt-0.5 text-xl font-extrabold leading-none tabular-nums">{value}</div>
      {sub && <div className="mt-1 text-[0.6875rem] opacity-80">{sub}</div>}
    </div>
  );
}

/** Majhna značka / status. */
export function Badge({ tone = "neutral", children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-1.5 py-0.5 text-[0.625rem] font-bold uppercase tracking-[0.06em]",
        TONE_BOX[tone],
      )}
    >
      {children}
    </span>
  );
}

/** Segmentirana podnavigacija znotraj zavihka. */
export function SegmentedNav<T extends string>({
  value,
  onChange,
  options,
  className,
}: {
  value: T;
  onChange: (v: T) => void;
  options: Array<{ id: T; label: string; count?: number }>;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex gap-0.5 overflow-x-auto rounded-[var(--r-btn)] border border-border bg-card p-0.5",
        className,
      )}
    >
      {options.map((o) => (
        <button
          key={o.id}
          onClick={() => onChange(o.id)}
          className={cn(
            "whitespace-nowrap rounded-[calc(var(--r-btn)-2px)] px-2.5 py-1.5 text-xs font-bold transition-colors",
            value === o.id ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent",
          )}
        >
          {o.label}
          {o.count != null && <span className="ml-1 opacity-70 tabular-nums">{o.count}</span>}
        </button>
      ))}
    </div>
  );
}

/** Tabela z drsenjem in enotno obrobo. */
export function TableWrap({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("-mx-3 overflow-x-auto px-3", className)}>{children}</div>;
}

/** Prazno stanje. */
export function Empty({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-[var(--r-card)] border border-dashed border-border px-3 py-6 text-center text-xs text-muted-foreground">
      {children}
    </div>
  );
}
