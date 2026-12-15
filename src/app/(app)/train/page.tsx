"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button, Card, Empty, LinkButton, PageHeader, Pill, Progress, Spinner, Stat, cx } from "@/components/ui";
import { ExerciseRunner, type ExerciseResult } from "@/components/train/ExerciseRunner";
import { api } from "@/lib/client/api";
import { useApi } from "@/lib/client/useApi";
import { CATEGORY_ES, type MistakeCategory } from "@/lib/analysis/game-analysis";
import type { ExerciseRow } from "@/lib/server/repo";
import type { SessionPlan } from "@/lib/training/adaptive";

type Counts = { total: number; due: number; fresh: number; bySource: Record<string, number> };
type SessionResp = { plan: SessionPlan; exercises: ExerciseRow[]; recentRate: number | null };
type TrainingSession = { id: number; startedAt: number; endedAt: number | null; plan: SessionPlan; results: { results: ExerciseResult[] } | null };

const SOURCE_ES: Record<string, string> = { mistake: "De tus errores", missed: "Oportunidades perdidas", lichess: "Puzzles Lichess", lesson: "Lecciones" };

function catLabel(c: string) {
  return c === "review" ? "Repaso" : (CATEGORY_ES[c as MistakeCategory] ?? c);
}

export default function TrainPage() {
  const counts = useApi<Counts>("/api/exercises");
  const history = useApi<{ sessions: TrainingSession[] }>("/api/training-sessions");
  const [session, setSession] = useState<SessionResp | null>(null);
  const [idx, setIdx] = useState(0);
  const [results, setResults] = useState<ExerciseResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [category, setCategory] = useState<string>("");
  const startedAt = useRef(0);
  const saved = useRef(false);

  const start = useCallback(async (query: string) => {
    setLoading(true);
    setError(null);
    try {
      const s = await api<SessionResp>(`/api/exercises/session?${query}`);
      if (!s.exercises.length) {
        setError(query.startsWith("ref=") ? "Esa posición aún no tiene ejercicio. Analiza la partida primero." : "No hay ejercicios disponibles con ese filtro.");
        return;
      }
      // Respeta el orden del plan.
      const byId = new Map(s.exercises.map((e) => [e.id, e]));
      s.exercises = s.plan.exerciseIds.map((id) => byId.get(id)).filter((e): e is ExerciseRow => !!e);
      startedAt.current = Date.now();
      saved.current = false;
      setResults([]);
      setIdx(0);
      setSession(s);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error");
    } finally {
      setLoading(false);
    }
  }, []);

  // Enlace directo desde el informe de una partida: /train?ref=<partida>:<jugada>
  useEffect(() => {
    const ref = new URLSearchParams(location.search).get("ref");
    if (ref) start(`ref=${encodeURIComponent(ref)}`);
  }, [start]);

  const onDone = async (r: ExerciseResult) => {
    const next = [...results, r];
    setResults(next);
    api(`/api/exercises/${r.id}`, { method: "POST", json: { success: r.success, hints: r.hints, timeMs: r.timeMs } }).catch(() => {});
    if (session && idx + 1 < session.exercises.length) {
      setIdx(idx + 1);
    } else {
      setIdx(idx + 1);
      if (!saved.current && session) {
        saved.current = true;
        await api("/api/training-sessions", { method: "POST", json: { plan: session.plan, results: { results: next }, startedAt: startedAt.current } }).catch(() => {});
        counts.reload();
        history.reload();
      }
    }
  };

  const finished = session && idx >= session.exercises.length;
  const c = counts.data;

  if (session && !finished) {
    const ex = session.exercises[idx];
    return (
      <>
        <PageHeader
          title="Sesión de entrenamiento"
          subtitle={session.plan.reason}
          actions={<Button onClick={() => setSession(null)}>Terminar sesión</Button>}
        />
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <span className="text-sm text-dim">Ejercicio {idx + 1} de {session.exercises.length}</span>
          <div className="w-48"><Progress value={idx / session.exercises.length} /></div>
          {session.plan.goals.map((g, i) => (
            <Pill key={i} tone="accent">{g.text}</Pill>
          ))}
        </div>
        <ExerciseRunner ex={ex} depth={session.plan.targetDepth} onDone={onDone} />
      </>
    );
  }

  return (
    <>
      <PageHeader title="Entrenar" subtitle="Ejercicios creados a partir de tus propios errores, repasados con repetición espaciada y elegidos según tus debilidades." />

      {finished && session && <SessionSummary session={session} results={results} onAgain={() => setSession(null)} />}

      <Card>
        <div className="grid gap-4 sm:grid-cols-4">
          <Stat label="Ejercicios" value={c ? c.total : "—"} />
          <Stat label="Repasos pendientes" value={c ? c.due : "—"} tone={c && c.due > 0 ? "accent" : undefined} />
          <Stat label="Sin intentar" value={c ? c.fresh : "—"} />
          <Stat label="De tus partidas" value={c ? (c.bySource.mistake ?? 0) + (c.bySource.missed ?? 0) : "—"} />
        </div>
      </Card>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_380px]">
        <Card title="Nueva sesión">
          {c && c.total === 0 ? (
            <Empty title="Todavía no hay ejercicios">
              Se crean automáticamente cuando analizas una partida (cada error o táctica perdida se convierte en un ejercicio).
              También puedes importar puzzles de Lichess abajo.
              <div className="mt-4 flex justify-center gap-2">
                <LinkButton href="/play" variant="primary">Jugar una partida</LinkButton>
                <LinkButton href="/games">Ver partidas</LinkButton>
              </div>
            </Empty>
          ) : (
            <div className="space-y-4">
              <p className="text-sm text-dim">
                La sesión prioriza los repasos pendientes y las categorías donde más fallas. La profundidad de cálculo exigida sube cuando aciertas con frecuencia.
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <select value={category} onChange={(e) => setCategory(e.target.value)} className="h-10 rounded-lg border border-line bg-surface-2 px-3 text-sm outline-none focus:border-accent">
                  <option value="">Adaptativa (recomendada)</option>
                  {Object.entries(CATEGORY_ES).map(([k, v]) => (
                    <option key={k} value={k}>Solo {v.toLowerCase()}</option>
                  ))}
                </select>
                <Button variant="primary" disabled={loading} onClick={() => start(`size=10${category ? `&category=${category}` : ""}`)}>
                  {loading ? <Spinner /> : "Empezar sesión"}
                </Button>
              </div>
              {error && <p className="text-sm text-bad">{error}</p>}
            </div>
          )}
        </Card>
        <PuzzleImport onImported={() => counts.reload()} />
      </div>

      <Card className="mt-6" title="Sesiones recientes">
        {!history.data ? (
          <Spinner />
        ) : history.data.sessions.length === 0 ? (
          <p className="text-sm text-dim">Aún no has completado ninguna sesión.</p>
        ) : (
          <ul className="divide-y divide-line">
            {history.data.sessions.map((s) => {
              const rs = s.results?.results ?? [];
              const ok = rs.filter((r) => r.success).length;
              return (
                <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                  <span>{new Date(s.startedAt).toLocaleString("es")}</span>
                  <span className="text-dim">{s.plan.goals.map((g) => catLabel(g.category)).join(" · ") || s.plan.reason}</span>
                  <span className={cx("font-medium", rs.length && ok / rs.length >= 0.7 ? "text-good" : "text-text")}>
                    {ok}/{rs.length} resueltos
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </>
  );
}

function SessionSummary({ session, results, onAgain }: { session: SessionResp; results: ExerciseResult[]; onAgain: () => void }) {
  const ok = results.filter((r) => r.success).length;
  const byCat = new Map<string, { ok: number; n: number }>();
  for (const r of results) {
    const e = byCat.get(r.category) ?? { ok: 0, n: 0 };
    e.n++;
    if (r.success) e.ok++;
    byCat.set(r.category, e);
  }
  const avg = results.length ? results.reduce((a, r) => a + r.timeMs, 0) / results.length / 1000 : 0;
  return (
    <Card className="mb-6 animate-in" title="Resultado de la sesión" action={<Button variant="primary" onClick={onAgain}>Cerrar</Button>}>
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Resueltos" value={`${ok}/${results.length}`} tone={ok / Math.max(1, results.length) >= 0.7 ? "good" : undefined} />
        <Stat label="Pistas usadas" value={results.reduce((a, r) => a + r.hints, 0)} />
        <Stat label="Tiempo medio" value={`${avg.toFixed(0)} s`} />
      </div>
      <div className="mt-4 space-y-2">
        {session.plan.goals.map((g, i) => {
          const s = g.category === "review" ? { ok, n: results.length } : byCat.get(g.category) ?? { ok: 0, n: 0 };
          const met = s.ok >= g.target;
          return (
            <div key={i} className="flex items-center justify-between text-sm">
              <span>{g.text}</span>
              <Pill tone={met ? "good" : "warn"}>{s.ok}/{g.target} {met ? "· cumplido" : "· pendiente"}</Pill>
            </div>
          );
        })}
        {[...byCat.entries()].map(([cat, s]) => (
          <div key={cat} className="flex items-center justify-between text-sm text-dim">
            <span>{catLabel(cat)}</span>
            <span>{s.ok}/{s.n}</span>
          </div>
        ))}
      </div>
    </Card>
  );
}

/**
 * Importa puzzles reales de la base CC0 de Lichess. El archivo completo pesa ~1 GB, así que se lee
 * en el navegador por fragmentos y solo se envían al servidor las líneas que pasan el filtro.
 */
function PuzzleImport({ onImported }: { onImported: () => void }) {
  const [min, setMin] = useState(1000);
  const [max, setMax] = useState(1800);
  const [limit, setLimit] = useState(500);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const run = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setMsg("Leyendo archivo…");
    try {
      const reader = file.stream().pipeThrough(new TextDecoderStream()).getReader();
      let rest = "";
      const picked: string[] = [];
      let scanned = 0;
      outer: while (true) {
        const { value, done } = await reader.read();
        const chunk = rest + (value ?? "");
        const lines = chunk.split(/\r?\n/);
        rest = done ? "" : (lines.pop() ?? "");
        for (const line of lines) {
          scanned++;
          const cols = line.split(",");
          const rating = Number(cols[3]);
          if (!Number.isFinite(rating) || rating < min || rating > max) continue;
          picked.push(line);
          if (picked.length >= limit) break outer;
        }
        if (done) break;
        if (scanned % 200000 < 5000) setMsg(`Revisadas ${scanned.toLocaleString("es")} líneas, ${picked.length} seleccionadas…`);
      }
      reader.cancel().catch(() => {});
      if (!picked.length) {
        setMsg("No se encontraron puzzles en ese rango. ¿Es el CSV descomprimido de Lichess?");
        return;
      }
      const r = await api<{ added: number; skipped: number; invalid: number }>("/api/exercises/import", {
        method: "POST",
        json: { csv: picked.join("\n"), minRating: min, maxRating: max, limit },
      });
      setMsg(`Añadidos ${r.added} puzzles (${r.skipped} ya existían o no cumplían el filtro, ${r.invalid} inválidos).`);
      onImported();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Error al importar");
    } finally {
      setBusy(false);
    }
  };

  const num = "h-9 w-24 rounded-lg border border-line bg-surface-2 px-2 text-sm outline-none focus:border-accent";
  return (
    <Card title="Importar puzzles de Lichess">
      <div className="space-y-3 text-sm">
        <p className="text-dim">
          Descarga <span className="font-mono text-text">lichess_db_puzzle.csv.zst</span> desde database.lichess.org, descomprímelo y elígelo aquí.
          Se valida cada puzzle con las reglas antes de guardarlo.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <label className="text-dim">Rating</label>
          <input type="number" className={num} value={min} onChange={(e) => setMin(Number(e.target.value))} />
          <span className="text-dim">a</span>
          <input type="number" className={num} value={max} onChange={(e) => setMax(Number(e.target.value))} />
          <label className="ml-2 text-dim">Máx.</label>
          <input type="number" className={num} value={limit} onChange={(e) => setLimit(Math.max(1, Math.min(5000, Number(e.target.value))))} />
        </div>
        <input
          type="file"
          accept=".csv,text/csv"
          disabled={busy}
          onChange={(e) => run(e.target.files?.[0])}
          className="text-sm text-dim file:mr-3 file:rounded-lg file:border file:border-line file:bg-surface-2 file:px-3 file:py-1.5 file:text-text"
        />
        {busy && <Spinner />}
        {msg && <p className="text-dim">{msg}</p>}
        <p className="text-xs text-dim">Puzzles de Lichess bajo licencia CC0. Ya importados: {SOURCE_ES.lichess.toLowerCase()} se mezclan con tus ejercicios.</p>
      </div>
    </Card>
  );
}
