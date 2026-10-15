import { useGameViewport } from "@/lib/game-viewport";
import { useEffect, useState } from "react";

/** Nizek/položen zaslon: višina je ozko grlo (tablica ali telefon v landscape). */
export function isShortViewport() {
  if (typeof window === "undefined") return false;
  const vv = window.visualViewport;
  const w = vv?.width ?? window.innerWidth;
  const h = vv?.height ?? window.innerHeight;
  return w > h && h < 900;
}

/**
 * Oblika viewporta z takojšnjim odzivom na rotacijo, spremembo okna in
 * pojav zaslonske tipkovnice.
 */
export function useViewportShape() {
  const [shape, setShape] = useState({ short: false, width: 0, height: 0 });
  useEffect(() => {
    const apply = () => {
      const vv = window.visualViewport;
      setShape({
        short: isShortViewport(),
        width: Math.round(vv?.width ?? window.innerWidth),
        height: Math.round(vv?.height ?? window.innerHeight),
      });
    };
    apply();
    const raf = () => window.requestAnimationFrame(apply);
    window.addEventListener("resize", raf);
    window.addEventListener("orientationchange", raf);
    window.visualViewport?.addEventListener("resize", raf);
    return () => {
      window.removeEventListener("resize", raf);
      window.removeEventListener("orientationchange", raf);
      window.visualViewport?.removeEventListener("resize", raf);
    };
  }, []);
  return shape;
}

/**
 * Igralne površine so v pikslih, zato jih na tablicah in računalnikih
 * povečamo — starejši igralci berejo z večje razdalje in ne vidijo dobro.
 */
export function useBoardScale() {
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const tablet = window.matchMedia("(min-width: 640px)");
    const desktop = window.matchMedia("(min-width: 1024px)");
    const apply = () => setScale(desktop.matches ? 1.6 : tablet.matches ? 1.42 : 1);
    apply();
    tablet.addEventListener("change", apply);
    desktop.addEventListener("change", apply);
    return () => {
      tablet.removeEventListener("change", apply);
      desktop.removeEventListener("change", apply);
    };
  }, []);
  return scale;
}

/**
 * Velikost celice, ki ZAPOLNI razpoložljivo igralno območje: raste, dokler
 * plošča ne zadene meje po višini ali širini. Na velikih zaslonih so uganke
 * tako bistveno večje, na mobilnih pa ni več praznega prostora.
 */
export function useBoardCell({
  dim,
  base,
  gap = 4,
  reserve = 0,
  min = 22,
  maxFactor = 3,
}: {
  /** Največje število vrstic/stolpcev. */
  dim: number;
  /** Želena velikost celice pri merilu 1 (spodnja referenca). */
  base: number;
  gap?: number;
  /** Prostor (px), ki ga v igralnem območju zavzame vse ostalo. */
  reserve?: number;
  min?: number;
  /** Najvišji dovoljeni faktor rasti glede na `base`. */
  maxFactor?: number;
}) {
  const bp = useBoardScale();
  const { height, width, short } = useGameViewport();
  const target = Math.round(base * bp);
  if (!height || !width) return target;
  // Na položnih zaslonih je višina ozko grlo: rezerviramo manj prostora za
  // pomožno vsebino in dovolimo večjo rast, da uganka ni po nepotrebnem majhna.
  const effReserve = short ? Math.round(reserve * 0.45) : reserve;
  const effMaxFactor = short ? maxFactor + 0.6 : maxFactor;
  const fromH = Math.floor((height - effReserve - (dim - 1) * gap) / dim);
  const fromW = Math.floor((width - (dim - 1) * gap) / dim);
  const ceiling = Math.round(base * effMaxFactor);
  // Telefon pokončno: kot v prototipu plošča zapolni širino (merilo 1, brez
  // krčenja). Če zmanjka višine, se igralno območje raje drsi.
  if (bp === 1 && !short && width < 640) {
    const phoneCap = Math.max(ceiling, Math.round(base * 1.6), 60);
    return Math.max(min, Math.min(phoneCap, fromW, Math.max(fromH, Math.floor(fromW * 0.82))));
  }
  return Math.max(min, Math.min(ceiling, fromH, fromW));
}
