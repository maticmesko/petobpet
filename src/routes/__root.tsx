import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { SplashScreen } from "@/components/SplashScreen";
import { StreakToaster } from "@/components/StreakToaster";
import { RetentionPrompt } from "@/components/RetentionPrompt";
import { registerServiceWorker } from "@/lib/pwa/register-sw";
import { usePageviewTracking } from "@/lib/analytics/hooks";
import { track } from "@/lib/analytics/client";
import { PIXEL_SNIPPET } from "@/lib/pixel";
import { PixelRouteTracker } from "@/components/PixelRouteTracker";
import { CookieConsent } from "@/components/CookieConsent";
import { HalloweenLayer } from "@/components/HalloweenLayer";
import { ChristmasLayer } from "@/components/ChristmasLayer";
import { THEME_INIT_SCRIPT } from "@/lib/theme";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold">404</h1>
        <h2 className="mt-4 text-xl font-bold">Stran ne obstaja</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Ta uganka je še na poti — ali pa je bila premaknjena.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-full bg-primary px-5 py-2.5 text-sm font-bold text-primary-foreground hover:opacity-90"
          >
            Nazaj domov
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: { error: Error; reset: () => void }) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-bold">Nekaj je šlo narobe</h1>
        <p className="mt-2 text-sm text-muted-foreground">Poskusi znova ali se vrni domov.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="rounded-full bg-primary px-5 py-2.5 text-sm font-bold text-primary-foreground hover:opacity-90"
          >
            Poskusi znova
          </button>
          <a
            href="/"
            className="rounded-full border border-border bg-background px-5 py-2.5 text-sm font-bold hover:bg-accent"
          >
            Domov
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "google-site-verification", content: "Ea7NvCIeKGnxcyRKSwY1mMgsWy74_Ij5aLLe9dSeLJ8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { name: "theme-color", content: "#F9FAFB" },
      { title: "Top5ob5" },
      { name: "mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-status-bar-style", content: "default" },
      { name: "apple-mobile-web-app-title", content: "Top5ob5" },
      { name: "application-name", content: "Top5ob5" },
      {
        name: "description",
        content:
          "Pet novih slovenskih miselnih ugank vsak dan ob 5.00 zjutraj — enakih za vse. Igraj sam ali tekmuj s prijatelji v zasebni Družbi.",
      },
      { name: "author", content: "Top5ob5" },
      { property: "og:title", content: "Top5ob5" },
      {
        property: "og:description",
        content:
          "Pet novih slovenskih miselnih ugank vsak dan ob 5.00 zjutraj — enakih za vse. Igraj sam ali tekmuj s prijatelji v zasebni Družbi.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "Top5ob5" },
      {
        name: "twitter:description",
        content:
          "Pet novih slovenskih miselnih ugank vsak dan ob 5.00 zjutraj — enakih za vse. Igraj sam ali tekmuj s prijatelji v zasebni Družbi.",
      },
      {
        property: "og:image",
        content:
          "https://storage.googleapis.com/gpt-engineer-file-uploads/v5SHAhm45QXcoAcXN3s1DDrPTzG2/social-images/social-1785617666667-social-image.webp",
      },
      {
        name: "twitter:image",
        content:
          "https://storage.googleapis.com/gpt-engineer-file-uploads/v5SHAhm45QXcoAcXN3s1DDrPTzG2/social-images/social-1785617666667-social-image.webp",
      },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "apple-touch-icon", sizes: "180x180", href: "/apple-touch-icon.png?v=2" },
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Source+Serif+4:ital,opsz,wght@0,8..60,400;0,8..60,700;0,8..60,900;1,8..60,400&family=Libre+Franklin:wght@400;700;800&display=swap",
      },
      { rel: "icon", type: "image/png", href: "/favicon.png?v=3" },
    ],
    scripts: [
      { children: THEME_INIT_SCRIPT },
      { children: PIXEL_SNIPPET },
      {
        src: "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-3527477776054147",
        async: true,
        crossOrigin: "anonymous",
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: false,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="sl" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const router = useRouter();
  usePageviewTracking();
  useEffect(() => {
    registerServiceWorker();
    // Odprto iz opomnika: zabeleži in počisti oznako iz naslova.
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.get("utm_source") === "opomnik") {
        track("reminder_opened", {});
        url.searchParams.delete("utm_source");
        window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
      }
    } catch {
      /* ignore */
    }
  }, []);
  useEffect(() => {
    let cancelled = false;
    let sub: { data: { subscription: { unsubscribe: () => void } } } | null = null;

    // Dynamic import so the browser-only supabase client stays out of SSR-time module graph work.
    import("@/integrations/supabase/client")
      .then(({ supabase }) => {
        if (cancelled) return;
        sub = supabase.auth.onAuthStateChange((event) => {
          if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "USER_UPDATED") return;
          router.invalidate();
          if (event !== "SIGNED_OUT") queryClient.invalidateQueries();
        });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      sub?.data.subscription.unsubscribe();
    };
  }, [queryClient, router]);
  return (
    <QueryClientProvider client={queryClient}>
      <SplashScreen />
      <Outlet />
      <StreakToaster />
      <RetentionPrompt />
      <PixelRouteTracker />
      <CookieConsent />
      <HalloweenLayer />
      <ChristmasLayer />
    </QueryClientProvider>
  );
}
