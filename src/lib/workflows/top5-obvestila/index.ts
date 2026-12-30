/**
 * Časovnik opomnikov: vsakih 15 minut izvede en prehod razporejevalnika.
 * Prehod sam odloči, kdo je na vrsti, in nikoli ne pošlje dvakrat, zato je ponovitev varna.
 */
import { createWorkflow } from "@lovable.dev/workflows-sdk";
import { runScheduledNotifications } from "@/lib/notify/run.server";

export const top5Obvestila = createWorkflow({
  id: "top5-obvestila",
  version: "v1",
  description:
    "Sends the reminders that are due right now (push notifications and reminder emails).",
}).handler(async (ctx) => {
  const result = await ctx.step(
    "run-notifications",
    async () => {
      const r = await runScheduledNotifications();
      const out = { day: r.day, minute: r.minute, sent: r.sent, failed: r.failed };
      console.log("[top5-obvestila]", JSON.stringify(out));
      return out;
    },
    {
      timeout: 600000,
      meta: {
        title: "Send due reminders",
        description: `Runs one pass of the reminder scheduler and records how many reminders were sent and how many failed.
- Does nothing at night, before 7:15 and after 21:45 Slovenian time.
- Sends push notifications to players who turned them on, and reminder emails to signed-in players who opted in and have no push notifications.
- Skips anyone who already got that reminder today, so a repeated pass never sends twice.
- Stops after 10 minutes at the latest; the next pass continues with whoever is still due.`,
      },
    },
  );
  return result;
});
