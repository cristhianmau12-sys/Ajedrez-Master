import { Suspense } from "react";
import { AppShell } from "@/components/shell/AppShell";

/** La app es privada y se renderiza en el cliente tras comprobar la sesión: el contenido se transmite dentro de Suspense. */
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <Suspense fallback={<div className="grid min-h-dvh place-items-center text-sm text-dim">Cargando…</div>}>
      <AppShell>{children}</AppShell>
    </Suspense>
  );
}
