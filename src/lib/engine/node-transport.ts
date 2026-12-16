/** Transporte UCI para Node (pruebas y scripts): ejecuta Stockfish WASM en un proceso hijo. */
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import type { UciTransport } from "./engine";

/**
 * Ruta del motor. Se busca desde la carpeta del proyecto (no con require/__dirname), porque el
 * empaquetado de Next.js en producción cambia esas rutas.
 */
function findEnginePath(): string {
  const file = "stockfish-19-lite-single.js";
  const candidates = [join(process.cwd(), "node_modules", "stockfish", "bin", file), join(process.cwd(), "public", "engine", file)];
  const found = candidates.find((p) => existsSync(p));
  if (!found) throw new Error(`No se encontró Stockfish (${file}). Ejecuta "npm install" en la carpeta del proyecto.`);
  return found;
}

export function nodeTransport(): UciTransport {
  const enginePath = findEnginePath();
  const child = spawn(process.execPath, [enginePath], { stdio: ["pipe", "pipe", "ignore"] });
  const listeners: ((l: string) => void)[] = [];
  let buf = "";
  child.stdout.setEncoding("utf8");
  child.stdout.on("data", (chunk: string) => {
    buf += chunk;
    let i: number;
    while ((i = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, i).trim();
      buf = buf.slice(i + 1);
      for (const l of listeners) l(line);
    }
  });
  return {
    send: (c) => child.stdin.write(c + "\n"),
    onLine: (cb) => listeners.push(cb),
    terminate: () => child.kill(),
  };
}
