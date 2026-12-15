// Genera src/data/openings.json a partir de los TSV CC0 de lichess-org/chess-openings (carpeta data-src/).
// Clave: posición EPD (sin contadores de jugadas) -> { eco, name }.
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { Chess } from "chess.js";

const map = {};
for (const file of readdirSync("data-src").filter((f) => f.endsWith(".tsv")).sort()) {
  const lines = readFileSync(`data-src/${file}`, "utf8").split("\n").slice(1);
  for (const line of lines) {
    if (!line.trim()) continue;
    const [eco, name, pgn] = line.split("\t");
    const chess = new Chess();
    chess.loadPgn(pgn);
    const epd = chess.fen().split(" ").slice(0, 4).join(" ");
    map[epd] = [eco, name];
  }
}
writeFileSync("src/data/openings.json", JSON.stringify(map));
console.log(`Aperturas: ${Object.keys(map).length}`);
