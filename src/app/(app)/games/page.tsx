"use client";
import Link from "next/link";
import { useState } from "react";
import { Button, Card, Empty, PageHeader, Pill, Spinner, formatDuration } from "@/components/ui";
import { useApi } from "@/lib/client/useApi";
import { api } from "@/lib/client/api";
import type { GameRow } from "@/lib/server/repo";

function outcome(g: GameRow) {
  if (g.result === "*") return { label: "Sin terminar", tone: "neutral" as const };
  if (g.result === "1/2-1/2") return { label: "Tablas", tone: "neutral" as const };
  return (g.result === "1-0") === (g.player_color === "w") ? { label: "Victoria", tone: "good" as const } : { label: "Derrota", tone: "bad" as const };
}

export default function GamesPage() {
  const { data, loading, reload } = useApi<{ games: GameRow[] }>("/api/games");
  const [showImport, setShowImport] = useState(false);
  const [pgn, setPgn] = useState("");
  const [name, setName] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const doImport = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const r = await api<{ imported: number; duplicates: number; errors: string[] }>("/api/games/import", { method: "POST", json: { pgn, playerName: name || undefined } });
      setMsg(`Importadas ${r.imported} partida(s).${r.duplicates ? ` ${r.duplicates} ya estaban importadas.` : ""}${r.errors.length ? ` Errores: ${r.errors.join("; ")}` : ""}`);
      setPgn("");
      reload();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Error");
    } finally {
      setBusy(false);
    }
  };

  const onFile = async (f: File | undefined) => {
    if (f) setPgn(await f.text());
  };

  return (
    <>
      <PageHeader
        title="Partidas"
        subtitle="Todas tus partidas, con su análisis. También puedes importar partidas jugadas en Lichess o Chess.com (PGN)."
        actions={<Button onClick={() => setShowImport((s) => !s)}>{showImport ? "Cerrar" : "Importar PGN"}</Button>}
      />
      {showImport && (
        <Card className="mb-6 animate-in" title="Importar partidas">
          <div className="space-y-3">
            <textarea value={pgn} onChange={(e) => setPgn(e.target.value)} rows={7} placeholder="Pega aquí el PGN (una o varias partidas)…" className="w-full rounded-xl border border-line bg-surface-2 p-3 font-mono text-[12px] outline-none focus:border-accent" />
            <div className="flex flex-wrap items-center gap-3">
              <input type="file" accept=".pgn,text/plain" onChange={(e) => onFile(e.target.files?.[0])} className="text-sm text-dim file:mr-3 file:rounded-lg file:border file:border-line file:bg-surface-2 file:px-3 file:py-1.5 file:text-text" />
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Tu usuario en el PGN (para saber tu color)" className="h-9 min-w-[240px] flex-1 rounded-lg border border-line bg-surface-2 px-3 text-sm outline-none focus:border-accent" />
              <Button variant="primary" disabled={!pgn.trim() || busy} onClick={doImport}>{busy ? <Spinner /> : "Importar"}</Button>
            </div>
            {msg && <p className="text-sm text-dim">{msg}</p>}
          </div>
        </Card>
      )}
      {loading && !data && <Spinner className="text-dim" />}
      {data && data.games.length === 0 && (
        <Empty title="Aún no hay partidas">Juega tu primera partida en <Link className="text-accent" href="/play">Jugar</Link> o importa un PGN.</Empty>
      )}
      {data && data.games.length > 0 && (
        <div className="card divide-y divide-line overflow-hidden">
          {data.games.map((g) => {
            const o = outcome(g);
            return (
              <Link key={g.id} href={`/games/${g.id}`} className="flex flex-wrap items-center gap-x-5 gap-y-1 px-5 py-3.5 transition hover:bg-surface-2">
                <span className="w-20"><Pill tone={o.tone}>{o.label}</Pill></span>
                <span className="min-w-[180px] flex-1 truncate text-sm">
                  <span className="font-medium">{g.opponent}</span>
                  <span className="text-dim"> · con {g.player_color === "w" ? "blancas" : "negras"}</span>
                  {g.opening_name && <span className="block truncate text-xs text-faint">{g.opening_eco} {g.opening_name}</span>}
                </span>
                <span className="text-xs text-dim">{g.mode === "learning" ? "Aprendizaje" : g.mode === "competitive" ? "Competitivo" : "Importada"}</span>
                <span className="tabular w-20 text-right text-sm">{g.accuracy !== null ? `${Math.round(g.accuracy)}%` : <span className="text-xs text-faint">sin analizar</span>}</span>
                <span className="tabular w-28 text-right text-xs text-faint">
                  {new Date(g.created_at).toLocaleDateString("es", { day: "numeric", month: "short", year: "numeric" })}
                  {g.duration_sec > 0 && <span className="block">{formatDuration(g.duration_sec)}</span>}
                </span>
              </Link>
            );
          })}
        </div>
      )}
    </>
  );
}
