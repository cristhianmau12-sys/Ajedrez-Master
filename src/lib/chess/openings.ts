import { Chess } from "chess.js";
import data from "@/data/openings.json";

const OPENINGS = data as unknown as Record<string, [string, string]>;

export type OpeningInfo = { eco: string; name: string; plies: number };

const epd = (fen: string) => fen.split(" ").slice(0, 4).join(" ");

/**
 * Identifica la apertura (base de datos CC0 de lichess-org/chess-openings) recorriendo la partida
 * y quedándose con la última posición conocida.
 */
export function detectOpening(sanMoves: string[], startFen?: string): OpeningInfo | null {
  const chess = startFen ? new Chess(startFen) : new Chess();
  let found: OpeningInfo | null = null;
  for (let i = 0; i < sanMoves.length && i < 40; i++) {
    try {
      chess.move(sanMoves[i]);
    } catch {
      break;
    }
    const hit = OPENINGS[epd(chess.fen())];
    if (hit) found = { eco: hit[0], name: hit[1], plies: i + 1 };
  }
  return found;
}

export function openingAt(fen: string): { eco: string; name: string } | null {
  const hit = OPENINGS[epd(fen)];
  return hit ? { eco: hit[0], name: hit[1] } : null;
}
