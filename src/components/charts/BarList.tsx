"use client";
/** Barras horizontales de una serie (magnitud). Etiqueta y valor en tinta de texto. */
export function BarList({ items, max, format = (v) => String(v) }: { items: { label: string; value: number; hint?: string }[]; max?: number; format?: (v: number) => string }) {
  const m = max ?? Math.max(1, ...items.map((i) => i.value));
  return (
    <ul className="space-y-3">
      {items.map((it) => (
        <li key={it.label} title={it.hint}>
          <div className="mb-1 flex items-baseline justify-between gap-3 text-[13px]">
            <span className="truncate">{it.label}</span>
            <span className="tabular text-dim">{format(it.value)}</span>
          </div>
          <div className="h-2 rounded-full bg-surface-2">
            <div className="h-full rounded-full bg-accent" style={{ width: `${(it.value / m) * 100}%` }} />
          </div>
          {it.hint && <div className="mt-1 text-xs text-faint">{it.hint}</div>}
        </li>
      ))}
    </ul>
  );
}
