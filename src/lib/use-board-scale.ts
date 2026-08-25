import { useGameViewport } from "@/lib/game-viewport";
import { useEffect, useState } from "react";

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
 * Velikost celice, ki zagotovi, da je plošča v celoti vidna brez drsenja:
 * omejimo jo z razpoložljivo višino in širino igralnega območja.
 */
export function useBoardCell({
  dim,
  base,
  gap = 4,
  reserve = 0,
  min = 22,
}: {
  /** Največje število vrstic/stolpcev. */
  dim: number;
  /** Želena velikost celice pri merilu 1. */
  base: number;
  gap?: number;
  /** Prostor (px), ki ga v igralnem območju zavzame vse ostalo. */
  reserve?: number;
  min?: number;
}) {
  const bp = useBoardScale();
  const { height, width } = useGameViewport();
  const target = Math.round(base * bp);
  if (!height || !width) return target;
  const fromH = Math.floor((height - reserve - (dim - 1) * gap) / dim);
  const fromW = Math.floor((width - (dim - 1) * gap) / dim);
  return Math.max(min, Math.min(target, fromH, fromW));
}
