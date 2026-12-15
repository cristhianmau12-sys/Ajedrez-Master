/** Transporte UCI para Node (pruebas y scripts) usando el paquete `stockfish`. */
import { createRequire } from "node:module";
import type { UciTransport } from "./engine";

export function nodeTransport(): UciTransport {
  const require = createRequire(import.meta.url);
  const listeners: ((l: string) => void)[] = [];
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const sf = require("stockfish")("lite-single", (line: string) => {
    for (const l of listeners) l(line);
  });
  return {
    send: (c) => sf.processCommand(c),
    onLine: (cb) => listeners.push(cb),
    terminate: () => sf.terminate(),
  };
}
