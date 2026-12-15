import { describe, expect, it } from "vitest";
import { Chess } from "chess.js";
import { hangingPieces, immediateThreats, kingSafety, pawnStructure, phaseOf, positionFacts } from "@/lib/chess/features";
import { detectMotifs, uciLineToSan, formatLine } from "@/lib/chess/motifs";
import { classifyMove, gameAccuracy, moveAccuracy, winPercent } from "@/lib/chess/accuracy";
import { detectOpening } from "@/lib/chess/openings";

describe("rasgos de la posición", () => {
  it("detecta una pieza colgando", () => {
    const c = new Chess("4k3/8/8/3q4/8/8/3R4/4K3 w - - 0 1"); // dama negra en d5 atacada por la torre, sin defensa
    const h = hangingPieces(c, "b");
    expect(h[0]?.square).toBe("d5");
  });
  it("detecta amenaza de mate del rival", () => {
    // Blancas amenazan Qxf7# ; turno de negras
    const c = new Chess("r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3");
    expect(immediateThreats(c).some((t) => t.kind === "mate" && t.san === "Qxf7#")).toBe(true);
  });
  it("seguridad del rey enrocado con escudo completo", () => {
    const c = new Chess("r1bq1rk1/pppp1ppp/2n2n2/2b1p3/2B1P3/2N2N2/PPPP1PPP/R1BQ1RK1 w - - 6 6");
    const ks = kingSafety(c, "w");
    expect(ks.castled).toBe(true);
    expect(ks.pawnShield).toBe(3);
    expect(ks.score).toBeGreaterThanOrEqual(80);
  });
  it("estructura de peones: aislados, doblados y pasados", () => {
    const c = new Chess("4k3/8/8/8/P7/2P5/2P4p/4K3 w - - 0 1");
    const ps = pawnStructure(c, "w");
    expect(ps.isolated.sort()).toEqual(["a4", "c2", "c3"]);
    expect(ps.doubled.sort()).toEqual(["c2", "c3"]);
    expect(pawnStructure(c, "b").passed).toEqual(["h2"]);
  });
  it("fase de la partida", () => {
    expect(phaseOf(new Chess(), 0)).toBe("opening");
    expect(phaseOf(new Chess("8/5k2/8/8/8/8/3K4/R7 w - - 0 50"), 90)).toBe("endgame");
  });
  it("positionFacts no falla en posiciones especiales", () => {
    expect(() => positionFacts("7k/5Q2/6K1/8/8/8/8/8 b - - 0 1")).not.toThrow();
  });
});

describe("motivos tácticos", () => {
  it("una jugada que ataca una sola pieza no es ataque doble", () => {
    const r = detectMotifs("4k3/8/8/1r6/8/8/3N4/4K3 w - - 0 1", "d2c4");
    expect(r?.motifs.includes("fork")).toBe(false);
  });
  it("ataque doble de caballo sobre rey y dama", () => {
    // Nc7+ ataca rey en e8 y torre en a8
    const r = detectMotifs("r3k3/8/8/1N6/8/8/8/4K3 w - - 0 1", "b5c7");
    expect(r?.motifs).toContain("fork");
    expect(r?.motifs).toContain("check");
  });
  it("clavada absoluta", () => {
    const pin = detectMotifs("4k3/8/2n5/8/8/8/8/4KB2 w - - 0 1", "f1b5");
    expect(pin?.motifs).toContain("pin");
  });
  it("rayos X: la dama debe apartarse y queda la torre", () => {
    const sk = detectMotifs("4r1k1/8/8/4q3/8/8/8/R5K1 w - - 0 1", "a1e1");
    expect(sk?.motifs).toContain("skewer");
  });
  it("mate", () => {
    const r = detectMotifs("r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 2 4", "h5f7");
    expect(r?.motifs).toContain("mate");
  });
  it("jugada ilegal devuelve null", () => {
    expect(detectMotifs(new Chess().fen(), "e2e5")).toBeNull();
    expect(uciLineToSan(new Chess().fen(), ["e2e4", "e7e5", "a1a8"])).toBeNull();
  });
  it("formatea variantes", () => {
    const fen = new Chess().fen();
    expect(formatLine(fen, ["e4", "e5", "Nf3"])).toBe("1. e4 e5 2. Nf3");
  });
});

describe("precisión (metodología Lichess)", () => {
  it("probabilidad de ganar", () => {
    expect(winPercent(0)).toBeCloseTo(50);
    expect(winPercent(300)).toBeGreaterThan(70);
    expect(winPercent(-300)).toBeLessThan(30);
  });
  it("precisión de jugada", () => {
    expect(moveAccuracy(50, 50)).toBe(100);
    expect(moveAccuracy(60, 20)).toBeLessThan(25);
  });
  it("clasificación", () => {
    expect(classifyMove(0, true)).toBe("best");
    expect(classifyMove(20, false)).toBe("blunder");
    expect(classifyMove(12, false)).toBe("mistake");
    expect(classifyMove(6, false)).toBe("inaccuracy");
  });
  it("partida perfecta tiene precisión alta", () => {
    const acc = gameAccuracy([50, 50, 50, 50, 50, 50], "w");
    expect(acc).toBeGreaterThan(95);
  });
});

describe("aperturas", () => {
  it("reconoce la Ruy López", () => {
    const o = detectOpening(["e4", "e5", "Nf3", "Nc6", "Bb5"]);
    expect(o?.name).toMatch(/Ruy Lopez/);
    expect(o?.eco).toBe("C60");
  });
});
