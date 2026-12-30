import povezave from "@/assets/icons/povezave-art.png";
import casovnica from "@/assets/icons/casovnica-art.png";
import vijuga from "@/assets/icons/vijuga-art.png";
import planinka from "@/assets/icons/planinka-art.png";
import flux from "@/assets/icons/preklop-art.png";
import kraljice from "@/assets/icons/kraljice.svg.asset.json";
import puscice from "@/assets/icons/puscice.svg.asset.json";

let preparation: Promise<void> | undefined;
/** CSS and procedural SVG animations need no download; decode their art and fonts before play. */
export function prepareGameAssets(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  preparation ??= Promise.allSettled([
    ...[povezave, casovnica, vijuga, planinka, flux, kraljice.url, puscice.url].map((url) => {
      const image = new Image();
      image.src = url;
      return image.decode();
    }),
    document.fonts.load('700 18px "Source Serif 4"'),
    document.fonts.load('700 15px "Libre Franklin"'),
  ]).then(() => undefined);
  return preparation;
}
