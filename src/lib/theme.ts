import { useEffect, useState } from "react";

export type ThemeChoice = "light" | "dark";

const KEY = "t5_theme";
const EVENT = "t5-theme-change";

export const THEME_INIT_SCRIPT = `(function(){try{var v=localStorage.getItem('${KEY}');var d=v!=='light';var r=document.documentElement;r.classList.toggle('dark',d);var m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute('content',d?'#0B0E14':'#F9FAFB');}catch(e){}})();`;

export function readChoice(): ThemeChoice {
  if (typeof localStorage === "undefined") return "dark";
  const v = localStorage.getItem(KEY);
  return v === "light" ? "light" : "dark";
}

export function resolveDark(choice: ThemeChoice): boolean {
  return choice === "dark";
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
    localStorage.setItem(KEY, choice);
  } catch {
    /* ignore */
  }
  applyTheme(choice);
  window.dispatchEvent(new Event(EVENT));
}

/** Trenutna izbira + ali je temni videz aktiven. */
export function useTheme() {
  const [choice, setChoice] = useState<ThemeChoice>("dark");
  const [isDark, setIsDark] = useState(true);

  useEffect(() => {
    const sync = () => {
      const c = readChoice();
      setChoice(c);
      setIsDark(resolveDark(c));
      applyTheme(c);
    };
    sync();
    window.addEventListener(EVENT, sync);
    return () => {
      window.removeEventListener(EVENT, sync);
    };
  }, []);

  return {
    choice,
    isDark,
    toggle: () => setTheme(isDark ? "light" : "dark"),
    set: setTheme,
  };
}
