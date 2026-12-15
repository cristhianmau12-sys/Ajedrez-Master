import { authed } from "@/lib/server/http";
import { exportAll, listGames } from "@/lib/server/repo";
import { buildPgn } from "@/lib/chess/pgn";

/** Exporta todas tus partidas (PGN) o una copia completa de tus datos (JSON). */
export const GET = authed(async (req: Request) => {
  const type = new URL(req.url).searchParams.get("type") ?? "json";
  const stamp = new Date().toISOString().slice(0, 10);
  if (type === "pgn") {
    const pgn = listGames(100000)
      .reverse()
      .map((g) => {
        if (g.pgn && g.mode === "imported") return g.pgn;
        const me = "Yo";
        return buildPgn({
          moves: g.moves,
          white: g.player_color === "w" ? me : g.opponent,
          black: g.player_color === "b" ? me : g.opponent,
          result: g.result,
          date: new Date(g.created_at),
          startFen: g.start_fen,
          extra: { Mode: g.mode, ...(g.opening_name ? { Opening: g.opening_name, ECO: g.opening_eco ?? "" } : {}) },
        });
      })
      .join("\n\n");
    return new Response(pgn, {
      headers: {
        "content-type": "application/x-chess-pgn; charset=utf-8",
        "content-disposition": `attachment; filename="chess-master-partidas-${stamp}.pgn"`,
      },
    });
  }
  return new Response(JSON.stringify(exportAll(), null, 1), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="chess-master-copia-${stamp}.json"`,
    },
  });
});
