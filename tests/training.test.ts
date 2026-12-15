import { describe, expect, it } from "vitest";
import { review, newSrs, qualityFrom } from "@/lib/training/srs";
import { estimatePerformance } from "@/lib/training/rating";
import { buildProfile } from "@/lib/training/profile";
import { planSession, targetDepth } from "@/lib/training/adaptive";

describe("repetición espaciada", () => {
  it("los aciertos alargan el intervalo y los fallos lo reinician", () => {
    let s = newSrs(0);
    s = review(s, 5, 0);
    expect(s.interval).toBe(1);
    s = review(s, 4, 0);
    expect(s.interval).toBe(3);
    s = review(s, 4, 0);
    expect(s.interval).toBeGreaterThan(3);
    s = review(s, 1, 0);
    expect(s.reps).toBe(0);
    expect(s.interval).toBeLessThan(1);
    expect(qualityFrom(true, 1, 1000)).toBe(3);
  });
});

describe("rating estimado", () => {
  it("no inventa rating con pocos datos", () => {
    expect(estimatePerformance([{ opponentElo: 1500, score: 1 }]).kind).toBe("insufficient");
  });
  it("con 100% solo da una cota", () => {
    const r = estimatePerformance(Array(6).fill({ opponentElo: 1500, score: 1 }));
    expect(r).toMatchObject({ kind: "bound", direction: "above", value: 1500 });
  });
  it("50% contra 1600 ≈ 1600", () => {
    const g = [1, 0, 1, 0, 1, 0].map((score) => ({ opponentElo: 1600, score }));
    const r = estimatePerformance(g);
    expect(r.kind).toBe("estimate");
    if (r.kind === "estimate") expect(Math.abs(r.value - 1600)).toBeLessThan(5);
  });
});

describe("perfil y entrenamiento adaptativo", () => {
  it("prioriza la categoría con más errores", () => {
    const p = buildProfile({
      analyzedGames: 5,
      mistakesByCategory: { tactics: 8, opening: 1 },
      blundersByCategory: { "hanging-piece": 4 },
      phaseAccuracy: { opening: 90, middlegame: 70, endgame: null },
      missedTactics: 3,
      exerciseStats: {},
      avgDevelopedBy10: 3.8,
      castledEarlyRate: 90,
    });
    expect(p.weaknesses[0].category).toBe("tactics");
    expect(p.strengths.length).toBeGreaterThan(0);
    expect(p.diagnosis).toMatch(/pero/);
  });
  it("sin partidas lo dice", () => {
    const p = buildProfile({ analyzedGames: 0, mistakesByCategory: {}, blundersByCategory: {}, phaseAccuracy: { opening: null, middlegame: null, endgame: null }, missedTactics: 0, exerciseStats: {}, avgDevelopedBy10: null, castledEarlyRate: null });
    expect(p.diagnosis).toMatch(/Todavía no hay partidas/);
  });
  it("la sesión incluye repasos vencidos y favorece la debilidad", () => {
    const ex = [
      { id: 1, category: "tactics", difficulty: 1, srsDue: 0, attempts: 2, successes: 1, solutionLength: 1 },
      ...Array.from({ length: 20 }, (_, i) => ({ id: 10 + i, category: i < 10 ? "tactics" : "endgame", difficulty: 1, srsDue: 0, attempts: 0, successes: 0, solutionLength: 1 })),
    ];
    const plan = planSession(ex, [{ category: "tactics", score: 3, label: "Táctica", evidence: "" }], { size: 8, now: 1, random: () => 0.5 });
    expect(plan.exerciseIds[0]).toBe(1);
    const tactics = plan.exerciseIds.filter((id) => ex.find((e) => e.id === id)!.category === "tactics").length;
    expect(tactics).toBeGreaterThanOrEqual(5);
    expect(targetDepth(0.9, 2)).toBe(3);
    expect(targetDepth(0.3, 2)).toBe(1);
  });
});
