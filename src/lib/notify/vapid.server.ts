/**
 * VAPID ključi za potisna obvestila. Strežnik jih ustvari sam ob prvi uporabi in
 * shrani v private.app_secrets (dostop le prek service role) — skrivnost nikoli ne
 * gre skozi klepet, repozitorij ali brskalnik. V brskalnik gre samo javni ključ.
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { generateVapidKeys, type VapidKeys } from "./webpush";

const SECRET_KEY = "vapid_keys";
export const VAPID_SUBJECT = "mailto:info@5ob5.si";

let cached: VapidKeys | null = null;

function parse(v: unknown): VapidKeys | null {
  if (typeof v !== "string") return null;
  try {
    const k = JSON.parse(v) as VapidKeys;
    return k.publicKey && k.privateKey ? k : null;
  } catch {
    return null;
  }
}

export async function getVapidKeys(): Promise<VapidKeys> {
  if (cached) return cached;
  const { data } = await supabaseAdmin.rpc("get_app_secret", { p_key: SECRET_KEY });
  let keys = parse(data);
  if (!keys) {
    const fresh = await generateVapidKeys();
    // Če sta hkrati ustvarila dva strežnika, obvelja prvi zapis (on conflict do nothing).
    const { data: stored, error } = await supabaseAdmin.rpc("set_app_secret_if_absent", {
      p_key: SECRET_KEY,
      p_value: JSON.stringify(fresh),
    });
    if (error) throw new Error(`VAPID ključev ni mogoče shraniti: ${error.message}`);
    keys = parse(stored);
    if (!keys) throw new Error("VAPID ključi niso veljavni");
  }
  cached = keys;
  return keys;
}
