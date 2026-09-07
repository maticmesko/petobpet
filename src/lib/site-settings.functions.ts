// Javne in admin server funkcije za splošne nastavitve strani.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

/** Javno: ali je arhiv preteklih izdaj odprt. */
export const getSiteSettings = createServerFn({ method: "GET" }).handler(async () => {
  const { isArchiveEnabled } = await import("./site-settings.server");
  return { archiveEnabled: await isArchiveEnabled() };
});

/** Admin: vklopi ali izklopi arhiv. */
export const adminSetArchiveEnabled = createServerFn({ method: "POST" })
  .inputValidator((data: { enabled: boolean }) =>
    z.object({ enabled: z.boolean() }).parse(data),
  )
  .handler(async ({ data }) => {
    const { requireAdmin } = await import("./admin-auth.server");
    await requireAdmin();
    const { setArchiveEnabled } = await import("./site-settings.server");
    return setArchiveEnabled(data.enabled);
  });
