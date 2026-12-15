"use client";
import { scoreToCp, winPercent } from "@/lib/chess/accuracy";
import { formatScore } from "@/lib/engine/uci";

/** Barra de evaluación (perspectiva de blancas). */
export function EvalBar({ score, orientation = "w", hidden }: { score: { cp?: number; mate?: number } | null; orientation?: "w" | "b"; hidden?: boolean }) {
  const w = score ? winPercent(scoreToCp(score)) : 50;
  const whiteH = hidden ? 50 : w;
  return (
    <div className="relative h-full w-3 overflow-hidden rounded-full bg-[#2b2b2b] sm:w-4" title={score && !hidden ? formatScore(score) : undefined} style={{ transform: orientation === "b" ? "rotate(180deg)" : undefined }}>
      <div className="absolute bottom-0 left-0 right-0 bg-[#f1efe9] transition-[height] duration-500 ease-out" style={{ height: `${whiteH}%` }} />
      {score && !hidden && (
        <div className="absolute left-1/2 -translate-x-1/2 text-[9px] font-bold" style={{ [w >= 50 ? "bottom" : "top"]: 4, color: w >= 50 ? "#222" : "#eee", transform: `translateX(-50%) ${orientation === "b" ? "rotate(180deg)" : ""}` }}>
          {formatScore(score).replace("+", "")}
        </div>
      )}
    </div>
  );
}
