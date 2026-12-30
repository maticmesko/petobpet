import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";

export function GameHeader({
  name,
  icon,
  timer,
  onRules,
  archiveDate,
}: {
  name: string;
  icon: ReactNode;
  timer?: ReactNode;
  onRules: () => void;
  archiveDate?: string | null;
}) {
  return (
    <header className="game-header">
      <Button
        asChild
        variant="ghost"
        size="icon"
        className="size-11 justify-self-start text-[24px]"
      >
        <Link
          to={archiveDate ? "/arhiv" : "/"}
          search={archiveDate ? { d: archiveDate } : {}}
          aria-label={archiveDate ? "Nazaj v arhiv" : "Nazaj domov"}
        >
          ←
        </Link>
      </Button>
      <div className="flex min-w-0 items-center justify-center gap-2">
        {icon}
        <h1 className="game-header-name">{name}</h1>
      </div>
      <div className="flex min-w-0 items-center justify-self-end gap-1">
        <span className="game-timer">{timer}</span>
        <Button
          variant="ghost"
          size="icon"
          onClick={onRules}
          aria-label="Pravila"
          title="Pravila"
          className="size-11 p-0"
        >
          <span className="grid size-6 place-items-center rounded-full border-[1.5px] border-foreground text-[13px] font-bold">
            ?
          </span>
        </Button>
      </div>
    </header>
  );
}
