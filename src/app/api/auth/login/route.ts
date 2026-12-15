import { cookies, headers } from "next/headers";
import {
  SESSION_COOKIE,
  clearFailedLogins,
  createSession,
  loginThrottle,
  registerFailedLogin,
  verifyPassword,
} from "@/lib/server/auth";
import { body, error, json } from "@/lib/server/http";

export async function POST(req: Request) {
  const h = await headers();
  const key = h.get("x-forwarded-for")?.split(",")[0].trim() || "local";
  const t = loginThrottle(key);
  if (!t.allowed) return error(`Demasiados intentos. Espera ${t.retryInSec} s.`, 429);
  const { password } = await body<{ password: string }>(req);
  if (!verifyPassword(password)) {
    registerFailedLogin(key);
    return error("Contraseña incorrecta", 401);
  }
  clearFailedLogins(key);
  const s = createSession();
  (await cookies()).set(SESSION_COOKIE, s.token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production" && process.env.CHESS_INSECURE_COOKIE !== "1",
    path: "/",
    expires: s.expires,
  });
  return json({ ok: true });
}
