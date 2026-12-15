/**
 * Explicaciones pedagógicas deterministas, generadas a partir de hechos del tablero (features)
 * y de los resultados de Stockfish. No requieren IA y nunca mencionan jugadas que no estén
 * en los datos del motor validados por chess.js.
 */
import type { AnalyzedMove, MistakeCategory } from "../analysis/game-analysis";
import type { PositionFacts } from "../chess/features";
import { MOTIF_ES, type Motif, formatLine } from "../chess/motifs";
import { COLOR_NAME_ES, PIECE_NAME_ES, type Color, type PieceSymbol, other } from "../chess/types";
import { formatScore } from "../engine/uci";

export type Insight = { kind: "danger" | "opportunity" | "plan" | "info"; text: string };

const pieceAt = (fen: string, square: string): PieceSymbol | null => {
  const rows = fen.split(" ")[0].split("/");
  const rank = 8 - Number(square[1]);
  const file = square.charCodeAt(0) - 97;
  let f = 0;
  for (const ch of rows[rank]) {
    if (/\d/.test(ch)) f += Number(ch);
    else {
      if (f === file) return ch.toLowerCase() as PieceSymbol;
      f++;
    }
  }
  return null;
};

/** Lectura de la posición desde el punto de vista de `me`. */
export function describePosition(f: PositionFacts, me: Color, level: number): Insight[] {
  const opp = other(me);
  const out: Insight[] = [];
  const myTurn = f.turn === me;

  if (myTurn) {
    for (const t of f.threatsAgainstMover.slice(0, 2)) {
      if (t.kind === "mate") out.push({ kind: "danger", text: `Tu rival amenaza mate con ${t.san}. Esa es la prioridad absoluta.` });
      else if (t.kind === "win-material")
        out.push({
          kind: "danger",
          text: `Tu rival amenaza ${t.san}, que ganaría material en ${t.target}.`,
        });
    }
  }
  for (const h of f.hanging[me].slice(0, 2)) {
    out.push({
      kind: "danger",
      text:
        h.reason === "undefended"
          ? `Tu ${PIECE_NAME_ES[h.type]} de ${h.square} está atacado y sin defensa.`
          : `Tu ${PIECE_NAME_ES[h.type]} de ${h.square} está atacado por una pieza de menor valor.`,
    });
  }
  for (const h of f.hanging[opp].slice(0, 2)) {
    out.push({
      kind: "opportunity",
      text: `El ${PIECE_NAME_ES[h.type]} rival de ${h.square} ${h.reason === "undefended" ? "no tiene defensa" : "puede ganarse con una pieza de menor valor"}.`,
    });
  }

  const ksMe = f.kingSafety[me];
  const ksOpp = f.kingSafety[opp];
  if (ksMe.issues.length) out.push({ kind: "danger", text: `Tu rey: ${ksMe.issues.join("; ")}.` });
  if (ksOpp.issues.length) out.push({ kind: "opportunity", text: `Rey rival: ${ksOpp.issues.join("; ")}.` });

  const devMe = f.development[me];
  const fullmove = Number(f.fen.split(" ")[5] ?? 1);
  if (fullmove <= 15 && devMe.undevelopedMinors.length >= 2) {
    out.push({
      kind: "plan",
      text: `Tienes ${devMe.undevelopedMinors.length} piezas menores sin desarrollar (${devMe.undevelopedMinors.join(", ")}). En la apertura, cada jugada debería mejorar una pieza.`,
    });
  }
  if (fullmove <= 15 && !devMe.castled && f.kingSafety[me].canCastle && devMe.developedCount >= 2) {
    out.push({ kind: "plan", text: "Considera enrocar pronto para poner tu rey a salvo y conectar las torres." });
  }

  const centerDiff = me === "w" ? f.center.w - f.center.b : f.center.b - f.center.w;
  if (fullmove <= 20) {
    if (centerDiff <= -3) out.push({ kind: "plan", text: "Tu rival controla más el centro (d4, e4, d5, e5). Busca disputarlo con peones o piezas." });
    else if (centerDiff >= 3) out.push({ kind: "info", text: "Controlas mejor el centro: eso da más espacio y movilidad a tus piezas." });
  }

  const pMe = f.pawns[me];
  const pOpp = f.pawns[opp];
  if (pMe.passed.length) out.push({ kind: "opportunity", text: `Tienes peón pasado en ${pMe.passed.join(", ")}. ${level >= 3 ? "Apóyalo con piezas y considera avanzarlo cuando sea seguro." : "Un peón pasado no tiene peones rivales que lo frenen."}` });
  if (pOpp.passed.length) out.push({ kind: "danger", text: `El rival tiene peón pasado en ${pOpp.passed.join(", ")}. Bloquéalo, idealmente con una pieza menor.` });
  if (level >= 3 && pOpp.isolated.length) out.push({ kind: "opportunity", text: `Peones aislados rivales: ${pOpp.isolated.join(", ")}. Son objetivos de ataque y las casillas delante de ellos son buenos puestos.` });
  if (level >= 3 && f.files.open.length) {
    out.push({ kind: "plan", text: `Columnas abiertas: ${f.files.open.join(", ")}. Las torres son más fuertes en columnas abiertas.` });
  }
  const mat = me === "w" ? f.material.diff : -f.material.diff;
  if (mat !== 0) out.push({ kind: "info", text: mat > 0 ? `Tienes ${mat} punto(s) de material de ventaja.` : `Tienes ${-mat} punto(s) de material menos.` });
  return out;
}

/** Pregunta socrática para el modo aprendizaje, antes de dar pistas concretas. */
export function guidingQuestion(f: PositionFacts, me: Color, bestMotifs: Motif[]): string {
  if (f.threatsAgainstMover.some((t) => t.kind === "mate")) return "Antes de nada: ¿qué amenaza tu rival con su última jugada? Revisa los jaques que te puede dar.";
  if (f.threatsAgainstMover.length) return "¿Qué amenaza tu rival? Busca qué pieza tuya puede capturar en su próxima jugada.";
  if (f.hanging[me].length) return "Revisa tus piezas una por una: ¿hay alguna atacada que no esté bien defendida?";
  if (bestMotifs.includes("mate")) return "Hay un mate disponible. Revisa todos tus jaques, uno por uno.";
  if (bestMotifs.includes("fork")) return "Busca una casilla desde la que una de tus piezas ataque dos objetivos a la vez.";
  if (bestMotifs.includes("pin") || bestMotifs.includes("skewer")) return "Mira las líneas (columnas, filas, diagonales) donde hay dos piezas rivales alineadas.";
  if (bestMotifs.includes("discovered-attack")) return "¿Alguna de tus piezas de largo alcance está tapada por otra pieza tuya? Moverla podría descubrir un ataque.";
  if (bestMotifs.includes("captures-hanging") || f.hanging[other(me)].length) return "¿Hay alguna pieza rival que puedas capturar sin perder material?";
  if (bestMotifs.includes("check")) return "Empieza por las jugadas forzadas: ¿qué jaques tienes y qué consiguen?";
  const fullmove = Number(f.fen.split(" ")[5] ?? 1);
  if (fullmove <= 12) return "¿Qué pieza tuya está peor colocada? En la apertura: desarrolla, controla el centro y pon a salvo al rey.";
  return "No hay tácticas inmediatas. ¿Cuál es tu pieza menos activa y a qué casilla le gustaría llegar?";
}

/** Pista de segundo nivel: qué pieza mover. */
export function pieceHint(fen: string, bestUci: string): string {
  const from = bestUci.slice(0, 2);
  const p = pieceAt(fen, from);
  return p ? `Fíjate en tu ${PIECE_NAME_ES[p]} de ${from}.` : `Fíjate en la casilla ${from}.`;
}

function motifsText(motifs: Motif[]): string {
  const useful = motifs.filter((m) => m !== "castling");
  if (!useful.length) return "";
  return useful.map((m) => MOTIF_ES[m]).join(", ");
}

/** Paso del proceso de pensamiento que se saltó, según la categoría del error. */
export const THINKING_STEP: Record<MistakeCategory, string> = {
  "hanging-piece": "Antes de mover, comprueba qué piezas quedan sin defensa después de tu jugada (incluida la que mueves).",
  tactics: "Revisa siempre jaques, capturas y amenazas: primero las del rival, luego las tuyas.",
  "king-safety": "Pregúntate qué casillas alrededor de tu rey quedan debilitadas y qué piezas rivales pueden llegar a ellas.",
  calculation: "Cuando una jugada cambia la posición de forma importante, calcula la mejor respuesta del rival un par de jugadas más allá.",
  strategy: "Si no hay táctica, elige un plan: mejora tu peor pieza, ocupa columnas abiertas o ataca debilidades.",
  opening: "En la apertura: desarrolla piezas menores, controla el centro, enroca y no muevas la misma pieza dos veces sin motivo.",
  endgame: "En el final: activa el rey, crea peones pasados y calcula con precisión las carreras de peones.",
};

export type MoveExplanation = {
  headline: string;
  problem: string;
  better: string | null;
  why: string | null;
  line: string | null;
  thinking: string;
  evalText: string;
};

const CLASS_ES = {
  best: "Mejor jugada",
  excellent: "Excelente",
  good: "Buena",
  inaccuracy: "Imprecisión",
  mistake: "Error",
  blunder: "Error grave",
} as const;

export function classLabel(c: keyof typeof CLASS_ES) {
  return CLASS_ES[c];
}

/** Explicación completa de una jugada analizada (informe posterior a la partida). */
export function explainMove(m: AnalyzedMove, level: number): MoveExplanation {
  const evalText = `${formatScore(m.evalBefore)} → ${formatScore(m.evalAfter)}`;
  const headline = `${m.ply % 2 === 0 ? Math.floor(m.ply / 2) + 1 + "." : Math.floor(m.ply / 2) + 1 + "..."} ${m.san}: ${CLASS_ES[m.classification]}`;
  const problems: string[] = [];
  if (m.refutation && m.refutation.san.length) {
    const rm = motifsText(m.refutation.motifs);
    problems.push(
      `Tras ${m.san}, el rival responde ${m.refutation.san[0]}${rm ? ` (${rm})` : ""}.` +
        (m.refutation.details.length && level >= 2 ? ` ${capitalize(m.refutation.details[0])}.` : ""),
    );
  }
  for (const n of m.notes) problems.push(capitalize(n) + ".");
  if (m.winDrop >= 5) problems.push(`Tus posibilidades de ganar bajaron de ${Math.round(m.winBefore)}% a ${Math.round(m.winAfter)}%.`);

  let better: string | null = null;
  let why: string | null = null;
  let line: string | null = null;
  if (m.best && m.best.uci !== m.uci) {
    better = m.best.san;
    const bm = motifsText(m.bestMotifs);
    const gain = Math.round(m.best.win - m.winAfter);
    why = `${m.best.san} mantenía ${Math.round(m.best.win)}% de posibilidades (evaluación ${formatScore(m.best.score)})` + (bm ? ` y tiene el motivo: ${bm}.` : ".") + (gain >= 5 ? ` Diferencia: ${gain} puntos porcentuales.` : "");
    line = formatLine(m.fenBefore, m.best.line.slice(0, level >= 4 ? 8 : 5));
  }
  const cat = m.categories[0];
  const thinking = cat ? THINKING_STEP[cat] : "Buena decisión: mantén este proceso de revisión en cada jugada.";
  return {
    headline,
    problem: problems.join(" ") || "La jugada no cambia la evaluación de forma importante.",
    better,
    why,
    line,
    thinking,
    evalText,
  };
}

/** Reacción inmediata del entrenador en modo aprendizaje tras una jugada del alumno. */
export function reactToMove(m: AnalyzedMove, level: number): { tone: "good" | "warn" | "bad"; text: string; ask: string | null } {
  if (m.classification === "best" || m.classification === "excellent") {
    const mt = motifsText(m.playedMotifs);
    return { tone: "good", text: mt ? `¡Bien! ${m.san} (${mt}).` : `Buena jugada: ${m.san} es de lo mejor en esta posición.`, ask: null };
  }
  if (m.classification === "good") return { tone: "good", text: `${m.san} es una jugada razonable.${m.best ? ` También era fuerte ${m.best.san}.` : ""}`, ask: null };
  const e = explainMove(m, level);
  const ask =
    m.refutation && m.refutation.san.length
      ? "Antes de seguir: ¿qué puede hacer tu rival ahora? Intenta encontrar su mejor respuesta."
      : null;
  return {
    tone: m.classification === "inaccuracy" ? "warn" : "bad",
    text: `${CLASS_ES[m.classification]}: ${e.problem}`,
    ask,
  };
}

/** Sugerencias de plan basadas en la estructura (sin motor). */
export function planIdeas(f: PositionFacts, me: Color): string[] {
  const ideas: string[] = [];
  const opp = other(me);
  const fullmove = Number(f.fen.split(" ")[5] ?? 1);
  const dev = f.development[me];
  if (dev.undevelopedMinors.length) ideas.push(`Desarrollar ${dev.undevelopedMinors.length === 1 ? "la pieza" : "las piezas"} de ${dev.undevelopedMinors.join(", ")}.`);
  if (!dev.castled && f.kingSafety[me].canCastle) ideas.push("Enrocar para proteger al rey y conectar las torres.");
  if (f.files.open.length) ideas.push(`Llevar una torre a la columna abierta ${f.files.open[0]}.`);
  if (f.files.semiOpen[me].length && fullmove > 10) ideas.push(`Presionar por la columna semiabierta ${f.files.semiOpen[me][0]}.`);
  if (f.pawns[me].passed.length) ideas.push(`Empujar o apoyar el peón pasado de ${f.pawns[me].passed[0]}.`);
  if (f.pawns[opp].isolated.length) ideas.push(`Atacar el peón aislado de ${f.pawns[opp].isolated[0]} y ocupar la casilla delante de él.`);
  if (f.kingSafety[opp].score < 60) ideas.push("El rey rival está debilitado: acerca piezas hacia ese flanco.");
  const npmPhase = f.material.w + f.material.b <= 30;
  if (npmPhase) ideas.push("En el final, el rey es una pieza fuerte: centralízalo.");
  return ideas.slice(0, 4);
}

export function sideName(c: Color) {
  return COLOR_NAME_ES[c];
}

function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
