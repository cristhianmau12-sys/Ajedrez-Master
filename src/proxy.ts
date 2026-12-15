import { NextResponse, type NextRequest } from "next/server";

/**
 * Comprobación optimista: sin cookie de sesión, las páginas redirigen al inicio de sesión.
 * La verificación real de la sesión se hace en cada route handler (ver lib/server/http.ts).
 */
export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const hasSession = !!req.cookies.get("cm_session")?.value;
  if (pathname.startsWith("/api/")) {
    if (pathname.startsWith("/api/auth/") || hasSession) return NextResponse.next();
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  if (pathname === "/login") return NextResponse.next();
  if (!hasSession) return NextResponse.redirect(new URL("/login", req.url));
  const res = NextResponse.next();
  return res;
}

export const config = {
  matcher: ["/((?!_next/|engine/|pieces/|favicon.ico).*)"],
};
