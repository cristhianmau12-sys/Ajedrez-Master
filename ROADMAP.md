# Chess Master AI — estado y hoja de ruta

Entrenador personal de ajedrez, privado y de un solo usuario. Este archivo dice qué está hecho y qué falta,
para poder retomar el trabajo en cualquier momento (también con otra herramienta).

## Arquitectura
- **Next.js 16 + TypeScript + Tailwind 4** (`src/app`). Leer `AGENTS.md`: Next 16 tiene cambios (p. ej. `proxy.ts` en lugar de middleware).
- **Reglas**: `chess.js`. **Motor**: Stockfish 19 lite (WASM, un hilo) en un Web Worker (`public/engine`, copiado por `scripts/copy-engine.mjs` en `postinstall`).
- **Núcleo** (`src/lib`):
  - `chess/features.ts` — hechos de la posición (material, piezas colgando, seguridad del rey, desarrollo, centro, peones, columnas, amenazas).
  - `chess/motifs.ts` — motivos tácticos de una jugada (mate, jaque, ataque doble, clavada, rayos X, ataque descubierto, sacrificio).
  - `chess/accuracy.ts` — precisión y clasificación con la metodología pública de Lichess.
  - `chess/openings.ts` — nombre de apertura (base CC0 lichess-org/chess-openings → `src/data/openings.json`, generado con `scripts/build-openings.mjs`).
  - `engine/engine.ts` — cliente UCI con cola (navegador o Node).
  - `analysis/game-analysis.ts` — informe completo de partida a partir de Stockfish.
  - `coach/explain.ts` — explicaciones pedagógicas deterministas (sin IA).
- **Persistencia** (pendiente): SQLite (`node:sqlite`) en el servidor, acceso con contraseña única.
- **IA** (pendiente): Claude solo reformula datos del motor; un validador rechaza cualquier jugada no presente en los datos.

## Fases
- [x] Diseño de arquitectura
- [x] Núcleo de reglas, rasgos, motivos, precisión, análisis (con pruebas en `tests/`)
- [ ] Fase 1–2: interfaz, tablero propio (arrastrar, flechas, promoción), tema claro/oscuro
- [ ] Fase 3: partidas contra Stockfish por Elo, informe posterior
- [ ] Fase 4: entrenador en partida (modo aprendizaje con pistas por niveles / modo competitivo sin ayuda)
- [ ] Fase 5: SQLite, login, perfil dinámico del jugador
- [ ] Fase 6: academia de 7 niveles con evaluación de dominio, ejercicios desde tus errores, repetición espaciada
- [ ] Fase 7: dashboard, gráficos, rating estimado (solo con datos suficientes, marcado como estimación)
- [ ] Fase 8: pruebas integrales, seguridad, copias de seguridad, exportación PGN/JSON

## Cómo ejecutar
```
npm install
npm run dev
npm test
```
