import type { ButtonHTMLAttributes, ReactNode } from "react";

type Variant = "primary" | "secondary" | "ghost";

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  color?: string; // css var like var(--povezave)
  icon?: ReactNode;
  children: ReactNode;
  fullWidth?: boolean;
}

/** Enotni gumb: 56px višine, radius 16px, bold 18px, ikona levo. */
export function GameButton({
  variant = "primary",
  color,
  icon,
  children,
  fullWidth,
  className = "",
  disabled,
  ...rest
}: Props) {
  const base =
    "inline-flex items-center justify-center gap-2 h-14 md:h-16 lg:h-[68px] px-5 md:px-6 rounded-2xl text-[17px] md:text-lg lg:text-xl font-bold tracking-tight transition-colors select-none disabled:cursor-not-allowed";
  const width = fullWidth ? " w-full" : "";
  let style: React.CSSProperties = {};
  let variantCls = "";
  if (disabled) {
    variantCls = "bg-muted text-muted-foreground";
  } else if (variant === "primary") {
    variantCls = "text-white active:opacity-90";
    style = { backgroundColor: color ?? "var(--foreground)" };
  } else if (variant === "secondary") {
    variantCls = "bg-card text-foreground border-[1.5px] border-foreground active:bg-muted";
  } else {
    variantCls = "bg-transparent text-foreground active:bg-muted";
  }
  return (
    <button
      className={`${base} ${variantCls}${width} ${className}`}
      style={style}
      disabled={disabled}
      {...rest}
    >
      {icon && <span className="shrink-0 -ml-0.5" aria-hidden>{icon}</span>}
      <span>{children}</span>
    </button>
  );
}
