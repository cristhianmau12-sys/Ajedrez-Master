"use client";
import { useEffect, useState } from "react";
import { Button, Spinner } from "@/components/ui";

export default function LoginPage() {
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch("/api/auth/status")
      .then((r) => r.json())
      .then((s) => {
        if (s.authenticated) location.href = "/";
        else setConfigured(s.configured);
      })
      .catch(() => setErr("No se pudo contactar con el servidor."));
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    if (!configured && pw !== pw2) return setErr("Las contraseñas no coinciden.");
    setBusy(true);
    const r = await fetch(configured ? "/api/auth/login" : "/api/auth/setup", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ password: pw }),
    });
    setBusy(false);
    if (r.ok) location.href = "/";
    else setErr((await r.json()).error ?? "Error");
  };

  return (
    <div className="flex min-h-dvh items-center justify-center px-4">
      <div className="pointer-events-none fixed inset-0 opacity-[.06]" style={{ backgroundImage: "repeating-conic-gradient(var(--text) 0 25%, transparent 0 50%)", backgroundSize: "88px 88px" }} />
      <form onSubmit={submit} className="card relative w-full max-w-[380px] p-7 animate-in">
        <div className="mb-6 flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent text-2xl text-accent-ink">♞</span>
          <div>
            <h1 className="font-display text-[22px] leading-tight">Chess Master AI</h1>
            <p className="text-[13px] text-dim">Tu entrenador personal de ajedrez</p>
          </div>
        </div>
        {configured === null && !err && <Spinner className="text-dim" />}
        {configured === false && (
          <p className="mb-4 text-sm text-dim">Primera vez: crea la contraseña que protegerá tus partidas y tu progreso. Esta aplicación es solo para ti.</p>
        )}
        {configured !== null && (
          <div className="space-y-3">
            <input
              type="password"
              autoFocus
              autoComplete={configured ? "current-password" : "new-password"}
              value={pw}
              onChange={(e) => setPw(e.target.value)}
              placeholder={configured ? "Contraseña" : "Nueva contraseña (mín. 10 caracteres)"}
              className="h-11 w-full rounded-[10px] border border-line bg-surface-2 px-3.5 text-[15px] outline-none transition focus:border-accent"
            />
            {!configured && (
              <input
                type="password"
                autoComplete="new-password"
                value={pw2}
                onChange={(e) => setPw2(e.target.value)}
                placeholder="Repite la contraseña"
                className="h-11 w-full rounded-[10px] border border-line bg-surface-2 px-3.5 text-[15px] outline-none transition focus:border-accent"
              />
            )}
            {err && <p className="text-sm text-bad">{err}</p>}
            <Button variant="primary" className="w-full" disabled={busy || !pw}>
              {busy ? <Spinner /> : configured ? "Entrar" : "Crear contraseña y entrar"}
            </Button>
          </div>
        )}
      </form>
    </div>
  );
}
