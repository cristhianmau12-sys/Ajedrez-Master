/**
 * Repetición espaciada (algoritmo SM-2). Calidad 0-5:
 * 5 = correcto sin ayuda y rápido, 4 = correcto, 3 = correcto con dificultad/pista, <3 = fallo.
 */
export type SrsState = { interval: number; ease: number; reps: number; due: number };

const DAY = 86400_000;

export function newSrs(now = Date.now()): SrsState {
  return { interval: 0, ease: 2.5, reps: 0, due: now };
}

export function review(s: SrsState, quality: number, now = Date.now()): SrsState {
  const q = Math.max(0, Math.min(5, Math.round(quality)));
  let { interval, ease, reps } = s;
  if (q < 3) {
    reps = 0;
    interval = 1 / 24 / 6; // ~10 minutos: vuelve en la misma sesión o la siguiente
  } else {
    reps += 1;
    if (reps === 1) interval = 1;
    else if (reps === 2) interval = 3;
    else interval = Math.round(interval * ease * 10) / 10;
  }
  ease = Math.max(1.3, ease + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)));
  return { interval, ease, reps, due: now + interval * DAY };
}

export function qualityFrom(success: boolean, hints: number, timeMs: number): number {
  if (!success) return hints > 0 ? 1 : 2;
  if (hints > 0) return 3;
  return timeMs < 30_000 ? 5 : 4;
}
