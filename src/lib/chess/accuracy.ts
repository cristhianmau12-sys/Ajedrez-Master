/**
 * Métricas de precisión basadas en la metodología pública de Lichess
 * (https://lichess.org/page/accuracy). Todo se calcula a partir de las
 * evaluaciones de Stockfish desde el punto de vista de las blancas.
 */

export type EngineScore = { cp?: number; mate?: number };

/** Convierte una evaluación a centipeones con tope, desde el lado de las blancas. */
export function scoreToCp(score: EngineScore): number {
  if (score.mate !== undefined && score.mate !== null) {
    if (score.mate === 0) return 0;
    return score.mate > 0 ? 10000 - score.mate * 10 : -10000 - score.mate * 10;
  }
  return Math.max(-10000, Math.min(10000, score.cp ?? 0));
}

/** Probabilidad de ganar (0-100) para las blancas según la curva de Lichess. */
export function winPercent(cp: number): number {
  const c = Math.max(-1000, Math.min(1000, cp));
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * c)) - 1);
}

/** Precisión de una jugada (0-100) a partir de la caída de probabilidad de ganar del jugador. */
export function moveAccuracy(winBefore: number, winAfter: number): number {
  const drop = Math.max(0, winBefore - winAfter);
  const raw = 103.1668 * Math.exp(-0.04354 * drop) - 3.1669;
  return Math.max(0, Math.min(100, raw + 1)); // +1 de incertidumbre, como en Lichess
}

export type MoveClass = "best" | "excellent" | "good" | "inaccuracy" | "mistake" | "blunder";

/**
 * Clasificación por pérdida de probabilidad de ganar (en puntos 0-100), equivalente a los
 * umbrales de Lichess (0.1 / 0.2 / 0.3 en la escala de -1..1).
 */
export function classifyMove(winDrop: number, isBest: boolean): MoveClass {
  if (isBest) return "best";
  if (winDrop >= 15) return "blunder";
  if (winDrop >= 10) return "mistake";
  if (winDrop >= 5) return "inaccuracy";
  if (winDrop < 2) return "excellent";
  return "good";
}

function stdDev(xs: number[]): number {
  if (xs.length === 0) return 0;
  const m = xs.reduce((a, b) => a + b, 0) / xs.length;
  return Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / xs.length);
}

/**
 * Precisión de partida (Lichess): media entre la media ponderada por volatilidad y la media armónica.
 * @param winsWhite probabilidades de ganar de blancas antes de cada jugada y tras la última (n+1 valores)
 * @param color jugador cuya precisión se calcula
 */
export function gameAccuracy(winsWhite: number[], color: "w" | "b"): number | null {
  if (winsWhite.length < 2) return null;
  const n = winsWhite.length - 1;
  const windowSize = Math.max(2, Math.min(8, Math.floor(n / 10)));
  const windows: number[][] = [];
  // Igual que Lichess: (windowSize - 2) copias de la primera ventana + ventanas deslizantes => n pesos.
  for (let k = 0; k < Math.min(windowSize, winsWhite.length) - 2; k++) windows.push(winsWhite.slice(0, windowSize));
  for (let i = 0; i + windowSize <= winsWhite.length; i++) windows.push(winsWhite.slice(i, i + windowSize));
  const weights = windows.map((w) => Math.max(0.5, Math.min(12, stdDev(w))));

  const accs: { acc: number; weight: number }[] = [];
  for (let i = 0; i < n; i++) {
    const mover = i % 2 === 0 ? "w" : "b";
    if (mover !== color) continue;
    const before = color === "w" ? winsWhite[i] : 100 - winsWhite[i];
    const after = color === "w" ? winsWhite[i + 1] : 100 - winsWhite[i + 1];
    accs.push({ acc: moveAccuracy(before, after), weight: weights[i] });
  }
  if (accs.length === 0) return null;
  const wSum = accs.reduce((a, b) => a + b.weight, 0);
  const weighted = accs.reduce((a, b) => a + b.acc * b.weight, 0) / wSum;
  const harmonic = accs.length / accs.reduce((a, b) => a + 1 / Math.max(b.acc, 1e-3), 0);
  return Math.round(((weighted + harmonic) / 2) * 10) / 10;
}
