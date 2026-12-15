"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Chess, type PieceSymbol } from "chess.js";
import { useState } from "react";
import { Board, type Arrow } from "@/components/board/Board";
import { San } from "@/components/game/San";
import { Button, Card, Empty, LinkButton, PageHeader, Pill, Progress, Spinner, cx } from "@/components/ui";
import { api } from "@/lib/client/api";
import { useApi } from "@/lib/client/useApi";
import { engineAccepts } from "@/lib/client/engine-verify";
import { LEVELS, MASTERY_THRESHOLD, lessonById, type Check } from "@/lib/training/curriculum";
import type { LessonState } from "@/lib/server/repo";

type Answer = { correct: boolean; given: string };

export default function LessonPage() {
  const { id } = useParams<{ id: string }>();
  const lesson = lessonById(id);
  const states = useApi<{ states: LessonState[] }>("/api/lessons");
  const state = states.data?.states.find((s) => s.id === id);
  const [phase, setPhase] = useState<"read" | "quiz" | "done">("read");
  const [qi, setQi] = useState(0);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [result, setResult] = useState<{ passed: boolean; unlockedLevel?: number | null } | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  // Se fija al empezar la prueba: tras guardar, el estado pasa a "dominada" y no debe cambiar el mensaje.
  const [reviewAttempt, setReviewAttempt] = useState(false);

  if (!lesson) return <Empty title="Lección no encontrada"><LinkButton href="/academy">Volver a la Academia</LinkButton></Empty>;
  if (!states.data) return <Spinner />;
  if (state?.status === "locked")
    return (
      <Empty title="Lección bloqueada">
        Domina primero todas las lecciones del nivel {lesson.level - 1}.
        <div className="mt-4"><LinkButton href="/academy">Volver a la Academia</LinkButton></div>
      </Empty>
    );

  const level = LEVELS.find((l) => l.level === lesson.level)!;
  const isMastered = state?.status === "mastered";
  const isReview = phase === "read" ? isMastered : reviewAttempt;
  const score = answers.length ? answers.filter((a) => a.correct).length / lesson.checks.length : 0;

  const answer = async (a: Answer) => {
    const next = [...answers, a];
    setAnswers(next);
  };

  const nextQuestion = async () => {
    if (qi + 1 < lesson.checks.length) {
      setQi(qi + 1);
      return;
    }
    const s = answers.filter((a) => a.correct).length / lesson.checks.length;
    setPhase("done");
    try {
      const r = await api<{ passed: boolean; unlockedLevel?: number | null }>(`/api/lessons/${lesson.id}`, { method: "POST", json: { score: s, review: isReview } });
      setResult(r);
      states.reload();
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : "No se pudo guardar el resultado");
    }
  };

  const restart = () => {
    setAnswers([]);
    setQi(0);
    setResult(null);
    setSaveError(null);
    setReviewAttempt(isMastered);
    setPhase("quiz");
  };

  return (
    <>
      <PageHeader
        title={lesson.title}
        subtitle={<span>Nivel {lesson.level} · {level.title} · {lesson.summary}</span>}
        actions={<LinkButton href="/academy">← Academia</LinkButton>}
      />

      {phase === "read" && (
        <div className="space-y-6">
          {lesson.sections.map((s, i) => (
            <Card key={i} className="animate-in" title={<span className="font-display text-lg">{s.heading}</span>}>
              <div className={cx("grid gap-6", s.fen && "md:grid-cols-[minmax(0,1fr)_340px]")}>
                <p className="whitespace-pre-line leading-relaxed text-[15px]">{s.body}</p>
                {s.fen && (
                  <div className="mx-auto w-full max-w-[340px]">
                    <Board fen={s.fen} movable="none" arrows={(s.arrows ?? []).map(([from, to]): Arrow => ({ from, to, color: "accent" }))} />
                  </div>
                )}
              </div>
            </Card>
          ))}
          <div className="flex items-center gap-3">
            <Button variant="primary" onClick={restart}>{isReview ? "Repasar: hacer la prueba" : "Hacer la prueba"}</Button>
            <span className="text-sm text-dim">{lesson.checks.length} preguntas · se domina con {Math.round(MASTERY_THRESHOLD * 100)}%</span>
          </div>
        </div>
      )}

      {phase === "quiz" && (
        <div className="space-y-4">
          <div className="flex items-center gap-3 text-sm text-dim">
            Pregunta {qi + 1} de {lesson.checks.length}
            <div className="w-40"><Progress value={qi / lesson.checks.length} /></div>
          </div>
          <CheckView key={qi} check={lesson.checks[qi]} answered={answers[qi] ?? null} onAnswer={answer} onNext={nextQuestion} last={qi + 1 === lesson.checks.length} />
        </div>
      )}

      {phase === "done" && (
        <Card className="animate-in" title="Resultado">
          <div className="space-y-3">
            <div className="font-display text-3xl">{Math.round(score * 100)}%</div>
            {saveError ? (
              <p className="text-bad">{saveError}</p>
            ) : !result ? (
              <Spinner />
            ) : result.passed ? (
              <p className="text-good">
                {isReview ? "Repaso superado. El siguiente repaso se programará más adelante." : "¡Lección dominada!"}
                {result.unlockedLevel ? ` Has desbloqueado el nivel ${result.unlockedLevel}.` : ""}
              </p>
            ) : (
              <p className="text-dim">
                Necesitas {Math.round(MASTERY_THRESHOLD * 100)}% para dominarla. Relee las secciones donde fallaste y vuelve a intentarlo.
                {isReview ? " (No pierdes el dominio, pero el repaso se adelanta.)" : ""}
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => setPhase("read")}>Releer la lección</Button>
              <Button onClick={restart}>Repetir la prueba</Button>
              <Link href="/academy" className="inline-flex h-10 items-center rounded-lg bg-accent px-4 text-sm font-medium text-accent-ink">Volver a la Academia</Link>
            </div>
          </div>
        </Card>
      )}
    </>
  );
}

function CheckView({ check, answered, onAnswer, onNext, last }: { check: Check; answered: Answer | null; onAnswer: (a: Answer) => void; onNext: () => void; last: boolean }) {
  const [fen, setFen] = useState(check.fen ?? null);
  const [verifying, setVerifying] = useState(false);
  const [lastMove, setLastMove] = useState<[string, string] | null>(null);

  const onMove = (mv: { from: string; to: string; promotion?: string }) => {
    if (check.kind !== "move" || answered || verifying) return false;
    const c = new Chess(check.fen);
    let m;
    try {
      m = c.move({ from: mv.from, to: mv.to, promotion: mv.promotion as PieceSymbol | undefined });
    } catch {
      return false;
    }
    const uci = m.from + m.to + (m.promotion ?? "");
    setFen(c.fen());
    setLastMove([m.from, m.to]);
    if (check.accept.includes(uci)) {
      onAnswer({ correct: true, given: m.san });
    } else if (check.engineVerified) {
      // Una jugada distinta también vale si Stockfish la considera igual de buena.
      setVerifying(true);
      engineAccepts(check.fen, uci, check.accept[0])
        .then((ok) => onAnswer({ correct: ok, given: m.san }))
        .catch(() => onAnswer({ correct: false, given: m.san }))
        .finally(() => setVerifying(false));
    } else {
      onAnswer({ correct: false, given: m.san });
    }
    return true;
  };

  const solutionSan = (() => {
    if (check.kind !== "move") return null;
    try {
      return new Chess(check.fen).move(check.accept[0]).san;
    } catch {
      return null;
    }
  })();
  const turn = check.fen ? new Chess(check.fen).turn() : "w";

  return (
    <div className={cx("grid gap-6", fen && "lg:grid-cols-[minmax(0,520px)_1fr]")}>
      {fen && (
        <Board
          fen={fen}
          orientation={turn}
          movable={check.kind === "move" && !answered && !verifying ? turn : "none"}
          onMove={onMove}
          lastMove={lastMove}
          arrows={answered && !answered.correct && check.kind === "move" ? [{ from: check.accept[0].slice(0, 2), to: check.accept[0].slice(2, 4), color: "good" }] : []}
        />
      )}
      <Card>
        <div className="space-y-4">
          <div className="text-[16px] font-medium">{check.question}</div>
          {check.kind === "move" && !answered && <p className="text-sm text-dim">Juegan {turn === "w" ? "blancas" : "negras"}. Haz la jugada en el tablero.</p>}
          {verifying && <p className="flex items-center gap-2 text-sm text-dim"><Spinner /> Comprobando tu jugada con Stockfish…</p>}
          {check.kind === "choice" && (
            <div className="grid gap-2">
              {check.options.map((o, i) => {
                const chosen = answered?.given === String(i);
                const right = i === check.answer;
                return (
                  <button
                    key={i}
                    disabled={!!answered}
                    onClick={() => onAnswer({ correct: right, given: String(i) })}
                    className={cx(
                      "rounded-xl border px-4 py-3 text-left text-[14.5px] transition",
                      !answered && "border-line bg-surface-2 hover:border-accent",
                      answered && right && "border-good bg-good/10",
                      answered && chosen && !right && "border-bad bg-bad/10",
                      answered && !chosen && !right && "border-line opacity-60",
                    )}
                  >
                    {o}
                  </button>
                );
              })}
            </div>
          )}
          {answered && (
            <div className="animate-in space-y-3">
              <Pill tone={answered.correct ? "good" : "bad"}>{answered.correct ? "Correcto" : "Incorrecto"}</Pill>
              {check.kind === "move" && (
                <p className="text-sm">
                  Jugaste <San san={answered.given} />
                  {!answered.correct && solutionSan && <> · la solución era <San san={solutionSan} /></>}
                </p>
              )}
              <p className="leading-relaxed text-[14.5px]">{check.explain}</p>
              <Button variant="primary" onClick={onNext}>{last ? "Ver resultado" : "Siguiente"}</Button>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}
