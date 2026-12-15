import { afterAll, describe, expect, it } from "vitest";
import { Chess } from "chess.js";
import { UciEngine } from "@/lib/engine/engine";
import { nodeTransport } from "@/lib/engine/node-transport";
import { analyseGame } from "@/lib/analysis/game-analysis";
import { explainMove } from "@/lib/coach/explain";

const engine = new UciEngine(nodeTransport());
afterAll(() => engine.terminate());

describe("análisis con Stockfish", () => {
  it("encuentra el mate en 1 y devuelve variantes legales", async () => {
    const fen = "r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 2 4".replace("w KQkq - 2 4", "w KQkq - 2 4");
    const c = new Chess("r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4");
    const res = await engine.analyse(c.fen(), { depth: 10, multipv: 3 });
    expect(res.bestmove).toBe("h5f7");
    expect(res.lines[0].mate).toBe(1);
    void fen;
  });

  it("clasifica un error grave y explica la refutación", async () => {
    const moves = ["e4", "e5", "Qh5", "Nc6", "Bc4", "Nf6", "Qxf7#"];
    const a = await analyseGame(engine, moves, { depth: 10, playerColor: "b" });
    expect(a.moves).toHaveLength(7);
    const nf6 = a.moves[5];
    expect(nf6.san).toBe("Nf6");
    expect(nf6.classification).toBe("blunder");
    expect(nf6.refutation?.san[0]).toBe("Qxf7#");
    expect(nf6.refutation?.motifs).toContain("mate");
    expect(nf6.categories).toContain("king-safety");
    const exp = explainMove(nf6, 2);
    expect(exp.problem).toContain("Qxf7#");
    expect(exp.better).toBeTruthy();
    // Todas las variantes que se muestran son legales.
    for (const m of a.moves) {
      if (!m.best) continue;
      const c = new Chess(m.fenBefore);
      for (const s of m.best.line) c.move(s);
    }
    expect(a.opening?.name).toBeTruthy();
    expect(a.accuracy.b).not.toBeNull();
    expect(a.accuracy.b!).toBeLessThan(a.accuracy.w!);
  });
});
