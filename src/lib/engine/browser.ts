"use client";
/**
 * Motores Stockfish en el navegador, cada uno en su propio Web Worker para no bloquear la interfaz.
 * Se usan dos instancias: "opponent" (rival) y "analysis" (análisis y entrenador).
 */
import { UciEngine, type UciTransport } from "./engine";

const ENGINE_URL = "/engine/stockfish-19-lite-single.js";

function workerTransport(): UciTransport {
  const w = new Worker(ENGINE_URL);
  const listeners: ((l: string) => void)[] = [];
  w.onmessage = (e: MessageEvent) => {
    const data = typeof e.data === "string" ? e.data : String(e.data);
    for (const line of data.split("\n")) {
      const l = line.trim();
      if (l) for (const cb of listeners) cb(l);
    }
  };
  w.onerror = (e) => console.error("Error del motor", e);
  return {
    send: (c) => w.postMessage(c),
    onLine: (cb) => listeners.push(cb),
    terminate: () => w.terminate(),
  };
}

const engines = new Map<string, UciEngine>();

export function getEngine(name: "opponent" | "analysis" | "report"): UciEngine {
  let e = engines.get(name);
  if (!e) {
    e = new UciEngine(workerTransport());
    engines.set(name, e);
  }
  return e;
}

export function resetEngine(name: "opponent" | "analysis" | "report") {
  engines.get(name)?.terminate();
  engines.delete(name);
}
