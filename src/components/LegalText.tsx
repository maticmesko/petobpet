import type { ReactNode } from "react";

/** Razdelki pravnih strani z enotnimi naslovi. */
export function LegalSection({
  title,
  id,
  children,
}: {
  title: string;
  id?: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className="mt-8 scroll-mt-6">
      <h2 className="font-serif text-[22px] font-black leading-[1.15]">{title}</h2>
      <div className="mt-2.5 space-y-3 text-[16px] leading-[1.55]">{children}</div>
    </section>
  );
}
