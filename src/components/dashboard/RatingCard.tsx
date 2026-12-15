import { Card } from "@/components/ui";
import type { RatingEstimate } from "@/lib/training/rating";

/**
 * Estimación de rendimiento. Nunca es un rating oficial: se calcula solo con partidas sin ayudas contra
 * Stockfish a un Elo fijado (escala del motor, no FIDE ni Lichess).
 */
export function RatingCard({ rating }: { rating: RatingEstimate }) {
  return (
    <Card title="Rendimiento estimado">
      {rating.kind === "insufficient" ? (
        <div>
          <div className="font-display text-3xl text-dim">—</div>
          <p className="mt-2 text-sm text-dim">
            Datos insuficientes: {rating.games} de {rating.needed} partidas válidas. Cuentan las partidas terminadas contra un Elo fijo, sin pistas ni jugadas
            deshechas.
          </p>
        </div>
      ) : rating.kind === "bound" ? (
        <div>
          <div className="font-display text-3xl">
            {rating.direction === "above" ? "> " : "< "}
            {rating.value}
          </div>
          <p className="mt-2 text-sm text-dim">
            {rating.direction === "above" ? "Has ganado todas" : "Has perdido todas"} tus {rating.games} partidas válidas, así que solo se puede dar un límite. Juega contra un
            nivel {rating.direction === "above" ? "más alto" : "más bajo"} para afinarlo.
          </p>
        </div>
      ) : (
        <div>
          <div className="font-display text-3xl">≈ {rating.value}</div>
          <div className="text-sm text-dim">
            margen aprox. {rating.low}–{rating.high} · {rating.games} partidas
          </div>
        </div>
      )}
      <p className="mt-3 text-xs text-dim">Estimación, no un rating oficial. Escala de Stockfish (UCI_Elo), que no equivale exactamente a FIDE, Lichess ni Chess.com.</p>
    </Card>
  );
}
