/** Utilidades para interpretar la salida UCI de Stockfish. */
export type EngineLine = {
  multipv: number;
  depth: number;
  /** Evaluación desde el punto de vista del bando al turno. */
  cp?: number;
  mate?: number;
  pv: string[];
};

export function parseInfo(line: string): EngineLine | null {
  if (!line.startsWith("info ") || !line.includes(" pv ")) return null;
  const tokens = line.split(/\s+/);
  const out: EngineLine = { multipv: 1, depth: 0, pv: [] };
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (t === "depth") out.depth = Number(tokens[++i]);
    else if (t === "multipv") out.multipv = Number(tokens[++i]);
    else if (t === "score") {
      const kind = tokens[++i];
      const v = Number(tokens[++i]);
      if (kind === "cp") out.cp = v;
      else if (kind === "mate") out.mate = v;
      if (tokens[i + 1] === "lowerbound" || tokens[i + 1] === "upperbound") return null;
    } else if (t === "pv") {
      out.pv = tokens.slice(i + 1);
      break;
    }
  }
  return out.pv.length ? out : null;
}

/** Pasa una evaluación relativa al bando al turno a la perspectiva de las blancas. */
export function toWhitePov(line: { cp?: number; mate?: number }, turn: "w" | "b") {
  const s = turn === "w" ? 1 : -1;
  return {
    cp: line.cp !== undefined ? line.cp * s : undefined,
    mate: line.mate !== undefined ? line.mate * s : undefined,
  };
}

export function formatScore(score: { cp?: number; mate?: number }): string {
  if (score.mate !== undefined) return score.mate > 0 ? `#${score.mate}` : `-#${Math.abs(score.mate)}`;
  const v = (score.cp ?? 0) / 100;
  return `${v > 0 ? "+" : ""}${v.toFixed(2)}`;
}

export type AnalysisResult = {
  fen: string;
  depth: number;
  lines: EngineLine[];
  bestmove: string | null;
};
