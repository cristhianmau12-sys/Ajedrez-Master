import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { Chess, type PieceSymbol } from "chess.js";
import { serverEngine } from "./engine";
import { positionFacts } from "../chess/features";
import { detectMotifs, formatLine, MOTIF_ES, uciLineToSan } from "../chess/motifs";
import { formatScore, toWhitePov } from "../engine/uci";
import { validateCoachText } from "../coach/validate";
import { describePosition, planIdeas } from "../coach/explain";
import { scoreToCp, winPercent } from "../chess/accuracy";

const MODEL = process.env.CHESS_AI_MODEL || "claude-opus-5-5";

export function aiStatus() {
  const configured = !!(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);
  return { configured, model: configured ? MODEL : null };
}

let client: Anthropic | null = null;
function getClient() {
  if (!client) client = new Anthropic();
  return client;
}

export type CoachRequest = {
  fen: string;
  /** Jugada realizada (UCI) cuya calidad se quiere explicar, opcional. */
  playedUci?: string;
  /** Pregunta libre del alumno, opcional. */
  question?: string;
  /** Color del alumno. */
  me: "w" | "b";
  level: number;
};

export type CoachAnswer = { text: string; source: "ai" | "engine"; note?: string };

const SAN_IN_QUESTION = /\b(?:O-O(?:-O)?|[KQRBN][a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?|[a-h]x?[a-h]?[1-8](?:=[QRBN])?)\b/g;

/** Construye el paquete de hechos verificados que la IA puede usar. */
async function groundTruth(req: CoachRequest) {
  const chess = new Chess(req.fen);
  const turn = chess.turn();
  const engine = serverEngine();
  const res = await engine.analyse(req.fen, { depth: 14, multipv: 3 });
  const lines = res.lines
    .map((l) => {
      const san = uciLineToSan(req.fen, l.pv.slice(0, 8));
      if (!san) return null;
      const score = toWhitePov(l, turn);
      const motifs = detectMotifs(req.fen, l.pv[0])?.motifs ?? [];
      return { san, uci: l.pv[0], eval: formatScore(score), win: Math.round(winPercent(scoreToCp(score))), motifs: motifs.map((m) => MOTIF_ES[m]) };
    })
    .filter((x): x is NonNullable<typeof x> => !!x);

  // Jugadas que el alumno menciona en su pregunta: se evalúan también con el motor.
  const asked: { san: string; eval: string; line: string[] }[] = [];
  const candidates = new Set<string>();
  if (req.question) for (const m of req.question.matchAll(SAN_IN_QUESTION)) candidates.add(m[0]);
  if (req.playedUci) {
    try {
      const t = new Chess(req.fen);
      candidates.add(t.move({ from: req.playedUci.slice(0, 2), to: req.playedUci.slice(2, 4), promotion: req.playedUci[4] as PieceSymbol | undefined }).san);
    } catch {
      /* jugada inválida: se ignora */
    }
  }
  for (const c of [...candidates].slice(0, 3)) {
    let mv;
    try {
      mv = new Chess(req.fen).move(c);
    } catch {
      continue;
    }
    const uci = mv.from + mv.to + (mv.promotion ?? "");
    const r = await engine.analyse(req.fen, { depth: 14, multipv: 1, searchmoves: [uci] });
    const l = r.lines[0];
    if (!l) continue;
    const san = uciLineToSan(req.fen, l.pv.slice(0, 8));
    if (!san) continue;
    asked.push({ san: mv.san, eval: formatScore(toWhitePov(l, turn)), line: san });
  }

  const facts = positionFacts(req.fen);
  const insights = describePosition(facts, req.me, req.level).map((i) => `${i.kind}: ${i.text}`);
  const plans = planIdeas(facts, req.me);
  return { turn, lines, asked, insights, plans, facts };
}

const SYSTEM = `Eres el entrenador personal de ajedrez de un único alumno hispanohablante. Tu objetivo es que aprenda a pensar, no solo darle jugadas.

Reglas estrictas (se verifican automáticamente):
- Usa SOLO las jugadas que aparecen en los datos verificados por Stockfish. Escríbelas siempre en notación SAN inglesa entre dobles corchetes, exactamente como aparecen: [[Nf3]], [[Qxf7#]], [[O-O]].
- No inventes variantes, jugadas ni evaluaciones. Si mencionas una evaluación numérica, cópiala tal cual de los datos (por ejemplo +1.25).
- Si los datos no permiten responder algo, dilo con honestidad.
- Puedes nombrar casillas (e4, f7) y piezas en español con normalidad.

Estilo:
- Español claro, cálido pero exigente. Adapta la profundidad al nivel del alumno (1 = principiante, 7 = avanzado).
- Explica el porqué: amenazas, objetivos estratégicos, consecuencias y el proceso de pensamiento que debía usar.
- Cuando sea útil, termina con una pregunta breve que lo haga pensar.
- Máximo 170 palabras. Sin títulos ni listas largas.`;

function deterministic(req: CoachRequest, g: Awaited<ReturnType<typeof groundTruth>>): string {
  const parts: string[] = [];
  const top = g.lines[0];
  const played = g.asked[0];
  if (req.playedUci && played && top) {
    parts.push(`Tu jugada [[${played.san}]] lleva a ${played.eval}; la mejor según el motor es [[${top.san[0]}]] (${top.eval})${top.motifs.length ? `, con ${top.motifs.join(", ")}` : ""}.`);
    parts.push(`Variante: ${formatLine(req.fen, top.san.slice(0, 5))}.`);
  } else if (top) {
    parts.push(`La jugada más fuerte es [[${top.san[0]}]] (${top.eval})${top.motifs.length ? `: ${top.motifs.join(", ")}` : ""}.`);
  }
  if (req.question && g.asked.length) for (const a of g.asked) if (a !== played) parts.push(`[[${a.san}]] lleva a ${a.eval}: ${formatLine(req.fen, a.line.slice(0, 4))}.`);
  parts.push(...g.insights.slice(0, 3).map((s) => s.replace(/^\w+: /, "")));
  if (g.plans.length) parts.push(`Ideas de plan: ${g.plans.slice(0, 2).join(" ")}`);
  return parts.join(" ");
}

export async function coachExplain(req: CoachRequest): Promise<CoachAnswer> {
  new Chess(req.fen); // valida la FEN (lanza si no es válida)
  const g = await groundTruth(req);
  if (!aiStatus().configured) return { text: deterministic(req, g), source: "engine", note: "IA no configurada: explicación generada a partir del motor." };

  const allowedSans = new Set<string>();
  for (const l of g.lines) l.san.forEach((s) => allowedSans.add(s));
  for (const a of g.asked) {
    allowedSans.add(a.san);
    a.line.forEach((s) => allowedSans.add(s));
  }
  const allowedEvals = [...g.lines.map((l) => l.eval), ...g.asked.map((a) => a.eval)];

  const data = {
    nivel_alumno: req.level,
    color_alumno: req.me === "w" ? "blancas" : "negras",
    turno: g.turn === "w" ? "blancas" : "negras",
    fen: req.fen,
    lineas_stockfish: g.lines.map((l) => ({ variante: l.san, evaluacion_blancas: l.eval, prob_ganar_blancas: `${l.win}%`, motivos_primera_jugada: l.motifs })),
    jugadas_consultadas: g.asked.map((a) => ({ jugada: a.san, evaluacion_blancas: a.eval, mejor_respuesta_y_continuacion: a.line })),
    observaciones_del_tablero: g.insights,
    ideas_de_plan: g.plans,
  };
  const ask = req.question
    ? `Pregunta del alumno: «${req.question.slice(0, 500)}»`
    : req.playedUci
      ? `Explica la calidad de la jugada del alumno (${g.asked[0]?.san ?? "?"}), qué problema tiene si lo tiene, qué era mejor y por qué, y qué razonamiento debió seguir.`
      : "Explica la posición: amenazas de ambos bandos, qué debería considerar el alumno y un plan razonable. No reveles directamente la mejor jugada: guíalo con una pista y una pregunta.";

  const messages: Anthropic.Beta.BetaMessageParam[] = [
    { role: "user", content: `Datos verificados (JSON):\n${JSON.stringify(data)}\n\n${ask}` },
  ];
  try {
    for (let attempt = 0; attempt < 2; attempt++) {
      const resp = await getClient().beta.messages.create({
        model: MODEL,
        max_tokens: 4000,
        system: SYSTEM,
        output_config: { effort: "low" },
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        messages,
      });
      if (resp.stop_reason === "refusal") break;
      const text = resp.content
        .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text")
        .map((b) => b.text)
        .join("")
        .trim();
      const v = validateCoachText(text, allowedSans, allowedEvals);
      if (v.ok && text) return { text, source: "ai" };
      messages.push({ role: "assistant", content: resp.content });
      messages.push({
        role: "user",
        content: `Tu respuesta no pasó la verificación: ${v.ok ? "vacía" : v.problems.join("; ")}. Reescríbela usando solo jugadas y evaluaciones de los datos, con las jugadas entre [[ ]].`,
      });
    }
  } catch (e) {
    console.error("Error de IA", e);
    return { text: deterministic(req, g), source: "engine", note: "La IA no respondió; explicación generada a partir del motor." };
  }
  return { text: deterministic(req, g), source: "engine", note: "La respuesta de la IA no superó la verificación; se muestra la explicación del motor." };
}
