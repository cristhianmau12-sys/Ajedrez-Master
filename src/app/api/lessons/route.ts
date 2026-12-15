import { authed, json } from "@/lib/server/http";
import { lessonStates } from "@/lib/server/repo";

export const GET = authed(async () => json({ states: lessonStates() }));
