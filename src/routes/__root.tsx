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
import { usePageviewTracking } from "@/lib/analytics/hooks";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold">404</h1>
        <h2 className="mt-4 text-xl font-semibold">Stran ne obstaja</h2>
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
        <h1 className="text-xl font-semibold">Nekaj je šlo narobe</h1>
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
      { name: "viewport", content: "width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover" },
      { name: "theme-color", content: "#F9FAFB" },
      { title: "Top5 ob 5 — pet dnevnih miselnih ugank" },
      {
        name: "description",
        content:
          "Pet miselnih ugank v slovenščini, novih vsak dan ob 5. uri zjutraj. Enake za vse igralce.",
      },
      { name: "author", content: "Top5 ob 5" },
      { property: "og:title", content: "Top5 ob 5 — pet dnevnih miselnih ugank" },
      {
        property: "og:description",
        content:
          "Pet miselnih ugank v slovenščini, novih vsak dan ob 5. uri zjutraj. Enake za vse igralce.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "Top5 ob 5 — pet dnevnih miselnih ugank" },
      { name: "twitter:description", content: "Pet miselnih ugank v slovenščini, novih vsak dan ob 5. uri zjutraj. Enake za vse igralce." },
      { property: "og:image", content: "https://pub-bb2e103a32db4e198524a2e9ed8f35b4.r2.dev/accd0374-5e50-4605-b7d6-a62a60190069/id-preview-b79118f0--649217b8-d931-40f2-80ec-6ff3fa6ec2eb.lovable.app-1784764065885.png" },
      { name: "twitter:image", content: "https://pub-bb2e103a32db4e198524a2e9ed8f35b4.r2.dev/accd0374-5e50-4605-b7d6-a62a60190069/id-preview-b79118f0--649217b8-d931-40f2-80ec-6ff3fa6ec2eb.lovable.app-1784764065885.png" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "icon", href: "/favicon.ico", type: "image/x-icon" },
      { rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Source+Serif+4:opsz,wght@8..60,400;8..60,600;8..60,700;8..60,800;8..60,900&family=Libre+Franklin:wght@400;500;600;700;800&display=swap",
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="sl">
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
    let cancelled = false;
    let sub: { data: { subscription: { unsubscribe: () => void } } } | null = null;

    // Dynamic import so the browser-only supabase client stays out of SSR-time module graph work.
    import("@/integrations/supabase/client").then(({ supabase }) => {
      if (cancelled) return;
      sub = supabase.auth.onAuthStateChange((event) => {
        if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "USER_UPDATED") return;
        router.invalidate();
        if (event !== "SIGNED_OUT") queryClient.invalidateQueries();
      });
    }).catch(() => {});
    return () => { cancelled = true; sub?.data.subscription.unsubscribe(); };
  }, [queryClient, router]);
  return (
    <QueryClientProvider client={queryClient}>
      <SplashScreen />
      <Outlet />
      <StreakToaster />
    </QueryClientProvider>
  );
}
