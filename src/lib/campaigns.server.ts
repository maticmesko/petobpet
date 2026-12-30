/**
 * E-poštne kampanje: izbira seznama prejemnikov, predogled vsebine,
 * takojšnje pošiljanje ali načrtovanje na določen datum in uro.
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { sendEmail, unsubscribeUrl, SITE_URL } from "@/lib/email.server";
import { marketingEmail } from "@/lib/email-templates.server";

export type CampaignAudience = "marketing" | "opomniki" | "vsi";
export type CampaignStatus = "nacrtovano" | "poslano" | "preklicano" | "napaka";

export type CampaignRow = {
  id: string;
  subject: string;
  body: string;
  audience: string;
  status: string;
  scheduled_at: string | null;
  sent_at: string | null;
  created_at: string;
  recipients_count: number;
  failed_count: number;
  error: string | null;
};

const AUDIENCE_LABELS: Record<CampaignAudience, string> = {
  marketing: "Privolitev za obvestila",
  opomniki: "Privolitev za opomnike",
  vsi: "Vsi kontakti v bazi",
};

export function audienceLabel(a: string): string {
  return AUDIENCE_LABELS[a as CampaignAudience] ?? a;
}

type Contact = { user_id: string; email: string; unsubscribe_token: string };

async function audienceContacts(audience: CampaignAudience): Promise<Contact[]> {
  let q = supabaseAdmin.from("email_contacts").select("user_id, email, unsubscribe_token");
  if (audience === "marketing") q = q.eq("marketing_opt_in", true);
  if (audience === "opomniki") q = q.eq("reminders_opt_in", true);
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return (data ?? []) as Contact[];
}

/** Število prejemnikov po seznamu. */
export async function audienceCounts(): Promise<Record<CampaignAudience, number>> {
  const base = () =>
    supabaseAdmin.from("email_contacts").select("*", { count: "exact", head: true });
  const [vsi, marketing, opomniki] = await Promise.all([
    base(),
    base().eq("marketing_opt_in", true),
    base().eq("reminders_opt_in", true),
  ]);
  return {
    vsi: vsi.count ?? 0,
    marketing: marketing.count ?? 0,
    opomniki: opomniki.count ?? 0,
  };
}

/** Predogled: HTML in besedilna različica sporočila, kot ga bo videl prejemnik. */
export function renderCampaignPreview(args: { subject: string; body: string }) {
  const tpl = marketingEmail({
    subject: args.subject,
    body: args.body,
    unsubscribeUrl: `${SITE_URL}/api/public/odjava?token=predogled&vrsta=marketing`,
  });
  return { subject: tpl.subject, html: tpl.html, text: tpl.text };
}

/** Seznam kampanj (načrtovane najprej, nato zgodovina). */
export async function listCampaigns(limit = 60): Promise<CampaignRow[]> {
  const { data, error } = await supabaseAdmin
    .from("email_campaigns")
    .select(
      "id, subject, body, audience, status, scheduled_at, sent_at, created_at, recipients_count, failed_count, error",
    )
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(error.message);
  return (data ?? []) as CampaignRow[];
}

/** Testno sporočilo na en naslov (ne šteje kot kampanja). */
export async function sendCampaignTest(args: { subject: string; body: string; to: string }) {
  const tpl = renderCampaignPreview(args);
  const r = await sendEmail({
    to: args.to,
    subject: `[TEST] ${tpl.subject}`,
    html: tpl.html,
    text: tpl.text,
    kind: "marketing-test",
  });
  return {
    sent: r.ok ? 1 : 0,
    failed: r.ok ? 0 : 1,
    test: true as const,
    error: r.ok ? null : r.error,
  };
}

/** Načrtuj kampanjo na določen čas (ISO). */
export async function scheduleCampaign(args: {
  subject: string;
  body: string;
  audience: CampaignAudience;
  scheduledAt: string;
}) {
  const { data, error } = await supabaseAdmin
    .from("email_campaigns")
    .insert({
      subject: args.subject,
      body: args.body,
      audience: args.audience,
      status: "nacrtovano",
      scheduled_at: args.scheduledAt,
      sent_at: null,
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  return { ok: true as const, id: data.id, scheduledAt: args.scheduledAt };
}

/** Prekliči načrtovano kampanjo. */
export async function cancelCampaign(id: string) {
  const { error } = await supabaseAdmin
    .from("email_campaigns")
    .update({ status: "preklicano" })
    .eq("id", id)
    .eq("status", "nacrtovano");
  if (error) throw new Error(error.message);
  return { ok: true as const };
}

async function deliver(args: { subject: string; body: string; audience: CampaignAudience }) {
  const contacts = await audienceContacts(args.audience);
  let sent = 0;
  let failed = 0;
  for (const c of contacts) {
    const unsub = unsubscribeUrl(
      c.unsubscribe_token,
      args.audience === "opomniki" ? "opomniki" : "marketing",
    );
    const tpl = marketingEmail({ subject: args.subject, body: args.body, unsubscribeUrl: unsub });
    const r = await sendEmail({
      to: c.email,
      subject: tpl.subject,
      html: tpl.html,
      text: tpl.text,
      kind: "marketing",
      userId: c.user_id,
      headers: { "List-Unsubscribe": `<${unsub}>` },
    });
    if (r.ok) sent++;
    else failed++;
    await new Promise((res) => setTimeout(res, 120)); // nežno do omejitev Resenda
  }
  return { sent, failed, total: contacts.length };
}

/** Pošlji kampanjo takoj in jo zapiši v zgodovino. */
export async function sendCampaignNow(args: {
  subject: string;
  body: string;
  audience: CampaignAudience;
}) {
  const { sent, failed } = await deliver(args);
  await supabaseAdmin.from("email_campaigns").insert({
    subject: args.subject,
    body: args.body,
    audience: args.audience,
    status: failed > 0 && sent === 0 ? "napaka" : "poslano",
    sent_at: new Date().toISOString(),
    recipients_count: sent,
    failed_count: failed,
  });
  return { sent, failed, test: false as const };
}

/** Cron: pošlji vse načrtovane kampanje, katerih čas je že prišel. */
export async function dispatchDueCampaigns(): Promise<{
  processed: number;
  sent: number;
  failed: number;
}> {
  const now = new Date().toISOString();
  const { data, error } = await supabaseAdmin
    .from("email_campaigns")
    .select("id, subject, body, audience")
    .eq("status", "nacrtovano")
    .lte("scheduled_at", now)
    .order("scheduled_at", { ascending: true })
    .limit(5);
  if (error) throw new Error(error.message);

  let processed = 0;
  let sentTotal = 0;
  let failedTotal = 0;

  for (const c of data ?? []) {
    // Zaklep: samo tisti, ki uspešno prevzame vrstico, jo pošlje.
    const claim = await supabaseAdmin
      .from("email_campaigns")
      .update({ status: "poslano", sent_at: new Date().toISOString() })
      .eq("id", c.id)
      .eq("status", "nacrtovano")
      .select("id");
    if ((claim.data?.length ?? 0) === 0) continue;

    try {
      const r = await deliver({
        subject: c.subject,
        body: c.body,
        audience: (c.audience as CampaignAudience) ?? "marketing",
      });
      await supabaseAdmin
        .from("email_campaigns")
        .update({
          recipients_count: r.sent,
          failed_count: r.failed,
          status: r.sent === 0 && r.failed > 0 ? "napaka" : "poslano",
        })
        .eq("id", c.id);
      sentTotal += r.sent;
      failedTotal += r.failed;
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      await supabaseAdmin
        .from("email_campaigns")
        .update({ status: "napaka", error: msg.slice(0, 900) })
        .eq("id", c.id);
    }
    processed++;
  }

  console.log(`[kampanje] obdelano=${processed} poslano=${sentTotal} napake=${failedTotal}`);
  return { processed, sent: sentTotal, failed: failedTotal };
}
