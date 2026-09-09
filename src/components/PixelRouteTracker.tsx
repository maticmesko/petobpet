import { useEffect, useRef } from "react";
import { useLocation } from "@tanstack/react-router";
import { fbStandard } from "@/lib/pixel";

/** PageView ob prehodih med stranmi; prvi ogled pošlje base koda. */
export function PixelRouteTracker() {
  const location = useLocation();
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    fbStandard("PageView");
  }, [location.pathname]);

  return null;
}
