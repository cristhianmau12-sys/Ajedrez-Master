import "server-only";
import { UciEngine } from "../engine/engine";
import { nodeTransport } from "../engine/node-transport";

/** Stockfish en el servidor: verifica de forma independiente lo que la IA va a explicar. */
let engine: UciEngine | null = null;
export function serverEngine(): UciEngine {
  if (!engine) engine = new UciEngine(nodeTransport());
  return engine;
}
