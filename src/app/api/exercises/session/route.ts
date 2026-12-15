import { authed, json } from "@/lib/server/http";
import { getExercises, listExercises, profileData } from "@/lib/server/repo";
import { planSession, targetDepth } from "@/lib/training/adaptive";
import { getDb } from "@/lib/server/db";

/** Genera una sesión de entrenamiento adaptativa a partir de tus debilidades y repasos pendientes. */
export const GET = authed(async (req: Request) => {
  const url = new URL(req.url);
  const size = Math.max(3, Math.min(30, Number(url.searchParams.get("size") ?? 10)));
  const category = url.searchParams.get("category");
  const ref = url.searchParams.get("ref");
  if (ref) {
    const ex = listExercises().filter((e) => e.source_ref === ref);
    return json({ plan: { exerciseIds: ex.map((e) => e.id), goals: [], reason: "Posición de tu partida.", targetDepth: 2 }, exercises: ex, recentRate: null });
  }
  const p = profileData();
  const recent = getDb().prepare("SELECT success FROM attempts WHERE exercise_id IS NOT NULL ORDER BY at DESC LIMIT 20").all() as { success: number }[];
  const rate = recent.length >= 5 ? recent.reduce((a, r) => a + r.success, 0) / recent.length : null;
  const depth = targetDepth(rate, 2);
  let all = listExercises();
  if (category) all = all.filter((e) => e.category === category);
  const plan = planSession(
    all.map((e) => ({
      id: e.id,
      category: e.category,
      difficulty: e.difficulty,
      srsDue: e.srs_due,
      attempts: e.attempts,
      successes: e.successes,
      solutionLength: e.solution.line.length,
    })),
    p.profile.weaknesses,
    { size, depth },
  );
  return json({ plan, exercises: getExercises(plan.exerciseIds), recentRate: rate });
});
