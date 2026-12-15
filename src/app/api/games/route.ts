import { authed, body, json } from "@/lib/server/http";
import { createGame, listGames, type GameInput } from "@/lib/server/repo";

export const GET = authed(async () => json({ games: listGames(500) }));

export const POST = authed(async (req: Request) => {
  const g = await body<GameInput>(req);
  if (g.mode === "imported") throw new Error("Usa la importación PGN");
  const id = createGame(g);
  return json({ id });
});
