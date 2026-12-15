/**
 * Validador de explicaciones generadas por IA. La IA debe escribir las jugadas entre [[ ]]
 * (p. ej. [[Nf3]]) y solo puede usar jugadas presentes en los datos verificados por el motor.
 * También se rechazan evaluaciones numéricas que no estén en los datos.
 */
const MOVE_RE = /\b(?:O-O(?:-O)?|[KQRBN][a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?[+#]?|[a-h]x[a-h][1-8](?:=[QRBN])?[+#]?|[a-h][18]=[QRBN][+#]?)(?![\w])/g;
const BRACKET_RE = /\[\[([^\]]{1,12})\]\]/g;
const EVAL_RE = /(?<![\w.])[+-]\d{1,2}[.,]\d{1,2}(?![\w])/g;

export type ValidationResult = { ok: true } | { ok: false; problems: string[] };

const norm = (s: string) => s.replace(/[+#!?]+$/g, "");

export function validateCoachText(text: string, allowedSans: Iterable<string>, allowedEvals: Iterable<string>): ValidationResult {
  const allowed = new Set([...allowedSans].map(norm));
  const evals = new Set([...allowedEvals].map((e) => e.replace(",", ".")));
  const problems: string[] = [];
  for (const m of text.matchAll(BRACKET_RE)) {
    if (!allowed.has(norm(m[1].trim()))) problems.push(`jugada no verificada: ${m[1]}`);
  }
  const withoutBrackets = text.replace(BRACKET_RE, " ");
  for (const m of withoutBrackets.matchAll(MOVE_RE)) {
    if (!allowed.has(norm(m[0]))) problems.push(`jugada no verificada: ${m[0]}`);
    else problems.push(`jugada sin marcar: ${m[0]}`);
  }
  for (const m of text.matchAll(EVAL_RE)) {
    if (!evals.has(m[0].replace(",", "."))) problems.push(`evaluación no respaldada: ${m[0]}`);
  }
  return problems.length ? { ok: false, problems } : { ok: true };
}
