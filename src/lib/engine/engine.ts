/**
 * Cliente UCI genérico con cola de trabajos. Funciona sobre un Web Worker en el navegador
 * o sobre el módulo de Node de `stockfish` (pruebas y scripts).
 */
import { type AnalysisResult, type EngineLine, parseInfo } from "./uci";

export interface UciTransport {
  send(cmd: string): void;
  onLine(cb: (line: string) => void): void;
  terminate(): void;
}

export type AnalyseOptions = {
  depth?: number;
  movetime?: number;
  multipv?: number;
  /** Movimientos a los que limitar la búsqueda (UCI). */
  searchmoves?: string[];
  onUpdate?: (lines: EngineLine[], depth: number) => void;
};

export type PlayOptions = {
  /** Elo objetivo (Stockfish admite 1320-3190 con UCI_LimitStrength). */
  elo?: number;
  /** Nivel de habilidad 0-20 para fuerzas por debajo de 1320. */
  skill?: number;
  movetime?: number;
  depth?: number;
};

type Job = {
  run: () => void;
  onLine: (line: string) => void;
};

export class UciEngine {
  private queue: Job[] = [];
  private current: Job | null = null;
  private ready: Promise<void>;
  private readyResolve!: () => void;
  private dead = false;

  constructor(private transport: UciTransport) {
    this.ready = new Promise((res) => (this.readyResolve = res));
    transport.onLine((line) => this.handle(line));
    transport.send("uci");
  }

  private handle(line: string) {
    if (line === "uciok") {
      this.transport.send("setoption name Hash value 32");
      this.transport.send("isready");
      return;
    }
    if (line === "readyok" && !this.current) {
      this.readyResolve();
      return;
    }
    this.current?.onLine(line);
  }

  private next() {
    if (this.current || this.dead) return;
    const job = this.queue.shift();
    if (!job) return;
    this.current = job;
    job.run();
  }

  private enqueue(job: Job) {
    this.queue.push(job);
    void this.ready.then(() => this.next());
  }

  private finish() {
    this.current = null;
    this.next();
  }

  /** Detiene la búsqueda en curso (el trabajo devuelve el mejor resultado parcial). */
  stop() {
    if (this.current) this.transport.send("stop");
  }

  /** Cancela todos los trabajos pendientes y detiene el actual. */
  cancelAll() {
    this.queue = [];
    this.stop();
  }

  analyse(fen: string, opts: AnalyseOptions = {}): Promise<AnalysisResult> {
    return new Promise((resolve) => {
      const multipv = opts.multipv ?? 1;
      const lines = new Map<number, EngineLine>();
      let depth = 0;
      this.enqueue({
        run: () => {
          const t = this.transport;
          t.send("setoption name UCI_LimitStrength value false");
          t.send("setoption name Skill Level value 20");
          t.send(`setoption name MultiPV value ${multipv}`);
          t.send(`position fen ${fen}`);
          const sm = opts.searchmoves?.length ? ` searchmoves ${opts.searchmoves.join(" ")}` : "";
          if (opts.movetime) t.send(`go movetime ${opts.movetime}${sm}`);
          else t.send(`go depth ${opts.depth ?? 14}${sm}`);
        },
        onLine: (line) => {
          const info = parseInfo(line);
          if (info) {
            // Al empezar una profundidad nueva, descartamos líneas de profundidades menores.
            if (info.depth > depth && info.multipv === 1) depth = info.depth;
            lines.set(info.multipv, info);
            opts.onUpdate?.(sortedLines(lines), depth);
            return;
          }
          if (line.startsWith("bestmove")) {
            const bm = line.split(/\s+/)[1];
            this.finish();
            resolve({
              fen,
              depth,
              lines: sortedLines(lines),
              bestmove: bm && bm !== "(none)" ? bm : null,
            });
          }
        },
      });
    });
  }

  /** Jugada del rival con fuerza limitada. */
  play(fen: string, opts: PlayOptions = {}): Promise<string | null> {
    return new Promise((resolve) => {
      this.enqueue({
        run: () => {
          const t = this.transport;
          t.send("setoption name MultiPV value 1");
          if (opts.elo) {
            t.send("setoption name Skill Level value 20");
            t.send("setoption name UCI_LimitStrength value true");
            t.send(`setoption name UCI_Elo value ${Math.max(1320, Math.min(3190, opts.elo))}`);
          } else {
            t.send("setoption name UCI_LimitStrength value false");
            t.send(`setoption name Skill Level value ${Math.max(0, Math.min(20, opts.skill ?? 20))}`);
          }
          t.send(`position fen ${fen}`);
          if (opts.depth) t.send(`go depth ${opts.depth}`);
          else t.send(`go movetime ${opts.movetime ?? 600}`);
        },
        onLine: (line) => {
          if (line.startsWith("bestmove")) {
            const bm = line.split(/\s+/)[1];
            this.finish();
            resolve(bm && bm !== "(none)" ? bm : null);
          }
        },
      });
    });
  }

  terminate() {
    this.dead = true;
    this.queue = [];
    this.transport.terminate();
  }
}

function sortedLines(m: Map<number, EngineLine>): EngineLine[] {
  return [...m.values()].sort((a, b) => a.multipv - b.multipv);
}
