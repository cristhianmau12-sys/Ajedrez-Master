"use client";
/**
 * Lógica del entrenador en partida (modo aprendizaje): evalúa la jugada del alumno comparando
 * el análisis de Stockfish antes y después, y construye una jugada analizada compatible con el informe.
 */
import { Chess, type PieceSymbol } from "chess.js";
import type { AnalyzedMove, AltLine } from "@/lib/analysis/game-analysis";
import { classifyMove, moveAccuracy, scoreToCp, winPercent } from "@/lib/chess/accuracy";
import { detectMotifs, uciLineToSan } from "@/lib/chess/motifs";
import { phaseOf } from "@/lib/chess/features";
import { toWhitePov, type AnalysisResult } from "@/lib/engine/uci";

export function linesFrom(res: AnalysisResult): AltLine[] {
  const turn = new Chess(res.fen).turn();
  const out: AltLine[] = [];
  for (const l of res.lines) {
    const san = uciLineToSan(res.fen, l.pv.slice(0, 10));
    if (!san?.length) continue;
    const score = toWhitePov(l, turn);
    const w = winPercent(scoreToCp(score));
    out.push({ uci: l.pv[0], san: san[0], line: san, score, win: turn === "w" ? w : 100 - w });
  }
  return out;
}

/** Puntuación (perspectiva de blancas) de una posición, incluyendo finales de partida. */
export function positionScore(fen: string, res: AnalysisResult | null): { cp?: number; mate?: number } {
  const c = new Chess(fen);
  if (c.isCheckmate()) return { cp: c.turn() === "w" ? -10000 : 10000 };
  if (c.isDraw() || c.isStalemate()) return { cp: 0 };
  const l = res?.lines[0];
  return l ? toWhitePov(l, c.turn()) : { cp: 0 };
}

export function evaluateMove(fenBefore: string, uci: string, before: AnalysisResult, after: AnalysisResult | null, ply: number): AnalyzedMove {
  const c = new Chess(fenBefore);
  const color = c.turn();
  const mv = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] as PieceSymbol | undefined });
  const fenAfter = c.fen();
  const bLines = linesFrom(before);
  const evalBefore = positionScore(fenBefore, before);
  const evalAfter = positionScore(fenAfter, after);
  const pov = (s: { cp?: number; mate?: number }) => {
    const w = winPercent(scoreToCp(s));
    return color === "w" ? w : 100 - w;
  };
  const winBefore = pov(evalBefore);
  const winAfter = pov(evalAfter);
  const best = bLines[0] ?? null;
  const isBest = !!best && best.uci === uci;
  const winDrop = Math.max(0, winBefore - winAfter);
  const aLines = after ? linesFrom(after) : [];
  const ref = aLines[0];
  const rm = ref ? detectMotifs(fenAfter, ref.uci) : null;
  return {
    ply,
    color,
    san: mv.san,
    uci,
    fenBefore,
    fenAfter,
    phase: phaseOf(new Chess(fenBefore), ply),
    evalBefore,
    evalAfter,
    winBefore,
    winAfter,
    winDrop,
    accuracy: moveAccuracy(winBefore, winAfter),
    classification: classifyMove(winDrop, isBest),
    best,
    alternatives: bLines.slice(1),
    bestMotifs: best ? (detectMotifs(fenBefore, best.uci)?.motifs ?? []) : [],
    playedMotifs: detectMotifs(fenBefore, uci)?.motifs ?? [],
    refutation: ref ? { san: ref.line.slice(0, 6), motifs: rm?.motifs ?? [], details: rm?.details ?? [] } : null,
    missedOpportunity: false,
    categories: [],
    notes: [],
  };
}
