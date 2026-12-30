import type { ReactNode } from "react";

export function SectionHeader({
  title,
  aside,
  className = "",
}: {
  title: ReactNode;
  aside?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`flex min-w-0 items-baseline justify-between gap-4 border-b border-foreground pb-2.5 ${className}`}
    >
      <h2 className="min-w-0 font-serif text-[22px] font-black leading-none">{title}</h2>
      {aside && <div className="shrink-0 text-[12px] text-muted-foreground">{aside}</div>}
    </div>
  );
}
