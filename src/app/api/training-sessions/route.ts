import { authed, body, json } from "@/lib/server/http";
import { recentTrainingSessions, saveTrainingSession } from "@/lib/server/repo";

export const GET = authed(async () => json({ sessions: recentTrainingSessions(20) }));

export const POST = authed(async (req: Request) => {
  const b = await body<{ plan: unknown; results: unknown; startedAt: number }>(req);
  return json({ id: saveTrainingSession(b.plan, b.results, Number(b.startedAt) || Date.now()) });
});
