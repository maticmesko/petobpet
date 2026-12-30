// Social Studio — strežniške funkcije (samo admin).
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

async function guard() {
  const { requireAdmin } = await import("./admin-auth.server");
  await requireAdmin();
}

export const socialWeeklyStats = createServerFn({ method: "POST" })
  .inputValidator((data: { date: string }) => z.object({ date: dateSchema }).parse(data))
  .handler(async ({ data }) => {
    await guard();
    const { weeklyStats } = await import("./social.server");
    return { stats: await weeklyStats(data.date) };
  });

export const socialListAssets = createServerFn({ method: "POST" })
  .inputValidator((data?: { limit?: number }) =>
    z.object({ limit: z.number().int().min(1).max(200).optional() }).parse(data ?? {}),
  )
  .handler(async ({ data }) => {
    await guard();
    const { listAssets } = await import("./social.server");
    return { items: await listAssets(data.limit ?? 60) };
  });

export const socialSaveAsset = createServerFn({ method: "POST" })
  .inputValidator(
    (data: {
      date: string;
      kind: string;
      gameKey?: string | null;
      format: string;
      title: string;
      captionIg?: string | null;
      captionFb?: string | null;
      dataUrl: string;
    }) =>
      z
        .object({
          date: dateSchema,
          kind: z.string().min(1).max(60),
          gameKey: z.string().max(30).nullable().optional(),
          format: z.string().min(1).max(20),
          title: z.string().min(1).max(200),
          captionIg: z.string().max(4000).nullable().optional(),
          captionFb: z.string().max(4000).nullable().optional(),
          dataUrl: z.string().min(64).max(20_000_000),
        })
        .parse(data),
  )
  .handler(async ({ data }) => {
    await guard();
    const { saveAsset } = await import("./social.server");
    return saveAsset(data);
  });

export const socialSetAssetStatus = createServerFn({ method: "POST" })
  .inputValidator((data: { id: string; status: string }) =>
    z
      .object({ id: z.string().uuid(), status: z.enum(["pripravljeno", "objavljeno", "arhiv"]) })
      .parse(data),
  )
  .handler(async ({ data }) => {
    await guard();
    const { setAssetStatus } = await import("./social.server");
    return setAssetStatus(data.id, data.status);
  });

export const socialDeleteAsset = createServerFn({ method: "POST" })
  .inputValidator((data: { id: string }) => z.object({ id: z.string().uuid() }).parse(data))
  .handler(async ({ data }) => {
    await guard();
    const { deleteAsset } = await import("./social.server");
    return deleteAsset(data.id);
  });

export const socialAiCaptions = createServerFn({ method: "POST" })
  .inputValidator((data: { brief: string; tone: string; variants?: number }) =>
    z
      .object({
        brief: z.string().min(4).max(3000),
        tone: z.string().min(2).max(40),
        variants: z.number().int().min(1).max(5).optional(),
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    await guard();
    const { aiCaptions } = await import("./social.server");
    return aiCaptions({ brief: data.brief, tone: data.tone, variants: data.variants ?? 3 });
  });

export const socialDailyInsights = createServerFn({ method: "POST" })
  .inputValidator((data: { date: string }) => z.object({ date: dateSchema }).parse(data))
  .handler(async ({ data }) => {
    await guard();
    const { dailyInsights } = await import("./social.server");
    return { insights: await dailyInsights(data.date) };
  });
