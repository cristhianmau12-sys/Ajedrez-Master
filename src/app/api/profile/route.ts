import { authed, json } from "@/lib/server/http";
import { profileData } from "@/lib/server/repo";

export const GET = authed(async () => json(profileData()));
