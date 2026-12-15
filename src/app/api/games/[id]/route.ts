import { authed, error, json } from "@/lib/server/http";
import { deleteGame, getGame } from "@/lib/server/repo";

export const GET = authed(async (_req: Request, ctx: RouteContext<"/api/games/[id]">) => {
  const { id } = await ctx.params;
  const g = getGame(Number(id));
  return g ? json({ game: g }) : error("Partida no encontrada", 404);
});

export const DELETE = authed(async (_req: Request, ctx: RouteContext<"/api/games/[id]">) => {
  const { id } = await ctx.params;
  deleteGame(Number(id));
  return json({ ok: true });
});
