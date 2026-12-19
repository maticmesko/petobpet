import { supabase } from "@/integrations/supabase/client";
/** E-naslov prijavljenega igralca, če je prijavljen. */
export async function signedInEmail(): Promise<string | null> {
  const { data } = await supabase.auth.getSession();
  return data.session?.user.email ?? null;
}
