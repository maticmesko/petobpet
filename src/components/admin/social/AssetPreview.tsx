import { useEffect, useRef } from "react";
import { FORMATS, type AssetSpec, type FormatKey } from "@/lib/social/spec";
import { renderAsset } from "@/lib/social/render";

/** Nariše asset na canvas (polna ločljivost, prikazan pomanjšano). */
export function AssetPreview({
  spec,
  format,
  width,
  onReady,
}: {
  spec: AssetSpec;
  format: FormatKey;
  width: number;
  onReady?: (canvas: HTMLCanvasElement) => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const F = FORMATS[format];

  useEffect(() => {
    let cancelled = false;
    const draw = async () => {
      try {
        await document.fonts.ready;
      } catch {
        /* fonts API ni obvezen */
      }
      if (cancelled || !ref.current) return;
      await renderAsset(ref.current, spec, format);
      if (cancelled || !ref.current) return;
      onReady?.(ref.current);
    };
    void draw();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(spec), format]);

  return (
    <canvas
      ref={ref}
      style={{ width, height: (width * F.h) / F.w }}
      className="rounded-lg border border-[color:var(--admin-line)] bg-white shadow-sm"
    />
  );
}
