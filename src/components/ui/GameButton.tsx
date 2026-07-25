import type { ButtonHTMLAttributes, ReactNode } from "react";

type Variant = "primary" | "secondary" | "text";

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  color?: string; // css var like var(--povezave)
  icon?: ReactNode;
  children: ReactNode;
  fullWidth?: boolean;
  size?: "md" | "sm";
}

/**
 * Enotni gumb za vso aplikacijo.
 * primary — polna barva igre ali črna, bela pisava
 * secondary — bela podlaga, črn 1.5px rob
 * text — brez ozadja, puščica desno
 * Disabled je vedno berljiv: bg-muted + text-foreground/60.
 */
export function GameButton({
  variant = "primary",
  color,
  icon,
  children,
  fullWidth,
  size = "md",
  className = "",
  disabled,
  ...rest
}: Props) {
  const height =
    size === "sm"
      ? "h-12 md:h-14"
      : "h-14 md:h-16 lg:h-[68px]";
  const base = `inline-flex items-center justify-center gap-2 ${height} px-5 md:px-6 text-[17px] md:text-lg lg:text-xl font-bold tracking-tight transition-colors select-none disabled:cursor-not-allowed`;
  const width = fullWidth ? " w-full" : "";
  const radius = variant === "text" ? "" : "rounded-2xl";
  let style: React.CSSProperties = {};
  let variantCls = "";
  if (disabled) {
    if (variant === "text") {
      variantCls = "text-foreground/40";
    } else if (variant === "secondary") {
      variantCls = "bg-card text-foreground/50 border-[1.5px] border-foreground/30";
    } else {
      variantCls = "bg-muted text-foreground/50 border-[1.5px] border-transparent";
    }
  } else if (variant === "primary") {
    variantCls = "text-white active:opacity-90";
    style = { backgroundColor: color ?? "var(--foreground)" };
  } else if (variant === "secondary") {
    variantCls = "bg-card text-foreground border-[1.5px] border-foreground active:bg-muted";
  } else {
    variantCls = "bg-transparent text-foreground active:opacity-70";
  }
  return (
    <button
      className={`${base} ${radius} ${variantCls}${width} ${className}`}
      style={style}
      disabled={disabled}
      {...rest}
    >
      {icon && <span className="shrink-0 -ml-0.5" aria-hidden>{icon}</span>}
      <span>{children}</span>
      {variant === "text" && <span aria-hidden>→</span>}
    </button>
  );
}
