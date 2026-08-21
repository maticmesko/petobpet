import { useEffect, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import {
  LayoutDashboard,
  CalendarDays,
  Upload,
  Archive,
  EyeOff,
  BarChart3,
  MessageSquare,
  Mail,
  Quote,
  PanelLeftClose,
  PanelLeftOpen,
  LogOut,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

export type AdminSectionId =
  | "pregled"
  | "koledar"
  | "uvoz"
  | "arhiv"
  | "vidnost"
  | "analitika"
  | "sporocila"
  | "eposta"
  | "misli";

type NavItem = {
  id: AdminSectionId;
  label: string;
  icon: LucideIcon;
  /** Naslov in podnaslov vsebinske strani. */
  title: string;
  subtitle: string;
};

type NavGroup = { label: string; items: NavItem[] };

export const ADMIN_NAV: NavGroup[] = [
  {
    label: "Vsebina",
    items: [
      {
        id: "pregled",
        label: "Pregled",
        icon: LayoutDashboard,
        title: "Pregled",
        subtitle: "Zdravje vsebine, pokritost in dnevna statistika.",
      },
      {
        id: "koledar",
        label: "Koledar",
        icon: CalendarDays,
        title: "Koledar",
        subtitle: "Razporeditev ugank po dnevih in urejanje posameznega dneva.",
      },
      {
        id: "uvoz",
        label: "Uvoz & uganke",
        icon: Upload,
        title: "Uvoz & uganke",
        subtitle: "Nalaganje novih ugank in urejanje baze eventov.",
      },
      {
        id: "arhiv",
        label: "Arhiv",
        icon: Archive,
        title: "Arhiv",
        subtitle: "Vse objavljene uganke po datumih.",
      },
    ],
  },
  {
    label: "Nastavitve",
    items: [
      {
        id: "vidnost",
        label: "Vidnost iger",
        icon: EyeOff,
        title: "Vidnost iger",
        subtitle: "Dnevni izklop uganke in trajni izklop posamezne igre.",
      },
    ],
  },
  {
    label: "Podatki",
    items: [
      {
        id: "analitika",
        label: "Analitika",
        icon: BarChart3,
        title: "Analitika",
        subtitle: "Obisk, uspešnost reševanja, namigi in ankete.",
      },
    ],
  },
  {
    label: "Komunikacija",
    items: [
      {
        id: "sporocila",
        label: "Sporočila",
        icon: MessageSquare,
        title: "Sporočila igralcev",
        subtitle: "Prijave napak in povratne informacije z možnostjo odgovora.",
      },
      {
        id: "eposta",
        label: "E-pošta",
        icon: Mail,
        title: "E-pošta",
        subtitle: "Kontakti, kampanje in testna pošta.",
      },
      {
        id: "misli",
        label: "Misli & slike dneva",
        icon: Quote,
        title: "Misli & slike dneva",
        subtitle: "Uredniške misli in vizualne kartice pred igro.",
      },
    ],
  },
];

const ALL_ITEMS = ADMIN_NAV.flatMap((g) => g.items);
export function adminSectionMeta(id: AdminSectionId) {
  return ALL_ITEMS.find((i) => i.id === id)!;
}

const COLLAPSE_KEY = "t5-admin-nav-collapsed";

/**
 * Ogrodje admin konzole: leva navigacija (namizje), zgornja vrstica s kontekstom
 * in vodoravna navigacija na mobilnem.
 */
export function AdminShell({
  active,
  onNavigate,
  status,
  onLogout,
  children,
}: {
  active: AdminSectionId;
  onNavigate: (id: AdminSectionId) => void;
  status?: ReactNode;
  onLogout: () => void;
  children: ReactNode;
}) {
  const [collapsed, setCollapsed] = useState(false);
  useEffect(() => {
    setCollapsed(window.localStorage.getItem(COLLAPSE_KEY) === "1");
  }, []);
  const toggle = () => {
    setCollapsed((c) => {
      window.localStorage.setItem(COLLAPSE_KEY, c ? "0" : "1");
      return !c;
    });
  };

  const meta = adminSectionMeta(active);

  return (
    <div className="admin-scope min-h-screen bg-background text-foreground">
      <div className="flex min-h-screen w-full">
        {/* ---------- Stranska navigacija (namizje) ---------- */}
        <aside
          className={cn(
            "sticky top-0 hidden h-screen shrink-0 flex-col border-r border-border bg-card md:flex",
            collapsed ? "w-[3.75rem]" : "w-[13.5rem]",
          )}
        >
          <div className="flex items-center gap-2 border-b border-border px-3 py-3">
            <div className="grid h-7 w-7 shrink-0 place-items-center rounded-[var(--r-btn)] bg-primary text-[0.7rem] font-black text-primary-foreground">
              5
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <div className="truncate text-xs font-bold leading-tight">Top5 ob 5</div>
                <div className="text-[0.625rem] uppercase tracking-[0.08em] text-muted-foreground">
                  Admin konzola
                </div>
              </div>
            )}
          </div>

          <nav className="flex-1 overflow-y-auto px-2 py-3">
            {ADMIN_NAV.map((group) => (
              <div key={group.label} className="mb-3">
                {!collapsed && (
                  <div className="px-2 pb-1 text-[0.5625rem] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                    {group.label}
                  </div>
                )}
                <ul className="space-y-0.5">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const isActive = item.id === active;
                    return (
                      <li key={item.id}>
                        <button
                          onClick={() => onNavigate(item.id)}
                          title={item.label}
                          className={cn(
                            "flex w-full items-center gap-2 rounded-[var(--r-btn)] px-2 py-1.5 text-left text-xs font-bold transition-colors",
                            collapsed && "justify-center",
                            isActive
                              ? "bg-primary text-primary-foreground"
                              : "text-muted-foreground hover:bg-accent hover:text-foreground",
                          )}
                        >
                          <Icon className="h-4 w-4 shrink-0" />
                          {!collapsed && <span className="truncate">{item.label}</span>}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </nav>

          <div className="border-t border-border p-2">
            <button
              onClick={toggle}
              className={cn(
                "flex w-full items-center gap-2 rounded-[var(--r-btn)] px-2 py-1.5 text-[0.6875rem] font-bold text-muted-foreground hover:bg-accent hover:text-foreground",
                collapsed && "justify-center",
              )}
            >
              {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
              {!collapsed && <span>Skrči meni</span>}
            </button>
            <Link
              to="/"
              className={cn(
                "mt-0.5 flex w-full items-center gap-2 rounded-[var(--r-btn)] px-2 py-1.5 text-[0.6875rem] font-bold text-muted-foreground hover:bg-accent hover:text-foreground",
                collapsed && "justify-center",
              )}
            >
              <LogOut className="h-4 w-4" />
              {!collapsed && <span>V aplikacijo</span>}
            </Link>
          </div>
        </aside>

        {/* ---------- Vsebina ---------- */}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-20 border-b border-border bg-card/95 backdrop-blur">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2.5 md:px-5">
              <div className="min-w-0">
                <div className="text-[0.5625rem] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                  Admin konzola
                </div>
                <h1 className="truncate text-base font-extrabold leading-tight">{meta.title}</h1>
              </div>
              <div className="ml-auto flex items-center gap-2">
                {status}
                <button
                  onClick={onLogout}
                  className="rounded-[var(--r-btn)] border border-border px-2.5 py-1.5 text-[0.6875rem] font-bold text-muted-foreground hover:bg-accent hover:text-foreground"
                >
                  Odjava
                </button>
              </div>
            </div>
            <p className="hidden px-3 pb-2 text-[0.6875rem] text-muted-foreground md:block md:px-5">
              {meta.subtitle}
            </p>

            {/* Mobilna navigacija */}
            <div className="flex gap-1 overflow-x-auto border-t border-border px-3 py-2 md:hidden">
              {ALL_ITEMS.map((item) => (
                <button
                  key={item.id}
                  onClick={() => onNavigate(item.id)}
                  className={cn(
                    "whitespace-nowrap rounded-full px-2.5 py-1.5 text-[0.6875rem] font-bold",
                    item.id === active
                      ? "bg-primary text-primary-foreground"
                      : "border border-border text-muted-foreground",
                  )}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </header>

          <main className="mx-auto w-full max-w-6xl flex-1 px-3 py-4 pb-16 md:px-5">{children}</main>
        </div>
      </div>
    </div>
  );
}
