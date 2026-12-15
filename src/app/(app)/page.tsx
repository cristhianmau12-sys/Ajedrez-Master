"use client";
import Link from "next/link";
import { ActivityBars } from "@/components/charts/ActivityBars";
import { BarList } from "@/components/charts/BarList";
import { LineChart } from "@/components/charts/LineChart";
import { RatingCard } from "@/components/dashboard/RatingCard";
import { Card, Empty, LinkButton, PageHeader, Pill, Progress, Spinner, Stat, formatDuration } from "@/components/ui";
import { useApi } from "@/lib/client/useApi";
import { LEVELS } from "@/lib/training/curriculum";
import type { ProfileData } from "@/lib/server/repo";

export default function Dashboard() {
  const { data, error } = useApi<ProfileData>("/api/profile");
  if (error) return <Empty title="No se pudo cargar el panel">{error}</Empty>;
  if (!data) return <div className="grid h-64 place-items-center"><Spinner /></div>;
  const g = data.games;
  const level = LEVELS.find((l) => l.level === data.academy.currentLevel)!;
  const w = data.week;
  const goals = [
    { label: "Partidas", done: w.games, target: w.goals.games },
    { label: "Ejercicios", done: w.exercises, target: w.goals.exercises },
    { label: "Minutos de estudio", done: w.minutes, target: w.goals.minutes },
  ].filter((x) => x.target > 0);
  const lastAcc = data.accuracyHistory.slice(-10);
  const avgAcc = lastAcc.length ? lastAcc.reduce((a, x) => a + x.accuracy, 0) / lastAcc.length : null;

  return (
    <>
      <PageHeader
        title="Tu entrenamiento"
        subtitle={data.profile.enoughData ? data.profile.diagnosis : "Juega y analiza algunas partidas para que el entrenador conozca tu estilo."}
        actions={<LinkButton href="/play" variant="primary">Jugar ahora</LinkButton>}
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="Nivel actual" className="lg:col-span-1">
          <div className="font-display text-3xl">Nivel {level.level}</div>
          <div className="text-sm text-dim">{level.title}</div>
          <div className="mt-4"><Progress value={data.academy.mastered / data.academy.total} tone="good" /></div>
          <div className="mt-1 text-xs text-dim">{data.academy.mastered} de {data.academy.total} lecciones dominadas</div>
          {data.academy.nextLesson ? (
            <Link href={`/academy/${data.academy.nextLesson.id}`} className="mt-4 block rounded-xl border border-line bg-surface-2 p-3 transition hover:border-accent">
              <div className="text-xs text-dim">Siguiente lección</div>
              <div className="font-medium">{data.academy.nextLesson.title}</div>
            </Link>
          ) : (
            <p className="mt-4 text-sm text-good">Has dominado todas las lecciones disponibles.</p>
          )}
        </Card>
        <RatingCard rating={data.rating} />
        <Card title="Esta semana" action={<Link href="/settings" className="text-xs text-dim hover:text-text">Editar objetivos</Link>}>
          <div className="space-y-3">
            {goals.map((x) => (
              <div key={x.label}>
                <div className="mb-1 flex justify-between text-sm">
                  <span>{x.label}</span>
                  <span className="tabular text-dim">{x.done}/{x.target}</span>
                </div>
                <Progress value={Math.min(1, x.done / x.target)} tone={x.done >= x.target ? "good" : "accent"} />
              </div>
            ))}
            {w.dueReviews > 0 ? (
              <Link href="/train" className="flex items-center justify-between rounded-xl bg-accent-soft px-3 py-2 text-sm">
                <span>{w.dueReviews} repaso(s) pendiente(s)</span>
                <span>Repasar →</span>
              </Link>
            ) : (
              <p className="text-xs text-dim">Sin repasos pendientes.</p>
            )}
          </div>
        </Card>
      </div>

      <Card className="mt-6">
        <div className="grid grid-cols-2 gap-6 sm:grid-cols-3 lg:grid-cols-6">
          <Stat label="Partidas" value={g.total} hint={`${g.analyzed} analizadas`} />
          <Stat label="Victorias" value={g.wins} tone="good" />
          <Stat label="Tablas" value={g.draws} />
          <Stat label="Derrotas" value={g.losses} tone={g.losses ? "bad" : undefined} />
          <Stat label="Ejercicios resueltos" value={data.exercises.solved} hint={data.exercises.rate !== null ? `${Math.round(data.exercises.rate * 100)}% de acierto` : "sin intentos"} />
          <Stat label="Tiempo de estudio" value={formatDuration(data.trainingSeconds)} hint="últimos 90 días" />
        </div>
      </Card>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <Card title="Precisión por partida" action={avgAcc !== null ? <span className="text-sm text-dim">media últimas {lastAcc.length}: {Math.round(avgAcc)}%</span> : null}>
          {data.accuracyHistory.length < 2 ? (
            <p className="text-sm text-dim">Analiza al menos dos partidas para ver tu evolución. La precisión se calcula con el método de Lichess a partir de la evaluación de Stockfish.</p>
          ) : (
            <LineChart
              label="Precisión por partida"
              points={data.accuracyHistory.map((p) => ({
                x: new Date(p.at).toLocaleDateString("es", { day: "numeric", month: "short" }),
                y: p.accuracy,
                tooltip: `${Math.round(p.accuracy)}% · ${p.result === 1 ? "victoria" : p.result === 0.5 ? "tablas" : "derrota"}`,
              }))}
            />
          )}
        </Card>
        <Card title="Debilidades principales" action={<Link href="/profile" className="text-xs text-dim hover:text-text">Ver perfil</Link>}>
          {data.profile.weaknesses.length === 0 ? (
            <p className="text-sm text-dim">Aún no hay suficientes partidas analizadas para detectar debilidades con fiabilidad.</p>
          ) : (
            <BarList items={data.profile.weaknesses.slice(0, 5).map((x) => ({ label: x.label, value: x.score, hint: x.evidence }))} format={() => ""} />
          )}
        </Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <Card title="Actividad (28 días)">
          <ActivityBars data={data.activity} />
        </Card>
        <Card title="Fortalezas">
          {data.profile.strengths.length === 0 ? (
            <p className="text-sm text-dim">Se mostrarán cuando haya datos suficientes que las respalden.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {data.profile.strengths.map((s) => (
                <li key={s} className="flex gap-2"><Pill tone="good">✓</Pill><span>{s}</span></li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
