"use client";
import { Chess, type PieceSymbol } from "chess.js";
import { useEffect, useMemo, useRef, useState } from "react";
import { Board, uciArrow, type Arrow, type Mark } from "@/components/board/Board";
import { San } from "@/components/game/San";
import { Button, Pill, Spinner, cx } from "@/components/ui";
import { getEngine } from "@/lib/engine/browser";
import { scoreToCp, winPercent } from "@/lib/chess/accuracy";
import { MOTIF_ES } from "@/lib/chess/motifs";
import { CATEGORY_ES, type MistakeCategory } from "@/lib/analysis/game-analysis";
import { positionFacts } from "@/lib/chess/features";
import { guidingQuestion, pieceHint } from "@/lib/coach/explain";
import type { ExerciseRow } from "@/lib/server/repo";
import type { Motif } from "@/lib/chess/motifs";

export type ExerciseResult = { id: number; success: boolean; hints: number; timeMs: number; category: string };

/**
 * Resuelve un ejercicio. La primera jugada se acepta si está en la lista verificada o si Stockfish
 * confirma que es igual de buena. En ejercicios de varias jugadas, el rival responde con la línea del motor.
 */
export function ExerciseRunner({ ex, depth, onDone }: { ex: ExerciseRow; depth: number; onDone: (r: ExerciseResult) => void }) {
  const [fen, setFen] = useState(ex.fen);
  const [step, setStep] = useState(0); // índice en solution.line
  const [status, setStatus] = useState<"solving" | "checking" | "correct" | "wrong">("solving");
  const [message, setMessage] = useState<string | null>(null);
  const [hints, setHints] = useState(0);
  const [lastMove, setLastMove] = useState<[string, string] | null>(null);
  const [wrongMove, setWrongMove] = useState<string | null>(null);
  const started = useRef(Date.now());
  const me = new Chess(ex.fen).turn();
  const line = ex.solution.line;
  // Jugadas propias requeridas según la profundidad de cálculo objetivo.
  const requiredPlies = Math.max(1, Math.min(line.length % 2 === 0 ? line.length - 1 : line.length, 2 * Math.max(1, depth) - 1));

  useEffect(() => {
    setFen(ex.fen);
    setStep(0);
    setStatus("solving");
    setMessage(null);
    setHints(0);
    setLastMove(null);
    setWrongMove(null);
    started.current = Date.now();
  }, [ex]);

  const facts = useMemo(() => positionFacts(fen), [fen]);
  const expected = useMemo(() => {
    if (step >= line.length) return null;
    try {
      const m = new Chess(fen).move(line[step]);
      return m.from + m.to + (m.promotion ?? "");
    } catch {
      return null;
    }
  }, [fen, step, line]);

  const finish = (success: boolean, msg: string) => {
    setStatus(success ? "correct" : "wrong");
    setMessage(msg);
  };

  /** ¿Es la jugada del alumno tan buena como la de la solución? (verificación con Stockfish) */
  const engineAccepts = async (pos: string, uci: string, ref: string | null): Promise<boolean> => {
    const eng = getEngine("analysis");
    eng.cancelAll();
    const [mine, best] = await Promise.all([
      eng.analyse(pos, { depth: 14, searchmoves: [uci] }),
      ref ? eng.analyse(pos, { depth: 14, searchmoves: [ref] }) : eng.analyse(pos, { depth: 14 }),
    ]);
    const a = mine.lines[0];
    const b = best.lines[0];
    if (!a || !b) return false;
    if (b.mate !== undefined && b.mate > 0) return a.mate !== undefined && a.mate > 0 && a.mate <= b.mate + 1;
    const wa = winPercent(scoreToCp(a));
    const wb = winPercent(scoreToCp(b));
    return wb - wa <= 4;
  };

  const onMove = ({ from, to, promotion }: { from: string; to: string; promotion?: string }) => {
    if (status !== "solving") return false;
    const c = new Chess(fen);
    let m;
    try {
      m = c.move({ from, to, promotion: promotion as PieceSymbol | undefined });
    } catch {
      return false;
    }
    const uci = m.from + m.to + (m.promotion ?? "");
    const after = c.fen();
    setFen(after);
    setLastMove([m.from, m.to]);
    const isLineMove = uci === expected;
    const firstAccepted = step === 0 && ex.solution.accept.includes(uci);
    const mateNow = c.isCheckmate();

    const advance = () => {
      const nextStep = step + 1;
      if (mateNow || nextStep >= requiredPlies || nextStep >= line.length) {
        finish(true, mateNow ? "¡Jaque mate! Ejercicio resuelto." : "¡Correcto! Ejercicio resuelto.");
        return;
      }
      // Respuesta del rival según la línea del motor.
      setStatus("checking");
      setTimeout(() => {
        const c2 = new Chess(after);
        const r = c2.move(line[nextStep]);
        setFen(c2.fen());
        setLastMove([r.from, r.to]);
        setStep(nextStep + 1);
        setStatus("solving");
        setMessage("Bien. Continúa: ¿cuál es la siguiente jugada?");
      }, 450);
    };

    if (isLineMove || (firstAccepted && !isLineMove && step === 0 && line.length <= 1)) {
      advance();
      return true;
    }
    if (firstAccepted || mateNow) {
      // Alternativa verificada: se da por resuelto (la línea ya no aplica).
      finish(true, "¡Correcto! Es una jugada equivalente a la solución del motor.");
      return true;
    }
    setStatus("checking");
    void engineAccepts(fen, uci, expected).then((ok) => {
      if (ok) finish(true, "¡Correcto! Stockfish confirma que tu jugada es tan buena como la solución.");
      else {
        setWrongMove(uci);
        finish(false, `No es la mejor. La solución era ${line[step] ?? ""}.`);
      }
    });
    return true;
  };

  const hintText = () => {
    if (hints === 0) return null;
    const themes = ex.themes.filter((t): t is Motif => t in MOTIF_ES);
    const parts: string[] = [];
    parts.push(guidingQuestion(facts, me, themes));
    if (hints >= 2 && expected) parts.push(pieceHint(fen, expected));
    return parts.join(" ");
  };

  const arrows: Arrow[] = [];
  const marks: Mark[] = [];
  if (status === "wrong" && expected) arrows.push(uciArrow(expected, "good"));
  if (status === "wrong" && wrongMove) marks.push({ square: wrongMove.slice(2, 4), color: "bad" });
  if (hints >= 2 && expected && status === "solving") marks.push({ square: expected.slice(0, 2), color: "accent" });

  const showFen = status === "wrong" && wrongMove ? (() => { // volver a la posición del error para mostrar la solución
    const c = new Chess(ex.fen);
    for (let i = 0; i < step; i++) c.move(line[i]);
    return c.fen();
  })() : fen;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,560px)_1fr]">
      <Board fen={showFen} orientation={me} movable={status === "solving" ? me : "none"} onMove={onMove} lastMove={status === "wrong" ? null : lastMove} arrows={arrows} marks={marks} />
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <Pill tone="accent">{CATEGORY_ES[ex.category as MistakeCategory] ?? ex.category}</Pill>
          <Pill>{ex.source === "mistake" ? "De tu partida (error)" : ex.source === "missed" ? "De tu partida (oportunidad)" : ex.source === "lichess" ? "Puzzle de Lichess" : ex.source}</Pill>
          {ex.themes.slice(0, 3).map((t) => <Pill key={t}>{MOTIF_ES[t as Motif] ?? t}</Pill>)}
          {ex.attempts > 0 && <Pill tone="info">Repaso</Pill>}
        </div>
        <div className="card p-5">
          <div className="text-[15px] font-medium">{ex.prompt ?? "Encuentra la mejor jugada."}</div>
          <div className="mt-1 text-sm text-dim">Juegan {me === "w" ? "blancas" : "negras"}{requiredPlies > 1 ? ` · ${Math.ceil(requiredPlies / 2)} jugada(s) tuyas` : ""}</div>
          {hintText() && <p className="mt-3 rounded-lg bg-accent-soft px-3 py-2 text-[13.5px]">{hintText()}</p>}
          {message && (
            <div className={cx("mt-3 rounded-lg px-3 py-2 text-[14px] animate-in", status === "correct" ? "bg-good/10 text-good" : status === "wrong" ? "bg-bad/10 text-bad" : "bg-surface-2 text-text")}>
              {message}
            </div>
          )}
          {(status === "correct" || status === "wrong") && (
            <div className="mt-3 space-y-1 text-[13.5px] text-dim">
              <div>Solución: {line.slice(0, 8).map((s, i) => <span key={i} className="mr-1.5"><San san={s} /></span>)}</div>
              {ex.explanation && <div>{ex.explanation}</div>}
            </div>
          )}
          {status === "checking" && <div className="mt-3 flex items-center gap-2 text-sm text-dim"><Spinner /> Comprobando con Stockfish…</div>}
          <div className="mt-4 flex flex-wrap gap-2">
            {status === "solving" && (
              <>
                <Button size="sm" disabled={hints >= 2} onClick={() => setHints((h) => h + 1)}>{hints === 0 ? "Pista" : "Otra pista"}</Button>
                <Button size="sm" variant="ghost" onClick={() => finish(false, "Solución mostrada.")}>Ver solución</Button>
              </>
            )}
            {(status === "correct" || status === "wrong") && (
              <Button variant="primary" onClick={() => onDone({ id: ex.id, success: status === "correct", hints, timeMs: Date.now() - started.current, category: ex.category })}>
                Siguiente
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
