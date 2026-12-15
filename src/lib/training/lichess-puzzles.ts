import { Chess, type PieceSymbol } from "chess.js";
import type { ImportedPuzzleLike } from "./puzzle-types";

/**
 * Lector del CSV de puzzles de Lichess (CC0, https://database.lichess.org/#puzzles).
 * Formato: PuzzleId,FEN,Moves,Rating,RatingDeviation,Popularity,NbPlays,Themes,GameUrl,OpeningTags
 * La FEN es la posición ANTES de la jugada del rival; la primera jugada de Moves es la del rival.
 */
export function parseLichessPuzzleLine(line: string): ImportedPuzzleLike | null {
  const cols = line.split(",");
  if (cols.length < 8 || cols[0] === "PuzzleId") return null;
  const [id, fen, movesStr, ratingStr, , , , themesStr] = cols;
  const moves = movesStr.trim().split(" ").filter(Boolean);
  if (moves.length < 2) return null;
  const chess = new Chess(fen);
  const apply = (u: string) => chess.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] as PieceSymbol | undefined });
  apply(moves[0]);
  const start = chess.fen();
  const line_: string[] = [];
  for (const u of moves.slice(1)) line_.push(apply(u).san);
  return {
    ref: id,
    fen: start,
    accept: [moves[1]],
    line: line_,
    themes: themesStr.trim().split(" ").filter(Boolean),
    rating: Number(ratingStr) || undefined,
  };
}

export function parseLichessPuzzleCsv(
  csv: string,
  opts: { themes?: string[]; minRating?: number; maxRating?: number; limit?: number } = {},
) {
  const puzzles: ImportedPuzzleLike[] = [];
  let skipped = 0;
  let invalid = 0;
  for (const raw of csv.split(/\r?\n/)) {
    if (!raw.trim()) continue;
    if (opts.limit && puzzles.length >= opts.limit) break;
    try {
      const p = parseLichessPuzzleLine(raw);
      if (!p) {
        skipped++;
        continue;
      }
      if (opts.minRating && (p.rating ?? 0) < opts.minRating) { skipped++; continue; }
      if (opts.maxRating && (p.rating ?? 0) > opts.maxRating) { skipped++; continue; }
      if (opts.themes?.length && !p.themes.some((t) => opts.themes!.includes(t))) { skipped++; continue; }
      puzzles.push(p);
    } catch {
      invalid++;
    }
  }
  return { puzzles, skipped, invalid };
}
