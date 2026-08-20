import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const gameKeySchema = z.enum([
  "povezave",
  "casovnica",
  "vijuga",
  "odmev",
  "planinka",
  "flux",
  "mini",
  "midi",
  "skandi",
]);

/** Public: kateri ključi iger na dani datum niso na voljo. */
export const getDisabledGames = createServerFn({ method: "POST" })
  .inputValidator((data: { date: string }) => z.object({ date: dateSchema }).parse(data))
  .handler(async ({ data }) => {
    const { disabledKeysFor } = await import("./availability.server");
    return { disabled: await disabledKeysFor(data.date) };
  });

/* ============================ ADMIN ============================ */

export const adminAvailability = createServerFn({ method: "POST" })
  .inputValidator((data: { from?: string; to?: string }) =>
    z.object({ from: dateSchema.optional(), to: dateSchema.optional() }).parse(data ?? {}),
  )
  .handler(async ({ data }) => {
    const { requireAdmin } = await import("./admin-auth.server");
    await requireAdmin();
    const { loadGameSwitches, loadDisabledDays } = await import("./availability.server");
    const [switches, days] = await Promise.all([
      loadGameSwitches(),
      loadDisabledDays(data.from, data.to),
    ]);
    return { switches, days };
  });

export const adminSetGameSwitch = createServerFn({ method: "POST" })
  .inputValidator((data: { gameKey: string; isVisible: boolean }) =>
    z.object({ gameKey: gameKeySchema, isVisible: z.boolean() }).parse(data),
  )
  .handler(async ({ data }) => {
    const { requireAdmin } = await import("./admin-auth.server");
    await requireAdmin();
    const { saveGameSwitch } = await import("./availability.server");
    return saveGameSwitch(data);
  });

export const adminSetDayDisabled = createServerFn({ method: "POST" })
  .inputValidator((data: { gameKey: string; date: string; disabled: boolean; reason?: string }) =>
    z
      .object({
        gameKey: gameKeySchema,
        date: dateSchema,
        disabled: z.boolean(),
        reason: z.string().max(300).optional(),
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    const { requireAdmin } = await import("./admin-auth.server");
    await requireAdmin();
    const { setDayDisabled } = await import("./availability.server");
    return setDayDisabled(data);
  });
