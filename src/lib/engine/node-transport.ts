/** Transporte UCI para Node (pruebas y scripts): ejecuta Stockfish WASM en un proceso hijo. */
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import type { UciTransport } from "./engine";

export function nodeTransport(): UciTransport {
  const require = createRequire(import.meta.url);
  const enginePath: string = require("stockfish").findEngine("lite-single");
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
