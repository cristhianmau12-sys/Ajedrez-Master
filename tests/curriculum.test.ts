import { afterAll, describe, expect, it } from "vitest";
import { Chess } from "chess.js";
import { LESSONS, LEVELS } from "@/lib/training/curriculum";
import { UciEngine } from "@/lib/engine/engine";
import { nodeTransport } from "@/lib/engine/node-transport";
import { scoreToCp } from "@/lib/chess/accuracy";

const engine = new UciEngine(nodeTransport());
afterAll(() => engine.terminate());

/** Evaluación (perspectiva del bando al turno) tras forzar una jugada concreta. */
async function evalMove(fen: string, uci: string) {
  const r = await engine.analyse(fen, { depth: 16, multipv: 1, searchmoves: [uci] });
  return scoreToCp(r.lines[0] ?? {});
}

describe("academia: contenido verificado", () => {
  it("ids únicos y niveles válidos", () => {
    const ids = new Set(LESSONS.map((l) => l.id));
    expect(ids.size).toBe(LESSONS.length);
    for (const l of LESSONS) expect(LEVELS.some((lv) => lv.level === l.level)).toBe(true);
  });

  for (const lesson of LESSONS) {
    it(`${lesson.id}: posiciones legales y soluciones correctas`, async () => {
      for (const s of lesson.sections) if (s.fen) expect(() => new Chess(s.fen)).not.toThrow();
      expect(lesson.checks.length).toBeGreaterThanOrEqual(2);
      for (const c of lesson.checks) {
        if (c.kind === "choice") {
          expect(c.answer).toBeGreaterThanOrEqual(0);
          expect(c.answer).toBeLessThan(c.options.length);
          if (c.fen) expect(() => new Chess(c.fen)).not.toThrow();
          continue;
        }
        const chess = new Chess(c.fen);
        for (const u of c.accept) {
          const t = new Chess(c.fen);
          expect(() => t.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }), `${lesson.id} ${u} ilegal`).not.toThrow();
        }
        if (c.engineVerified) {
          const best = await engine.analyse(chess.fen(), { depth: 16, multipv: 1 });
          const bestCp = scoreToCp(best.lines[0]);
          for (const u of c.accept) {
            const cp = await evalMove(c.fen, u);
            const ok = cp >= bestCp - 60 || (cp >= 900 && bestCp >= 900);
            expect(ok, `${lesson.id}: ${u} (${cp}) vs mejor ${best.bestmove} (${bestCp})`).toBe(true);
          }
        }
      }
    });
  }
});
