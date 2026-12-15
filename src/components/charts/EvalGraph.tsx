"use client";
import { useState } from "react";
import { scoreToCp, winPercent } from "@/lib/chess/accuracy";
import { formatScore } from "@/lib/engine/uci";

/** Gráfico de evaluación de la partida (ventaja de blancas arriba, de negras abajo). Clic para navegar. */
export function EvalGraph({
  evals,
  current,
  onSelect,
  marks = [],
}: {
  evals: { cp?: number; mate?: number }[];
  current: number;
  onSelect: (ply: number) => void;
  marks?: { ply: number; tone: "bad" | "warn" }[];
}) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 600;
  const H = 120;
  const n = Math.max(1, evals.length - 1);
  const x = (i: number) => (i / n) * W;
  const y = (e: { cp?: number; mate?: number }) => H - (winPercent(scoreToCp(e)) / 100) * H;
  const area = `M0,${H} ` + evals.map((e, i) => `L${x(i)},${y(e)}`).join(" ") + ` L${W},${H} Z`;
  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-28 w-full cursor-pointer rounded-lg" preserveAspectRatio="none" onMouseLeave={() => setHover(null)}>
        <rect width={W} height={H} fill="#2a2a2a" />
        <path d={area} fill="#ecebe6" />
        <line x1={0} x2={W} y1={H / 2} y2={H / 2} stroke="#888" strokeWidth={1} strokeDasharray="4 4" />
        {marks.map((m) => (
          <line key={m.ply} x1={x(m.ply + 1)} x2={x(m.ply + 1)} y1={0} y2={H} stroke={m.tone === "bad" ? "var(--bad)" : "var(--warn)"} strokeWidth={2} opacity={0.75} />
        ))}
        <line x1={x(current + 1)} x2={x(current + 1)} y1={0} y2={H} stroke="var(--accent)" strokeWidth={2} />
        {evals.map((_, i) => (
          <rect key={i} x={x(i) - W / n / 2} width={W / n} y={0} height={H} fill="transparent" onMouseEnter={() => setHover(i)} onClick={() => onSelect(i - 1)} />
        ))}
      </svg>
      {hover !== null && (
        <div className="pointer-events-none absolute top-1 -translate-x-1/2 rounded-md border border-line bg-elev px-2 py-0.5 text-xs shadow" style={{ left: `${(hover / n) * 100}%` }}>
          {hover === 0 ? "Inicio" : `Jugada ${Math.ceil(hover / 2)}`} · {formatScore(evals[hover])}
        </div>
      )}
    </div>
  );
}
