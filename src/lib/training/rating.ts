/**
 * Estimación de rendimiento frente a Stockfish con fuerza limitada (UCI_Elo).
 * NO es un rating oficial: la escala de UCI_Elo de Stockfish está calibrada con partidas de motores
 * (CCRL) y no equivale a FIDE, Lichess ni Chess.com.
 */
export type RatedGame = { opponentElo: number; score: number }; // score: 1, 0.5, 0

export const MIN_GAMES_FOR_ESTIMATE = 5;

const expected = (r: number, opp: number) => 1 / (1 + 10 ** ((opp - r) / 400));

export type RatingEstimate =
  | { kind: "insufficient"; games: number; needed: number }
  | { kind: "bound"; direction: "above" | "below"; value: number; games: number }
  | { kind: "estimate"; value: number; low: number; high: number; games: number };

export function estimatePerformance(games: RatedGame[]): RatingEstimate {
  const g = games.slice(-30);
  if (g.length < MIN_GAMES_FOR_ESTIMATE) return { kind: "insufficient", games: g.length, needed: MIN_GAMES_FOR_ESTIMATE };
  const total = g.reduce((a, x) => a + x.score, 0);
  if (total === 0) return { kind: "bound", direction: "below", value: Math.min(...g.map((x) => x.opponentElo)), games: g.length };
  if (total === g.length) return { kind: "bound", direction: "above", value: Math.max(...g.map((x) => x.opponentElo)), games: g.length };
  // Rendimiento: R tal que la suma de puntuaciones esperadas = puntuación real (bisección).
  let lo = 0;
  let hi = 3600;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    const e = g.reduce((a, x) => a + expected(mid, x.opponentElo), 0);
    if (e < total) lo = mid;
    else hi = mid;
  }
  const value = Math.round((lo + hi) / 2);
  // Margen aproximado (95%) usando la varianza binomial de la puntuación.
  const p = total / g.length;
  const se = Math.sqrt((p * (1 - p)) / g.length);
  const slope = 400 / Math.LN10 / (p * (1 - p)); // dR/dp de la curva logística
  const margin = Math.round(Math.min(400, 1.96 * se * slope));
  return { kind: "estimate", value, low: value - margin, high: value + margin, games: g.length };
}
