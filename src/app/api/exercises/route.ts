import { authed, json } from "@/lib/server/http";
import { listExercises } from "@/lib/server/repo";

export const GET = authed(async () => {
  const ex = listExercises();
  const now = Date.now();
  return json({
    total: ex.length,
    due: ex.filter((e) => e.attempts > 0 && e.srs_due <= now).length,
    fresh: ex.filter((e) => e.attempts === 0).length,
    bySource: ex.reduce<Record<string, number>>((a, e) => ((a[e.source] = (a[e.source] ?? 0) + 1), a), {}),
    recent: ex.slice(0, 50).map((e) => ({ id: e.id, source: e.source, category: e.category, attempts: e.attempts, successes: e.successes, srs_due: e.srs_due, themes: e.themes })),
  });
});
