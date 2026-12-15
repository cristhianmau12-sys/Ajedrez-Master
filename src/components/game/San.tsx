"use client";
/** Muestra una jugada SAN con figuras (independiente del idioma) y texto con jugadas [[SAN]]. */
const FIG: Record<string, string> = { K: "♚", Q: "♛", R: "♜", B: "♝", N: "♞" };

export function San({ san, className }: { san: string; className?: string }) {
  const m = /^([KQRBN])(.*)$/.exec(san);
  return (
    <span className={`whitespace-nowrap font-medium ${className ?? ""}`}>
      {m ? (
        <>
          <span className="mr-[1px] text-[1.05em] leading-none">{FIG[m[1]]}</span>
          {m[2]}
        </>
      ) : (
        san
      )}
    </span>
  );
}

export function CoachText({ text }: { text: string }) {
  const parts = text.split(/(\[\[[^\]]+\]\])/g);
  return (
    <p className="text-[14px] leading-relaxed text-text/90">
      {parts.map((p, i) => {
        const m = /^\[\[(.+)\]\]$/.exec(p);
        if (m)
          return (
            <span key={i} className="mx-[1px] rounded-md bg-accent-soft px-1.5 py-[1px] text-accent">
              <San san={m[1]} />
            </span>
          );
        return <span key={i}>{p}</span>;
      })}
    </p>
  );
}
