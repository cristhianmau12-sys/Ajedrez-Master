/**
 * Selección adaptativa de ejercicios: prioriza repasos vencidos (repetición espaciada) y
 * reparte el resto según tus debilidades medidas. La profundidad de cálculo sube con tu acierto.
 */
import type { MistakeCategory } from "../analysis/game-analysis";
import type { WeaknessScore } from "./profile";

export type ExerciseLite = {
  id: number;
  category: string;
  difficulty: number;
  srsDue: number;
  attempts: number;
  successes: number;
  solutionLength: number;
};

export type SessionGoal = { category: MistakeCategory | "review"; text: string; target: number };

export type SessionPlan = {
  exerciseIds: number[];
  goals: SessionGoal[];
  reason: string;
  targetDepth: number;
};

const GOAL_TEXT: Record<MistakeCategory, string> = {
  tactics: "Resolver ejercicios tácticos sin pistas",
  "hanging-piece": "Detectar piezas indefensas antes de mover",
  "king-safety": "Defender y atacar reyes debilitados",
  calculation: "Calcular variantes forzadas completas",
  strategy: "Elegir el plan correcto en posiciones tranquilas",
  opening: "Aplicar los principios de apertura",
  endgame: "Convertir y defender finales",
};

/** Profundidad objetivo de cálculo (en jugadas propias) según el acierto reciente. */
export function targetDepth(recentSuccessRate: number | null, current = 1): number {
  if (recentSuccessRate === null) return current;
  if (recentSuccessRate >= 0.8) return Math.min(6, current + 1);
  if (recentSuccessRate < 0.5) return Math.max(1, current - 1);
  return current;
}

export function planSession(
  exercises: ExerciseLite[],
  weaknesses: WeaknessScore[],
  opts: { size?: number; now?: number; depth?: number; random?: () => number } = {},
): SessionPlan {
  const size = opts.size ?? 10;
  const now = opts.now ?? Date.now();
  const rnd = opts.random ?? Math.random;
  const depth = opts.depth ?? 1;
  const chosen: number[] = [];
  const goals: SessionGoal[] = [];

  // 1) Repasos vencidos (máximo 40% de la sesión).
  const due = exercises
    .filter((e) => e.attempts > 0 && e.srsDue <= now)
    .sort((a, b) => a.srsDue - b.srsDue)
    .slice(0, Math.ceil(size * 0.4));
  for (const e of due) chosen.push(e.id);
  if (due.length) goals.push({ category: "review", text: `Repasar ${due.length} posición(es) que ya viste`, target: due.length });

  // 2) Resto, ponderado por debilidad.
  const pool = exercises.filter((e) => !chosen.includes(e.id) && (e.attempts === 0 || e.srsDue <= now));
  const weights = new Map<string, number>();
  const totalScore = weaknesses.reduce((a, w) => a + w.score, 0);
  for (const w of weaknesses) weights.set(w.category, totalScore > 0 ? w.score / totalScore : 0);
  const remaining = size - chosen.length;
  const perCategory = new Map<string, number>();
  for (let i = 0; i < remaining && pool.length; i++) {
    const scored = pool.map((e) => {
      const w = (weights.get(e.category) ?? 0) + 0.08; // siempre algo de variedad
      const depthFit = 1 / (1 + Math.abs(Math.ceil(e.solutionLength / 2) - depth));
      const fresh = e.attempts === 0 ? 1.2 : 1;
      const already = 1 / (1 + (perCategory.get(e.category) ?? 0) * 0.5);
      return { e, s: w * depthFit * fresh * already * (0.75 + rnd() * 0.5) };
    });
    scored.sort((a, b) => b.s - a.s);
    const pick = scored[0].e;
    chosen.push(pick.id);
    perCategory.set(pick.category, (perCategory.get(pick.category) ?? 0) + 1);
    pool.splice(pool.indexOf(pick), 1);
  }

  for (const w of weaknesses.slice(0, 2)) {
    const n = perCategory.get(w.category) ?? 0;
    if (n > 0) goals.push({ category: w.category, text: GOAL_TEXT[w.category], target: n });
  }
  const reason = weaknesses.length
    ? `Sesión enfocada en: ${weaknesses
        .slice(0, 2)
        .map((w) => w.label.toLowerCase())
        .join(" y ")}, según tus partidas y ejercicios.`
    : "Sesión variada: aún no hay suficientes datos para detectar debilidades.";
  return { exerciseIds: chosen, goals, reason, targetDepth: depth };
}
