import type { MistakeCategory } from "../../analysis/game-analysis";

export type ChoiceCheck = {
  kind: "choice";
  question: string;
  fen?: string;
  options: string[];
  answer: number;
  explain: string;
};

export type MoveCheck = {
  kind: "move";
  question: string;
  fen: string;
  /** Jugadas aceptadas en UCI. Verificadas en tests/curriculum.test.ts con chess.js y Stockfish. */
  accept: string[];
  explain: string;
  /** Si es true, la prueba exige además que Stockfish la considere la mejor (o casi). */
  engineVerified?: boolean;
};

export type Check = ChoiceCheck | MoveCheck;

export type Section = { heading: string; body: string; fen?: string; arrows?: [string, string][] };

export type Lesson = {
  id: string;
  level: number;
  title: string;
  summary: string;
  category: MistakeCategory | "rules";
  sections: Section[];
  checks: Check[];
};

export type Level = { level: number; title: string; description: string };

export const MASTERY_THRESHOLD = 0.8;
