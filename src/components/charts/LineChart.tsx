"use client";
import { useMemo, useState } from "react";

/** Línea de una sola serie con eje Y fijo, cuadrícula discreta y tooltip al pasar el cursor. */
export function LineChart({
  points,
  yMin = 0,
  yMax = 100,
  height = 180,
  format = (v: number) => `${Math.round(v)}%`,
  label,
}: {
  points: { x: string; y: number; tooltip?: string }[];
  yMin?: number;
  yMax?: number;
  height?: number;
  format?: (v: number) => string;
  label: string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 600;
  const H = height;
  const pad = { l: 34, r: 10, t: 10, b: 22 };
  const xs = useMemo(() => points.map((_, i) => pad.l + (points.length === 1 ? (W - pad.l - pad.r) / 2 : (i * (W - pad.l - pad.r)) / (points.length - 1))), [points]); // eslint-disable-line react-hooks/exhaustive-deps
  const y = (v: number) => pad.t + (1 - (v - yMin) / (yMax - yMin)) * (H - pad.t - pad.b);
  const d = points.map((p, i) => `${i ? "L" : "M"}${xs[i]},${y(p.y)}`).join(" ");
  const ticks = [yMin, (yMin + yMax) / 2, yMax];
  return (
    <figure className="relative" aria-label={label}>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" onMouseLeave={() => setHover(null)}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke="var(--line)" strokeWidth={1} />
            <text x={pad.l - 6} y={y(t) + 4} textAnchor="end" fontSize={11} fill="var(--text-faint)">
              {format(t)}
            </text>
          </g>
        ))}
        <path d={d} fill="none" stroke="var(--accent)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        {points.map((p, i) => (
          <circle key={i} cx={xs[i]} cy={y(p.y)} r={hover === i ? 5 : 3.5} fill="var(--accent)" stroke="var(--surface)" strokeWidth={2} />
        ))}
        {hover !== null && <line x1={xs[hover]} x2={xs[hover]} y1={pad.t} y2={H - pad.b} stroke="var(--text-faint)" strokeDasharray="3 3" />}
        {points.map((_, i) => (
          <rect
            key={i}
            x={xs[i] - (W - pad.l - pad.r) / Math.max(1, points.length - 1) / 2}
            y={0}
            width={(W - pad.l - pad.r) / Math.max(1, points.length - 1)}
            height={H}
            fill="transparent"
            onMouseEnter={() => setHover(i)}
          />
        ))}
      </svg>
      {hover !== null && (
        <div
          className="pointer-events-none absolute -translate-x-1/2 rounded-lg border border-line bg-elev px-2.5 py-1.5 text-xs shadow-lg"
          style={{ left: `${(xs[hover] / W) * 100}%`, top: 0 }}
        >
          <div className="font-semibold text-text">{format(points[hover].y)}</div>
          <div className="text-dim">{points[hover].tooltip ?? points[hover].x}</div>
        </div>
      )}
    </figure>
  );
}
