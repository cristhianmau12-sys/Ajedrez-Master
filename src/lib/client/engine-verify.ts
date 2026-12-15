"use client";
import { getEngine } from "@/lib/engine/browser";
import { scoreToCp, winPercent } from "@/lib/chess/accuracy";

/** ¿Es la jugada `uci` tan buena como `ref` (o la mejor del motor)? Verificación con Stockfish en el navegador. */
export async function engineAccepts(pos: string, uci: string, ref: string | null, depth = 14): Promise<boolean> {
  const eng = getEngine("analysis");
  eng.cancelAll();
  const [mine, best] = await Promise.all([
    eng.analyse(pos, { depth, searchmoves: [uci] }),
    ref ? eng.analyse(pos, { depth, searchmoves: [ref] }) : eng.analyse(pos, { depth }),
  ]);
  const a = mine.lines[0];
  const b = best.lines[0];
  if (!a || !b) return false;
  if (b.mate !== undefined && b.mate > 0) return a.mate !== undefined && a.mate > 0 && a.mate <= b.mate + 1;
  return winPercent(scoreToCp(b)) - winPercent(scoreToCp(a)) <= 4;
}
