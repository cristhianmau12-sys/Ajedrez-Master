import type { Color, PieceSymbol, Square } from "chess.js";

export type { Color, PieceSymbol, Square };

export const PIECE_VALUE: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

export const PIECE_NAME_ES: Record<PieceSymbol, string> = {
  p: "peón",
  n: "caballo",
  b: "alfil",
  r: "torre",
  q: "dama",
  k: "rey",
};

export const COLOR_NAME_ES: Record<Color, string> = { w: "blancas", b: "negras" };

export const other = (c: Color): Color => (c === "w" ? "b" : "w");

export const FILES = ["a", "b", "c", "d", "e", "f", "g", "h"] as const;

export function sq(file: number, rank: number): Square {
  return `${FILES[file]}${rank + 1}` as Square;
}

export function fileOf(s: Square): number {
  return s.charCodeAt(0) - 97;
}

export function rankOf(s: Square): number {
  return Number(s[1]) - 1;
}

export const ALL_SQUARES: Square[] = (() => {
  const out: Square[] = [];
  for (let r = 7; r >= 0; r--) for (let f = 0; f < 8; f++) out.push(sq(f, r));
  return out;
})();
