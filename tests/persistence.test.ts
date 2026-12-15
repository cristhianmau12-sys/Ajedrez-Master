import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync, existsSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const dir = mkdtempSync(join(tmpdir(), "cm-test-"));
process.env.CHESS_DATA_DIR = dir;

let repo: typeof import("@/lib/server/repo");
let dbm: typeof import("@/lib/server/db");
let engineMod: typeof import("@/lib/engine/engine");
let transport: typeof import("@/lib/engine/node-transport");
let analysisMod: typeof import("@/lib/analysis/game-analysis");

beforeAll(async () => {
  repo = await import("@/lib/server/repo");
  dbm = await import("@/lib/server/db");
  engineMod = await import("@/lib/engine/engine");
  transport = await import("@/lib/engine/node-transport");
  analysisMod = await import("@/lib/analysis/game-analysis");
});
afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe("persistencia", () => {
  it("crea la base de datos con copia de seguridad diaria", () => {
    dbm.getDb();
    expect(existsSync(dbm.DB_PATH)).toBe(true);
    expect(readdirSync(dbm.BACKUP_DIR).length).toBe(1);
  });

  it("rechaza partidas ilegales", () => {
    expect(() =>
      repo.createGame({ mode: "competitive", playerColor: "w", opponent: "x", result: "*", moves: ["e4", "e4"], pgn: "", durationSec: 0 }),
    ).toThrow();
  });

  it("guarda una partida, su análisis, errores y ejercicios; y el perfil se actualiza", async () => {
    const moves = ["e4", "e5", "Qh5", "Nc6", "Bc4", "Nf6", "Qxf7#"];
    const id = repo.createGame({
      mode: "competitive",
      playerColor: "b",
      opponent: "Stockfish",
      opponentElo: 1400,
      result: "1-0",
      termination: "checkmate",
      moves,
      pgn: "1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6 4. Qxf7# 1-0",
      durationSec: 120,
    });
    const engine = new engineMod.UciEngine(transport.nodeTransport());
    const a = await analysisMod.analyseGame(engine, moves, { depth: 10, playerColor: "b" });
    engine.terminate();
    const r = repo.saveAnalysis(id, a);
    expect(r.exercisesCreated).toBeGreaterThanOrEqual(1);
    const g = repo.getGame(id)!;
    expect(g.analysis?.moves.length).toBe(7);
    expect(g.opening_name).toBeTruthy();
    const ex = repo.listExercises();
    expect(ex[0].solution.accept.length).toBeGreaterThan(0);
    // Intento fallido -> vuelve pronto; acierto -> se espacia.
    const fail = repo.recordExerciseAttempt(ex[0].id, false, 0, 5000);
    expect(fail.interval).toBeLessThan(1);
    const ok = repo.recordExerciseAttempt(ex[0].id, true, 0, 5000);
    expect(ok.interval).toBe(1);
    const p = repo.profileData();
    expect(p.games.total).toBe(1);
    expect(p.games.losses).toBe(1);
    expect(p.profile.weaknesses.length).toBeGreaterThan(0);
    expect(p.rating.kind).toBe("insufficient");
    expect(p.trainingSeconds).toBeGreaterThan(0);
  });

  it("academia: dominio con 80% y desbloqueo por nivel", () => {
    let states = repo.lessonStates();
    expect(states.find((s) => s.level === 2)!.status).toBe("locked");
    expect(() => repo.recordLessonResult("2-desarrollo", 1, false)).toThrow();
    const r = repo.recordLessonResult("1-piezas", 0.5, false);
    expect(r.passed).toBe(false);
    for (const s of states.filter((s) => s.level === 1)) repo.recordLessonResult(s.id, 1, false);
    states = repo.lessonStates();
    expect(states.find((s) => s.id === "1-piezas")!.status).toBe("mastered");
    expect(states.find((s) => s.level === 2)!.status).toBe("available");
  });

  it("exporta y restaura todos los datos", () => {
    const dump = repo.exportAll();
    repo.deleteGame(repo.listGames()[0].id);
    expect(repo.listGames().length).toBe(0);
    repo.importAll(JSON.parse(JSON.stringify(dump)));
    expect(repo.listGames().length).toBe(1);
    expect(repo.lessonStates().filter((s) => s.status === "mastered").length).toBeGreaterThanOrEqual(5);
  });
});
