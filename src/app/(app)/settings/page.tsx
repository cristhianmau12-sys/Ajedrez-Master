"use client";
import { useEffect, useState } from "react";
import { Button, Card, PageHeader, Pill, Segmented, Spinner } from "@/components/ui";
import { api } from "@/lib/client/api";
import { useApi } from "@/lib/client/useApi";
import type { WeeklyGoals } from "@/lib/server/repo";

type Settings = { backups: string[]; dbPath: string; ai: { configured: boolean; model: string | null }; goals: WeeklyGoals };
type BoardTheme = "walnut" | "slate" | "green" | "graphite";
const input = "h-10 rounded-lg border border-line bg-surface-2 px-3 text-sm outline-none focus:border-accent";

export default function SettingsPage() {
  const { data, reload } = useApi<Settings>("/api/settings");
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [board, setBoard] = useState<BoardTheme>("walnut");
  useEffect(() => {
    setTheme((document.documentElement.dataset.theme as "dark" | "light") ?? "dark");
    setBoard((document.documentElement.dataset.board as BoardTheme) ?? "walnut");
  }, []);
  const applyTheme = (t: "dark" | "light") => {
    setTheme(t);
    document.documentElement.dataset.theme = t;
    localStorage.setItem("cm-theme", t);
  };
  const applyBoard = (b: BoardTheme) => {
    setBoard(b);
    document.documentElement.dataset.board = b;
    localStorage.setItem("cm-board", b);
  };

  return (
    <>
      <PageHeader title="Ajustes" subtitle="Apariencia, objetivos, entrenador IA, copias de seguridad y seguridad de tu cuenta privada." />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Apariencia">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm">Tema</span>
              <Segmented value={theme} onChange={applyTheme} options={[{ value: "dark", label: "Oscuro" }, { value: "light", label: "Claro" }]} />
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm">Tablero</span>
              <Segmented
                value={board}
                onChange={applyBoard}
                options={[
                  { value: "walnut", label: "Nogal" },
                  { value: "slate", label: "Pizarra" },
                  { value: "green", label: "Verde" },
                  { value: "graphite", label: "Grafito" },
                ]}
              />
            </div>
          </div>
        </Card>

        {data ? <GoalsCard goals={data.goals} onSaved={reload} /> : <Card title="Objetivos semanales"><Spinner /></Card>}

        <Card title="Entrenador IA">
          {!data ? (
            <Spinner />
          ) : (
            <div className="space-y-3 text-sm">
              <div className="flex items-center gap-2">
                {data.ai.configured ? <Pill tone="good">Activo</Pill> : <Pill>Sin configurar</Pill>}
                {data.ai.model && <span className="font-mono text-xs text-dim">{data.ai.model}</span>}
              </div>
              <p className="text-dim">
                Stockfish hace todo el análisis. La IA solo redacta explicaciones a partir de los datos del motor y se rechaza cualquier jugada o evaluación que el motor
                no respalde. Sin IA, las explicaciones se generan igualmente a partir del análisis.
              </p>
              {!data.ai.configured && (
                <p className="text-dim">
                  Para activarla, define <span className="font-mono text-text">ANTHROPIC_API_KEY</span> en el archivo <span className="font-mono text-text">.env.local</span> y
                  reinicia la aplicación. Opcional: <span className="font-mono text-text">CHESS_AI_MODEL</span>.
                </p>
              )}
            </div>
          )}
        </Card>

        <Card title="Exportar">
          <div className="space-y-3 text-sm">
            <p className="text-dim">Tus datos son tuyos. Descarga tus partidas o una copia completa (partidas, análisis, ejercicios, progreso).</p>
            <div className="flex flex-wrap gap-2">
              <a href="/api/export?type=pgn" className="inline-flex h-10 items-center rounded-lg border border-line bg-surface-2 px-4 hover:border-accent">Partidas (PGN)</a>
              <a href="/api/export?type=json" className="inline-flex h-10 items-center rounded-lg border border-line bg-surface-2 px-4 hover:border-accent">Copia completa (JSON)</a>
            </div>
          </div>
        </Card>

        <RestoreCard backups={data?.backups ?? null} dbPath={data?.dbPath ?? null} onDone={reload} />
        <PasswordCard />
      </div>
    </>
  );
}

function GoalsCard({ goals, onSaved }: { goals: WeeklyGoals; onSaved: () => void }) {
  const [g, setG] = useState(goals);
  const [msg, setMsg] = useState<string | null>(null);
  const save = async () => {
    try {
      await api("/api/settings", { method: "PATCH", json: { goals: g } });
      setMsg("Guardado.");
      onSaved();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Error");
    }
  };
  const field = (k: keyof WeeklyGoals, label: string) => (
    <label className="flex items-center justify-between gap-3 text-sm">
      <span>{label}</span>
      <input type="number" min={0} className={`${input} w-28`} value={g[k]} onChange={(e) => setG({ ...g, [k]: Number(e.target.value) })} />
    </label>
  );
  return (
    <Card title="Objetivos semanales">
      <div className="space-y-3">
        {field("games", "Partidas")}
        {field("exercises", "Ejercicios")}
        {field("minutes", "Minutos de estudio")}
        <div className="flex items-center gap-3">
          <Button variant="primary" onClick={save}>Guardar</Button>
          {msg && <span className="text-sm text-dim">{msg}</span>}
        </div>
      </div>
    </Card>
  );
}

function RestoreCard({ backups, dbPath, onDone }: { backups: string[] | null; dbPath: string | null; onDone: () => void }) {
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [confirm, setConfirm] = useState(false);
  const restore = async () => {
    if (!file) return;
    setBusy(true);
    setMsg(null);
    try {
      const json = JSON.parse(await file.text());
      await api("/api/restore", { method: "POST", json });
      setMsg("Copia restaurada. Se guardó antes una copia de seguridad del estado anterior.");
      setConfirm(false);
      onDone();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "No se pudo restaurar");
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card title="Copias de seguridad y recuperación">
      <div className="space-y-3 text-sm">
        <p className="text-dim">
          Se hace una copia automática de la base de datos cada día (se guardan las 14 últimas).
          {dbPath && <> Base de datos: <span className="break-all font-mono text-xs text-text">{dbPath}</span></>}
        </p>
        {backups && backups.length > 0 && (
          <ul className="max-h-32 overflow-auto rounded-lg border border-line p-2 font-mono text-xs text-dim">
            {backups.map((b) => <li key={b}>{b}</li>)}
          </ul>
        )}
        <div className="border-t border-line pt-3">
          <div className="mb-2 font-medium">Restaurar desde una copia JSON</div>
          <input type="file" accept=".json,application/json" onChange={(e) => { setFile(e.target.files?.[0] ?? null); setConfirm(false); }} className="text-sm text-dim file:mr-3 file:rounded-lg file:border file:border-line file:bg-surface-2 file:px-3 file:py-1.5 file:text-text" />
          {file && !confirm && <Button className="mt-2" onClick={() => setConfirm(true)}>Restaurar…</Button>}
          {file && confirm && (
            <div className="mt-2 rounded-lg border border-warn/50 p-3">
              <p className="mb-2">Esto reemplaza todos tus datos actuales por los de la copia. Antes se guardará una copia de seguridad.</p>
              <div className="flex gap-2">
                <Button variant="primary" disabled={busy} onClick={restore}>{busy ? <Spinner /> : "Sí, restaurar"}</Button>
                <Button onClick={() => setConfirm(false)}>Cancelar</Button>
              </div>
            </div>
          )}
          {msg && <p className="mt-2 text-dim">{msg}</p>}
        </div>
      </div>
    </Card>
  );
}

function PasswordCard() {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const change = async () => {
    try {
      await api("/api/settings", { method: "POST", json: { current, next } });
      location.href = "/login";
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Error");
    }
  };
  const logout = async () => {
    await api("/api/auth/logout", { method: "POST" }).catch(() => {});
    location.href = "/login";
  };
  return (
    <Card title="Seguridad">
      <div className="space-y-3 text-sm">
        <input type="password" autoComplete="current-password" placeholder="Contraseña actual" className={`${input} w-full`} value={current} onChange={(e) => setCurrent(e.target.value)} />
        <input type="password" autoComplete="new-password" placeholder="Nueva contraseña" className={`${input} w-full`} value={next} onChange={(e) => setNext(e.target.value)} />
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="primary" disabled={!current || !next} onClick={change}>Cambiar contraseña</Button>
          <Button onClick={logout}>Cerrar sesión</Button>
        </div>
        {msg && <p className="text-bad">{msg}</p>}
        <p className="text-xs text-dim">Al cambiar la contraseña se cierran todas las sesiones abiertas.</p>
      </div>
    </Card>
  );
}
