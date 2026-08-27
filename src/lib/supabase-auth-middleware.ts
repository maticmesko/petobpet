import { createMiddleware } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";

/**
 * Zamenjava za generirani `attachSupabaseAuth`.
 * Če seje ni mogoče prebrati (npr. zamik ure na napravi -> "JWT issued at future"),
 * klic serverFn nadaljujemo brez žetona namesto da bi vrgli napako in podrli stran.
 */
export const attachSupabaseAuthSafe = createMiddleware({ type: "function" }).client(
  async ({ next }) => {
    let token: string | undefined;
    try {
      const { data, error } = await supabase.auth.getSession();
      if (!error) token = data.session?.access_token;
    } catch (e) {
      console.warn("[auth] seje ni bilo mogoče prebrati", e);
    }
    return next({ headers: token ? { Authorization: `Bearer ${token}` } : {} });
  },
);
