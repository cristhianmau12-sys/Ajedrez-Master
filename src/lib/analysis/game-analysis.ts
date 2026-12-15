/**
 * Análisis completo de una partida con Stockfish. Todo lo que se informa (evaluaciones,
 * mejores jugadas, variantes) procede del motor y se valida con chess.js.
 */
import { Chess, type PieceSymbol } from "chess.js";
import type { UciEngine } from "../engine/engine";
import { toWhitePov } from "../engine/uci";
import {
  classifyMove,
  gameAccuracy,
  moveAccuracy,
  scoreToCp,
  winPercent,
  type MoveClass,
} from "../chess/accuracy";
import { type GamePhase, hangingPieces, kingSafety, phaseOf, development, pawnStructure } from "../chess/features";
import { detectMotifs, type Motif, uciLineToSan } from "../chess/motifs";
import { detectOpening, type OpeningInfo } from "../chess/openings";
import type { Color } from "../chess/types";

export type Score = { cp?: number; mate?: number };

export type AltLine = { uci: string; san: string; line: string[]; score: Score; win: number };

export type MistakeCategory =
  | "tactics"
  | "hanging-piece"
  | "king-safety"
  | "calculation"
  | "strategy"
  | "opening"
  | "endgame";

export const CATEGORY_ES: Record<MistakeCategory, string> = {
  tactics: "Táctica",
  "hanging-piece": "Piezas sin defensa",
  "king-safety": "Seguridad del rey",
  calculation: "Cálculo",
  strategy: "Estrategia",
  opening: "Apertura",
  endgame: "Finales",
};

export type AnalyzedMove = {
  ply: number; // 0 = primera jugada de blancas
  color: Color;
  san: string;
  uci: string;
  fenBefore: string;
  fenAfter: string;
  phase: GamePhase;
  evalBefore: Score; // perspectiva de blancas
  evalAfter: Score;
  winBefore: number; // perspectiva del jugador que mueve
  winAfter: number;
  winDrop: number;
  accuracy: number;
  classification: MoveClass;
  best: AltLine | null;
  alternatives: AltLine[];
  bestMotifs: Motif[];
  playedMotifs: Motif[];
  /** Mejor respuesta del rival tras la jugada realizada (refutación). */
  refutation: { san: string[]; motifs: Motif[]; details: string[] } | null;
  missedOpportunity: boolean;
  categories: MistakeCategory[];
  notes: string[];
};

export type PhaseSummary = { accuracy: number | null; moves: number; errors: number };

export type GameAnalysis = {
  version: 1;
  depth: number;
  playerColor: Color;
  opening: OpeningInfo | null;
  moves: AnalyzedMove[];
  evals: Score[]; // n+1 evaluaciones (perspectiva de blancas)
  accuracy: { w: number | null; b: number | null };
  counts: Record<Color, Record<MoveClass, number>>;
  phases: Record<GamePhase, PhaseSummary>;
  criticalMoments: number[]; // índices de plies
  missedOpportunities: number[];
  strategicIssues: string[];
};

const TACTICAL: Motif[] = ["mate", "fork", "pin", "skewer", "discovered-attack", "captures-hanging", "wins-material"];

function terminalScore(chess: Chess): Score | null {
  // Mate: pierde el bando al turno (perspectiva de blancas).
  if (chess.isCheckmate()) return { cp: chess.turn() === "w" ? -10000 : 10000 };
  if (chess.isDraw() || chess.isStalemate()) return { cp: 0 };
  return null;
}

function winFromWhite(score: Score, color: Color) {
  const w = winPercent(scoreToCp(score));
  return color === "w" ? w : 100 - w;
}

export type AnalyseGameOptions = {
  depth?: number;
  multipv?: number;
  playerColor: Color;
  startFen?: string;
  onProgress?: (done: number, total: number) => void;
  signal?: { cancelled: boolean };
};

export async function analyseGame(
  engine: UciEngine,
  sanMoves: string[],
  opts: AnalyseGameOptions,
): Promise<GameAnalysis> {
  const depth = opts.depth ?? 12;
  const multipv = opts.multipv ?? 3;
  const chess = opts.startFen ? new Chess(opts.startFen) : new Chess();
  const fens: string[] = [chess.fen()];
  const ucis: string[] = [];
  const sans: string[] = [];
  for (const s of sanMoves) {
    const m = chess.move(s);
    ucis.push(m.from + m.to + (m.promotion ?? ""));
    sans.push(m.san);
    fens.push(chess.fen());
  }

  // 1) Evaluar todas las posiciones.
  type PosEval = { score: Score; lines: AltLine[] };
  const posEvals: PosEval[] = [];
  for (let i = 0; i < fens.length; i++) {
    if (opts.signal?.cancelled) throw new Error("cancelled");
    const fen = fens[i];
    const c = new Chess(fen);
    const term = terminalScore(c);
    if (term) {
      posEvals.push({ score: term, lines: [] });
    } else {
      const res = await engine.analyse(fen, { depth, multipv });
      const turn = c.turn();
      const lines: AltLine[] = [];
      for (const l of res.lines) {
        const san = uciLineToSan(fen, l.pv.slice(0, 10));
        if (!san || san.length === 0) continue; // nunca aceptamos variantes ilegales
        const score = toWhitePov(l, turn);
        lines.push({ uci: l.pv[0], san: san[0], line: san, score, win: winFromWhite(score, turn) });
      }
      posEvals.push({ score: lines[0]?.score ?? { cp: 0 }, lines });
    }
    opts.onProgress?.(i + 1, fens.length);
  }

  // 2) Evaluar cada jugada.
  const moves: AnalyzedMove[] = [];
  const startTurn: Color = new Chess(fens[0]).turn();
  for (let i = 0; i < ucis.length; i++) {
    const color: Color = i % 2 === 0 ? startTurn : startTurn === "w" ? "b" : "w";
    const fenBefore = fens[i];
    const fenAfter = fens[i + 1];
    const before = posEvals[i];
    const after = posEvals[i + 1];
    const winBefore = winFromWhite(before.score, color);
    const winAfter = winFromWhite(after.score, color);
    const best = before.lines[0] ?? null;
    const isBest = !!best && best.uci === ucis[i];
    const winDrop = Math.max(0, winBefore - winAfter);
    const classification = classifyMove(winDrop, isBest);
    const bestMotifs = best ? (detectMotifs(fenBefore, best.uci)?.motifs ?? []) : [];
    const played = detectMotifs(fenBefore, ucis[i]);
    const refLine = after.lines[0];
    let refutation: AnalyzedMove["refutation"] = null;
    if (refLine) {
      const rm = detectMotifs(fenAfter, refLine.uci);
      refutation = { san: refLine.line.slice(0, 6), motifs: rm?.motifs ?? [], details: rm?.details ?? [] };
    }
    const phase = phaseOf(new Chess(fenBefore), i);

    const missedOpportunity =
      !isBest &&
      !!best &&
      bestMotifs.some((m) => TACTICAL.includes(m)) &&
      best.win - winAfter >= 10 &&
      best.win >= 60;

    const categories = new Set<MistakeCategory>();
    const notes: string[] = [];
    if (classification === "mistake" || classification === "blunder" || classification === "inaccuracy") {
      const afterChess = new Chess(fenAfter);
      const hangingAfter = hangingPieces(afterChess, color);
      const refCaptures = refLine ? refutationCapturesHanging(fenAfter, refLine.uci, hangingAfter.map((h) => h.square)) : false;
      if (refCaptures) {
        categories.add("hanging-piece");
        notes.push("dejó una pieza sin protección suficiente");
      }
      if (refutation && refutation.motifs.some((m) => TACTICAL.includes(m))) categories.add("tactics");
      if (missedOpportunity) categories.add("tactics");
      const ksBefore = kingSafety(new Chess(fenBefore), color).score;
      const ksAfter = kingSafety(afterChess, color).score;
      if (refutation?.motifs.includes("mate") || ksBefore - ksAfter >= 20) {
        categories.add("king-safety");
        notes.push("debilitó la seguridad de su rey");
      }
      // Fallo de cálculo: el castigo no es inmediato (no captura ni jaque en la primera respuesta)
      if (refutation && refLine && !refutation.motifs.some((m) => TACTICAL.includes(m) || m === "check") && winDrop >= 10) {
        categories.add("calculation");
      }
      if (phase === "opening") categories.add("opening");
      if (phase === "endgame") categories.add("endgame");
      if (categories.size === 0 || (categories.size === 1 && (phase === "opening" || phase === "endgame"))) {
        categories.add("strategy");
      }
    }

    moves.push({
      ply: i,
      color,
      san: sans[i],
      uci: ucis[i],
      fenBefore,
      fenAfter,
      phase,
      evalBefore: before.score,
      evalAfter: after.score,
      winBefore,
      winAfter,
      winDrop,
      accuracy: moveAccuracy(winBefore, winAfter),
      classification,
      best,
      alternatives: before.lines.slice(1),
      bestMotifs,
      playedMotifs: played?.motifs ?? [],
      refutation,
      missedOpportunity,
      categories: [...categories],
      notes,
    });
  }

  // 3) Resumen.
  const winsWhite = posEvals.map((p) => winPercent(scoreToCp(p.score)));
  const counts = { w: emptyCounts(), b: emptyCounts() };
  for (const m of moves) counts[m.color][m.classification]++;

  const phases: Record<GamePhase, PhaseSummary> = {
    opening: { accuracy: null, moves: 0, errors: 0 },
    middlegame: { accuracy: null, moves: 0, errors: 0 },
    endgame: { accuracy: null, moves: 0, errors: 0 },
  };
  for (const ph of Object.keys(phases) as GamePhase[]) {
    const mine = moves.filter((m) => m.color === opts.playerColor && m.phase === ph);
    phases[ph].moves = mine.length;
    phases[ph].errors = mine.filter((m) => m.classification === "mistake" || m.classification === "blunder").length;
    if (mine.length) {
      const hm = mine.length / mine.reduce((a, m) => a + 1 / Math.max(m.accuracy, 1e-3), 0);
      const am = mine.reduce((a, m) => a + m.accuracy, 0) / mine.length;
      phases[ph].accuracy = Math.round(((hm + am) / 2) * 10) / 10;
    }
  }

  const criticalMoments = moves
    .map((m, i) => ({ i, swing: m.winDrop }))
    .filter((x) => x.swing >= 10)
    .sort((a, b) => b.swing - a.swing)
    .slice(0, 4)
    .map((x) => x.i)
    .sort((a, b) => a - b);

  const missedOpportunities = moves
    .map((m, i) => (m.missedOpportunity && m.color === opts.playerColor ? i : -1))
    .filter((i) => i >= 0);

  return {
    version: 1,
    depth,
    playerColor: opts.playerColor,
    opening: opts.startFen ? null : detectOpening(sans),
    moves,
    evals: posEvals.map((p) => p.score),
    accuracy: { w: gameAccuracy(winsWhite, "w"), b: gameAccuracy(winsWhite, "b") },
    counts,
    phases,
    criticalMoments,
    missedOpportunities,
    strategicIssues: strategicIssues(fens, opts.playerColor, startTurn),
  };
}

function emptyCounts(): Record<MoveClass, number> {
  return { best: 0, excellent: 0, good: 0, inaccuracy: 0, mistake: 0, blunder: 0 };
}

function refutationCapturesHanging(fen: string, uci: string, hanging: string[]): boolean {
  const c = new Chess(fen);
  try {
    const m = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] as PieceSymbol | undefined });
    return !!m.captured && hanging.includes(m.to);
  } catch {
    return false;
  }
}

/** Problemas estratégicos observables en la partida (no dependen del motor). */
function strategicIssues(fens: string[], color: Color, startTurn: Color): string[] {
  const issues: string[] = [];
  // Desarrollo al final de la apertura (ply 20 o el último disponible).
  const idx = Math.min(20, fens.length - 1);
  if (idx >= 16) {
    const c = new Chess(fens[idx]);
    const dev = development(c, color);
    if (dev.undevelopedMinors.length >= 2)
      issues.push(`Tras la jugada 10 aún tenías ${dev.undevelopedMinors.length} piezas menores sin desarrollar (${dev.undevelopedMinors.join(", ")}).`);
    const ks = kingSafety(c, color);
    if (!ks.castled && !ks.canCastle && ks.kingSquare[0] >= "d" && ks.kingSquare[0] <= "f")
      issues.push("Perdiste el derecho a enrocar y el rey quedó en el centro durante la apertura.");
  }
  // Estructura de peones al final.
  const last = new Chess(fens[fens.length - 1]);
  const ps = pawnStructure(last, color);
  if (ps.doubled.length >= 2) issues.push(`Terminaste con peones doblados (${ps.doubled.join(", ")}).`);
  if (ps.isolated.length >= 2) issues.push(`Terminaste con varios peones aislados (${ps.isolated.join(", ")}).`);
  if (ps.islands >= 4) issues.push(`Tu estructura quedó dividida en ${ps.islands} islas de peones.`);
  void startTurn;
  return issues;
}
