import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";

// Client-only auth gate. SSR/prerender has no localStorage session, so ssr:false.
export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ location }) => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) {
      throw redirect({ to: "/prijava", search: { next: location.href } });
    }
    return { user: data.user };
  },
  component: () => <Outlet />,
});
