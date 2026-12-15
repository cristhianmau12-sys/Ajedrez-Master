/**
 * Detección de motivos tácticos en una jugada concreta (verificada como legal por chess.js).
 * Se usa para etiquetar las jugadas del motor ("la mejor jugada era un ataque doble")
 * y las refutaciones ("tu jugada permitió una clavada").
 */
import { Chess, type Move } from "chess.js";
import { type Color, type PieceSymbol, type Square, PIECE_VALUE, fileOf, rankOf, other, sq } from "./types";

export type Motif =
  | "mate"
  | "check"
  | "fork"
  | "pin"
  | "skewer"
  | "discovered-attack"
  | "wins-material"
  | "captures-hanging"
  | "promotion"
  | "castling"
  | "sacrifice";

export const MOTIF_ES: Record<Motif, string> = {
  mate: "jaque mate",
  check: "jaque",
  fork: "ataque doble",
  pin: "clavada",
  skewer: "rayos X (enfilada)",
  "discovered-attack": "ataque descubierto",
  "wins-material": "gana material",
  "captures-hanging": "captura una pieza indefensa",
  promotion: "promoción",
  castling: "enroque",
  sacrifice: "sacrificio",
};

const DIRS: Record<"b" | "r", [number, number][]> = {
  b: [
    [1, 1],
    [1, -1],
    [-1, 1],
    [-1, -1],
  ],
  r: [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ],
};

function sliderDirs(t: PieceSymbol): [number, number][] {
  if (t === "b") return DIRS.b;
  if (t === "r") return DIRS.r;
  if (t === "q") return [...DIRS.b, ...DIRS.r];
  return [];
}

/** Recorre un rayo desde `from` y devuelve las dos primeras piezas encontradas. */
function rayPieces(chess: Chess, from: Square, df: number, dr: number) {
  const found: { square: Square; type: PieceSymbol; color: Color }[] = [];
  let f = fileOf(from) + df;
  let r = rankOf(from) + dr;
  while (f >= 0 && f < 8 && r >= 0 && r < 8 && found.length < 2) {
    const s = sq(f, r);
    const p = chess.get(s);
    if (p) found.push({ square: s, type: p.type, color: p.color });
    f += df;
    r += dr;
  }
  return found;
}

const val = (t: PieceSymbol) => (t === "k" ? 100 : PIECE_VALUE[t]);

/** Piezas enemigas atacadas por la pieza situada en `from`. */
function attackedBy(chess: Chess, from: Square, color: Color) {
  const out: { square: Square; type: PieceSymbol }[] = [];
  for (let f = 0; f < 8; f++)
    for (let r = 0; r < 8; r++) {
      const s = sq(f, r);
      const p = chess.get(s);
      if (!p || p.color === color) continue;
      if (chess.attackers(s, color).includes(from)) out.push({ square: s, type: p.type });
    }
  return out;
}

export type MotifResult = { motifs: Motif[]; details: string[] };

/**
 * Analiza la jugada `uci` en la posición `fen`. La jugada debe ser legal; si no lo es, devuelve null.
 */
export function detectMotifs(fen: string, uci: string): MotifResult | null {
  const chess = new Chess(fen);
  const mover = chess.turn();
  const enemy = other(mover);
  let move: Move;
  try {
    move = chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] as PieceSymbol | undefined });
  } catch {
    return null;
  }
  const motifs = new Set<Motif>();
  const details: string[] = [];

  if (chess.isCheckmate()) motifs.add("mate");
  else if (chess.inCheck()) motifs.add("check");
  if (move.promotion) motifs.add("promotion");
  if (move.isKingsideCastle() || move.isQueensideCastle()) motifs.add("castling");

  const before = new Chess(fen);
  if (move.captured) {
    const defendedBefore = before.attackers(move.to, enemy).length > 0;
    if (!defendedBefore) {
      motifs.add("captures-hanging");
      details.push(`captura en ${move.to} una pieza que no estaba defendida`);
    } else if (PIECE_VALUE[move.captured] > PIECE_VALUE[move.piece]) {
      motifs.add("wins-material");
    }
  }

  // Ataque doble: la pieza movida ataca a dos o más objetivos valiosos.
  const movedType = (move.promotion ?? move.piece) as PieceSymbol;
  const targets = attackedBy(chess, move.to, mover).filter((t) => {
    if (t.type === "k") return true;
    const defended = chess.attackers(t.square, enemy).length > 0;
    return val(t.type) > val(movedType) || !defended;
  });
  if (targets.length >= 2) {
    motifs.add("fork");
    details.push(
      `la pieza en ${move.to} ataca a la vez ${targets.map((t) => `${t.square}`).join(" y ")}`,
    );
  }

  // Ataque descubierto: otra pieza propia de largo alcance gana un objetivo al apartarse la movida.
  for (let f = 0; f < 8; f++)
    for (let r = 0; r < 8; r++) {
      const s = sq(f, r);
      if (s === move.to) continue;
      const p = chess.get(s);
      if (!p || p.color !== mover || !["b", "r", "q"].includes(p.type)) continue;
      const now = attackedBy(chess, s, mover);
      const then = new Set(attackedBy(before, s, mover).map((t) => t.square));
      const fresh = now.filter((t) => !then.has(t.square) && (t.type === "k" || val(t.type) >= 3));
      if (fresh.length > 0) {
        motifs.add("discovered-attack");
        details.push(`al mover, la pieza de ${s} queda atacando ${fresh.map((t) => t.square).join(", ")}`);
      }
    }

  // Clavadas y rayos X creados por la pieza movida (si es de largo alcance).
  for (const [df, dr] of sliderDirs(movedType)) {
    const ray = rayPieces(chess, move.to, df, dr);
    if (ray.length === 2 && ray[0].color === enemy && ray[1].color === enemy) {
      if (val(ray[1].type) > val(ray[0].type)) {
        motifs.add("pin");
        details.push(
          ray[1].type === "k"
            ? `la pieza de ${ray[0].square} queda clavada contra el rey`
            : `la pieza de ${ray[0].square} queda clavada frente a ${ray[1].square}`,
        );
      } else if (val(ray[0].type) > val(ray[1].type) && val(ray[0].type) >= 5) {
        motifs.add("skewer");
        details.push(`ataque en rayos X: ${ray[0].square} debe apartarse y queda expuesta ${ray[1].square}`);
      }
    }
  }

  // Sacrificio: la pieza movida queda atacada, poco defendida y vale más que lo capturado.
  const capturedVal = move.captured ? PIECE_VALUE[move.captured] : 0;
  const attackersAfter = chess.attackers(move.to, enemy);
  if (
    movedType !== "k" &&
    movedType !== "p" &&
    attackersAfter.length > 0 &&
    PIECE_VALUE[movedType] - capturedVal >= 2 &&
    !motifs.has("mate")
  ) {
    const defenders = chess.attackers(move.to, mover).length;
    const cheapest = Math.min(...attackersAfter.map((a) => val(chess.get(a)!.type)));
    if (defenders === 0 || cheapest < PIECE_VALUE[movedType]) motifs.add("sacrifice");
  }

  return { motifs: [...motifs], details };
}

/** Convierte una lista de jugadas UCI en SAN validando legalidad. Devuelve null si alguna es ilegal. */
export function uciLineToSan(fen: string, line: string[]): string[] | null {
  const chess = new Chess(fen);
  const out: string[] = [];
  for (const u of line) {
    try {
      const m = chess.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] as PieceSymbol | undefined });
      out.push(m.san);
    } catch {
      return null;
    }
  }
  return out;
}

/** Formatea una variante SAN con numeración de jugadas a partir de la posición inicial. */
export function formatLine(fen: string, sans: string[]): string {
  const parts = fen.split(" ");
  let moveNo = Number(parts[5] ?? 1);
  let white = parts[1] === "w";
  const out: string[] = [];
  sans.forEach((s, i) => {
    if (white) out.push(`${moveNo}. ${s}`);
    else out.push(i === 0 ? `${moveNo}... ${s}` : s);
    if (!white) moveNo++;
    white = !white;
  });
  return out.join(" ");
}
