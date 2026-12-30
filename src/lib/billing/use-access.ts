import { useQuery } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { getOrCreatePlayer } from "@/lib/player";
import { DEFAULT_PROMO, withReleases, type PromoConfig } from "@/lib/promo-config";
import { getPromoConfig } from "@/lib/promo.functions";
import { getPuzzleDate } from "@/lib/time";
import { isLocked, subscriptionActive, type Resource, type SubscriptionInfo } from "./access";
import { finishCheckout, getFirstPlayDate, getMySubscription } from "./billing.functions";
import { NO_FACTS, shouldStartDontgo, type PlayerFacts } from "./offers";

const KEY = "t5:offer";
type LocalFacts = Pick<PlayerFacts, "firstSeen" | "closes" | "dontgoAt">;
export function readOfferFacts(): LocalFacts {
  try {
    return {
      firstSeen: null,
      closes: 0,
      dontgoAt: null,
      ...(JSON.parse(localStorage.getItem(KEY) || "{}") as Partial<LocalFacts>),
    };
  } catch {
    return { firstSeen: null, closes: 0, dontgoAt: null };
  }
}
export function writeOfferFacts(patch: Partial<LocalFacts>) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...readOfferFacts(), ...patch }));
  } catch {
    /* ni obvezno */
  }
}

const PENDING = "t5:kupi";
type PendingBuy = { offer: string; plan: "year" | "month"; at: number };
/** Zapomni si izbrani paket, ko mora igralec pred plačilom še na prijavo. */
export function savePendingBuy(p: Omit<PendingBuy, "at">) {
  try {
    localStorage.setItem(PENDING, JSON.stringify({ ...p, at: Date.now() }));
  } catch {
    /* ni obvezno */
  }
}
function takePendingBuy(): PendingBuy | null {
  try {
    const p = JSON.parse(localStorage.getItem(PENDING) || "null") as PendingBuy | null;
    localStorage.removeItem(PENDING);
    return p && Date.now() - p.at < 30 * 60_000 ? p : null;
  } catch {
    return null;
  }
}
let resuming = false;
let finishing = false;

export interface Access {
  cfg: PromoConfig;
  /** Naročnina je vklopljena. Dokler ni, je vse odprto. */
  enabled: boolean;
  ready: boolean;
  subscribed: boolean;
  subscription: SubscriptionInfo | null;
  session: Session | null;
  locked: (r: Resource) => boolean;
  refresh: () => Promise<boolean>;
}
export function useAccess(): Access {
  const promo = useQuery({
    queryKey: ["promo"],
    queryFn: () => getPromoConfig(),
    staleTime: 60_000,
  });
  // Prvi izris mora biti enak strežniškemu, tudi če so nastavitve medtem že prispele.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const today = getPuzzleDate();
  const cfg = useMemo(
    () => (mounted && promo.data) || withReleases(DEFAULT_PROMO, today),
    [mounted, promo.data, today],
  );
  const enabled = cfg.billing.enabled;
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  useEffect(() => {
    if (!enabled) return;
    void supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_, s) => setSession(s));
    if (!readOfferFacts().firstSeen) writeOfferFacts({ firstSeen: Date.now() });
    return () => data.subscription.unsubscribe();
  }, [enabled]);
  const userId = session?.user.id;
  const sub = useQuery({
    queryKey: ["subscription", userId],
    queryFn: () => getMySubscription(),
    enabled: enabled && !!userId,
    staleTime: 5 * 60_000,
  });
  const subscribed = subscriptionActive(sub.data);
  const ready =
    mounted &&
    promo.isSuccess &&
    (!enabled || session === null || (!!userId && sub.isFetched && !sub.isError));
  const { refetch } = sub;
  // Po prijavi (korak 1 od 2) nadaljuj naravnost na plačilo.
  useEffect(() => {
    if (!enabled || !userId || resuming || !sub.isFetched || subscriptionActive(sub.data)) return;
    const p = takePendingBuy();
    if (!p) return;
    resuming = true;
    void import("./checkout")
      .then(({ openCheckout }) => openCheckout({ cfg, offer: p.offer as never, plan: p.plan }))
      .catch(() => {
        resuming = false;
      });
  }, [enabled, userId, sub.isFetched, sub.data, cfg]);
  // Vrnitev s Stripove strani (?narocnina=hvala&cs=…): gost se prijavi z enkratnim žetonom.
  useEffect(() => {
    if (!enabled || session === undefined || typeof window === "undefined") return;
    const url = new URL(window.location.href);
    const cs = url.searchParams.get("cs");
    if (!cs || finishing) return;
    finishing = true;
    url.searchParams.delete("cs");
    window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
    void finishCheckout({ data: { sessionId: cs } })
      .then(async (r) => {
        if (r.tokenHash) await supabase.auth.verifyOtp({ token_hash: r.tokenHash, type: "email" });
        else if (r.needsCode)
          window.location.assign(`/prijava?next=${encodeURIComponent(url.pathname)}`);
      })
      .catch(() => {});
  }, [enabled, session]);
  // Vrnitev s Stripove strani za plačilo (?narocnina=hvala): počakaj na potrditev in osveži dostop.
  useEffect(() => {
    if (!userId || typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (url.searchParams.get("narocnina") !== "hvala") return;
    url.searchParams.delete("narocnina");
    window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
    let stop = false;
    void (async () => {
      for (let i = 0; i < 15 && !stop; i++) {
        if (subscriptionActive((await refetch()).data)) return;
        await new Promise((r) => setTimeout(r, 2000));
      }
    })();
    return () => {
      stop = true;
    };
  }, [userId, refetch]);
  return {
    cfg,
    enabled,
    ready,
    subscribed,
    subscription: sub.data ?? null,
    session: session ?? null,
    // Dokler stanje naročnine ni znano, ničesar ne zaklepamo.
    locked: (r) => enabled && ready && isLocked(cfg, subscribed, getPuzzleDate(), r),
    refresh: useCallback(async () => subscriptionActive((await refetch()).data), [refetch]),
  };
}
/** Podatki za izbiro ponudbe; prebere jih šele odprto okno. */
export function useOfferFacts(
  access: Access,
  open: boolean,
): { facts: PlayerFacts; ready: boolean } {
  const first = useQuery({
    queryKey: ["first-play"],
    queryFn: () => getFirstPlayDate({ data: { playerId: getOrCreatePlayer().id } }),
    enabled: open && access.enabled && access.cfg.offers.rojstni.mode !== "off",
    staleTime: Infinity,
    retry: false,
  });
  const [local, setLocal] = useState<LocalFacts>(NO_FACTS);
  const hadSubscription = !!access.subscription;
  useEffect(() => {
    if (!open) return;
    const f = { ...readOfferFacts(), firstPlay: null, hadSubscription },
      now = Date.now();
    if (access.ready && shouldStartDontgo(access.cfg, getPuzzleDate(), now, f)) {
      writeOfferFacts({ dontgoAt: now, closes: 0 });
      f.dontgoAt = now;
    }
    setLocal(f);
  }, [open, access.ready, access.cfg, hadSubscription]);
  return {
    facts: { ...local, firstPlay: first.data?.date ?? null, hadSubscription },
    ready: !first.isLoading,
  };
}
