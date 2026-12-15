import { authed, body, json } from "@/lib/server/http";
import { recordLessonResult } from "@/lib/server/repo";

export const POST = authed(async (req: Request, ctx: RouteContext<"/api/lessons/[id]">) => {
  const { id } = await ctx.params;
  const b = await body<{ score: number; review?: boolean }>(req);
  return json(recordLessonResult(id, Number(b.score), !!b.review));
});
