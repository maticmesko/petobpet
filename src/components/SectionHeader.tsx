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
    <div className={`flex min-w-0 items-baseline justify-between gap-4 border-b border-foreground pb-3 ${className}`}>
      <h2 className="min-w-0 font-serif text-[24px] font-black leading-none md:text-[28px]">{title}</h2>
      {aside && <div className="shrink-0 text-[14px] text-muted-foreground md:text-[15px]">{aside}</div>}
    </div>
  );
}