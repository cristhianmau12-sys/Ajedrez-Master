import { authed, body, json } from "@/lib/server/http";
import { importAll } from "@/lib/server/repo";
import { getDb, BACKUP_DIR } from "@/lib/server/db";
import { join } from "node:path";
import { mkdirSync } from "node:fs";

/** Restaura una copia JSON. Antes guarda una copia de seguridad del estado actual. */
export const POST = authed(async (req: Request) => {
  const data = await body<Record<string, unknown>>(req);
  mkdirSync(BACKUP_DIR, { recursive: true });
  const target = join(BACKUP_DIR, `antes-de-restaurar-${Date.now()}.db`);
  getDb().exec(`VACUUM INTO '${target.replace(/'/g, "''")}'`);
  importAll(data);
  return json({ ok: true, safetyBackup: target });
});
