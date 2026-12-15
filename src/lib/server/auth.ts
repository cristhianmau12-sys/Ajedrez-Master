import "server-only";
import { randomBytes, scryptSync, timingSafeEqual, createHash } from "node:crypto";
import { cookies } from "next/headers";
import { getDb, getSetting, setSetting } from "./db";

/** Acceso privado de un único usuario: contraseña con scrypt y sesiones opacas guardadas (hash) en SQLite. */
export const SESSION_COOKIE = "cm_session";
const SESSION_DAYS = 30;

type PasswordRecord = { salt: string; hash: string; N: number };

export function hasPassword(): boolean {
  return getSetting<PasswordRecord>("auth.password") !== null;
}

function hashPassword(password: string, salt: string, N = 16384): string {
  return scryptSync(password, salt, 64, { N, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }).toString("hex");
}

export function validateNewPassword(pw: unknown): string | null {
  if (typeof pw !== "string") return "Contraseña no válida.";
  if (pw.length < 10) return "La contraseña debe tener al menos 10 caracteres.";
  if (pw.length > 200) return "La contraseña es demasiado larga.";
  return null;
}

export function setPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  setSetting("auth.password", { salt, hash: hashPassword(password, salt), N: 16384 } satisfies PasswordRecord);
  // Cambiar la contraseña invalida todas las sesiones.
  getDb().prepare("DELETE FROM sessions").run();
}

export function verifyPassword(password: string): boolean {
  const rec = getSetting<PasswordRecord>("auth.password");
  if (!rec || typeof password !== "string") return false;
  const a = Buffer.from(hashPassword(password, rec.salt, rec.N), "hex");
  const b = Buffer.from(rec.hash, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

const sha = (s: string) => createHash("sha256").update(s).digest("hex");

export function createSession(): { token: string; expires: Date } {
  const token = randomBytes(32).toString("base64url");
  const now = Date.now();
  const expires = now + SESSION_DAYS * 86400_000;
  const d = getDb();
  d.prepare("DELETE FROM sessions WHERE expires_at < ?").run(now);
  d.prepare("INSERT INTO sessions(token_hash, created_at, expires_at) VALUES(?,?,?)").run(sha(token), now, expires);
  return { token, expires: new Date(expires) };
}

export function deleteSession(token: string) {
  getDb().prepare("DELETE FROM sessions WHERE token_hash = ?").run(sha(token));
}

export function isValidSession(token: string | undefined): boolean {
  if (!token) return false;
  const row = getDb().prepare("SELECT expires_at FROM sessions WHERE token_hash = ?").get(sha(token)) as
    | { expires_at: number }
    | undefined;
  return !!row && row.expires_at > Date.now();
}

/** Comprueba la sesión de la petición actual (para route handlers y componentes de servidor). */
export async function isAuthenticated(): Promise<boolean> {
  const jar = await cookies();
  return isValidSession(jar.get(SESSION_COOKIE)?.value);
}

// Limitación simple de intentos de inicio de sesión (en memoria).
const attempts = new Map<string, { count: number; until: number }>();
export function loginThrottle(key: string): { allowed: boolean; retryInSec: number } {
  const a = attempts.get(key);
  const now = Date.now();
  if (a && a.until > now) return { allowed: false, retryInSec: Math.ceil((a.until - now) / 1000) };
  return { allowed: true, retryInSec: 0 };
}
export function registerFailedLogin(key: string) {
  const a = attempts.get(key) ?? { count: 0, until: 0 };
  a.count++;
  if (a.count >= 5) {
    a.until = Date.now() + Math.min(15 * 60_000, 30_000 * 2 ** (a.count - 5));
  }
  attempts.set(key, a);
}
export function clearFailedLogins(key: string) {
  attempts.delete(key);
}
