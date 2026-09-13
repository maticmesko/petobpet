import { useEffect, useState } from "react";

export type ThemeChoice = "light" | "dark" | "system";

const KEY = "t5_theme";
const EVENT = "t5-theme-change";

export const THEME_INIT_SCRIPT = `(function(){try{var s=localStorage.getItem('${KEY}');var d=s==='dark'||((!s||s==='system')&&window.matchMedia('(prefers-color-scheme: dark)').matches);var r=document.documentElement;r.classList.toggle('dark',d);var m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute('content',d?'#0B0E14':'#F9FAFB');}catch(e){}})();`;

export function readChoice(): ThemeChoice {
  if (typeof localStorage === "undefined") return "system";
  const v = localStorage.getItem(KEY);
  return v === "dark" || v === "light" || v === "system" ? v : "system";
}

function systemPrefersDark(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-color-scheme: dark)").matches;
}

export function resolveDark(choice: ThemeChoice): boolean {
  return choice === "dark" || (choice === "system" && systemPrefersDark());
}

export function applyTheme(choice: ThemeChoice) {
  if (typeof document === "undefined") return;
  const dark = resolveDark(choice);
  document.documentElement.classList.toggle("dark", dark);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", dark ? "#0B0E14" : "#F9FAFB");
}

export function setTheme(choice: ThemeChoice) {
  try {
    if (choice === "system") localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, choice);
  } catch {
    /* ignore */
  }
  applyTheme(choice);
  window.dispatchEvent(new Event(EVENT));
}

/** Trenutna izbira + ali je temni videz aktiven. */
export function useTheme() {
  const [choice, setChoice] = useState<ThemeChoice>("system");
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    const sync = () => {
      const c = readChoice();
      setChoice(c);
      setIsDark(resolveDark(c));
      applyTheme(c);
    };
    sync();
    window.addEventListener(EVENT, sync);
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    mq.addEventListener("change", sync);
    return () => {
      window.removeEventListener(EVENT, sync);
      mq.removeEventListener("change", sync);
    };
  }, []);

  return {
    choice,
    isDark,
    toggle: () => setTheme(isDark ? "light" : "dark"),
    set: setTheme,
  };
}
