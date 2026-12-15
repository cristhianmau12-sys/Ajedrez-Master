import "server-only";
import { Chess, type PieceSymbol } from "chess.js";
import type { GameAnalysis } from "../analysis/game-analysis";

/**
 * Comprueba que un análisis recibido sea coherente: posiciones encadenadas, jugadas legales y
 * variantes del motor legales. Si algo no cuadra, se rechaza (nunca se guardan variantes ilegales).
 */
export function validateAnalysis(a: GameAnalysis) {
  if (!a || a.version !== 1 || !Array.isArray(a.moves)) throw new Error("Análisis no válido");
  for (const m of a.moves) {
    const c = new Chess(m.fenBefore);
    const mv = c.move({ from: m.uci.slice(0, 2), to: m.uci.slice(2, 4), promotion: m.uci[4] as PieceSymbol | undefined });
    if (mv.san !== m.san || c.fen() !== m.fenAfter) throw new Error(`Jugada incoherente en el análisis (${m.san})`);
    for (const alt of [m.best, ...(m.alternatives ?? [])]) {
      if (!alt) continue;
      const t = new Chess(m.fenBefore);
      for (const s of alt.line) t.move(s); // lanza si es ilegal
      if (alt.line[0] !== alt.san) throw new Error("Variante incoherente");
    }
    if (m.refutation) {
      const t = new Chess(m.fenAfter);
      for (const s of m.refutation.san) t.move(s);
    }
  }
}
