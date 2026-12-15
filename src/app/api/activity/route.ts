import { authed, body, json } from "@/lib/server/http";
import { addActivity } from "@/lib/server/repo";

export const POST = authed(async (req: Request) => {
  const { seconds } = await body<{ seconds: number }>(req);
  addActivity(Math.min(300, Math.max(0, Number(seconds) || 0)));
  return json({ ok: true });
});
