import type { OfferKey, PromoConfig } from "@/lib/promo-config";
// Okno plačila Paddle v brskalniku. Skripto naložimo šele ob kliku na nakup.

interface PaddleJs {
  Environment: { set: (e: "sandbox") => void };
  Initialize: (o: { token: string; eventCallback?: (e: { name?: string }) => void }) => void;
  Checkout: { open: (o: Record<string, unknown>) => void };
}
declare global { interface Window { Paddle?: PaddleJs } }

let loading: Promise<PaddleJs> | null = null;
let onEvent: (name: string) => void = () => {};
function loadPaddle(cfg: PromoConfig): Promise<PaddleJs> {
  loading ??= new Promise<PaddleJs>((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://cdn.paddle.com/paddle/v2/paddle.js";
    s.async = true;
    s.onload = () => {
      const P = window.Paddle;
      if (!P) return reject(new Error("paddle"));
      if (cfg.billing.environment === "sandbox") P.Environment.set("sandbox");
      P.Initialize({ token: cfg.billing.clientToken, eventCallback: (e) => onEvent(e.name ?? "") });
      resolve(P);
    };
    s.onerror = () => { loading = null; s.remove(); reject(new Error("paddle")); };
    document.head.appendChild(s);
  });
  return loading;
}
/** Kaj gre v košarico: lastna cena ponudbe ali osnovna cena s popustom. */
export function checkoutItem(cfg: PromoConfig, offer: OfferKey, plan: "year" | "month"): { priceId: string; discountId?: string } | null {
  const o = cfg.offers[offer], b = cfg.offers.osnovno, field = plan === "year" ? "yearPriceId" : "monthPriceId";
  const priceId = o[field] || b[field];
  if (!priceId || (offer !== "osnovno" && !o[field] && !o.discountId)) return null;
  return { priceId, ...(o.discountId ? { discountId: o.discountId } : {}) };
}
export async function openCheckout(a: { cfg: PromoConfig; offer: OfferKey; plan: "year" | "month"; userId: string; email?: string; dark: boolean; onDone: () => void }): Promise<void> {
  const item = checkoutItem(a.cfg, a.offer, a.plan);
  if (!item || !a.cfg.billing.clientToken) throw new Error("Nakup trenutno ni na voljo. Poskusi pozneje.");
  let P: PaddleJs;
  try { P = await loadPaddle(a.cfg); } catch { throw new Error("Okna za plačilo ni bilo mogoče odpreti. Preveri povezavo in poskusi znova."); }
  onEvent = (name) => { if (name === "checkout.completed") a.onDone(); };
  P.Checkout.open({
    items: [{ priceId: item.priceId, quantity: 1 }],
    ...(item.discountId ? { discountId: item.discountId } : {}),
    ...(a.email ? { customer: { email: a.email } } : {}),
    customData: { user_id: a.userId, offer: a.offer },
    settings: { displayMode: "overlay", locale: "sl", theme: a.dark ? "dark" : "light" },
  });
}
