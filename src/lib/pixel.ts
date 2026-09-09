/**
 * Meta Pixel — tanek ovoj. Če pixel ni naložen (blokirano, preview domena,
 * brez privolitve), klici tiho ne naredijo ničesar.
 */

export const PIXEL_ID = "1640731317394963";
export const CONSENT_KEY = "cookie_consent";

declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void;
  }
}

/** Standardni Meta dogodki (PageView, Lead, ...) */
export const fbStandard = (event: string, params?: Record<string, unknown>) => {
  window.fbq?.("track", event, params);
};

/** Custom dogodki (GameStart, GameComplete, ...) */
export const fbCustom = (event: string, params?: Record<string, unknown>) => {
  window.fbq?.("trackCustom", event, params);
};

export function readConsent(): "granted" | "denied" | null {
  if (typeof localStorage === "undefined") return null;
  const v = localStorage.getItem(CONSENT_KEY);
  return v === "granted" || v === "denied" ? v : null;
}

export function grantConsent() {
  try {
    localStorage.setItem(CONSENT_KEY, "granted");
  } catch {
    /* ignore */
  }
  window.fbq?.("consent", "grant");
  window.fbq?.("track", "PageView");
}

export function denyConsent() {
  try {
    localStorage.setItem(CONSENT_KEY, "denied");
  } catch {
    /* ignore */
  }
  window.fbq?.("consent", "revoke");
}

/** Base koda pixla; teče samo na produkcijski domeni. */
export const PIXEL_SNIPPET = `
!function(f,b,e,v,n,t,s)
{if(f.fbq)return;n=f.fbq=function(){n.callMethod?
n.callMethod.apply(n,arguments):n.queue.push(arguments)};
if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
n.queue=[];t=b.createElement(e);t.async=!0;
t.src=v;s=b.getElementsByTagName(e)[0];
s.parentNode.insertBefore(t,s)}(window,document,'script',
'https://connect.facebook.net/en_US/fbevents.js');
(function(){
  var h = window.location.hostname;
  if (h !== '5ob5.si' && h !== 'www.5ob5.si') return;
  fbq('init', '${PIXEL_ID}');
  fbq('consent', 'revoke');
  var c = null;
  try { c = localStorage.getItem('${CONSENT_KEY}'); } catch (e) {}
  if (c === 'granted') {
    fbq('consent', 'grant');
    fbq('track', 'PageView');
  }
})();
`;
