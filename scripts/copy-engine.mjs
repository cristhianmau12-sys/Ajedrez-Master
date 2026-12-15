// Copia el motor Stockfish (lite, un hilo) a public/engine para que el navegador lo cargue en un Web Worker.
import { copyFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const pkgDir = dirname(require.resolve("stockfish/package.json"));
const out = join(process.cwd(), "public", "engine");
mkdirSync(out, { recursive: true });
for (const f of ["stockfish-19-lite-single.js", "stockfish-19-lite-single.wasm"]) {
  const src = join(pkgDir, "bin", f);
  if (!existsSync(src)) throw new Error(`No se encontró ${src}`);
  copyFileSync(src, join(out, f));
}
console.log("Stockfish copiado a public/engine");
