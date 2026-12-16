"use client";
import Link from "next/link";
import { Chess, type PieceSymbol } from "chess.js";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Board, uciArrow, type Arrow, type Mark } from "@/components/board/Board";
import { EvalBar } from "@/components/game/EvalBar";
import { MoveList } from "@/components/game/MoveList";
import { CoachText, San } from "@/components/game/San";
import { Button, Card, Pill, Segmented, Spinner, cx } from "@/components/ui";
import { getEngine } from "@/lib/engine/browser";
import type { AnalysisResult } from "@/lib/engine/uci";
import { formatScore } from "@/lib/engine/uci";
import { positionFacts } from "@/lib/chess/features";
import { describePosition, explainMove, guidingQuestion, pieceHint, reactToMove, planIdeas } from "@/lib/coach/explain";
import { detectMotifs } from "@/lib/chess/motifs";
import { buildPgn } from "@/lib/chess/pgn";
import { openingAt } from "@/lib/chess/openings";
import type { AnalyzedMove } from "@/lib/analysis/game-analysis";
import { api } from "@/lib/client/api";
import { evaluateMove, linesFrom, positionScore } from "./coach-logic";

type Mode = "learning" | "competitive";
type Strength = { id: string; label: string; elo?: number; skill?: number; movetime: number; desc: string };

const STRENGTHS: Strength[] = [
  { id: "s0", label: "Debutante", skill: 0, movetime: 80, desc: "Comete errores claros" },
  { id: "s3", label: "Inicial", skill: 3, movetime: 150, desc: "Juega con lógica pero falla tácticas" },
  { id: "s6", label: "Aficionado", skill: 6, movetime: 250, desc: "Sólido, aún con imprecisiones" },
  { id: "e1400", label: "1400", elo: 1400, movetime: 500, desc: "Fuerza calibrada (escala del motor)" },
  { id: "e1600", label: "1600", elo: 1600, movetime: 500, desc: "Fuerza calibrada (escala del motor)" },
  { id: "e1800", label: "1800", elo: 1800, movetime: 600, desc: "Fuerza calibrada (escala del motor)" },
  { id: "e2000", label: "2000", elo: 2000, movetime: 700, desc: "Fuerza calibrada (escala del motor)" },
  { id: "e2300", label: "2300", elo: 2300, movetime: 800, desc: "Fuerza calibrada (escala del motor)" },
  { id: "e2700", label: "2700", elo: 2700, movetime: 1000, desc: "Fuerza calibrada (escala del motor)" },
];

const TIME_CONTROLS = [
  { id: "none", label: "Sin reloj", base: 0, inc: 0 },
  { id: "10+5", label: "10+5", base: 600, inc: 5 },
  { id: "15+10", label: "15+10", base: 900, inc: 10 },
  { id: "30+0", label: "30+0", base: 1800, inc: 0 },
];

type Setup = { mode: Mode; color: "w" | "b"; strengthId: string; tcId: string };
type Saved = Setup & { moves: string[]; clocks: { w: number; b: number }; startedAt: number; hints: number; takebacks: number };
const STORAGE = "cm-current-game";

type Outcome = { result: "1-0" | "0-1" | "1/2-1/2"; reason: string };

function outcomeOf(chess: Chess): Outcome | null {
  if (chess.isCheckmate()) return { result: chess.turn() === "w" ? "0-1" : "1-0", reason: "jaque mate" };
  if (chess.isStalemate()) return { result: "1/2-1/2", reason: "ahogado" };
  if (chess.isInsufficientMaterial()) return { result: "1/2-1/2", reason: "material insuficiente" };
  if (chess.isThreefoldRepetition()) return { result: "1/2-1/2", reason: "triple repetición" };
  if (chess.isDrawByFiftyMoves()) return { result: "1/2-1/2", reason: "regla de las 50 jugadas" };
  return null;
}

function fmtClock(s: number) {
  const t = Math.max(0, Math.ceil(s));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
}

export function PlayClient({ level }: { level: number }) {
  const [setup, setSetup] = useState<Setup>({ mode: "learning", color: "w", strengthId: "s3", tcId: "none" });
  const [phase, setPhase] = useState<"setup" | "playing" | "over">("setup");
  const [moves, setMoves] = useState<string[]>([]);
  const [view, setView] = useState<number | null>(null); // null = posición actual; -1 = inicial
  const [clocks, setClocks] = useState({ w: 0, b: 0 });
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [savedId, setSavedId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [resume, setResume] = useState<Saved | null>(null);
  const [thinking, setThinking] = useState(false);
  const [startedAt, setStartedAt] = useState(0);
  const [hints, setHints] = useState(0);
  const [takebacks, setTakebacks] = useState(0);

  // Entrenador (modo aprendizaje)
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [hintLevel, setHintLevel] = useState(0);
  const [showThreats, setShowThreats] = useState(false);
  const [feedback, setFeedback] = useState<{ move: AnalyzedMove; tone: "good" | "warn" | "bad"; text: string; ask: string | null } | null>(null);
  const [paused, setPaused] = useState(false);
  const [revealRefutation, setRevealRefutation] = useState(false);
  const [question, setQuestion] = useState("");
  const [coachAnswer, setCoachAnswer] = useState<{ text: string; source: string; note?: string } | null>(null);
  const [asking, setAsking] = useState(false);
  // Explicación de la jugada recién hecha (IA verificada con el motor, o del motor si no hay IA).
  const [moveExplain, setMoveExplain] = useState<{ ply: number; state: "loading" | { text: string; source: string; note?: string } } | null>(null);
  const [aiConfigured, setAiConfigured] = useState(false);
  const [aiAuto, setAiAuto] = useState(true);
  useEffect(() => {
    setAiAuto(localStorage.getItem("cm-ai-auto") !== "0");
    api<{ ai: { configured: boolean } }>("/api/settings")
      .then((r) => setAiConfigured(r.ai.configured))
      .catch(() => {});
  }, []);
  const toggleAiAuto = () => {
    const v = !aiAuto;
    setAiAuto(v);
    localStorage.setItem("cm-ai-auto", v ? "1" : "0");
  };
  const explainPlayed = useCallback(
    async (m: AnalyzedMove) => {
      setMoveExplain({ ply: m.ply, state: "loading" });
      try {
        const r = await api<{ text: string; source: string; note?: string }>("/api/coach/explain", {
          method: "POST",
          json: { fen: m.fenBefore, playedUci: m.uci, me: m.color, level },
        });
        setMoveExplain((cur) => (cur && cur.ply === m.ply ? { ply: m.ply, state: r } : cur));
      } catch (e) {
        setMoveExplain((cur) => (cur && cur.ply === m.ply ? { ply: m.ply, state: { text: e instanceof Error ? e.message : "Error", source: "engine" } } : cur));
      }
    },
    [level],
  );

  const analysisCache = useRef(new Map<string, AnalysisResult>());
  const strength = STRENGTHS.find((s) => s.id === setup.strengthId)!;
  const tc = TIME_CONTROLS.find((t) => t.id === setup.tcId)!;

  const fens = useMemo(() => {
    const c = new Chess();
    const out = [c.fen()];
    for (const m of moves) {
      c.move(m);
      out.push(c.fen());
    }
    return out;
  }, [moves]);
  const fen = fens[fens.length - 1];
  const atLatest = view === null || view >= moves.length - 1;
  const shownFen = atLatest ? fen : fens[(view as number) + 1];
  const turn = fen.split(" ")[1] as "w" | "b";
  const myTurn = phase === "playing" && turn === setup.color;

  // Restaurar partida en curso
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE);
      if (raw) setResume(JSON.parse(raw));
    } catch {
      /* ignorar */
    }
  }, []);

  // Guardar partida en curso
  useEffect(() => {
    if (phase !== "playing") return;
    const s: Saved = { ...setup, moves, clocks, startedAt, hints, takebacks };
    localStorage.setItem(STORAGE, JSON.stringify(s));
  }, [phase, setup, moves, clocks, startedAt, hints, takebacks]);

  const finish = useCallback(
    async (o: Outcome, finalMoves: string[]) => {
      setOutcome(o);
      setPhase("over");
      localStorage.removeItem(STORAGE);
      getEngine("opponent").cancelAll();
      if (finalMoves.length < 2) return;
      setSaving(true);
      try {
        const me = "Yo";
        const opp = `Stockfish (${strength.label})`;
        const pgn = buildPgn({
          moves: finalMoves,
          white: setup.color === "w" ? me : opp,
          black: setup.color === "b" ? me : opp,
          result: o.result,
          extra: { Termination: o.reason, Mode: setup.mode === "learning" ? "Aprendizaje" : "Competitivo" },
        });
        const { id } = await api<{ id: number }>("/api/games", {
          method: "POST",
          json: {
            mode: setup.mode,
            playerColor: setup.color,
            opponent: opp,
            opponentElo: strength.elo ?? null,
            result: o.result,
            termination: o.reason,
            moves: finalMoves,
            pgn,
            durationSec: (Date.now() - startedAt) / 1000,
            hintsUsed: hints,
            takebacks,
            createdAt: startedAt,
          },
        });
        setSavedId(id);
      } catch (e) {
        console.error(e);
      } finally {
        setSaving(false);
      }
    },
    [setup, strength, startedAt, hints, takebacks],
  );

  const applyMove = useCallback(
    (san: string) => {
      setMoves((prev) => {
        const next = [...prev, san];
        const c = new Chess();
        for (const m of next) c.move(m);
        const o = outcomeOf(c);
        if (o) setTimeout(() => finish(o, next), 0);
        return next;
      });
      setView(null);
      if (tc.base) setClocks((cl) => ({ ...cl, [turn]: cl[turn] + tc.inc }));
    },
    [finish, tc, turn],
  );

  // Movimiento del rival
  useEffect(() => {
    if (phase !== "playing" || turn === setup.color || paused) return;
    let cancelled = false;
    setThinking(true);
    const started = Date.now();
    getEngine("opponent")
      .play(fen, { elo: strength.elo, skill: strength.skill, movetime: strength.movetime })
      .then((uci) => {
        if (cancelled || !uci) return;
        const wait = Math.max(0, 350 - (Date.now() - started));
        setTimeout(() => {
          if (cancelled) return;
          const c = new Chess(fen);
          const m = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] as PieceSymbol | undefined });
          applyMove(m.san);
          setThinking(false);
        }, wait);
      });
    return () => {
      cancelled = true;
      setThinking(false);
    };
  }, [phase, turn, fen, setup.color, strength, applyMove, paused]);

  // Análisis en vivo para el entrenador (solo modo aprendizaje)
  useEffect(() => {
    if (phase !== "playing" || setup.mode !== "learning") return;
    const cached = analysisCache.current.get(fen);
    if (cached) {
      setAnalysis(cached);
      return;
    }
    setAnalysis(null);
    let cancelled = false;
    const eng = getEngine("analysis");
    eng.cancelAll();
    eng.analyse(fen, { depth: 13, multipv: 3 }).then((r) => {
      analysisCache.current.set(fen, r);
      if (!cancelled) setAnalysis(r);
    });
    return () => {
      cancelled = true;
    };
  }, [fen, phase, setup.mode]);

  // Reloj
  useEffect(() => {
    if (phase !== "playing" || !tc.base || moves.length < 1 || paused) return;
    let last = Date.now();
    const id = setInterval(() => {
      const now = Date.now();
      const dt = (now - last) / 1000;
      last = now;
      setClocks((cl) => {
        const v = cl[turn] - dt;
        if (v <= 0) {
          const c = new Chess(fen);
          // Sin material suficiente del rival, la caída de bandera es tablas.
          const opp = turn === "w" ? "b" : "w";
          const oppHasMating = c.board().flat().some((p) => p && p.color === opp && p.type !== "k");
          setTimeout(() => finish(oppHasMating ? { result: turn === "w" ? "0-1" : "1-0", reason: "tiempo agotado" } : { result: "1/2-1/2", reason: "tiempo agotado sin material para ganar" }, moves), 0);
          return { ...cl, [turn]: 0 };
        }
        return { ...cl, [turn]: v };
      });
    }, 200);
    return () => clearInterval(id);
  }, [phase, tc.base, turn, moves, fen, finish, paused]);

  // Evaluar la jugada del alumno (modo aprendizaje)
  const pendingEval = useRef<{ fenBefore: string; uci: string; ply: number } | null>(null);
  useEffect(() => {
    const p = pendingEval.current;
    if (!p || setup.mode !== "learning") return;
    const before = analysisCache.current.get(p.fenBefore);
    const after = analysisCache.current.get(fen);
    const c = new Chess(fen);
    if (!before || (!after && !c.isGameOver())) return;
    pendingEval.current = null;
    const am = evaluateMove(p.fenBefore, p.uci, before, after ?? null, p.ply);
    const r = reactToMove(am, level);
    setFeedback({ move: am, ...r });
    setRevealRefutation(false);
    setMoveExplain(null);
    // Si no fue la mejor jugada y la IA está activa, el entrenador explica automáticamente por qué otra era mejor.
    const notBest = am.best && am.best.uci !== am.uci;
    if (notBest && aiConfigured && aiAuto && (am.classification === "inaccuracy" || am.classification === "mistake" || am.classification === "blunder")) {
      void explainPlayed(am);
    }
    if ((am.classification === "mistake" || am.classification === "blunder") && !c.isGameOver()) setPaused(true);
  }, [analysis, fen, setup.mode, level, aiConfigured, aiAuto, explainPlayed]);

  const onUserMove = useCallback(
    ({ from, to, promotion }: { from: string; to: string; promotion?: string }) => {
      if (!myTurn || !atLatest || paused) return false;
      const c = new Chess(fen);
      let m;
      try {
        m = c.move({ from, to, promotion: promotion as PieceSymbol | undefined });
      } catch {
        return false;
      }
      if (setup.mode === "learning") {
        pendingEval.current = { fenBefore: fen, uci: from + to + (m.promotion ?? ""), ply: moves.length };
        setFeedback(null);
        setMoveExplain(null);
        setCoachAnswer(null);
      }
      setHintLevel(0);
      applyMove(m.san);
      return true;
    },
    [myTurn, atLatest, paused, fen, setup.mode, moves.length, applyMove],
  );

  const start = (s: Setup, restore?: Saved) => {
    const color = s.color;
    setSetup({ ...s, color });
    setMoves(restore?.moves ?? []);
    setView(null);
    const t = TIME_CONTROLS.find((x) => x.id === s.tcId)!;
    setClocks(restore?.clocks ?? { w: t.base, b: t.base });
    setOutcome(null);
    setSavedId(null);
    setFeedback(null);
    setPaused(false);
    setHintLevel(0);
    setCoachAnswer(null);
    setStartedAt(restore?.startedAt ?? Date.now());
    setHints(restore?.hints ?? 0);
    setTakebacks(restore?.takebacks ?? 0);
    analysisCache.current.clear();
    setResume(null);
    setPhase("playing");
  };

  const takeback = () => {
    if (setup.mode !== "learning") return;
    getEngine("opponent").cancelAll();
    setMoves((prev) => {
      // Deshace hasta que vuelva a ser el turno del alumno.
      let n = prev.length;
      if (n === 0) return prev;
      n -= 1;
      const c = new Chess();
      for (const m of prev.slice(0, n)) c.move(m);
      if (c.turn() !== setup.color && n > 0) n -= 1;
      return prev.slice(0, n);
    });
    setTakebacks((t) => t + 1);
    setPaused(false);
    setFeedback(null);
    setView(null);
  };

  const resign = () => finish({ result: setup.color === "w" ? "0-1" : "1-0", reason: "abandono" }, moves);

  const offerDraw = async () => {
    // El motor acepta tablas si su evaluación no le es favorable.
    const r = await getEngine("analysis").analyse(fen, { depth: 12 });
    const s = positionScore(fen, r);
    const engineColor = setup.color === "w" ? "b" : "w";
    const engineCp = (s.mate !== undefined ? (s.mate > 0 ? 10000 : -10000) : (s.cp ?? 0)) * (engineColor === "w" ? 1 : -1);
    if (engineCp <= 30 && moves.length >= 30) finish({ result: "1/2-1/2", reason: "tablas acordadas" }, moves);
    else alertCoach("Stockfish rechaza las tablas: considera que su posición es mejor o que aún hay mucho juego.");
  };
  const alertCoach = (t: string) => setCoachAnswer({ text: t, source: "engine" });

  const askCoach = async (q?: string) => {
    setAsking(true);
    setCoachAnswer(null);
    try {
      const r = await api<{ text: string; source: string; note?: string }>("/api/coach/explain", {
        method: "POST",
        json: { fen: shownFen, me: setup.color, level, question: q || undefined },
      });
      setCoachAnswer(r);
    } catch (e) {
      setCoachAnswer({ text: e instanceof Error ? e.message : "Error", source: "engine" });
    } finally {
      setAsking(false);
    }
  };

  // ── Ayudas visuales del entrenador ──
  const facts = useMemo(() => (phase === "playing" && setup.mode === "learning" ? positionFacts(fen) : null), [fen, phase, setup.mode]);
  const lines = useMemo(() => (analysis ? linesFrom(analysis) : []), [analysis]);
  const bestMotifs = useMemo(() => (lines[0] ? (detectMotifs(fen, lines[0].uci)?.motifs ?? []) : []), [lines, fen]);

  const arrows: Arrow[] = [];
  const marks: Mark[] = [];
  if (setup.mode === "learning" && atLatest && phase === "playing") {
    if (hintLevel >= 3 && lines[0]) arrows.push(uciArrow(lines[0].uci, "good"));
    if (hintLevel === 2 && lines[0]) marks.push({ square: lines[0].uci.slice(0, 2), color: "accent" });
    if (showThreats && facts && myTurn) {
      for (const t of facts.threatsAgainstMover.slice(0, 3)) {
        const c = new Chess(fen);
        const nm = c.fen().split(" ");
        nm[1] = nm[1] === "w" ? "b" : "w";
        nm[3] = "-";
        try {
          const m = new Chess(nm.join(" ")).move(t.san);
          arrows.push({ from: m.from, to: m.to, color: "bad" });
        } catch {
          /* ignorar */
        }
      }
      for (const h of facts.hanging[setup.color]) marks.push({ square: h.square, color: "bad" });
    }
    if (feedback && revealRefutation && feedback.move.refutation?.san.length) {
      try {
        const m = new Chess(fen).move(feedback.move.refutation.san[0]);
        arrows.push({ from: m.from, to: m.to, color: "bad" });
      } catch {
        /* ignorar */
      }
    }
  }
  if (setup.mode === "learning" && feedback && view === feedback.move.ply - 1) {
    if (feedback.move.best && feedback.move.best.uci !== feedback.move.uci) arrows.push(uciArrow(feedback.move.best.uci, "good"));
    arrows.push(uciArrow(feedback.move.uci, feedback.move.best?.uci === feedback.move.uci ? "good" : "bad"));
  }
  const lastMove = useMemo(() => {
    const idx = atLatest ? moves.length - 1 : (view as number);
    if (idx < 0) return null;
    const c = new Chess(fens[idx]);
    const m = c.move(moves[idx]);
    return [m.from, m.to] as [string, string];
  }, [atLatest, moves, view, fens]);

  const opening = useMemo(() => {
    for (let i = fens.length - 1; i >= 0 && i >= fens.length - 30; i--) {
      const o = openingAt(fens[i]);
      if (o) return o;
    }
    return null;
  }, [fens]);

  // ── Pantalla de configuración ──
  if (phase === "setup") {
    return (
      <div className="grid gap-6 lg:grid-cols-[minmax(0,560px)_1fr]">
        <div className="pointer-events-none opacity-90">
          <Board fen={new Chess().fen()} orientation={setup.color} />
        </div>
        <div className="space-y-5 animate-in">
          {resume && (
            <Card className="border-accent/40">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="font-medium">Tienes una partida sin terminar</div>
                  <div className="text-sm text-dim">{resume.moves.length} jugadas · {resume.mode === "learning" ? "modo aprendizaje" : "modo competitivo"}</div>
                </div>
                <div className="flex gap-2">
                  <Button variant="ghost" onClick={() => { localStorage.removeItem(STORAGE); setResume(null); }}>Descartar</Button>
                  <Button variant="primary" onClick={() => start(resume, resume)}>Continuar</Button>
                </div>
              </div>
            </Card>
          )}
          <Card title="Modo">
            <div className="grid gap-3 sm:grid-cols-2">
              {([
                ["learning", "Aprendizaje", "El entrenador analiza, te avisa de errores, da pistas y te hace preguntas. Puedes deshacer."],
                ["competitive", "Competitivo", "Sin ayudas ni evaluación. Juegas solo y después recibes el análisis completo."],
              ] as const).map(([v, t, d]) => (
                <button key={v} onClick={() => setSetup({ ...setup, mode: v })} className={cx("rounded-xl border p-4 text-left transition", setup.mode === v ? "border-accent bg-accent-soft" : "border-line hover:border-faint/60")}>
                  <div className="font-medium">{t}</div>
                  <div className="mt-1 text-[13px] leading-snug text-dim">{d}</div>
                </button>
              ))}
            </div>
          </Card>
          <Card title="Rival: Stockfish">
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
              {STRENGTHS.map((s) => (
                <button key={s.id} onClick={() => setSetup({ ...setup, strengthId: s.id })} className={cx("rounded-lg border px-2 py-2 text-[13px] transition", setup.strengthId === s.id ? "border-accent bg-accent-soft text-accent" : "border-line hover:border-faint/60")}>
                  {s.label}
                </button>
              ))}
            </div>
            <p className="mt-3 text-xs text-faint">
              {strength.desc}.{strength.elo ? " El Elo del motor (UCI_Elo) usa una escala propia de motores; no equivale a un rating FIDE, Lichess o Chess.com." : " Estos niveles no tienen Elo calibrado y no cuentan para tu estimación de rendimiento."}
            </p>
          </Card>
          <div className="grid gap-5 sm:grid-cols-2">
            <Card title="Color">
              <Segmented value={setup.color} onChange={(c) => setSetup({ ...setup, color: c })} options={[{ value: "w", label: "Blancas" }, { value: "b", label: "Negras" }]} />
            </Card>
            <Card title="Reloj">
              <Segmented value={setup.tcId} onChange={(t) => setSetup({ ...setup, tcId: t })} options={TIME_CONTROLS.map((t) => ({ value: t.id, label: t.label }))} />
            </Card>
          </div>
          <Button variant="primary" className="h-12 w-full text-[15px]" onClick={() => start(setup)}>
            Empezar partida
          </Button>
        </div>
      </div>
    );
  }

  // ── Partida ──
  const learning = setup.mode === "learning";
  const score = learning && analysis ? positionScore(fen, analysis) : null;
  const insights = facts ? describePosition(facts, setup.color, level) : [];

  const playerBar = (color: "w" | "b", name: string) => (
    <div className="flex items-center justify-between py-2">
      <div className="flex items-center gap-2.5">
        <span className={cx("h-3.5 w-3.5 rounded-full border border-line", color === "w" ? "bg-[#f1efe9]" : "bg-[#222]")} />
        <span className="text-sm font-medium">{name}</span>
        {thinking && color !== setup.color && <Spinner className="h-3 w-3 text-dim" />}
      </div>
      {tc.base > 0 && (
        <span className={cx("tabular rounded-md px-2.5 py-1 font-mono text-[15px]", turn === color && phase === "playing" ? "bg-text text-bg" : "bg-surface-2 text-dim", clocks[color] < 30 && "text-bad")}>
          {fmtClock(clocks[color])}
        </span>
      )}
    </div>
  );
  const oppName = `Stockfish · ${strength.label}`;

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,640px)_minmax(320px,1fr)]">
      <div>
        {playerBar(setup.color === "w" ? "b" : "w", oppName)}
        <div className="flex gap-2.5">
          {learning && (
            <div className="hidden sm:block">
              <EvalBar score={score} orientation={setup.color} />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <Board
              fen={shownFen}
              orientation={setup.color}
              movable={phase === "playing" && atLatest && !paused ? setup.color : "none"}
              onMove={onUserMove}
              lastMove={lastMove}
              arrows={arrows}
              marks={marks}
            />
          </div>
        </div>
        {playerBar(setup.color, "Tú")}
        <div className="mt-1 flex flex-wrap items-center gap-2">
          <Pill tone={learning ? "accent" : "info"}>{learning ? "Modo aprendizaje" : "Modo competitivo · sin ayudas"}</Pill>
          {opening && <span className="text-xs text-dim">{opening.eco} · {opening.name}</span>}
        </div>
      </div>

      <div className="flex min-w-0 flex-col gap-4">
        {phase === "over" && outcome && (
          <Card className="border-accent/40 animate-in">
            <div className="font-display text-xl">
              {outcome.result === "1/2-1/2" ? "Tablas" : (outcome.result === "1-0") === (setup.color === "w") ? "¡Victoria!" : "Derrota"}
            </div>
            <div className="text-sm text-dim">Por {outcome.reason}. {moves.length >= 2 ? (saving ? "Guardando…" : savedId ? "Partida guardada." : "") : "Partida demasiado corta para guardarse."}</div>
            <div className="mt-4 flex flex-wrap gap-2">
              {savedId && (
                <Link href={`/games/${savedId}`} className="inline-flex h-10 items-center rounded-[10px] bg-accent px-4 text-sm font-medium text-accent-ink">
                  Ver informe y clase de la partida
                </Link>
              )}
              <Button onClick={() => setPhase("setup")}>Nueva partida</Button>
            </div>
          </Card>
        )}

        {learning && phase === "playing" && (
          <Card title="Entrenador" action={analysis ? <span className="tabular text-xs text-dim">{score ? formatScore(score) : ""} · prof. {analysis.depth}</span> : <Spinner className="h-3 w-3 text-dim" />}>
            {feedback && (
              <div className={cx("mb-4 rounded-xl border p-3.5 animate-in", feedback.tone === "good" ? "border-good/30 bg-good/5" : feedback.tone === "warn" ? "border-warn/30 bg-warn/5" : "border-bad/30 bg-bad/5")}>
                <div className="text-[14px] leading-relaxed">{feedback.text}</div>
                {feedback.ask && !revealRefutation && <div className="mt-2 text-[13px] text-dim">{feedback.ask}</div>}
                <BetterMove
                  move={feedback.move}
                  level={level}
                  explain={moveExplain && moveExplain.ply === feedback.move.ply ? moveExplain.state : null}
                  aiConfigured={aiConfigured}
                  viewing={view === feedback.move.ply - 1}
                  onView={() => setView(view === feedback.move.ply - 1 ? null : feedback.move.ply - 1)}
                  onExplain={() => explainPlayed(feedback.move)}
                />
                {revealRefutation && feedback.move.refutation && (
                  <div className="mt-2 text-[13px]">
                    Respuesta del rival: <San san={feedback.move.refutation.san[0]} />
                    {feedback.move.best && feedback.move.best.uci !== feedback.move.uci && (
                      <> · Mejor era <San san={feedback.move.best.san} className="text-good" /></>
                    )}
                  </div>
                )}
                {paused && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {!revealRefutation && <Button size="sm" onClick={() => setRevealRefutation(true)}>Mostrar la respuesta</Button>}
                    <Button size="sm" variant="primary" onClick={takeback}>Deshacer y pensar de nuevo</Button>
                    <Button size="sm" variant="ghost" onClick={() => setPaused(false)}>Continuar así</Button>
                  </div>
                )}
              </div>
            )}

            {myTurn && !paused && (
              <div className="space-y-3">
                {hintLevel === 0 && <p className="text-[14px] text-dim">Tu turno. Antes de mover: ¿qué amenaza tu rival?, ¿qué piezas están sin defender?, ¿qué jaques y capturas hay?</p>}
                {hintLevel >= 1 && facts && <p className="text-[14px]"><span className="font-medium text-accent">Pregunta: </span>{guidingQuestion(facts, setup.color, bestMotifs)}</p>}
                {hintLevel >= 2 && lines[0] && <p className="text-[14px]"><span className="font-medium text-accent">Pista: </span>{pieceHint(fen, lines[0].uci)}</p>}
                {hintLevel >= 3 && lines[0] && (
                  <div className="text-[14px]">
                    <span className="font-medium text-good">Solución: </span><San san={lines[0].san} /> ({formatScore(lines[0].score)}). Variante: {lines[0].line.slice(0, 5).join(" ")}
                  </div>
                )}
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" disabled={!analysis || hintLevel >= 3} onClick={() => { setHintLevel((h) => h + 1); setHints((h) => h + 1); }}>
                    {hintLevel === 0 ? "Pedir pista" : hintLevel === 1 ? "Otra pista" : hintLevel === 2 ? "Ver la jugada" : "Pistas agotadas"}
                  </Button>
                  <Button size="sm" variant={showThreats ? "primary" : "subtle"} onClick={() => setShowThreats((s) => !s)}>Amenazas</Button>
                  <Button size="sm" variant="ghost" onClick={takeback} disabled={moves.length === 0}>Deshacer</Button>
                  {aiConfigured && (
                    <Button size="sm" variant={aiAuto ? "primary" : "subtle"} onClick={toggleAiAuto} title="Cuando no juegas la mejor jugada, la IA explica automáticamente por qué otra era mejor">
                      {aiAuto ? "IA automática: sí" : "IA automática: no"}
                    </Button>
                  )}
                </div>
              </div>
            )}
            {!myTurn && !paused && <p className="text-[14px] text-dim">Stockfish está pensando… Mientras tanto, intenta adivinar su jugada.</p>}

            {insights.length > 0 && (
              <details className="mt-4 group" open>
                <summary className="cursor-pointer list-none text-[12px] font-semibold uppercase tracking-[.08em] text-dim">Lectura de la posición</summary>
                <ul className="mt-2 space-y-1.5">
                  {insights.slice(0, 5).map((i, k) => (
                    <li key={k} className="flex gap-2 text-[13px] leading-snug">
                      <span className={cx("mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full", i.kind === "danger" ? "bg-bad" : i.kind === "opportunity" ? "bg-good" : i.kind === "plan" ? "bg-accent" : "bg-faint")} />
                      {i.text}
                    </li>
                  ))}
                </ul>
                {facts && planIdeas(facts, setup.color).length > 0 && hintLevel >= 1 && (
                  <p className="mt-2 text-[13px] text-dim">Ideas: {planIdeas(facts, setup.color).join(" ")}</p>
                )}
              </details>
            )}
          </Card>
        )}

        {learning && phase === "playing" && (
          <Card title="Pregunta al entrenador">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void askCoach(question);
              }}
              className="flex gap-2"
            >
              <input value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="¿Por qué no Nxe5? ¿Qué plan tengo?" className="h-9 min-w-0 flex-1 rounded-lg border border-line bg-surface-2 px-3 text-sm outline-none focus:border-accent" />
              <Button size="sm" disabled={asking}>{asking ? <Spinner /> : "Preguntar"}</Button>
            </form>
            <Button size="sm" variant="ghost" className="mt-2" disabled={asking} onClick={() => askCoach()}>Explícame esta posición</Button>
            {coachAnswer && (
              <div className="mt-3 animate-in">
                <CoachText text={coachAnswer.text} />
                <div className="mt-1.5 text-[11px] text-faint">{coachAnswer.source === "ai" ? "Explicación de IA verificada con Stockfish" : coachAnswer.note ?? "Basado en el análisis de Stockfish"}</div>
              </div>
            )}
          </Card>
        )}

        <Card title="Jugadas" className="flex max-h-[340px] min-h-[180px] flex-col" action={
          <div className="flex gap-1">
            <Button size="sm" variant="ghost" onClick={() => setView(-1)} disabled={moves.length === 0} aria-label="Inicio">«</Button>
            <Button size="sm" variant="ghost" onClick={() => setView((v) => Math.max(-1, (v === null ? moves.length - 1 : v) - 1))} disabled={moves.length === 0} aria-label="Anterior">‹</Button>
            <Button size="sm" variant="ghost" onClick={() => setView((v) => (v === null || v + 1 >= moves.length - 1 ? null : v + 1))} aria-label="Siguiente">›</Button>
            <Button size="sm" variant="ghost" onClick={() => setView(null)} aria-label="Final">»</Button>
          </div>
        }>
          <MoveList moves={moves} current={atLatest ? moves.length - 1 : (view as number)} onSelect={(i) => setView(i >= moves.length - 1 ? null : i)} />
        </Card>

        {phase === "playing" && (
          <div className="flex gap-2">
            <Button variant="ghost" onClick={offerDraw} disabled={moves.length < 2}>Ofrecer tablas</Button>
            <Button variant="danger" onClick={resign} disabled={moves.length < 1}>Abandonar</Button>
          </div>
        )}
      </div>
    </div>
  );
}

/** Mejor alternativa a la jugada del alumno: cuál era, por qué y la variante, más la explicación del entrenador. */
function BetterMove({
  move,
  level,
  explain,
  aiConfigured,
  viewing,
  onView,
  onExplain,
}: {
  move: AnalyzedMove;
  level: number;
  explain: "loading" | { text: string; source: string; note?: string } | null;
  aiConfigured: boolean;
  viewing: boolean;
  onView: () => void;
  onExplain: () => void;
}) {
  if (!move.best || move.best.uci === move.uci) return null;
  const e = explainMove(move, level);
  const alts = move.alternatives.filter((a) => a.uci !== move.uci && move.best && move.best.win - a.win <= 5).slice(0, 2);
  return (
    <div className="mt-3 space-y-2 border-t border-line pt-3 text-[13.5px] leading-relaxed">
      <div>
        <span className="font-medium text-good">Mejor era </span>
        <San san={move.best.san} className="text-good" />
        {alts.length > 0 && (
          <span className="text-dim">
            {" "}(también {alts.map((a, i) => <span key={a.uci}>{i ? ", " : ""}<San san={a.san} /></span>)})
          </span>
        )}
      </div>
      {e.why && <p className="text-dim">{e.why}</p>}
      {e.line && <p className="font-mono text-[12px] text-dim">Variante: {e.line}</p>}
      {explain === "loading" && (
        <p className="flex items-center gap-2 text-dim"><Spinner className="h-3 w-3" /> El entrenador está preparando la explicación…</p>
      )}
      {explain && explain !== "loading" && (
        <div className="rounded-lg bg-surface-2 p-3">
          <CoachText text={explain.text} />
          <div className="mt-1 text-[11px] text-faint">{explain.source === "ai" ? "Explicación de IA verificada con Stockfish" : explain.note ?? "Basado en el análisis de Stockfish"}</div>
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <Button size="sm" onClick={onView}>{viewing ? "Volver a la partida" : "Ver en el tablero"}</Button>
        {!explain && <Button size="sm" variant="ghost" onClick={onExplain}>{aiConfigured ? "¿Por qué era mejor? (IA)" : "¿Por qué era mejor?"}</Button>}
      </div>
    </div>
  );
}
