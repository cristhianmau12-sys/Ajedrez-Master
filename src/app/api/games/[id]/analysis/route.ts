import { authed, body, json } from "@/lib/server/http";
import { saveAnalysis } from "@/lib/server/repo";
import type { GameAnalysis } from "@/lib/analysis/game-analysis";
import { validateAnalysis } from "@/lib/server/validate-analysis";

export const POST = authed(async (req: Request, ctx: RouteContext<"/api/games/[id]/analysis">) => {
  const { id } = await ctx.params;
  const a = await body<GameAnalysis>(req);
  validateAnalysis(a);
  return json(saveAnalysis(Number(id), a));
});
