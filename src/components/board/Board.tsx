"use client";

/**
 * Tablero propio: arrastrar y soltar o clic-clic, resaltado de jugadas legales, animación de piezas,
 * flechas y marcadores de análisis, selector de promoción y coordenadas. Toda la legalidad la decide chess.js.
 */
import { Chess, type Move, type Square } from "chess.js";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";

export type Arrow = { from: string; to: string; color?: "accent" | "good" | "bad" | "info" | "warn" };
export type Mark = { square: string; color: "good" | "bad" | "info" | "warn" | "accent" };

type Props = {
  fen: string;
  orientation?: "w" | "b";
  /** Bando que puede mover: "w", "b", "both" o "none". */
  movable?: "w" | "b" | "both" | "none";
  onMove?: (move: { from: string; to: string; promotion?: string }) => boolean | void;
  lastMove?: [string, string] | null;
  arrows?: Arrow[];
  marks?: Mark[];
  showCoordinates?: boolean;
  className?: string;
};

type BoardPiece = { id: number; type: string; color: "w" | "b"; square: string };

const FILES = "abcdefgh";
const COLOR_VAR: Record<string, string> = {
  accent: "var(--accent)",
  good: "var(--good)",
  bad: "var(--bad)",
  info: "var(--info)",
  warn: "var(--warn)",
};

function parsePlacement(fen: string): { type: string; color: "w" | "b"; square: string }[] {
  const rows = fen.split(" ")[0].split("/");
  const out: { type: string; color: "w" | "b"; square: string }[] = [];
  rows.forEach((row, ri) => {
    let f = 0;
    for (const ch of row) {
      if (/\d/.test(ch)) f += Number(ch);
      else {
        out.push({ type: ch.toLowerCase(), color: ch === ch.toUpperCase() ? "w" : "b", square: `${FILES[f]}${8 - ri}` });
        f++;
      }
    }
  });
  return out;
}

function dist(a: string, b: string) {
  return Math.abs(a.charCodeAt(0) - b.charCodeAt(0)) + Math.abs(Number(a[1]) - Number(b[1]));
}

let nextId = 1;
/** Mantiene identidades estables de las piezas entre posiciones para animar los movimientos. */
function diffPieces(prev: BoardPiece[], fen: string): BoardPiece[] {
  const target = parsePlacement(fen);
  const result: BoardPiece[] = [];
  const unmatchedPrev = [...prev];
  const unmatchedTarget: typeof target = [];
  for (const t of target) {
    const i = unmatchedPrev.findIndex((p) => p.square === t.square && p.type === t.type && p.color === t.color);
    if (i >= 0) result.push(unmatchedPrev.splice(i, 1)[0]);
    else unmatchedTarget.push(t);
  }
  for (const t of unmatchedTarget) {
    let best = -1;
    let bestD = 99;
    unmatchedPrev.forEach((p, i) => {
      if (p.color !== t.color) return;
      // Una promoción cambia el tipo: un peón puede convertirse en otra pieza.
      if (p.type !== t.type && !(p.type === "p" && (t.square[1] === "8" || t.square[1] === "1"))) return;
      const d = dist(p.square, t.square);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    });
    if (best >= 0) {
      const p = unmatchedPrev.splice(best, 1)[0];
      result.push({ ...p, type: t.type, square: t.square });
    } else result.push({ id: nextId++, ...t });
  }
  return result;
}

function squareXY(square: string, orientation: "w" | "b") {
  const f = square.charCodeAt(0) - 97;
  const r = Number(square[1]) - 1;
  return orientation === "w" ? { x: f, y: 7 - r } : { x: 7 - f, y: r };
}

function BoardImpl({
  fen,
  orientation = "w",
  movable = "none",
  onMove,
  lastMove,
  arrows = [],
  marks = [],
  showCoordinates = true,
  className = "",
}: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [pieces, setPieces] = useState<BoardPiece[]>(() => diffPieces([], fen));
  const [selected, setSelected] = useState<string | null>(null);
  const [drag, setDrag] = useState<{ square: string; x: number; y: number } | null>(null);
  const [promo, setPromo] = useState<{ from: string; to: string } | null>(null);
  const [hover, setHover] = useState<string | null>(null);

  useEffect(() => {
    setPieces((prev) => diffPieces(prev, fen));
    setSelected(null);
    setPromo(null);
  }, [fen]);

  const chess = useMemo(() => {
    try {
      return new Chess(fen);
    } catch {
      return null;
    }
  }, [fen]);
  const turn = fen.split(" ")[1] as "w" | "b";
  const canMoveColor = (c: "w" | "b") => movable === "both" ? c === turn : movable === c && c === turn;

  const legalFrom = useMemo(() => {
    const map = new Map<string, Move[]>();
    if (!chess || movable === "none") return map;
    for (const m of chess.moves({ verbose: true })) {
      if (!canMoveColor(m.color)) continue;
      const arr = map.get(m.from) ?? [];
      arr.push(m);
      map.set(m.from, arr);
    }
    return map;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chess, movable]);

  const targets = useMemo(() => {
    const from = drag?.square ?? selected;
    return from ? (legalFrom.get(from) ?? []) : [];
  }, [selected, drag, legalFrom]);

  const checkSquare = useMemo(() => {
    if (!chess || !chess.inCheck()) return null;
    const k = chess.findPiece({ type: "k", color: chess.turn() })[0];
    return k ?? null;
  }, [chess]);

  const tryMove = useCallback(
    (from: string, to: string) => {
      const moves = (legalFrom.get(from) ?? []).filter((m) => m.to === to);
      if (!moves.length) return false;
      if (moves.some((m) => m.promotion)) {
        setPromo({ from, to });
        return true;
      }
      const ok = onMove?.({ from, to });
      setSelected(null);
      return ok !== false;
    },
    [legalFrom, onMove],
  );

  const squareFromPoint = (clientX: number, clientY: number): string | null => {
    const el = ref.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    const size = rect.width / 8;
    const x = Math.floor((clientX - rect.left) / size);
    const y = Math.floor((clientY - rect.top) / size);
    if (x < 0 || x > 7 || y < 0 || y > 7) return null;
    const f = orientation === "w" ? x : 7 - x;
    const r = orientation === "w" ? 7 - y : y;
    return `${FILES[f]}${r + 1}`;
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (promo) return;
    const sq = squareFromPoint(e.clientX, e.clientY);
    if (!sq) return;
    if (selected && sq !== selected && targets.some((t) => t.to === sq)) {
      tryMove(selected, sq);
      return;
    }
    if (legalFrom.has(sq)) {
      e.currentTarget.setPointerCapture(e.pointerId);
      setSelected(sq);
      const rect = ref.current!.getBoundingClientRect();
      setDrag({ square: sq, x: e.clientX - rect.left, y: e.clientY - rect.top });
    } else setSelected(null);
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!drag) return;
    const rect = ref.current!.getBoundingClientRect();
    setDrag({ ...drag, x: e.clientX - rect.left, y: e.clientY - rect.top });
    setHover(squareFromPoint(e.clientX, e.clientY));
  };

  const onPointerUp = (e: React.PointerEvent) => {
    if (!drag) return;
    const sq = squareFromPoint(e.clientX, e.clientY);
    const from = drag.square;
    setDrag(null);
    setHover(null);
    if (sq && sq !== from) tryMove(from, sq);
  };

  const squares = useMemo(() => {
    const out: { sq: string; x: number; y: number; light: boolean }[] = [];
    for (let r = 0; r < 8; r++)
      for (let f = 0; f < 8; f++) {
        const sq = `${FILES[f]}${r + 1}`;
        const { x, y } = squareXY(sq, orientation);
        out.push({ sq, x, y, light: (f + r) % 2 === 1 });
      }
    return out;
  }, [orientation]);

  const markColor = new Map(marks.map((m) => [m.square, m.color]));

  return (
    <div
      ref={ref}
      className={`relative aspect-square w-full touch-none select-none overflow-hidden rounded-[10px] ${className}`}
      style={{ boxShadow: "0 18px 40px -18px rgba(0,0,0,.55), 0 0 0 1px rgba(0,0,0,.25)" }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      role="grid"
      aria-label="Tablero de ajedrez"
    >
      {squares.map(({ sq, x, y, light }) => {
        const isLast = lastMove && (lastMove[0] === sq || lastMove[1] === sq);
        const isSel = selected === sq;
        const mc = markColor.get(sq);
        return (
          <div
            key={sq}
            className="absolute"
            style={{
              left: `${x * 12.5}%`,
              top: `${y * 12.5}%`,
              width: "12.5%",
              height: "12.5%",
              background: light ? "var(--sq-light)" : "var(--sq-dark)",
            }}
          >
            {isLast && <div className="absolute inset-0" style={{ background: "rgba(255, 214, 80, 0.38)" }} />}
            {isSel && <div className="absolute inset-0" style={{ background: "rgba(255, 214, 80, 0.55)" }} />}
            {mc && <div className="absolute inset-0" style={{ background: COLOR_VAR[mc], opacity: 0.42 }} />}
            {checkSquare === sq && (
              <div className="absolute inset-0" style={{ background: "radial-gradient(circle, rgba(229,83,75,.95) 0%, rgba(229,83,75,.5) 40%, transparent 72%)" }} />
            )}
            {hover === sq && drag && <div className="absolute inset-0" style={{ boxShadow: "inset 0 0 0 4px rgba(255,255,255,.55)" }} />}
            {showCoordinates && x === 0 && (
              <span className="pointer-events-none absolute left-[4%] top-[3%] text-[clamp(8px,1.6vw,12px)] font-semibold" style={{ color: light ? "var(--sq-dark)" : "var(--sq-light)" }}>
                {sq[1]}
              </span>
            )}
            {showCoordinates && y === 7 && (
              <span className="pointer-events-none absolute bottom-[2%] right-[5%] text-[clamp(8px,1.6vw,12px)] font-semibold" style={{ color: light ? "var(--sq-dark)" : "var(--sq-light)" }}>
                {sq[0]}
              </span>
            )}
          </div>
        );
      })}

      {/* Jugadas legales */}
      {targets.map((m) => {
        const { x, y } = squareXY(m.to, orientation);
        const capture = !!m.captured;
        return (
          <div key={m.to + m.promotion} className="pointer-events-none absolute flex items-center justify-center" style={{ left: `${x * 12.5}%`, top: `${y * 12.5}%`, width: "12.5%", height: "12.5%" }}>
            {capture ? (
              <div className="h-full w-full rounded-full" style={{ boxShadow: "inset 0 0 0 5px rgba(20,20,20,.28)" }} />
            ) : (
              <div className="h-[30%] w-[30%] rounded-full" style={{ background: "rgba(20,20,20,.25)" }} />
            )}
          </div>
        );
      })}

      {/* Piezas */}
      {pieces.map((p) => {
        const { x, y } = squareXY(p.square, orientation);
        const dragging = drag?.square === p.square;
        const style: React.CSSProperties = dragging
          ? {
              transform: `translate(calc(${drag!.x}px - 50%), calc(${drag!.y}px - 50%)) scale(1.08)`,
              left: 0,
              top: 0,
              zIndex: 30,
              transition: "none",
              cursor: "grabbing",
            }
          : {
              transform: `translate(${x * 100}%, ${y * 100}%)`,
              left: 0,
              top: 0,
              transition: "transform 190ms cubic-bezier(.2,.8,.2,1)",
              zIndex: 10,
              cursor: legalFrom.has(p.square) ? "grab" : "default",
            };
        return (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={p.id}
            src={`/pieces/cburnett/${p.color}${p.type.toUpperCase()}.svg`}
            alt=""
            draggable={false}
            className="pointer-events-none absolute h-[12.5%] w-[12.5%] will-change-transform"
            style={{ ...style, filter: "drop-shadow(0 2px 1.5px rgba(0,0,0,.25))" }}
          />
        );
      })}

      {/* Flechas */}
      <svg className="pointer-events-none absolute inset-0 z-20" viewBox="0 0 800 800">
        <defs>
          {Object.entries(COLOR_VAR).map(([k, v]) => (
            <marker key={k} id={`ah-${k}`} markerWidth="4" markerHeight="4" refX="2.2" refY="2" orient="auto" markerUnits="strokeWidth">
              <path d="M0,0 L4,2 L0,4 z" fill={v} />
            </marker>
          ))}
        </defs>
        {arrows.map((a, i) => {
          const f = squareXY(a.from, orientation);
          const t = squareXY(a.to, orientation);
          const x1 = f.x * 100 + 50;
          const y1 = f.y * 100 + 50;
          const x2 = t.x * 100 + 50;
          const y2 = t.y * 100 + 50;
          const len = Math.hypot(x2 - x1, y2 - y1);
          const k = (len - 32) / len;
          const color = a.color ?? "accent";
          return (
            <line
              key={i}
              x1={x1}
              y1={y1}
              x2={x1 + (x2 - x1) * k}
              y2={y1 + (y2 - y1) * k}
              stroke={COLOR_VAR[color]}
              strokeWidth={15}
              strokeLinecap="round"
              opacity={0.82}
              markerEnd={`url(#ah-${color})`}
            />
          );
        })}
      </svg>

      {/* Promoción */}
      {promo && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/45 backdrop-blur-[2px]" onPointerDown={(e) => e.stopPropagation()}>
          <div className="card flex gap-2 p-3">
            {(["q", "r", "b", "n"] as const).map((t) => (
              <button
                key={t}
                className="h-16 w-16 rounded-lg bg-surface-2 p-1 transition hover:bg-accent-soft"
                onClick={() => {
                  const ok = onMove?.({ from: promo.from, to: promo.to, promotion: t });
                  setPromo(null);
                  setSelected(null);
                  void ok;
                }}
                aria-label={{ q: "Dama", r: "Torre", b: "Alfil", n: "Caballo" }[t]}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/pieces/cburnett/${turn}${t.toUpperCase()}.svg`} alt="" className="h-full w-full" />
              </button>
            ))}
            <button className="px-2 text-sm text-dim hover:text-text" onClick={() => setPromo(null)}>
              Cancelar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export const Board = memo(BoardImpl);

/** Convierte una jugada UCI en flecha. */
export function uciArrow(uci: string, color: Arrow["color"] = "accent"): Arrow {
  return { from: uci.slice(0, 2), to: uci.slice(2, 4), color };
}

export type { Square };
