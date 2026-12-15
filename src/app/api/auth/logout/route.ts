import { cookies } from "next/headers";
import { SESSION_COOKIE, deleteSession } from "@/lib/server/auth";
import { json } from "@/lib/server/http";

export async function POST() {
  const jar = await cookies();
  const t = jar.get(SESSION_COOKIE)?.value;
  if (t) deleteSession(t);
  jar.delete(SESSION_COOKIE);
  return json({ ok: true });
}
