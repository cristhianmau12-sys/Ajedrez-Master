"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { cx } from "../ui";

const I = {
  home: "M3 10.5 12 4l9 6.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z",
  play: "M8 5v14l11-7z",
  train: "M12 3v4M12 17v4M3 12h4M17 12h4M12 12m-4 0a4 4 0 1 0 8 0a4 4 0 1 0-8 0",
  academy: "M3 8l9-4 9 4-9 4-9-4zm4 2.5V15c0 1.5 2.5 3 5 3s5-1.5 5-3v-4.5",
  games: "M5 4h14v16H5zM9 8h6M9 12h6M9 16h4",
  profile: "M4 20V10M10 20V4M16 20v-7M22 20H2",
  settings: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-2.9-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.7 1.7 0 0 0 3 15H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.2-2.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.7 1.7 0 0 0 10 4.1V4a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 2.9 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0 1.2 2.9H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z",
};

const NAV = [
  { href: "/", label: "Inicio", icon: I.home },
  { href: "/play", label: "Jugar", icon: I.play },
  { href: "/train", label: "Entrenar", icon: I.train },
  { href: "/academy", label: "Academia", icon: I.academy },
  { href: "/games", label: "Partidas", icon: I.games },
  { href: "/profile", label: "Progreso", icon: I.profile },
  { href: "/settings", label: "Ajustes", icon: I.settings },
];

function Icon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px] shrink-0" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
      <path d={d} />
    </svg>
  );
}

export function ThemeToggle() {
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  useEffect(() => setTheme((document.documentElement.dataset.theme as "dark" | "light") ?? "dark"), []);
  const flip = () => {
    const t = theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = t;
    localStorage.setItem("cm-theme", t);
    setTheme(t);
  };
  return (
    <button onClick={flip} className="flex h-9 w-9 items-center justify-center rounded-lg text-dim transition hover:bg-surface-2 hover:text-text" aria-label="Cambiar tema" title={theme === "dark" ? "Tema claro" : "Tema oscuro"}>
      {theme === "dark" ? (
        <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth={1.7}><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>
      ) : (
        <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth={1.7}><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" /></svg>
      )}
    </button>
  );
}

/** Registra tiempo de uso activo (pestaña visible) cada minuto. */
function useActivityHeartbeat() {
  useEffect(() => {
    const id = setInterval(() => {
      if (document.visibilityState === "visible") fetch("/api/activity", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ seconds: 60 }) }).catch(() => {});
    }, 60_000);
    return () => clearInterval(id);
  }, []);
}

export function AppShell({ children }: { children: ReactNode }) {
  const path = usePathname();
  useActivityHeartbeat();
  const active = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));
  return (
    <div className="min-h-dvh lg:pl-[232px]">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[232px] flex-col border-r border-line bg-elev px-3 py-5 lg:flex">
        <Link href="/" className="mb-7 flex items-center gap-2.5 px-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent text-[17px] text-accent-ink">♞</span>
          <span className="leading-tight">
            <span className="font-display block text-[16px]">Chess Master</span>
            <span className="block text-[11px] tracking-[.14em] text-faint">ENTRENADOR PERSONAL</span>
          </span>
        </Link>
        <nav className="flex flex-1 flex-col gap-0.5">
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className={cx(
                "flex h-10 items-center gap-3 rounded-[10px] px-3 text-[14px] transition",
                active(n.href) ? "bg-accent-soft font-medium text-accent" : "text-dim hover:bg-surface-2 hover:text-text",
              )}
            >
              <Icon d={n.icon} />
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center justify-between px-1">
          <ThemeToggle />
          <span className="text-[11px] text-faint">Stockfish 19 · local</span>
        </div>
      </aside>

      {/* Barra inferior en móvil */}
      <nav className="fixed inset-x-0 bottom-0 z-40 flex border-t border-line bg-elev/95 backdrop-blur lg:hidden">
        {NAV.slice(0, 6).map((n) => (
          <Link key={n.href} href={n.href} className={cx("flex flex-1 flex-col items-center gap-0.5 py-2 text-[10px]", active(n.href) ? "text-accent" : "text-dim")}>
            <Icon d={n.icon} />
            {n.label}
          </Link>
        ))}
      </nav>
      <header className="flex items-center justify-between border-b border-line px-4 py-3 lg:hidden">
        <span className="font-display text-[17px]">Chess Master</span>
        <div className="flex items-center gap-1">
          <ThemeToggle />
          <Link href="/settings" className="flex h-9 w-9 items-center justify-center rounded-lg text-dim"><Icon d={I.settings} /></Link>
        </div>
      </header>
      <main className="mx-auto w-full max-w-[1320px] px-4 pb-24 pt-6 sm:px-6 lg:px-10 lg:pb-12 lg:pt-9">{children}</main>
    </div>
  );
}
