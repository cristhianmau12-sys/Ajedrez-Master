"use client";
import { PlayClient } from "@/components/play/PlayClient";
import { PageHeader } from "@/components/ui";
import { useApi } from "@/lib/client/useApi";
import type { ProfileData } from "@/lib/server/repo";

export default function PlayPage() {
  const { data } = useApi<ProfileData>("/api/profile");
  return (
    <>
      <PageHeader title="Jugar" subtitle="Partidas contra Stockfish. Cada partida se guarda y se convierte en una clase." />
      <PlayClient level={data?.academy.currentLevel ?? 1} />
    </>
  );
}
