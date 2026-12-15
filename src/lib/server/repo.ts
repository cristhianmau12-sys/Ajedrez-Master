import "server-only";
import { getDb, getSetting, setSetting, tx } from "./db";
import type { GameAnalysis, MistakeCategory } from "../analysis/game-analysis";
import { exercisesFromAnalysis } from "../training/exercises";
import { newSrs, qualityFrom, review } from "../training/srs";
import { LESSONS, LEVELS, MASTERY_THRESHOLD } from "../training/curriculum";
import { buildProfile, type ProfileInput } from "../training/profile";
import { estimatePerformance, type RatedGame } from "../training/rating";
import { development, kingSafety } from "../chess/features";
import { Chess } from "chess.js";

type Row = Record<string, unknown>;
const db = () => getDb();

// ─────────────────────────────── Partidas ───────────────────────────────

export type GameInput = {
  mode: "learning" | "competitive" | "imported";
  playerColor: "w" | "b";
  opponent: string;
  opponentElo?: number | null;
  result: string;
  termination?: string | null;
  startFen?: string | null;
  moves: string[];
  pgn: string;
  durationSec: number;
  hintsUsed?: number;
  takebacks?: number;
  createdAt?: number;
};

const RESULTS = new Set(["1-0", "0-1", "1/2-1/2", "*"]);

/** ¿Ya existe una partida importada idéntica (mismas jugadas, rival y fecha)? Evita duplicados al reimportar. */
export function findImportedDuplicate(moves: string[], opponent: string, createdAt: number | undefined): number | null {
  const r = db()
    .prepare("SELECT id, created_at FROM games WHERE mode = 'imported' AND moves_json = ? AND opponent = ?")
    .all(JSON.stringify(moves), String(opponent).slice(0, 80)) as Row[];
  const hit = r.find((x) => createdAt === undefined || Number(x.created_at) === createdAt) ?? (createdAt === undefined ? r[0] : undefined);
  return hit ? Number(hit.id) : null;
}

export function createGame(g: GameInput): number {
  if (!RESULTS.has(g.result)) throw new Error("Resultado no válido");
  if (!Array.isArray(g.moves) || g.moves.some((m) => typeof m !== "string")) throw new Error("Jugadas no válidas");
  // Validamos que la partida sea legal antes de guardarla.
  const chess = g.startFen ? new Chess(g.startFen) : new Chess();
  for (const m of g.moves) chess.move(m);
  const now = Date.now();
  const r = db()
    .prepare(
      `INSERT INTO games(created_at, ended_at, mode, player_color, opponent, opponent_elo, result, termination, start_fen,
        moves_json, pgn, duration_sec, hints_used, takebacks)
       VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    )
    .run(
      g.createdAt ?? now,
      now,
      g.mode,
      g.playerColor,
      String(g.opponent).slice(0, 80),
      g.opponentElo ?? null,
      g.result,
      g.termination ?? null,
      g.startFen ?? null,
      JSON.stringify(g.moves),
      String(g.pgn).slice(0, 100_000),
      Math.max(0, Math.round(g.durationSec)),
      g.hintsUsed ?? 0,
      g.takebacks ?? 0,
    );
  if (g.durationSec > 0) addActivity(g.durationSec);
  return Number(r.lastInsertRowid);
}

export type GameRow = {
  id: number;
  created_at: number;
  mode: string;
  player_color: "w" | "b";
  opponent: string;
  opponent_elo: number | null;
  result: string;
  termination: string | null;
  start_fen: string | null;
  moves: string[];
  pgn: string;
  duration_sec: number;
  opening_eco: string | null;
  opening_name: string | null;
  accuracy: number | null;
  analyzed: boolean;
  hints_used: number;
  takebacks: number;
};

function toGame(r: Row): GameRow {
  return {
    id: Number(r.id),
    created_at: Number(r.created_at),
    mode: String(r.mode),
    player_color: r.player_color as "w" | "b",
    opponent: String(r.opponent),
    opponent_elo: r.opponent_elo === null ? null : Number(r.opponent_elo),
    result: String(r.result),
    termination: (r.termination as string) ?? null,
    start_fen: (r.start_fen as string) ?? null,
    moves: JSON.parse(String(r.moves_json)),
    pgn: String(r.pgn),
    duration_sec: Number(r.duration_sec),
    opening_eco: (r.opening_eco as string) ?? null,
    opening_name: (r.opening_name as string) ?? null,
    accuracy: r.accuracy === null ? null : Number(r.accuracy),
    analyzed: r.analysis_json !== null && r.analysis_json !== undefined,
    hints_used: Number(r.hints_used),
    takebacks: Number(r.takebacks),
  };
}

export function listGames(limit = 100, offset = 0): GameRow[] {
  return (
    db()
      .prepare(
        "SELECT id, created_at, mode, player_color, opponent, opponent_elo, result, termination, start_fen, moves_json, pgn, duration_sec, opening_eco, opening_name, accuracy, hints_used, takebacks, (analysis_json IS NOT NULL) AS analysis_json FROM games ORDER BY created_at DESC LIMIT ? OFFSET ?",
      )
      .all(limit, offset) as Row[]
  ).map((r) => toGame({ ...r, analysis_json: r.analysis_json ? 1 : null }));
}

export function getGame(id: number): (GameRow & { analysis: GameAnalysis | null }) | null {
  const r = db().prepare("SELECT * FROM games WHERE id = ?").get(id) as Row | undefined;
  if (!r) return null;
  return { ...toGame(r), analysis: r.analysis_json ? (JSON.parse(String(r.analysis_json)) as GameAnalysis) : null };
}

export function deleteGame(id: number) {
  tx(() => {
    db().prepare("DELETE FROM exercises WHERE source IN ('mistake','missed') AND source_ref LIKE ?").run(`${id}:%`);
    db().prepare("DELETE FROM games WHERE id = ?").run(id);
  });
}

/** Guarda el análisis, registra los errores y crea ejercicios personalizados. */
export function saveAnalysis(gameId: number, a: GameAnalysis): { exercisesCreated: number } {
  const game = getGame(gameId);
  if (!game) throw new Error("Partida no encontrada");
  if (a.moves.length !== game.moves.length) throw new Error("El análisis no corresponde a la partida");
  for (let i = 0; i < a.moves.length; i++) {
    if (a.moves[i].san !== game.moves[i]) throw new Error("El análisis no corresponde a la partida");
  }
  let created = 0;
  tx(() => {
    const acc = a.accuracy[game.player_color];
    db()
      .prepare("UPDATE games SET analysis_json = ?, accuracy = ?, opening_eco = ?, opening_name = ? WHERE id = ?")
      .run(JSON.stringify(a), acc, a.opening?.eco ?? null, a.opening?.name ?? null, gameId);
    db().prepare("DELETE FROM mistakes WHERE game_id = ?").run(gameId);
    const ins = db().prepare(
      `INSERT INTO mistakes(game_id, ply, fen, played_san, best_san, classification, win_drop, phase, categories, motifs, missed, created_at)
       VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`,
    );
    for (const m of a.moves) {
      if (m.color !== game.player_color) continue;
      const isErr = m.classification === "inaccuracy" || m.classification === "mistake" || m.classification === "blunder";
      if (!isErr && !m.missedOpportunity) continue;
      ins.run(
        gameId,
        m.ply,
        m.fenBefore,
        m.san,
        m.best?.san ?? null,
        m.classification,
        m.winDrop,
        m.phase,
        JSON.stringify(m.categories.length ? m.categories : m.missedOpportunity ? ["tactics"] : []),
        JSON.stringify(m.bestMotifs),
        m.missedOpportunity ? 1 : 0,
        game.created_at,
      );
    }
    const now = Date.now();
    const insEx = db().prepare(
      `INSERT OR IGNORE INTO exercises(source, source_ref, fen, solution_json, themes, category, difficulty, prompt, explanation, created_at, srs_due)
       VALUES(?,?,?,?,?,?,?,?,?,?,?)`,
    );
    for (const e of exercisesFromAnalysis(a, gameId)) {
      const r = insEx.run(e.source, e.sourceRef, e.fen, JSON.stringify(e.solution), JSON.stringify(e.themes), e.category, e.difficulty, e.prompt, e.explanation, now, now);
      created += Number(r.changes);
    }
  });
  return { exercisesCreated: created };
}

// ─────────────────────────────── Ejercicios ───────────────────────────────

export type ExerciseRow = {
  id: number;
  source: string;
  source_ref: string | null;
  fen: string;
  solution: { accept: string[]; line: string[] };
  themes: string[];
  category: string;
  difficulty: number;
  prompt: string | null;
  explanation: string | null;
  srs_due: number;
  srs_interval: number;
  srs_reps: number;
  attempts: number;
  successes: number;
};

function toExercise(r: Row): ExerciseRow {
  return {
    id: Number(r.id),
    source: String(r.source),
    source_ref: (r.source_ref as string) ?? null,
    fen: String(r.fen),
    solution: JSON.parse(String(r.solution_json)),
    themes: JSON.parse(String(r.themes)),
    category: String(r.category),
    difficulty: Number(r.difficulty),
    prompt: (r.prompt as string) ?? null,
    explanation: (r.explanation as string) ?? null,
    srs_due: Number(r.srs_due),
    srs_interval: Number(r.srs_interval),
    srs_reps: Number(r.srs_reps),
    attempts: Number(r.attempts),
    successes: Number(r.successes),
  };
}

export function listExercises(): ExerciseRow[] {
  return (db().prepare("SELECT * FROM exercises ORDER BY created_at DESC").all() as Row[]).map(toExercise);
}

export function getExercises(ids: number[]): ExerciseRow[] {
  if (!ids.length) return [];
  const rows = db()
    .prepare(`SELECT * FROM exercises WHERE id IN (${ids.map(() => "?").join(",")})`)
    .all(...ids) as Row[];
  const byId = new Map(rows.map((r) => [Number(r.id), toExercise(r)]));
  return ids.map((i) => byId.get(i)).filter((x): x is ExerciseRow => !!x);
}

export type ImportedPuzzle = { ref: string; fen: string; accept: string[]; line: string[]; themes: string[]; rating?: number };

/** Ejercicios importados (p. ej. base de puzzles CC0 de Lichess). Validados antes de llegar aquí. */
export function addPuzzles(puzzles: ImportedPuzzle[], source = "lichess"): number {
  let n = 0;
  const now = Date.now();
  tx(() => {
    const ins = db().prepare(
      `INSERT OR IGNORE INTO exercises(source, source_ref, fen, solution_json, themes, category, difficulty, prompt, explanation, created_at, srs_due)
       VALUES(?,?,?,?,?,?,?,?,?,?,?)`,
    );
    for (const p of puzzles) {
      const cat = puzzleCategory(p.themes);
      const diff = p.rating ? Math.max(1, Math.min(5, Math.round((p.rating - 600) / 400))) : Math.ceil(p.line.length / 2);
      const r = ins.run(source, p.ref, p.fen, JSON.stringify({ accept: p.accept, line: p.line }), JSON.stringify(p.themes), cat, diff, "Encuentra la mejor jugada.", null, now, now);
      n += Number(r.changes);
    }
  });
  return n;
}

function puzzleCategory(themes: string[]): MistakeCategory {
  if (themes.some((t) => /endgame/i.test(t))) return "endgame";
  if (themes.some((t) => /opening/i.test(t))) return "opening";
  if (themes.some((t) => /long|veryLong/i.test(t))) return "calculation";
  if (themes.some((t) => /hanging/i.test(t))) return "hanging-piece";
  if (themes.some((t) => /kingside|queenside|attack|mate/i.test(t))) return "tactics";
  return "tactics";
}

export function recordExerciseAttempt(id: number, success: boolean, hints: number, timeMs: number) {
  const r = db().prepare("SELECT * FROM exercises WHERE id = ?").get(id) as Row | undefined;
  if (!r) throw new Error("Ejercicio no encontrado");
  const ex = toExercise(r);
  const next = review(
    { interval: ex.srs_interval, ease: Number(r.srs_ease), reps: ex.srs_reps, due: ex.srs_due },
    qualityFrom(success, hints, timeMs),
  );
  tx(() => {
    db()
      .prepare(
        "UPDATE exercises SET attempts = attempts + 1, successes = successes + ?, srs_due = ?, srs_interval = ?, srs_ease = ?, srs_reps = ? WHERE id = ?",
      )
      .run(success ? 1 : 0, next.due, next.interval, next.ease, next.reps, id);
    db()
      .prepare("INSERT INTO attempts(exercise_id, at, success, time_ms, hints, category) VALUES(?,?,?,?,?,?)")
      .run(id, Date.now(), success ? 1 : 0, Math.round(timeMs), hints, ex.category);
  });
  addActivity(Math.min(600, timeMs / 1000));
  return next;
}

// ─────────────────────────────── Academia ───────────────────────────────

export type LessonState = {
  id: string;
  level: number;
  status: "locked" | "available" | "mastered";
  bestScore: number;
  attempts: number;
  reviewDue: number | null;
};

export function lessonStates(): LessonState[] {
  const rows = db().prepare("SELECT * FROM lesson_progress").all() as Row[];
  const byId = new Map(rows.map((r) => [String(r.lesson_id), r]));
  const masteredLevels = new Set<number>();
  for (const lv of LEVELS) {
    const ls = LESSONS.filter((l) => l.level === lv.level);
    if (ls.every((l) => byId.get(l.id)?.status === "mastered")) masteredLevels.add(lv.level);
  }
  return LESSONS.map((l) => {
    const r = byId.get(l.id);
    const unlocked = l.level === 1 || masteredLevels.has(l.level - 1);
    const mastered = r?.status === "mastered";
    return {
      id: l.id,
      level: l.level,
      status: mastered ? "mastered" : unlocked ? "available" : "locked",
      bestScore: r ? Number(r.best_score) : 0,
      attempts: r ? Number(r.attempts) : 0,
      reviewDue: r?.srs_due ? Number(r.srs_due) : null,
    };
  });
}

/** Registra el resultado de una evaluación de lección. Solo se domina con ≥ 80% de aciertos. */
export function recordLessonResult(lessonId: string, score: number, isReview: boolean) {
  const lesson = LESSONS.find((l) => l.id === lessonId);
  if (!lesson) throw new Error("Lección no encontrada");
  const before = lessonStates();
  const state = before.find((s) => s.id === lessonId)!;
  if (state.status === "locked") throw new Error("Lección bloqueada: domina primero el nivel anterior");
  const s = Math.max(0, Math.min(1, score));
  const passed = s >= MASTERY_THRESHOLD;
  const r = db().prepare("SELECT * FROM lesson_progress WHERE lesson_id = ?").get(lessonId) as Row | undefined;
  const now = Date.now();
  const prev = r
    ? { interval: Number(r.srs_interval), ease: Number(r.srs_ease), reps: Number(r.srs_reps), due: Number(r.srs_due ?? now) }
    : newSrs(now);
  const quality = passed ? (s === 1 ? 5 : 4) : 2;
  const next = passed || isReview ? review(prev, quality, now) : prev;
  const wasMastered = r?.status === "mastered";
  // Un repaso fallido no quita el dominio, pero adelanta el siguiente repaso.
  const status = passed || wasMastered ? "mastered" : "available";
  db()
    .prepare(
      `INSERT INTO lesson_progress(lesson_id, status, best_score, attempts, mastered_at, srs_due, srs_interval, srs_ease, srs_reps)
       VALUES(?,?,?,?,?,?,?,?,?)
       ON CONFLICT(lesson_id) DO UPDATE SET status = excluded.status, best_score = MAX(best_score, excluded.best_score),
         attempts = attempts + 1, mastered_at = COALESCE(mastered_at, excluded.mastered_at), srs_due = excluded.srs_due,
         srs_interval = excluded.srs_interval, srs_ease = excluded.srs_ease, srs_reps = excluded.srs_reps`,
    )
    .run(lessonId, status, s, 1, passed ? now : null, status === "mastered" ? next.due : null, next.interval, next.ease, next.reps);
  db()
    .prepare("INSERT INTO attempts(lesson_id, at, success, category) VALUES(?,?,?,?)")
    .run(lessonId, now, passed ? 1 : 0, lesson.category);
  const levelDone = (st: LessonState[]) => st.filter((x) => x.level === lesson.level).every((x) => x.status === "mastered");
  const unlockedLevel = !levelDone(before) && levelDone(lessonStates()) && lesson.level < LEVELS.length ? lesson.level + 1 : null;
  return { passed, status, nextReview: status === "mastered" ? next.due : null, unlockedLevel };
}

// ─────────────────────────────── Actividad ───────────────────────────────

export function addActivity(seconds: number) {
  const s = Math.round(seconds);
  if (s <= 0) return;
  const day = new Date().toISOString().slice(0, 10);
  db()
    .prepare("INSERT INTO activity(day, seconds) VALUES(?, ?) ON CONFLICT(day) DO UPDATE SET seconds = seconds + excluded.seconds")
    .run(day, Math.min(s, 3600));
}

// ─────────────────────────────── Objetivos semanales ───────────────────────────────

export type WeeklyGoals = { games: number; exercises: number; minutes: number };
const DEFAULT_GOALS: WeeklyGoals = { games: 3, exercises: 30, minutes: 120 };

export function weeklyGoals(): WeeklyGoals {
  return { ...DEFAULT_GOALS, ...(getSetting<Partial<WeeklyGoals>>("weekly_goals") ?? {}) };
}

export function setWeeklyGoals(g: Partial<WeeklyGoals>) {
  const clamp = (v: unknown, max: number) => Math.max(0, Math.min(max, Math.round(Number(v) || 0)));
  const cur = weeklyGoals();
  const next: WeeklyGoals = {
    games: g.games !== undefined ? clamp(g.games, 100) : cur.games,
    exercises: g.exercises !== undefined ? clamp(g.exercises, 1000) : cur.exercises,
    minutes: g.minutes !== undefined ? clamp(g.minutes, 5000) : cur.minutes,
  };
  setSetting("weekly_goals", next);
  return next;
}

// ─────────────────────────────── Perfil y estadísticas ───────────────────────────────

export function profileData() {
  const games = listGames(1000);
  const finished = games.filter((g) => g.result !== "*");
  const score = (g: GameRow) =>
    g.result === "1/2-1/2" ? 0.5 : (g.result === "1-0") === (g.player_color === "w") ? 1 : 0;
  const wins = finished.filter((g) => score(g) === 1).length;
  const draws = finished.filter((g) => score(g) === 0.5).length;
  const losses = finished.length - wins - draws;

  const analyzed = db()
    .prepare("SELECT id, analysis_json, player_color FROM games WHERE analysis_json IS NOT NULL ORDER BY created_at DESC LIMIT 25")
    .all() as Row[];
  const mistakesByCategory: Partial<Record<MistakeCategory, number>> = {};
  const blundersByCategory: Partial<Record<MistakeCategory, number>> = {};
  const phaseVals: Record<"opening" | "middlegame" | "endgame", number[]> = { opening: [], middlegame: [], endgame: [] };
  let missedTactics = 0;
  const devBy10: number[] = [];
  let castledEarly = 0;
  let castledSample = 0;
  for (const r of analyzed) {
    const a = JSON.parse(String(r.analysis_json)) as GameAnalysis;
    const color = r.player_color as "w" | "b";
    for (const m of a.moves) {
      if (m.color !== color) continue;
      if (m.classification === "mistake" || m.classification === "blunder" || m.classification === "inaccuracy") {
        for (const c of m.categories) {
          if (m.classification === "blunder") blundersByCategory[c] = (blundersByCategory[c] ?? 0) + 1;
          else mistakesByCategory[c] = (mistakesByCategory[c] ?? 0) + 1;
        }
      }
      if (m.missedOpportunity) missedTactics++;
    }
    for (const ph of ["opening", "middlegame", "endgame"] as const) {
      const v = a.phases[ph].accuracy;
      if (v !== null && a.phases[ph].moves >= 3) phaseVals[ph].push(v);
    }
    const idx = Math.min(20, a.moves.length);
    if (a.moves.length >= 20) {
      const fen = idx < a.moves.length ? a.moves[idx].fenBefore : a.moves[a.moves.length - 1].fenAfter;
      const c = new Chess(fen);
      devBy10.push(development(c, color).developedCount);
    }
    if (a.moves.length >= 24) {
      castledSample++;
      const c = new Chess(a.moves[23].fenAfter);
      if (kingSafety(c, color).castled) castledEarly++;
    }
  }
  const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

  const exStats = db()
    .prepare("SELECT category, COUNT(*) AS n, SUM(success) AS s FROM attempts WHERE exercise_id IS NOT NULL GROUP BY category")
    .all() as Row[];
  const exerciseStats: ProfileInput["exerciseStats"] = {};
  for (const r of exStats) exerciseStats[String(r.category) as MistakeCategory] = { attempts: Number(r.n), successes: Number(r.s) };

  const profile = buildProfile({
    analyzedGames: analyzed.length,
    mistakesByCategory,
    blundersByCategory,
    phaseAccuracy: { opening: avg(phaseVals.opening), middlegame: avg(phaseVals.middlegame), endgame: avg(phaseVals.endgame) },
    missedTactics,
    exerciseStats,
    avgDevelopedBy10: avg(devBy10),
    castledEarlyRate: castledSample ? (castledEarly / castledSample) * 100 : null,
  });

  const rated: RatedGame[] = finished
    .filter((g) => g.opponent_elo && g.mode !== "imported" && g.takebacks === 0 && g.hints_used === 0)
    .reverse()
    .map((g) => ({ opponentElo: g.opponent_elo!, score: score(g) }));
  const rating = estimatePerformance(rated);

  const totals = db().prepare("SELECT COUNT(*) AS n, SUM(success) AS s, SUM(time_ms) AS t FROM attempts WHERE exercise_id IS NOT NULL").get() as Row;
  const activity = db().prepare("SELECT day, seconds FROM activity ORDER BY day DESC LIMIT 90").all() as Row[];
  const weekStart = Date.now() - 7 * 86400_000;
  const weekGames = games.filter((g) => g.created_at >= weekStart).length;
  const weekExercises = Number((db().prepare("SELECT COUNT(*) AS n FROM attempts WHERE exercise_id IS NOT NULL AND at >= ?").get(weekStart) as Row).n);
  const weekDay = new Date(weekStart).toISOString().slice(0, 10);
  const weekMinutes = Math.round(
    Number((db().prepare("SELECT COALESCE(SUM(seconds),0) AS s FROM activity WHERE day > ?").get(weekDay) as Row).s) / 60,
  );

  const accuracyHistory = games
    .filter((g) => g.accuracy !== null)
    .slice(0, 50)
    .reverse()
    .map((g) => ({ id: g.id, at: g.created_at, accuracy: g.accuracy!, result: score(g) }));

  const openings = new Map<string, { name: string; eco: string; games: number; points: number; color: string }>();
  for (const g of finished) {
    if (!g.opening_name) continue;
    const key = `${g.player_color}:${g.opening_name}`;
    const o = openings.get(key) ?? { name: g.opening_name, eco: g.opening_eco ?? "", games: 0, points: 0, color: g.player_color };
    o.games++;
    o.points += score(g);
    openings.set(key, o);
  }

  const lessons = lessonStates();
  const mastered = lessons.filter((l) => l.status === "mastered");
  const currentLevel = Math.max(1, ...lessons.filter((l) => l.status !== "locked").map((l) => l.level));
  const nextLesson = lessons.find((l) => l.status === "available") ?? null;
  const dueReviews =
    lessons.filter((l) => l.status === "mastered" && l.reviewDue !== null && l.reviewDue <= Date.now()).length +
    Number((db().prepare("SELECT COUNT(*) AS n FROM exercises WHERE attempts > 0 AND srs_due <= ?").get(Date.now()) as Row).n);
  const pendingExercises = Number((db().prepare("SELECT COUNT(*) AS n FROM exercises WHERE attempts = 0").get() as Row).n);

  return {
    games: { total: games.length, finished: finished.length, wins, draws, losses, analyzed: analyzed.length },
    profile,
    rating,
    phases: { opening: avg(phaseVals.opening), middlegame: avg(phaseVals.middlegame), endgame: avg(phaseVals.endgame) },
    mistakesByCategory,
    blundersByCategory,
    missedTactics,
    exercises: {
      attempts: Number(totals.n ?? 0),
      solved: Number(totals.s ?? 0),
      rate: Number(totals.n) ? Number(totals.s) / Number(totals.n) : null,
      pending: pendingExercises,
    },
    trainingSeconds: activity.reduce((a, r) => a + Number(r.seconds), 0),
    activity: activity.map((r) => ({ day: String(r.day), seconds: Number(r.seconds) })).reverse(),
    accuracyHistory,
    openings: [...openings.values()].sort((a, b) => b.games - a.games).slice(0, 12),
    academy: {
      currentLevel,
      mastered: mastered.length,
      total: lessons.length,
      nextLesson: nextLesson ? { id: nextLesson.id, title: LESSONS.find((l) => l.id === nextLesson.id)!.title, level: nextLesson.level } : null,
    },
    week: { games: weekGames, exercises: weekExercises, minutes: weekMinutes, dueReviews, goals: weeklyGoals() },
  };
}

export type ProfileData = ReturnType<typeof profileData>;

// ─────────────────────────────── Exportación / restauración ───────────────────────────────

const TABLES = ["games", "mistakes", "exercises", "attempts", "lesson_progress", "training_sessions", "activity"] as const;

export function exportAll() {
  const out: Record<string, unknown> = { app: "chess-master-ai", version: 1, exportedAt: new Date().toISOString() };
  for (const t of TABLES) out[t] = db().prepare(`SELECT * FROM ${t}`).all();
  return out;
}

/** Restaura una copia completa (sustituye los datos actuales, salvo la contraseña). */
export function importAll(data: Record<string, unknown>) {
  if (data.app !== "chess-master-ai" || data.version !== 1) throw new Error("Archivo de copia no reconocido");
  tx(() => {
    for (const t of [...TABLES].reverse()) db().prepare(`DELETE FROM ${t}`).run();
    for (const t of TABLES) {
      const rows = data[t];
      if (!Array.isArray(rows)) continue;
      const cols = (db().prepare(`PRAGMA table_info(${t})`).all() as Row[]).map((c) => String(c.name));
      for (const row of rows as Row[]) {
        const keys = Object.keys(row).filter((k) => cols.includes(k));
        if (!keys.length) continue;
        db()
          .prepare(`INSERT INTO ${t}(${keys.join(",")}) VALUES(${keys.map(() => "?").join(",")})`)
          .run(...keys.map((k) => row[k] as string | number | null));
      }
    }
  });
}

// ─────────────────────────────── Sesiones de entrenamiento ───────────────────────────────

export function saveTrainingSession(plan: unknown, results: unknown, startedAt: number) {
  const r = db()
    .prepare("INSERT INTO training_sessions(started_at, ended_at, plan_json, results_json) VALUES(?,?,?,?)")
    .run(startedAt, Date.now(), JSON.stringify(plan), JSON.stringify(results));
  return Number(r.lastInsertRowid);
}

export function recentTrainingSessions(limit = 10) {
  return (db().prepare("SELECT * FROM training_sessions ORDER BY started_at DESC LIMIT ?").all(limit) as Row[]).map((r) => ({
    id: Number(r.id),
    startedAt: Number(r.started_at),
    endedAt: r.ended_at ? Number(r.ended_at) : null,
    plan: JSON.parse(String(r.plan_json)),
    results: r.results_json ? JSON.parse(String(r.results_json)) : null,
  }));
}
