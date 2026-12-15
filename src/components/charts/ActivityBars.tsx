"use client";
import { useState } from "react";

/** Minutos de entrenamiento por día (últimos 28 días), con tooltip por barra. */
export function ActivityBars({ data }: { data: { day: string; seconds: number }[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const days: { day: string; min: number }[] = [];
  const map = new Map(data.map((d) => [d.day, d.seconds]));
  for (let i = 27; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86400_000).toISOString().slice(0, 10);
    days.push({ day: d, min: Math.round((map.get(d) ?? 0) / 60) });
  }
  const max = Math.max(10, ...days.map((d) => d.min));
  return (
    <div className="relative">
      <div className="flex h-24 items-end gap-[3px]" onMouseLeave={() => setHover(null)}>
        {days.map((d, i) => (
          <div key={d.day} className="flex h-full flex-1 items-end" onMouseEnter={() => setHover(i)}>
            <div
              className={`w-full rounded-t-[3px] ${d.min ? "bg-accent" : "bg-surface-2"} ${hover === i ? "opacity-100" : "opacity-85"}`}
              style={{ height: `${Math.max(4, (d.min / max) * 100)}%` }}
            />
          </div>
        ))}
      </div>
      <div className="mt-1 flex justify-between text-[11px] text-faint">
        <span>hace 4 semanas</span>
        <span>hoy</span>
      </div>
      {hover !== null && (
        <div className="pointer-events-none absolute -top-2 -translate-x-1/2 -translate-y-full rounded-lg border border-line bg-elev px-2 py-1 text-xs shadow" style={{ left: `${((hover + 0.5) / 28) * 100}%` }}>
          <span className="font-semibold">{days[hover].min} min</span> <span className="text-dim">{new Date(days[hover].day).toLocaleDateString("es", { day: "numeric", month: "short", timeZone: "UTC" })}</span>
        </div>
      )}
    </div>
  );
}
