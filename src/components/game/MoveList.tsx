"use client";
import { useEffect, useRef } from "react";
import { San } from "./San";

export type MoveBadge = "best" | "excellent" | "good" | "inaccuracy" | "mistake" | "blunder" | undefined;
const BADGE: Record<string, { sym: string; cls: string }> = {
  inaccuracy: { sym: "?!", cls: "text-warn" },
  mistake: { sym: "?", cls: "text-[#e7893c]" },
  blunder: { sym: "??", cls: "text-bad" },
  best: { sym: "★", cls: "text-good" },
};

/** Historial de jugadas en notación algebraica; permite navegar por la partida. */
export function MoveList({
  moves,
  current,
  onSelect,
  badges,
  startMoveNumber = 1,
  startsWithBlack = false,
}: {
  moves: string[];
  current: number; // índice de la jugada mostrada (-1 = posición inicial)
  onSelect?: (i: number) => void;
  badges?: MoveBadge[];
  startMoveNumber?: number;
  startsWithBlack?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Solo se desplaza la lista de jugadas, nunca la página (scrollIntoView movía toda la ventana).
    const box = ref.current;
    const el = box?.querySelector<HTMLElement>(`[data-i="${current}"]`);
    if (!box || !el) return;
    const b = box.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    if (r.top < b.top) box.scrollTop -= b.top - r.top;
    else if (r.bottom > b.bottom) box.scrollTop += r.bottom - b.bottom;
  }, [current]);
  const rows: { n: number; w?: number; b?: number }[] = [];
  const offset = startsWithBlack ? 1 : 0;
  for (let i = 0; i < moves.length; i++) {
    const slot = i + offset;
    const n = startMoveNumber + Math.floor(slot / 2);
    if (slot % 2 === 0) rows.push({ n, w: i });
    else {
      if (!rows.length || rows[rows.length - 1].n !== n) rows.push({ n });
      rows[rows.length - 1].b = i;
    }
  }
  const cell = (i?: number) => {
    if (i === undefined) return <span className="px-2 text-faint">…</span>;
    const b = badges?.[i] ? BADGE[badges[i]!] : undefined;
    return (
      <button
        data-i={i}
        onClick={() => onSelect?.(i)}
        className={`flex h-7 items-center gap-1 rounded-md px-2 text-left text-[13px] transition ${i === current ? "bg-accent-soft text-accent" : "hover:bg-surface-2"}`}
      >
        <San san={moves[i]} />
        {b && <span className={`text-[11px] font-bold ${b.cls}`}>{b.sym}</span>}
      </button>
    );
  };
  return (
    <div ref={ref} className="scroll-thin max-h-full overflow-y-auto">
      {rows.length === 0 && <div className="px-2 py-3 text-sm text-faint">Aún no hay jugadas.</div>}
      <div className="grid grid-cols-[2.2rem_1fr_1fr] items-center gap-y-0.5">
        {rows.map((r) => (
          <div key={r.n} className="contents">
            <span className="tabular pl-1 text-xs text-faint">{r.n}.</span>
            {cell(r.w)}
            {cell(r.b)}
          </div>
        ))}
      </div>
    </div>
  );
}
