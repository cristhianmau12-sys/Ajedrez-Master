"use client";
import { BarList } from "@/components/charts/BarList";
import { RatingCard } from "@/components/dashboard/RatingCard";
import { Card, Empty, PageHeader, Pill, Spinner, Stat } from "@/components/ui";
import { useApi } from "@/lib/client/useApi";
import { CATEGORY_ES, type MistakeCategory } from "@/lib/analysis/game-analysis";
import type { ProfileData } from "@/lib/server/repo";

const PHASE_ES = { opening: "Apertura", middlegame: "Medio juego", endgame: "Final" } as const;

export default function ProfilePage() {
  const { data, error } = useApi<ProfileData>("/api/profile");
  if (error) return <Empty title="No se pudo cargar el perfil">{error}</Empty>;
  if (!data) return <Spinner />;
  const cats = Object.keys(CATEGORY_ES) as MistakeCategory[];
  const errorRows = cats
    .map((c) => ({ c, m: data.mistakesByCategory[c] ?? 0, b: data.blundersByCategory[c] ?? 0 }))
    .filter((r) => r.m + r.b > 0)
    .sort((a, b) => b.m + b.b - (a.m + a.b));
  const n = Math.max(1, data.games.analyzed);

  return (
    <>
      <PageHeader title="Progreso" subtitle="Tu diagnóstico se recalcula con cada partida analizada y cada ejercicio resuelto." />

      <Card title="Diagnóstico de estilo">
        <p className="leading-relaxed">{data.profile.diagnosis}</p>
        {data.profile.focus.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
            <span className="text-dim">Foco del entrenamiento:</span>
            {data.profile.focus.map((f) => <Pill key={f} tone="accent">{CATEGORY_ES[f]}</Pill>)}
          </div>
        )}
        <p className="mt-3 text-xs text-dim">Basado en {data.games.analyzed} partida(s) analizada(s) (las 25 más recientes) y {data.exercises.attempts} intento(s) de ejercicios.</p>
      </Card>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card title="Errores por tipo (por partida analizada)">
          {errorRows.length === 0 ? (
            <p className="text-sm text-dim">Sin errores registrados todavía.</p>
          ) : (
            <BarList
              items={errorRows.map((r) => ({ label: CATEGORY_ES[r.c], value: (r.m + r.b) / n, hint: `${r.b} error(es) grave(s), ${r.m} imprecisión(es) o error(es)` }))}
              format={(v) => v.toFixed(1)}
            />
          )}
          {data.missedTactics > 0 && <p className="mt-4 text-sm text-dim">Oportunidades tácticas no aprovechadas: {data.missedTactics}.</p>}
        </Card>
        <Card title="Precisión por fase">
          <div className="grid grid-cols-3 gap-4">
            {(Object.keys(PHASE_ES) as (keyof typeof PHASE_ES)[]).map((k) => (
              <Stat key={k} label={PHASE_ES[k]} value={data.phases[k] !== null ? `${Math.round(data.phases[k]!)}%` : "—"} />
            ))}
          </div>
          <p className="mt-3 text-xs text-dim">Media de las fases con al menos 3 jugadas tuyas. “—” significa sin datos suficientes.</p>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_1.3fr]">
        <RatingCard rating={data.rating} />
        <Card title="Tus aperturas">
          {data.openings.length === 0 ? (
            <p className="text-sm text-dim">Aparecerán cuando termines partidas reconocidas en la base de aperturas.</p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-dim">
                  <th className="pb-2 font-normal">Apertura</th>
                  <th className="pb-2 font-normal">Color</th>
                  <th className="pb-2 text-right font-normal">Partidas</th>
                  <th className="pb-2 text-right font-normal">Puntos</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {data.openings.map((o) => (
                  <tr key={o.color + o.name}>
                    <td className="py-2"><span className="text-dim">{o.eco}</span> {o.name}</td>
                    <td className="py-2">{o.color === "w" ? "Blancas" : "Negras"}</td>
                    <td className="tabular py-2 text-right">{o.games}</td>
                    <td className="tabular py-2 text-right">{Math.round((o.points / o.games) * 100)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      </div>

      <Card className="mt-6">
        <div className="grid grid-cols-2 gap-6 sm:grid-cols-4">
          <Stat label="Lecciones dominadas" value={`${data.academy.mastered}/${data.academy.total}`} />
          <Stat label="Ejercicios intentados" value={data.exercises.attempts} />
          <Stat label="Acierto en ejercicios" value={data.exercises.rate !== null ? `${Math.round(data.exercises.rate * 100)}%` : "—"} />
          <Stat label="Ejercicios nuevos" value={data.exercises.pending} />
        </div>
      </Card>
    </>
  );
}
