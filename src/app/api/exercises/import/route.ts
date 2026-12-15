import { authed, body, json } from "@/lib/server/http";
import { addPuzzles } from "@/lib/server/repo";
import { parseLichessPuzzleCsv } from "@/lib/training/lichess-puzzles";

/**
 * Importa puzzles de la base de datos CC0 de Lichess (lichess_db_puzzle.csv, descomprimido).
 * Cada puzzle se valida con chess.js antes de guardarse.
 */
export const POST = authed(async (req: Request) => {
  const b = await body<{ csv: string; themes?: string[]; maxRating?: number; minRating?: number; limit?: number }>(req);
  if (typeof b.csv !== "string") throw new Error("CSV no válido");
  const parsed = parseLichessPuzzleCsv(b.csv, {
    themes: b.themes,
    minRating: b.minRating,
    maxRating: b.maxRating,
    limit: Math.min(5000, b.limit ?? 1000),
  });
  const added = addPuzzles(parsed.puzzles);
  return json({ added, skipped: parsed.skipped, invalid: parsed.invalid });
});
