"use client";
import Link from "next/link";
import { Card, PageHeader, Pill, Progress, Spinner, cx } from "@/components/ui";
import { useApi } from "@/lib/client/useApi";
import { LESSONS, LEVELS, MASTERY_THRESHOLD } from "@/lib/training/curriculum";
import type { LessonState } from "@/lib/server/repo";

export default function AcademyPage() {
  const { data } = useApi<{ states: LessonState[] }>("/api/lessons");
  const byId = new Map((data?.states ?? []).map((s) => [s.id, s]));
  const now = Date.now();

  return (
    <>
      <PageHeader
        title="Academia"
        subtitle={`Siete niveles progresivos. Un nivel se desbloquea cuando dominas todas las lecciones del anterior (${Math.round(MASTERY_THRESHOLD * 100)}% o más en su prueba).`}
      />
      {!data ? (
        <Spinner />
      ) : (
        <div className="space-y-6">
          {LEVELS.map((lv) => {
            const lessons = LESSONS.filter((l) => l.level === lv.level);
            const states = lessons.map((l) => byId.get(l.id));
            const mastered = states.filter((s) => s?.status === "mastered").length;
            const locked = states.every((s) => s?.status === "locked");
            return (
              <Card
                key={lv.level}
                className={cx(locked && "opacity-60")}
                title={
                  <span className="flex items-center gap-3">
                    <span className="font-display text-lg">Nivel {lv.level} · {lv.title}</span>
                    {locked ? <Pill>Bloqueado</Pill> : mastered === lessons.length ? <Pill tone="good">Dominado</Pill> : <Pill tone="accent">En curso</Pill>}
                  </span>
                }
                action={<span className="text-sm text-dim">{mastered}/{lessons.length}</span>}
              >
                <p className="mb-3 text-sm text-dim">{lv.description}</p>
                <div className="mb-4"><Progress value={mastered / lessons.length} tone="good" /></div>
                <ul className="grid gap-2 sm:grid-cols-2">
                  {lessons.map((l) => {
                    const s = byId.get(l.id);
                    const due = s?.status === "mastered" && s.reviewDue !== null && s.reviewDue <= now;
                    const inner = (
                      <div className="flex h-full flex-col gap-1 rounded-xl border border-line bg-surface-2 p-3 transition hover:border-accent">
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-medium">{l.title}</span>
                          {s?.status === "mastered" ? (
                            <Pill tone={due ? "warn" : "good"}>{due ? "Repasar" : `${Math.round(s.bestScore * 100)}%`}</Pill>
                          ) : s?.status === "locked" ? (
                            <Pill>🔒</Pill>
                          ) : s && s.attempts > 0 ? (
                            <Pill tone="warn">{Math.round(s.bestScore * 100)}%</Pill>
                          ) : null}
                        </div>
                        <span className="text-[13px] text-dim">{l.summary}</span>
                      </div>
                    );
                    return (
                      <li key={l.id}>
                        {s?.status === "locked" ? <div className="cursor-not-allowed">{inner}</div> : <Link href={`/academy/${l.id}`}>{inner}</Link>}
                      </li>
                    );
                  })}
                </ul>
              </Card>
            );
          })}
        </div>
      )}
    </>
  );
}
