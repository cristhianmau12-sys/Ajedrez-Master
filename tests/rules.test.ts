import { describe, expect, it } from "vitest";
import { Chess } from "chess.js";

// Reglas especiales: comprobamos que el motor de reglas (chess.js) cubre lo que la app necesita.
describe("reglas de ajedrez", () => {
  it("20 jugadas legales en la posición inicial", () => {
    expect(new Chess().moves().length).toBe(20);
  });
  it("perft(3) desde la posición inicial = 8902", () => {
    expect(new Chess().perft(3)).toBe(8902);
  });
  it("perft de Kiwipete (enroques, al paso, promociones) profundidad 2 = 2039", () => {
    const c = new Chess("r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1");
    expect(c.perft(2)).toBe(2039);
  });
  it("enroque corto y largo", () => {
    const c = new Chess("r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1");
    expect(c.move("O-O").san).toBe("O-O");
    expect(c.get("g1")?.type).toBe("k");
    expect(c.get("f1")?.type).toBe("r");
    expect(c.move("O-O-O").san).toBe("O-O-O");
    expect(c.get("c8")?.type).toBe("k");
  });
  it("no se puede enrocar atravesando una casilla atacada", () => {
    const c = new Chess("4k3/8/8/8/8/8/5r2/R3K2R w KQ - 0 1");
    expect(() => c.move("O-O")).toThrow();
  });
  it("captura al paso", () => {
    const c = new Chess("4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1");
    const m = c.move("exd6");
    expect(m.isEnPassant()).toBe(true);
    expect(c.get("d5")).toBeUndefined();
  });
  it("promoción a dama y a caballo", () => {
    const c = new Chess("8/P6k/8/8/8/8/8/4K3 w - - 0 1");
    expect(c.move({ from: "a7", to: "a8", promotion: "n" }).san).toBe("a8=N");
    const d = new Chess("8/P6k/8/8/8/8/8/4K3 w - - 0 1");
    d.move("a8=Q");
    expect(d.get("a8")?.type).toBe("q");
  });
  it("jaque mate del pastor", () => {
    const c = new Chess();
    for (const m of ["e4", "e5", "Bc4", "Nc6", "Qh5", "Nf6", "Qxf7#"]) c.move(m);
    expect(c.isCheckmate()).toBe(true);
  });
  it("ahogado y material insuficiente son tablas", () => {
    expect(new Chess("7k/5Q2/6K1/8/8/8/8/8 b - - 0 1").isStalemate()).toBe(true);
    expect(new Chess("8/8/8/4k3/8/8/8/4K1N1 w - - 0 1").isInsufficientMaterial()).toBe(true);
  });
  it("triple repetición", () => {
    const c = new Chess();
    for (let i = 0; i < 2; i++) for (const m of ["Nf3", "Nf6", "Ng1", "Ng8"]) c.move(m);
    expect(c.isThreefoldRepetition()).toBe(true);
  });
  it("una pieza clavada no puede moverse dejando al rey en jaque", () => {
    const c = new Chess("4k3/4r3/8/8/8/8/4N3/4K3 w - - 0 1");
    expect(c.moves({ square: "e2" })).toHaveLength(0);
  });
});
