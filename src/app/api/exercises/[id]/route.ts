import { authed, body, json } from "@/lib/server/http";
import { recordExerciseAttempt } from "@/lib/server/repo";

export const POST = authed(async (req: Request, ctx: RouteContext<"/api/exercises/[id]">) => {
  const { id } = await ctx.params;
  const b = await body<{ success: boolean; hints: number; timeMs: number }>(req);
  const next = recordExerciseAttempt(Number(id), !!b.success, Math.max(0, Number(b.hints) || 0), Math.max(0, Number(b.timeMs) || 0));
  return json({ next });
});
