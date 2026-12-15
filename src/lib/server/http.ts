import "server-only";
import { NextResponse } from "next/server";
import { isAuthenticated } from "./auth";

export function json(data: unknown, init?: number | ResponseInit) {
  return NextResponse.json(data, typeof init === "number" ? { status: init } : init);
}

export function error(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

/** Envuelve un handler exigiendo sesión válida. */
export function authed<A extends unknown[]>(handler: (...args: A) => Promise<Response> | Response) {
  return async (...args: A): Promise<Response> => {
    if (!(await isAuthenticated())) return error("No autorizado", 401);
    try {
      return await handler(...args);
    } catch (e) {
      console.error(e);
      return error(e instanceof Error ? e.message : "Error interno", 500);
    }
  };
}

export async function body<T>(req: Request): Promise<T> {
  try {
    return (await req.json()) as T;
  } catch {
    throw new Error("Cuerpo JSON no válido");
  }
}
