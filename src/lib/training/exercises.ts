/**
 * Crea ejercicios personalizados a partir de tus propias partidas analizadas:
 * cada error importante y cada oportunidad perdida se convierte en una posición para resolver.
 */
import type { AnalyzedMove, GameAnalysis, MistakeCategory } from "../analysis/game-analysis";
import { MOTIF_ES } from "../chess/motifs";

export type ExerciseSolution = {
  /** Primeras jugadas aceptadas (UCI), verificadas por Stockfish. */
  accept: string[];
  /** Variante principal del motor en SAN (legal, validada con chess.js). */
  line: string[];
};

export type NewExercise = {
  source: "mistake" | "missed";
  sourceRef: string;
  fen: string;
  solution: ExerciseSolution;
  themes: string[];
  category: MistakeCategory;
  difficulty: number;
  prompt: string;
  explanation: string;
};

const TACTIC_THEMES = ["mate", "fork", "pin", "skewer", "discovered-attack", "captures-hanging", "wins-material", "sacrifice"];

export function exercisesFromAnalysis(a: GameAnalysis, gameId: number): NewExercise[] {
  const out: NewExercise[] = [];
  for (const m of a.moves) {
    if (m.color !== a.playerColor || !m.best) continue;
    const isError = m.classification === "mistake" || m.classification === "blunder";
    if (!isError && !m.missedOpportunity) continue;
    if (m.best.uci === m.uci) continue;
    out.push(toExercise(m, gameId, isError ? "mistake" : "missed"));
  }
  return out;
}

function toExercise(m: AnalyzedMove, gameId: number, source: "mistake" | "missed"): NewExercise {
  const best = m.best!;
  const accept = [best.uci, ...m.alternatives.filter((alt) => best.win - alt.win <= 3).map((alt) => alt.uci)];
  const themes = m.bestMotifs.filter((t) => TACTIC_THEMES.includes(t));
  const category: MistakeCategory = themes.length
    ? "tactics"
    : (m.categories.find((c) => c !== "opening" && c !== "endgame") ?? m.categories[0] ?? "strategy");
  const ownMoves = Math.ceil(Math.min(best.line.length, 7) / 2);
  const difficulty = Math.max(1, Math.min(5, ownMoves + (themes.includes("sacrifice") ? 1 : 0)));
  const prompt =
    source === "missed"
      ? "En esta posición de tu partida había una oportunidad. Encuéntrala."
      : `En tu partida jugaste ${m.san}. Encuentra una jugada mejor.`;
  const explanation =
    `Mejor: ${best.san}` +
    (themes.length ? ` (${themes.map((t) => MOTIF_ES[t as keyof typeof MOTIF_ES]).join(", ")})` : "") +
    `. Variante: ${best.line.slice(0, 6).join(" ")}.`;
  return {
    source,
    sourceRef: `${gameId}:${m.ply}`,
    fen: m.fenBefore,
    solution: { accept: [...new Set(accept)], line: best.line },
    themes,
    category,
    difficulty,
    prompt,
    explanation,
  };
}
