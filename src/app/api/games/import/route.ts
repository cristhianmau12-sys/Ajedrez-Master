import { authed, body, json } from "@/lib/server/http";
import { createGame, findImportedDuplicate } from "@/lib/server/repo";
import { splitPgn, parsePgnGame } from "@/lib/chess/pgn";

/** Importa una o varias partidas PGN (p. ej. exportadas de Lichess o Chess.com). */
export const POST = authed(async (req: Request) => {
  const { pgn, playerName, playerColor } = await body<{ pgn: string; playerName?: string; playerColor?: "w" | "b" }>(req);
  if (typeof pgn !== "string" || pgn.length > 5_000_000) throw new Error("PGN no válido");
  const ids: number[] = [];
  const errors: string[] = [];
  let duplicates = 0;
  for (const [i, chunk] of splitPgn(pgn).slice(0, 500).entries()) {
    try {
      const g = parsePgnGame(chunk);
      let color: "w" | "b" = playerColor ?? "w";
      if (playerName) {
        const n = playerName.toLowerCase();
        if (g.headers.White?.toLowerCase() === n) color = "w";
        else if (g.headers.Black?.toLowerCase() === n) color = "b";
      }
      const opp = color === "w" ? g.headers.Black : g.headers.White;
      const date = g.headers.UTCDate || g.headers.Date;
      const parsed = date && /^\d{4}\.\d{2}\.\d{2}$/.test(date) ? Date.parse(date.replace(/\./g, "-")) : NaN;
      const createdAt = Number.isNaN(parsed) ? undefined : parsed;
      if (findImportedDuplicate(g.moves, opp || "Desconocido", createdAt) !== null) {
        duplicates++;
        continue;
      }
      ids.push(
        createGame({
          mode: "imported",
          playerColor: color,
          opponent: opp || "Desconocido",
          opponentElo: null,
          result: ["1-0", "0-1", "1/2-1/2"].includes(g.result) ? g.result : "*",
          termination: g.headers.Termination ?? null,
          startFen: g.startFen,
          moves: g.moves,
          pgn: chunk.trim(),
          durationSec: 0,
          createdAt,
        }),
      );
    } catch (e) {
      errors.push(`Partida ${i + 1}: ${e instanceof Error ? e.message : "no válida"}`);
    }
  }
  return json({ imported: ids.length, ids, duplicates, errors: errors.slice(0, 20) });
});
