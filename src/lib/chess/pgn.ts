import { Chess } from "chess.js";

/** Separa un archivo PGN con varias partidas. */
export function splitPgn(text: string): string[] {
  const norm = text.replace(/\r\n?/g, "\n").trim();
  if (!norm) return [];
  const parts = norm.split(/\n\s*\n(?=\[Event |\[Site |\[White )/);
  return parts.map((p) => p.trim()).filter(Boolean);
}

export type ParsedGame = { headers: Record<string, string>; moves: string[]; result: string; startFen?: string };

export function parsePgnGame(pgn: string): ParsedGame {
  const chess = new Chess();
  chess.loadPgn(pgn);
  const headers = Object.fromEntries(
    Object.entries(chess.getHeaders()).filter(([, v]) => typeof v === "string"),
  ) as Record<string, string>;
  const moves = chess.history();
  if (!moves.length) throw new Error("La partida no tiene jugadas");
  const startFen = headers.SetUp === "1" && headers.FEN ? headers.FEN : undefined;
  return { headers, moves, result: headers.Result ?? "*", startFen };
}

export function buildPgn(opts: {
  moves: string[];
  white: string;
  black: string;
  result: string;
  date?: Date;
  event?: string;
  startFen?: string | null;
  extra?: Record<string, string>;
}): string {
  const chess = opts.startFen ? new Chess(opts.startFen) : new Chess();
  for (const m of opts.moves) chess.move(m);
  const d = opts.date ?? new Date();
  chess.setHeader("Event", opts.event ?? "Chess Master AI");
  chess.setHeader("Site", "Chess Master AI");
  chess.setHeader("Date", `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, "0")}.${String(d.getDate()).padStart(2, "0")}`);
  chess.setHeader("White", opts.white);
  chess.setHeader("Black", opts.black);
  chess.setHeader("Result", opts.result);
  if (opts.startFen) {
    chess.setHeader("SetUp", "1");
    chess.setHeader("FEN", opts.startFen);
  }
  for (const [k, v] of Object.entries(opts.extra ?? {})) chess.setHeader(k, v);
  return chess.pgn();
}
