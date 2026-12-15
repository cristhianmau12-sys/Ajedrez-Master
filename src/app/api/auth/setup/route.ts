import { cookies } from "next/headers";
import { SESSION_COOKIE, createSession, hasPassword, setPassword, validateNewPassword } from "@/lib/server/auth";
import { body, error, json } from "@/lib/server/http";

/** Configuración inicial: solo funciona mientras no exista contraseña. */
export async function POST(req: Request) {
  if (hasPassword()) return error("La aplicación ya está configurada", 409);
  const { password } = await body<{ password: string }>(req);
  const problem = validateNewPassword(password);
  if (problem) return error(problem);
  setPassword(password);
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
