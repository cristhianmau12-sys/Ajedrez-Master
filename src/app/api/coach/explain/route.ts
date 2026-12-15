import { authed, body, json } from "@/lib/server/http";
import { coachExplain, type CoachRequest } from "@/lib/server/ai";

export const POST = authed(async (req: Request) => {
  const b = await body<CoachRequest>(req);
  const level = Math.max(1, Math.min(7, Number(b.level) || 1));
  const me = b.me === "b" ? "b" : "w";
  return json(await coachExplain({ fen: String(b.fen), playedUci: b.playedUci, question: b.question, me, level }));
});
