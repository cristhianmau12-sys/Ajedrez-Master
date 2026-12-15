/**
 * Extracción de rasgos objetivos de una posición (sin motor): material, piezas colgando,
 * seguridad del rey, desarrollo, centro, estructura de peones y columnas.
 * Estos hechos alimentan las explicaciones del entrenador; nunca se inventan: todo sale del tablero.
 */
import { Chess } from "chess.js";
import {
  ALL_SQUARES,
  type Color,
  type PieceSymbol,
  type Square,
  PIECE_VALUE,
  fileOf,
  rankOf,
  other,
  sq,
} from "./types";

export type PieceOnSquare = { square: Square; type: PieceSymbol; color: Color };

export function piecesOf(chess: Chess, color?: Color): PieceOnSquare[] {
  const out: PieceOnSquare[] = [];
  for (const s of ALL_SQUARES) {
    const p = chess.get(s);
    if (p && (!color || p.color === color)) out.push({ square: s, type: p.type, color: p.color });
  }
  return out;
}

export function material(chess: Chess) {
  let w = 0;
  let b = 0;
  for (const p of piecesOf(chess)) {
    if (p.color === "w") w += PIECE_VALUE[p.type];
    else b += PIECE_VALUE[p.type];
  }
  return { w, b, diff: w - b };
}

/** Material sin peones ni reyes (para detectar la fase de la partida). */
export function nonPawnMaterial(chess: Chess) {
  let total = 0;
  for (const p of piecesOf(chess)) if (p.type !== "p" && p.type !== "k") total += PIECE_VALUE[p.type];
  return total;
}

export type HangingPiece = PieceOnSquare & {
  attackers: Square[];
  defenders: Square[];
  reason: "undefended" | "attacked-by-lower";
};

/**
 * Piezas de `color` que el rival puede capturar con ganancia inmediata:
 * atacadas y sin defensa, o atacadas por una pieza de menor valor.
 */
export function hangingPieces(chess: Chess, color: Color): HangingPiece[] {
  const out: HangingPiece[] = [];
  for (const p of piecesOf(chess, color)) {
    if (p.type === "k") continue;
    const attackers = chess.attackers(p.square, other(color));
    if (attackers.length === 0) continue;
    const defenders = chess.attackers(p.square, color);
    const minAttacker = Math.min(
      ...attackers.map((a) => {
        const t = chess.get(a)!.type;
        return t === "k" ? 100 : PIECE_VALUE[t];
      }),
    );
    if (defenders.length === 0) {
      // Un rey solo puede capturar si la casilla no está defendida: ya lo está (sin defensores).
      out.push({ ...p, attackers, defenders, reason: "undefended" });
    } else if (minAttacker < PIECE_VALUE[p.type]) {
      out.push({ ...p, attackers, defenders, reason: "attacked-by-lower" });
    }
  }
  return out.sort((a, b) => PIECE_VALUE[b.type] - PIECE_VALUE[a.type]);
}

export type KingSafety = {
  kingSquare: Square;
  castled: boolean;
  canCastle: boolean;
  pawnShield: number;
  openFilesNearKing: number;
  attackersNearKing: number;
  inCheck: boolean;
  score: number; // 0 (muy inseguro) .. 100 (muy seguro)
  issues: string[];
};

export function kingSafety(chess: Chess, color: Color): KingSafety {
  const king = piecesOf(chess, color).find((p) => p.type === "k")!;
  const kf = fileOf(king.square);
  const kr = rankOf(king.square);
  const backRank = color === "w" ? 0 : 7;
  const forward = color === "w" ? 1 : -1;
  const rights = chess.getCastlingRights(color);
  const canCastle = rights.k || rights.q;
  const castled = kr === backRank && (kf >= 6 || kf <= 2);

  let pawnShield = 0;
  let openFilesNearKing = 0;
  for (let f = Math.max(0, kf - 1); f <= Math.min(7, kf + 1); f++) {
    for (let step = 1; step <= 2; step++) {
      const r = kr + forward * step;
      if (r < 0 || r > 7) continue;
      const p = chess.get(sq(f, r));
      if (p && p.type === "p" && p.color === color) {
        pawnShield++;
        break;
      }
    }
    let ownPawnOnFile = false;
    for (let r = 0; r < 8; r++) {
      const p = chess.get(sq(f, r));
      if (p && p.type === "p" && p.color === color) ownPawnOnFile = true;
    }
    if (!ownPawnOnFile) openFilesNearKing++;
  }

  const zone: Square[] = [];
  for (let df = -1; df <= 1; df++)
    for (let dr = -1; dr <= 1; dr++) {
      const f = kf + df;
      const r = kr + dr;
      if (f >= 0 && f < 8 && r >= 0 && r < 8) zone.push(sq(f, r));
    }
  const attackerSet = new Set<Square>();
  for (const z of zone) for (const a of chess.attackers(z, other(color))) attackerSet.add(a);
  const attackersNearKing = attackerSet.size;
  const inCheck = chess.turn() === color && chess.inCheck();

  const issues: string[] = [];
  let score = 100;
  const queensOn = piecesOf(chess).some((p) => p.type === "q");
  const middlegameLike = nonPawnMaterial(chess) > 26;
  if (middlegameLike && !castled && !canCastle && kr === backRank && kf >= 3 && kf <= 5) {
    score -= 25;
    issues.push("el rey perdió el derecho a enrocar y sigue en el centro");
  } else if (middlegameLike && !castled && kr !== backRank) {
    score -= 30;
    issues.push("el rey ha salido de su fila inicial con mucho material en el tablero");
  } else if (middlegameLike && !castled && canCastle && chess.moveNumber() > 10) {
    score -= 15;
    issues.push("el rey sigue sin enrocar después de la jugada 10");
  }
  if (queensOn && castled && pawnShield < 2) {
    score -= 15 * (2 - pawnShield);
    issues.push("pocos peones protegen al rey enrocado");
  }
  if (queensOn && openFilesNearKing > 0 && middlegameLike) {
    score -= 10 * openFilesNearKing;
    issues.push(`${openFilesNearKing} columna(s) sin peones propios junto al rey`);
  }
  if (attackersNearKing >= 3) {
    score -= 8 * (attackersNearKing - 2);
    issues.push(`${attackersNearKing} piezas rivales atacan casillas alrededor del rey`);
  }
  if (inCheck) score -= 10;
  return {
    kingSquare: king.square,
    castled,
    canCastle,
    pawnShield,
    openFilesNearKing,
    attackersNearKing,
    inCheck,
    score: Math.max(0, Math.min(100, score)),
    issues,
  };
}

export type Development = {
  undevelopedMinors: Square[];
  castled: boolean;
  queenOut: boolean;
  developedCount: number;
};

export function development(chess: Chess, color: Color): Development {
  const r = color === "w" ? 0 : 7;
  const starts: [Square, PieceSymbol][] = [
    [sq(1, r), "n"],
    [sq(6, r), "n"],
    [sq(2, r), "b"],
    [sq(5, r), "b"],
  ];
  const undevelopedMinors = starts
    .filter(([s, t]) => {
      const p = chess.get(s);
      return p && p.type === t && p.color === color;
    })
    .map(([s]) => s);
  const q = chess.get(sq(3, r));
  const queenOut = !(q && q.type === "q" && q.color === color);
  const ks = kingSafety(chess, color);
  return { undevelopedMinors, castled: ks.castled, queenOut, developedCount: 4 - undevelopedMinors.length };
}

export const CENTER: Square[] = ["d4", "e4", "d5", "e5"];

export function centerControl(chess: Chess) {
  let w = 0;
  let b = 0;
  for (const s of CENTER) {
    w += chess.attackers(s, "w").length;
    b += chess.attackers(s, "b").length;
    const p = chess.get(s);
    if (p) {
      if (p.color === "w") w += p.type === "p" ? 2 : 1;
      else b += p.type === "p" ? 2 : 1;
    }
  }
  return { w, b };
}

export type PawnStructure = {
  isolated: Square[];
  doubled: Square[];
  passed: Square[];
  islands: number;
};

export function pawnStructure(chess: Chess, color: Color): PawnStructure {
  const own: Square[] = [];
  const opp: Square[] = [];
  for (const p of piecesOf(chess)) {
    if (p.type !== "p") continue;
    (p.color === color ? own : opp).push(p.square);
  }
  const filesWithOwn = new Set(own.map(fileOf));
  const isolated = own.filter((s) => !filesWithOwn.has(fileOf(s) - 1) && !filesWithOwn.has(fileOf(s) + 1));
  const countByFile = new Map<number, number>();
  for (const s of own) countByFile.set(fileOf(s), (countByFile.get(fileOf(s)) ?? 0) + 1);
  const doubled = own.filter((s) => (countByFile.get(fileOf(s)) ?? 0) > 1);
  const passed = own.filter((s) => {
    const f = fileOf(s);
    const r = rankOf(s);
    return !opp.some((o) => {
      const of = fileOf(o);
      const or = rankOf(o);
      if (Math.abs(of - f) > 1) return false;
      return color === "w" ? or > r : or < r;
    });
  });
  let islands = 0;
  let inIsland = false;
  for (let f = 0; f < 8; f++) {
    if (filesWithOwn.has(f)) {
      if (!inIsland) islands++;
      inIsland = true;
    } else inIsland = false;
  }
  return { isolated, doubled, passed, islands };
}

export function openFiles(chess: Chess) {
  const open: string[] = [];
  const semiOpen: Record<Color, string[]> = { w: [], b: [] };
  for (let f = 0; f < 8; f++) {
    let w = false;
    let b = false;
    for (let r = 0; r < 8; r++) {
      const p = chess.get(sq(f, r));
      if (p?.type === "p") {
        if (p.color === "w") w = true;
        else b = true;
      }
    }
    const name = String.fromCharCode(97 + f);
    if (!w && !b) open.push(name);
    else if (!w) semiOpen.w.push(name);
    else if (!b) semiOpen.b.push(name);
  }
  return { open, semiOpen };
}

/** Posición con el turno cambiado (jugada nula). Devuelve null si el bando al turno está en jaque. */
export function nullMove(chess: Chess): Chess | null {
  if (chess.inCheck()) return null;
  const parts = chess.fen().split(" ");
  parts[1] = parts[1] === "w" ? "b" : "w";
  parts[3] = "-";
  try {
    return new Chess(parts.join(" "));
  } catch {
    return null;
  }
}

/** Número de jugadas legales de cada bando. */
export function mobility(chess: Chess) {
  const turn = chess.turn();
  const own = chess.moves().length;
  const nm = nullMove(chess);
  const opp = nm ? nm.moves().length : 0;
  return turn === "w" ? { w: own, b: opp } : { w: opp, b: own };
}

export type Threat = { san: string; kind: "mate" | "check" | "win-material"; gain: number; target?: Square };

/**
 * Amenazas inmediatas del bando que NO está al turno: qué haría si pudiera mover ahora.
 * Se detectan mates en una, y capturas que ganan material de forma simple.
 */
export function immediateThreats(chess: Chess): Threat[] {
  const nm = nullMove(chess);
  if (!nm) return [];
  const threats: Threat[] = [];
  for (const m of nm.moves({ verbose: true })) {
    nm.move(m);
    const mate = nm.isCheckmate();
    nm.undo();
    if (mate) {
      threats.push({ san: m.san, kind: "mate", gain: 100, target: m.to });
      continue;
    }
    if (m.captured) {
      const victim = PIECE_VALUE[m.captured];
      const attacker = PIECE_VALUE[m.piece];
      const defended = chess.attackers(m.to, chess.turn()).length > 0;
      const gain = defended ? victim - attacker : victim;
      if (gain > 0) threats.push({ san: m.san, kind: "win-material", gain, target: m.to });
    }
  }
  return threats.sort((a, b) => b.gain - a.gain);
}

export type GamePhase = "opening" | "middlegame" | "endgame";

/** Fase de la partida según material y número de jugada (heurística estándar). */
export function phaseOf(chess: Chess, ply: number): GamePhase {
  const npm = nonPawnMaterial(chess);
  const queens = piecesOf(chess).filter((p) => p.type === "q").length;
  if (npm <= 26 || (queens === 0 && npm <= 32)) return "endgame";
  const devW = development(chess, "w").developedCount;
  const devB = development(chess, "b").developedCount;
  if (ply < 24 && (devW + devB < 7 || ply < 16)) return "opening";
  return "middlegame";
}

/** Resumen completo de la posición: lo que el entrenador "ve". */
export function positionFacts(fen: string) {
  const chess = new Chess(fen);
  const turn = chess.turn();
  return {
    fen,
    turn,
    material: material(chess),
    hanging: { w: hangingPieces(chess, "w"), b: hangingPieces(chess, "b") },
    kingSafety: { w: kingSafety(chess, "w"), b: kingSafety(chess, "b") },
    development: { w: development(chess, "w"), b: development(chess, "b") },
    center: centerControl(chess),
    pawns: { w: pawnStructure(chess, "w"), b: pawnStructure(chess, "b") },
    files: openFiles(chess),
    mobility: mobility(chess),
    threatsAgainstMover: immediateThreats(chess),
    inCheck: chess.inCheck(),
  };
}

export type PositionFacts = ReturnType<typeof positionFacts>;
