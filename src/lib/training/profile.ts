/**
 * Perfil dinámico del jugador: a partir de datos reales (partidas analizadas, errores y ejercicios)
 * calcula debilidades, fortalezas y un diagnóstico en lenguaje natural. Sin datos, lo dice.
 */
import { CATEGORY_ES, type MistakeCategory } from "../analysis/game-analysis";

export type ProfileInput = {
  analyzedGames: number;
  /** Errores e imprecisiones por categoría en las partidas analizadas recientes. */
  mistakesByCategory: Partial<Record<MistakeCategory, number>>;
  /** Errores graves (blunders) por categoría. */
  blundersByCategory: Partial<Record<MistakeCategory, number>>;
  phaseAccuracy: { opening: number | null; middlegame: number | null; endgame: number | null };
  missedTactics: number;
  exerciseStats: Partial<Record<MistakeCategory, { attempts: number; successes: number }>>;
  avgDevelopedBy10: number | null; // piezas menores desarrolladas tras la jugada 10 (0-4)
  castledEarlyRate: number | null; // % de partidas con enroque antes de la jugada 12
};

export type WeaknessScore = { category: MistakeCategory; score: number; label: string; evidence: string };

export type PlayerProfile = {
  enoughData: boolean;
  weaknesses: WeaknessScore[];
  strengths: string[];
  diagnosis: string;
  focus: MistakeCategory[];
};

const ALL: MistakeCategory[] = ["tactics", "hanging-piece", "king-safety", "calculation", "strategy", "opening", "endgame"];

export function buildProfile(p: ProfileInput): PlayerProfile {
  const games = Math.max(1, p.analyzedGames);
  const weaknesses: WeaknessScore[] = [];
  for (const c of ALL) {
    const m = p.mistakesByCategory[c] ?? 0;
    const b = p.blundersByCategory[c] ?? 0;
    const ex = p.exerciseStats[c];
    const exFail = ex && ex.attempts >= 3 ? 1 - ex.successes / ex.attempts : 0;
    // Errores por partida (los graves pesan doble) + tasa de fallo en ejercicios.
    const score = (m + b) / games + exFail * 1.5;
    if (score <= 0) continue;
    const parts: string[] = [];
    if (m) parts.push(`${m} error(es) en ${p.analyzedGames} partida(s) analizada(s)${b ? `, ${b} grave(s)` : ""}`);
    if (ex && ex.attempts >= 3) parts.push(`${Math.round((ex.successes / ex.attempts) * 100)}% de acierto en ejercicios`);
    weaknesses.push({ category: c, score, label: CATEGORY_ES[c], evidence: parts.join("; ") });
  }
  weaknesses.sort((a, b) => b.score - a.score);

  const strengths: string[] = [];
  const ph = p.phaseAccuracy;
  const phaseNames = { opening: "la apertura", middlegame: "el medio juego", endgame: "los finales" } as const;
  for (const k of Object.keys(phaseNames) as (keyof typeof phaseNames)[]) {
    const v = ph[k];
    if (v !== null && v >= 85) strengths.push(`Juegas con buena precisión en ${phaseNames[k]} (${Math.round(v)}%).`);
  }
  if (p.avgDevelopedBy10 !== null && p.avgDevelopedBy10 >= 3.5) strengths.push("Desarrollas bien tus piezas menores en la apertura.");
  if (p.castledEarlyRate !== null && p.castledEarlyRate >= 80) strengths.push("Pones a salvo a tu rey a tiempo (enroque temprano).");
  for (const c of ALL) {
    const ex = p.exerciseStats[c];
    if (ex && ex.attempts >= 8 && ex.successes / ex.attempts >= 0.8) strengths.push(`Resuelves bien los ejercicios de ${CATEGORY_ES[c].toLowerCase()} (${Math.round((ex.successes / ex.attempts) * 100)}%).`);
  }
  if (p.analyzedGames >= 3 && !(p.mistakesByCategory["hanging-piece"] ?? 0)) strengths.push("No sueles dejar piezas sin defensa.");

  const enoughData = p.analyzedGames >= 3;
  return {
    enoughData,
    weaknesses,
    strengths,
    diagnosis: diagnosisText(p, weaknesses, strengths, enoughData),
    focus: weaknesses.slice(0, 3).map((w) => w.category),
  };
}

const WEAK_PHRASE: Record<MistakeCategory, string> = {
  tactics: "pierdes oportunidades tácticas o caes en tácticas del rival",
  "hanging-piece": "dejas piezas sin protección suficiente",
  "king-safety": "descuidas la seguridad del rey",
  calculation: "fallas cuando hay que calcular varias jugadas por delante",
  strategy: "te cuesta elegir un plan cuando no hay tácticas",
  opening: "cometes errores en la apertura",
  endgame: "pierdes precisión en los finales",
};

function diagnosisText(p: ProfileInput, w: WeaknessScore[], s: string[], enough: boolean): string {
  if (p.analyzedGames === 0)
    return "Todavía no hay partidas analizadas. Juega y analiza algunas partidas para que pueda construir tu perfil.";
  const intro = enough ? "" : `Con solo ${p.analyzedGames} partida(s) analizada(s) el diagnóstico es preliminar. `;
  const good = s.length ? s[0].replace(/\.$/, "") : null;
  const bad = w.slice(0, 2).map((x) => WEAK_PHRASE[x.category]);
  let text = intro;
  if (good && bad.length) text += `${good}, pero ${bad.join(" y ")}.`;
  else if (bad.length) text += `Tus principales áreas de mejora: ${bad.join(" y ")}.`;
  else if (good) text += `${good}. No se detectan debilidades recurrentes por ahora.`;
  else text += "No se detectan patrones claros todavía.";
  if (p.missedTactics > 0 && !w.slice(0, 2).some((x) => x.category === "tactics"))
    text += ` Además, desaprovechaste ${p.missedTactics} oportunidad(es) táctica(s).`;
  return text.trim();
}
