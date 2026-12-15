import { authed, body, error, json } from "@/lib/server/http";
import { listBackups, DB_PATH } from "@/lib/server/db";
import { setPassword, validateNewPassword, verifyPassword } from "@/lib/server/auth";
import { aiStatus } from "@/lib/server/ai";

export const GET = authed(async () => json({ backups: listBackups(), dbPath: DB_PATH, ai: aiStatus() }));

/** Cambio de contraseña (requiere la actual). */
export const POST = authed(async (req: Request) => {
  const b = await body<{ current: string; next: string }>(req);
  if (!verifyPassword(b.current)) return error("La contraseña actual no es correcta", 401);
  const p = validateNewPassword(b.next);
  if (p) return error(p);
  setPassword(b.next);
  return json({ ok: true, relogin: true });
});
