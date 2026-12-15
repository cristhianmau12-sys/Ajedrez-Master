import { hasPassword, isAuthenticated } from "@/lib/server/auth";
import { json } from "@/lib/server/http";

export async function GET() {
  return json({ configured: hasPassword(), authenticated: await isAuthenticated() });
}
