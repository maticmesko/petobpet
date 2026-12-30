import type { OfferKey, PromoConfig } from "@/lib/promo-config";
import { finishCheckout, startCheckout } from "./billing.functions";
import { checkoutItem } from "./checkout-item";
export { checkoutItem };
// Nakup: brez prijave. Z javnim ključem Stripa plačilo teče v oknu na 5ob5.si,
// sicer na Stripovi strani.

interface EmbeddedCheckout {
  mount: (el: HTMLElement) => void;
  destroy: () => void;
}
interface StripeJs {
  initEmbeddedCheckout: (o: {
    fetchClientSecret: () => Promise<string>;
    onComplete?: () => void;
  }) => Promise<EmbeddedCheckout>;
}
declare global {
  interface Window {
    Stripe?: (key: string, o?: { locale?: string }) => StripeJs;
  }
}

let loading: Promise<void> | null = null;
async function loadStripeJs(): Promise<void> {
  try {
    await loadOnce();
  } catch {
    await new Promise((r) => setTimeout(r, 800));
    await loadOnce();
  }
}
function loadOnce(): Promise<void> {
  if (window.Stripe) return Promise.resolve();
  loading ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://js.stripe.com/v3/";
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => {
      loading = null;
      s.remove();
      reject(new Error("stripe"));
    };
    document.head.appendChild(s);
  });
  return loading;
}

const back = () => window.location.pathname + window.location.search;

/** Stripova stran za plačilo (rezerva, ko javni ključ ni nastavljen). */
export async function openCheckout(a: {
  cfg: PromoConfig;
  offer: OfferKey;
  plan: "year" | "month";
}): Promise<void> {
  if (!checkoutItem(a.cfg, a.offer, a.plan))
    throw new Error("Nakup trenutno ni na voljo. Poskusi pozneje.");
  const r = await startCheckout({
    data: { offer: a.offer, plan: a.plan, back: back(), embedded: false },
  });
  if (!r.url) throw new Error("Plačila ni bilo mogoče odpreti.");
  window.location.assign(r.url);
}

/** Vgradi Stripovo plačilo v podani element. Vrne funkcijo za odstranitev. */
export async function mountEmbeddedCheckout(a: {
  cfg: PromoConfig;
  offer: OfferKey;
  plan: "year" | "month";
  el: HTMLElement;
  onComplete: (sessionId: string) => void;
}): Promise<() => void> {
  if (!checkoutItem(a.cfg, a.offer, a.plan))
    throw new Error("Nakup trenutno ni na voljo. Poskusi pozneje.");
  const [r] = await Promise.all([
    startCheckout({ data: { offer: a.offer, plan: a.plan, back: back(), embedded: true } }),
    loadStripeJs().catch(() => {
      throw new Error("Plačila ni bilo mogoče naložiti. Preveri povezavo.");
    }),
  ]);
  if (!r.clientSecret || !window.Stripe) throw new Error("Plačila ni bilo mogoče odpreti.");
  const stripe = window.Stripe(a.cfg.billing.publishableKey, { locale: "sl" });
  const checkout = await stripe.initEmbeddedCheckout({
    fetchClientSecret: async () => r.clientSecret!,
    onComplete: () => a.onComplete(r.sessionId),
  });
  checkout.mount(a.el);
  return () => checkout.destroy();
}

export { finishCheckout };
