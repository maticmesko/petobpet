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
