"use client";
import Link from "next/link";
import { use, useCallback, useEffect, useMemo, useState } from "react";
import { Chess } from "chess.js";
import { Board, uciArrow, type Arrow } from "@/components/board/Board";
import { EvalBar } from "@/components/game/EvalBar";
import { EvalGraph } from "@/components/charts/EvalGraph";
import { MoveList, type MoveBadge } from "@/components/game/MoveList";
import { CoachText, San } from "@/components/game/San";
import { Button, Card, Empty, PageHeader, Pill, Progress, Segmented, Spinner, Stat, cx } from "@/components/ui";
import { api } from "@/lib/client/api";
import { getEngine } from "@/lib/engine/browser";
import { analyseGame, CATEGORY_ES, type AnalyzedMove, type GameAnalysis } from "@/lib/analysis/game-analysis";
import { classLabel, explainMove } from "@/lib/coach/explain";
import { formatScore } from "@/lib/engine/uci";
import { formatLine, MOTIF_ES } from "@/lib/chess/motifs";
import type { GameRow } from "@/lib/server/repo";

type Game = GameRow & { analysis: GameAnalysis | null };

const DEPTHS = [
  { value: "10", label: "Rápido" },
  { value: "13", label: "Normal" },
  { value: "16", label: "Profundo" },
] as const;

export default function GameReportPage({ params }: PageProps<"/games/[id]">) {
  const { id } = use(params);
  const [game, setGame] = useState<Game | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [depth, setDepth] = useState<"10" | "13" | "16">("13");
  const [ply, setPly] = useState(-1);
  const [level, setLevel] = useState(2);
  const [ai, setAi] = useState<Record<number, { text: string; source: string; note?: string } | "loading">>({});

  const load = useCallback(() => {
    api<{ game: Game }>(`/api/games/${id}`)
      .then((r) => {
        // La primera vez se muestra la posición final.
        setGame((prev) => {
          if (!prev) setPly(r.game.moves.length - 1);
          return r.game;
        });
      })
      .catch((e) => setErr(e.message));
  }, [id]);
  useEffect(load, [load]);
  useEffect(() => {
    api<{ academy: { currentLevel: number } }>("/api/profile").then((p) => setLevel(p.academy.currentLevel)).catch(() => {});
  }, []);

  const runAnalysis = async () => {
    if (!game) return;
    setProgress({ done: 0, total: game.moves.length + 1 });
    try {
      const a = await analyseGame(getEngine("report"), game.moves, {
        depth: Number(depth),
        playerColor: game.player_color,
        startFen: game.start_fen ?? undefined,
        onProgress: (done, total) => setProgress({ done, total }),
      });
      await api(`/api/games/${id}/analysis`, { method: "POST", json: a });
      setProgress(null);
      load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Error en el análisis");
      setProgress(null);
    }
  };

  const fens = useMemo(() => {
    if (!game) return [];
    const c = game.start_fen ? new Chess(game.start_fen) : new Chess();
    const out = [c.fen()];
    for (const m of game.moves) {
      c.move(m);
      out.push(c.fen());
    }
    return out;
  }, [game]);

  // Navegación con el teclado
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (!game || (e.target as HTMLElement)?.tagName === "INPUT") return;
      if (e.key === "ArrowLeft") setPly((p) => Math.max(-1, p - 1));
      if (e.key === "ArrowRight") setPly((p) => Math.min(game.moves.length - 1, p + 1));
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [game]);

  if (err) return <Empty title="No se pudo cargar la partida">{err}</Empty>;
  if (!game) return <Spinner className="text-dim" />;

  const a = game.analysis;
  const me = game.player_color;
  const won = game.result === "1/2-1/2" ? "Tablas" : (game.result === "1-0") === (me === "w") ? "Victoria" : game.result === "*" ? "Sin terminar" : "Derrota";
  const current: AnalyzedMove | null = a && ply >= 0 ? a.moves[ply] : null;
  const fen = fens[ply + 1];
  const arrows: Arrow[] = [];
  if (current?.best && current.best.uci !== current.uci) arrows.push(uciArrow(current.best.uci, "good"));
  const lastMove = ply >= 0 ? (() => { const m = new Chess(fens[ply]).move(game.moves[ply]); return [m.from, m.to] as [string, string]; })() : null;
  const badges: MoveBadge[] = a ? a.moves.map((m) => (m.classification === "best" && m.color === me ? undefined : ["inaccuracy", "mistake", "blunder"].includes(m.classification) ? m.classification : undefined)) : [];

  const myErrors = a ? a.moves.filter((m) => m.color === me && (m.classification === "mistake" || m.classification === "blunder")) : [];
  const myInacc = a ? a.moves.filter((m) => m.color === me && m.classification === "inaccuracy") : [];
  const missed = a ? a.missedOpportunities.map((i) => a.moves[i]).filter((m) => !myErrors.includes(m)) : [];
  const keyMoments = [...myErrors, ...missed].sort((x, y) => x.ply - y.ply);

  const explainAi = async (m: AnalyzedMove) => {
    setAi((s) => ({ ...s, [m.ply]: "loading" }));
    try {
      const r = await api<{ text: string; source: string; note?: string }>("/api/coach/explain", { method: "POST", json: { fen: m.fenBefore, playedUci: m.uci, me, level } });
      setAi((s) => ({ ...s, [m.ply]: r }));
    } catch (e) {
      setAi((s) => ({ ...s, [m.ply]: { text: e instanceof Error ? e.message : "Error", source: "engine" } }));
    }
  };

  const phaseName = { opening: "Apertura", middlegame: "Medio juego", endgame: "Final" } as const;

  return (
    <>
      <PageHeader
        title={`${won} contra ${game.opponent}`}
        subtitle={
          <>
            {new Date(game.created_at).toLocaleString("es", { dateStyle: "long", timeStyle: "short" })} · {game.mode === "learning" ? "Aprendizaje" : game.mode === "competitive" ? "Competitivo" : "Importada"} · {game.result}
            {game.termination ? ` (${game.termination})` : ""}
          </>
        }
        actions={<Link href="/games" className="text-sm text-dim hover:text-text">← Todas las partidas</Link>}
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,600px)_minmax(340px,1fr)]">
        <div className="space-y-3">
          <div className="flex gap-2.5">
            {a && <EvalBar score={a.evals[ply + 1]} orientation={me} />}
            <div className="min-w-0 flex-1">
              <Board fen={fen} orientation={me} lastMove={lastMove} arrows={arrows} marks={current && current.classification !== "best" && current.classification !== "excellent" && current.classification !== "good" ? [{ square: current.uci.slice(2, 4), color: current.classification === "inaccuracy" ? "warn" : "bad" }] : []} />
            </div>
          </div>
          <div className="flex items-center justify-between">
            <div className="flex gap-1">
              <Button size="sm" variant="ghost" onClick={() => setPly(-1)}>«</Button>
              <Button size="sm" variant="ghost" onClick={() => setPly((p) => Math.max(-1, p - 1))}>‹</Button>
              <Button size="sm" variant="ghost" onClick={() => setPly((p) => Math.min(game.moves.length - 1, p + 1))}>›</Button>
              <Button size="sm" variant="ghost" onClick={() => setPly(game.moves.length - 1)}>»</Button>
            </div>
            <span className="text-xs text-faint">Usa ← → para navegar</span>
          </div>
          {a && (
            <EvalGraph
              evals={a.evals}
              current={ply}
              onSelect={setPly}
              marks={a.moves.filter((m) => m.color === me && (m.classification === "mistake" || m.classification === "blunder")).map((m) => ({ ply: m.ply, tone: m.classification === "blunder" ? "bad" : "warn" }))}
            />
          )}
          {current && (
            <Card className="animate-in">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium"><San san={current.san} /></span>
                <Pill tone={current.classification === "blunder" ? "bad" : current.classification === "mistake" || current.classification === "inaccuracy" ? "warn" : "good"}>{classLabel(current.classification)}</Pill>
                <span className="tabular text-xs text-dim">{formatScore(current.evalBefore)} → {formatScore(current.evalAfter)}</span>
              </div>
              {current.best && current.best.uci !== current.uci && (
                <p className="mt-2 text-sm text-dim">
                  Mejor: <San san={current.best.san} className="text-good" /> · {formatLine(current.fenBefore, current.best.line.slice(0, 6))}
                </p>
              )}
              {current.alternatives.length > 0 && (
                <p className="mt-1 text-xs text-faint">
                  Alternativas: {current.alternatives.map((alt) => `${alt.san} (${formatScore(alt.score)})`).join(" · ")}
                </p>
              )}
            </Card>
          )}
        </div>

        <div className="flex min-w-0 flex-col gap-4">
          {!a && (
            <Card title="Análisis con Stockfish">
              {progress ? (
                <div className="space-y-2">
                  <Progress value={(progress.done / progress.total) * 100} />
                  <p className="text-sm text-dim">Analizando posición {progress.done} de {progress.total}… (en segundo plano, la página sigue respondiendo)</p>
                </div>
              ) : (
                <div className="space-y-3">
                  <p className="text-sm text-dim">El análisis evalúa cada jugada, detecta errores y oportunidades, y crea ejercicios con tus fallos.</p>
                  <Segmented value={depth} onChange={setDepth} options={DEPTHS.map((d) => ({ value: d.value, label: d.label }))} />
                  <Button variant="primary" onClick={runAnalysis}>Analizar partida</Button>
                </div>
              )}
            </Card>
          )}

          {a && (
            <Card title="Resumen">
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                <Stat label="Tu precisión" value={a.accuracy[me] !== null ? `${Math.round(a.accuracy[me]!)}%` : "—"} tone="accent" hint="Metodología de Lichess" />
                <Stat label="Precisión rival" value={a.accuracy[me === "w" ? "b" : "w"] !== null ? `${Math.round(a.accuracy[me === "w" ? "b" : "w"]!)}%` : "—"} />
                <Stat label="Errores graves" value={a.counts[me].blunder} tone={a.counts[me].blunder ? "bad" : undefined} hint={`${a.counts[me].mistake} errores · ${a.counts[me].inaccuracy} imprecisiones`} />
              </div>
              <div className="mt-4 flex flex-wrap gap-1.5 text-xs">
                <Pill tone="good">{a.counts[me].best} mejores</Pill>
                <Pill>{a.counts[me].excellent} excelentes</Pill>
                <Pill>{a.counts[me].good} buenas</Pill>
                {a.missedOpportunities.length > 0 && <Pill tone="warn">{a.missedOpportunities.length} oportunidades perdidas</Pill>}
              </div>
              {a.opening && <p className="mt-4 text-sm"><span className="text-dim">Apertura:</span> {a.opening.eco} · {a.opening.name}</p>}
              <p className="mt-1 text-xs text-faint">Profundidad de análisis: {a.depth}</p>
            </Card>
          )}

          {a && (
            <Card title="Evaluación por fases">
              <div className="grid grid-cols-3 gap-3">
                {(["opening", "middlegame", "endgame"] as const).map((ph) => (
                  <div key={ph} className="rounded-xl bg-surface-2 p-3">
                    <div className="text-xs text-dim">{phaseName[ph]}</div>
                    <div className="tabular mt-1 text-lg font-semibold">{a.phases[ph].accuracy !== null ? `${Math.round(a.phases[ph].accuracy!)}%` : "—"}</div>
                    <div className="text-[11px] text-faint">{a.phases[ph].moves ? `${a.phases[ph].moves} jugadas · ${a.phases[ph].errors} errores` : "No se jugó"}</div>
                  </div>
                ))}
              </div>
              {a.strategicIssues.length > 0 && (
                <ul className="mt-4 space-y-1.5 text-[13px]">
                  {a.strategicIssues.map((s) => (
                    <li key={s} className="flex gap-2"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-warn" />{s}</li>
                  ))}
                </ul>
              )}
            </Card>
          )}

          {a && (
            <Card title={`Clase de la partida · ${keyMoments.length} momento(s) clave`}>
              {keyMoments.length === 0 && <p className="text-sm text-dim">No cometiste errores graves ni dejaste pasar tácticas claras. {myInacc.length ? `Revisa tus ${myInacc.length} imprecisiones en la lista de jugadas.` : "¡Muy buena partida!"}</p>}
              <div className="space-y-3">
                {keyMoments.map((m) => {
                  const e = explainMove(m, level);
                  const aiAns = ai[m.ply];
                  return (
                    <div key={m.ply} className={cx("rounded-xl border p-4", ply === m.ply ? "border-accent/60" : "border-line")}>
                      <button className="flex w-full flex-wrap items-center gap-2 text-left" onClick={() => setPly(m.ply - 1)}>
                        <span className="font-medium">{e.headline}</span>
                        {m.missedOpportunity && m.classification !== "mistake" && m.classification !== "blunder" && <Pill tone="warn">Oportunidad perdida</Pill>}
                        {m.categories.filter((c) => c !== "opening" && c !== "endgame").map((c) => <Pill key={c}>{CATEGORY_ES[c]}</Pill>)}
                        <span className="ml-auto text-xs text-accent">Ver posición →</span>
                      </button>
                      <dl className="mt-3 space-y-2 text-[13.5px] leading-relaxed">
                        <div><dt className="inline font-medium text-dim">Qué pasó: </dt><dd className="inline">{e.problem}</dd></div>
                        {e.better && (
                          <div><dt className="inline font-medium text-dim">Mejor: </dt><dd className="inline"><San san={e.better} className="text-good" />. {e.why}</dd></div>
                        )}
                        {m.bestMotifs.length > 0 && m.best?.uci !== m.uci && (
                          <div><dt className="inline font-medium text-dim">Motivo: </dt><dd className="inline">{m.bestMotifs.map((x) => MOTIF_ES[x]).join(", ")}</dd></div>
                        )}
                        {e.line && <div><dt className="inline font-medium text-dim">Variante: </dt><dd className="inline font-mono text-[12.5px]">{e.line}</dd></div>}
                        <div className="rounded-lg bg-accent-soft px-3 py-2"><dt className="inline font-medium text-accent">Cómo pensarlo: </dt><dd className="inline">{e.thinking}</dd></div>
                      </dl>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <Button size="sm" onClick={() => setPly(m.ply - 1)}>Mostrar la posición</Button>
                        <Button size="sm" variant="ghost" disabled={aiAns === "loading"} onClick={() => explainAi(m)}>{aiAns === "loading" ? <Spinner /> : "Explicación del entrenador"}</Button>
                        <Link href={`/train?ref=${game.id}:${m.ply}`} className="inline-flex h-8 items-center rounded-[10px] px-3 text-[13px] font-medium text-accent hover:bg-accent-soft">Practicar esta posición</Link>
                      </div>
                      {aiAns && aiAns !== "loading" && (
                        <div className="mt-3 border-t border-line pt-3">
                          <CoachText text={aiAns.text} />
                          <div className="mt-1 text-[11px] text-faint">{aiAns.source === "ai" ? "IA verificada con Stockfish" : aiAns.note ?? "Basado en Stockfish"}</div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </Card>
          )}

          <Card title="Jugadas" className="max-h-[420px] overflow-hidden">
            <MoveList moves={game.moves} current={ply} onSelect={setPly} badges={badges} startsWithBlack={!!game.start_fen && game.start_fen.split(" ")[1] === "b"} startMoveNumber={game.start_fen ? Number(game.start_fen.split(" ")[5]) : 1} />
          </Card>

          {a && (
            <div className="flex items-center gap-2">
              <Segmented value={depth} onChange={setDepth} options={DEPTHS.map((d) => ({ value: d.value, label: d.label }))} />
              <Button variant="ghost" onClick={() => void runAnalysis()} disabled={!!progress}>
              {progress ? `Analizando ${progress.done}/${progress.total}…` : "Repetir análisis"}
              </Button>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
