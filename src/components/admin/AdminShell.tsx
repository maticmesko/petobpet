import { useEffect, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import {
  LayoutDashboard,
  CalendarDays,
  Puzzle,
  EyeOff,
  BarChart3,
  MessagesSquare,
  Share2,
  BadgePercent,
  LibraryBig,
  ListChecks,

  PanelLeftClose,
  PanelLeftOpen,
  LogOut,
  Menu,
  X,
  ArrowLeft,
} from "lucide-react";

export type AdminNavItem<T extends string> = {
  id: T;
  label: string;
  description: string;
  icon: keyof typeof ICONS;
};

const ICONS = {
  dashboard: LayoutDashboard,
  calendar: CalendarDays,
  puzzle: Puzzle,
  visibility: EyeOff,
  analytics: BarChart3,
  messages: MessagesSquare,
  social: Share2,
  promo: BadgePercent,
  shelves: LibraryBig,
  queue: ListChecks,
};


export type AdminNavGroup<T extends string> = { label: string; items: AdminNavItem<T>[] };

const COLLAPSE_KEY = "t5-admin-sidebar-collapsed";

/**
 * Lupina admin panela: leva stranska vrstica z razdelki (desktop, zložljiva),
 * predal na mobilnem in enotna glava vsebine.
 */
export function AdminShell<T extends string>({
  groups,
  active,
  onSelect,
  onLogout,
  headerRight,
  toolbar,
  children,
}: {
  groups: AdminNavGroup<T>[];
  active: T;
  onSelect: (id: T) => void;
  onLogout: () => void;
  headerRight?: ReactNode;
  toolbar?: ReactNode;
  children: ReactNode;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    setCollapsed(window.localStorage.getItem(COLLAPSE_KEY) === "1");
  }, []);
  const toggleCollapsed = () => {
    setCollapsed((c) => {
      window.localStorage.setItem(COLLAPSE_KEY, c ? "0" : "1");
      return !c;
    });
  };

  const items = groups.flatMap((g) => g.items);
  const current = items.find((i) => i.id === active);

  const NavList = ({ onNavigate }: { onNavigate?: () => void }) => (
    <div className="space-y-5">
      {groups.map((group) => (
        <div key={group.label}>
          {!collapsed && (
            <div className="admin-eyebrow px-2 pb-1.5 opacity-70">{group.label}</div>
          )}
          <ul className="space-y-0.5">
            {group.items.map((item) => {
              const Icon = ICONS[item.icon];
              const on = item.id === active;
              return (
                <li key={item.id}>
                  <button
                    title={item.label}
                    onClick={() => {
                      onSelect(item.id);
                      onNavigate?.();
                    }}
                    className={`flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left text-[13px] font-semibold ${
                      on
                        ? "bg-[color-mix(in_oklab,var(--admin-accent)_12%,transparent)] text-[var(--admin-accent)]"
                        : "text-[color:var(--admin-muted)] hover:bg-[oklch(0.96_0.004_250)]"
                    } ${collapsed ? "justify-center" : ""}`}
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
    </div>
  );

  return (
    <div className="admin-ui min-h-screen">
      <div className="flex min-h-screen w-full">
        {/* Desktop sidebar */}
        <aside
          className={`sticky top-0 hidden h-screen shrink-0 flex-col border-r border-[color:var(--admin-line)] bg-[color:var(--admin-surface)] md:flex ${
            collapsed ? "w-[64px]" : "w-[232px]"
          }`}
        >
          <div className="flex items-center gap-2 border-b border-[color:var(--admin-line)] px-3 py-3">
            <div className="grid h-7 w-7 shrink-0 place-items-center rounded-md bg-foreground font-serif text-sm font-black text-background">
              5
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <div className="truncate text-[13px] font-bold leading-tight">Top5ob5</div>
                <div className="text-[10px] uppercase tracking-widest text-[color:var(--admin-muted)]">
                  Admin
                </div>
              </div>
            )}
          </div>

          <nav className="flex-1 overflow-y-auto p-2">
            <NavList />
          </nav>

          <div className="space-y-1 border-t border-[color:var(--admin-line)] p-2">
            <Link
              to="/"
              className={`flex items-center gap-2.5 rounded-lg px-2 py-2 text-[12px] font-semibold text-[color:var(--admin-muted)] hover:bg-[oklch(0.96_0.004_250)] ${
                collapsed ? "justify-center" : ""
              }`}
            >
              <ArrowLeft className="h-4 w-4" />
              {!collapsed && <span>Nazaj v aplikacijo</span>}
            </Link>
            <button
              onClick={onLogout}
              className={`flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-[12px] font-semibold text-[color:var(--admin-muted)] hover:bg-[oklch(0.96_0.004_250)] ${
                collapsed ? "justify-center" : ""
              }`}
            >
              <LogOut className="h-4 w-4" />
              {!collapsed && <span>Odjava</span>}
            </button>
            <button
              onClick={toggleCollapsed}
              className={`flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-[12px] font-semibold text-[color:var(--admin-muted)] hover:bg-[oklch(0.96_0.004_250)] ${
                collapsed ? "justify-center" : ""
              }`}
            >
              {collapsed ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
              {!collapsed && <span>Skrči meni</span>}
            </button>
          </div>
        </aside>

        {/* Mobile drawer */}
        {mobileOpen && (
          <div className="fixed inset-0 z-50 md:hidden">
            <button
              aria-label="Zapri meni"
              onClick={() => setMobileOpen(false)}
              className="absolute inset-0 bg-black/40"
            />
            <div className="absolute inset-y-0 left-0 w-[250px] overflow-y-auto bg-[color:var(--admin-surface)] p-3">
              <div className="mb-3 flex items-center justify-between">
                <div className="text-[13px] font-bold">Top5ob5 · Admin</div>
                <button onClick={() => setMobileOpen(false)} className="p-1">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <NavList onNavigate={() => setMobileOpen(false)} />
              <div className="mt-4 border-t border-[color:var(--admin-line)] pt-2">
                <button
                  onClick={onLogout}
                  className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-[12px] font-semibold text-[color:var(--admin-muted)]"
                >
                  <LogOut className="h-4 w-4" /> Odjava
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Content */}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 border-b border-[color:var(--admin-line)] bg-[color:var(--admin-surface)]/95 backdrop-blur">
            <div className="flex items-start gap-3 px-4 py-3 md:px-6">
              <button
                onClick={() => setMobileOpen(true)}
                className="mt-0.5 rounded-lg border border-[color:var(--admin-line)] p-1.5 md:hidden"
                aria-label="Odpri meni"
              >
                <Menu className="h-4 w-4" />
              </button>
              <div className="min-w-0 flex-1">
                <div className="admin-eyebrow">Admin</div>
                <h1 className="truncate text-[17px] font-bold leading-tight">
                  {current?.label ?? "Pregled"}
                </h1>
                {current?.description && (
                  <p className="mt-0.5 truncate text-[12px] text-[color:var(--admin-muted)]">
                    {current.description}
                  </p>
                )}
              </div>
              {headerRight}
            </div>
            {toolbar && <div className="px-4 pb-3 md:px-6">{toolbar}</div>}
          </header>
          <main className="flex-1 px-4 py-5 pb-24 md:px-6">
            <div className="mx-auto max-w-6xl space-y-5">{children}</div>
          </main>
        </div>
      </div>
    </div>
  );
}

export default AdminShell;
