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
- **Persistencia**: SQLite (`node:sqlite`, `src/lib/server/db.ts`), migraciones por `user_version`, copia diaria (`VACUUM INTO`, 14 copias).
  Acceso con contraseña única (`src/lib/server/auth.ts`, scrypt + sesiones opacas) y `src/proxy.ts`.
- **API** (`src/app/api/**`): partidas, análisis (validado contra las jugadas), ejercicios/sesiones, lecciones, perfil, exportar/restaurar, ajustes, IA.
- **IA** (`src/lib/server/ai.ts`): Claude solo reformula datos de Stockfish (reanálisis en servidor); `coach/validate.ts` rechaza jugadas/evaluaciones no respaldadas; sin clave hay explicación determinista.
- **Entrenamiento** (`src/lib/training`): SM-2, plan adaptativo, perfil/diagnóstico, estimación de rendimiento, ejercicios desde el análisis, importación de puzzles Lichess, currículo (`curriculum/`).
- **Páginas** (`src/app/(app)`): Inicio, Jugar, Entrenar, Academia (+ lección), Partidas (+ informe), Progreso, Ajustes; `src/app/login`.

## Fases
- [x] Diseño de arquitectura
- [x] Núcleo de reglas, rasgos, motivos, precisión, análisis (con pruebas en `tests/`)
- [x] Fase 1–2: interfaz, tablero propio (arrastrar, flechas, promoción), tema claro/oscuro, temas de tablero
- [x] Fase 3: partidas contra Stockfish por Elo, informe posterior
- [x] Fase 4: entrenador en partida (aprendizaje con pistas por niveles / competitivo sin ayuda)
- [x] Fase 5: SQLite, login, perfil dinámico del jugador
- [x] Fase 6: academia de 7 niveles con dominio, ejercicios desde tus errores, repetición espaciada
- [x] Fase 7: dashboard, gráficos, rendimiento estimado (solo con datos suficientes)
- [x] Fase 8: pruebas, cabeceras de seguridad, copias de seguridad, exportación PGN/JSON, restauración

## Ideas siguientes (no hechas)
- Más lecciones y más pruebas por lección (contenido en `src/lib/training/curriculum/levels-*.ts`; cada jugada se verifica en `tests/curriculum.test.ts`).
- Árbol de repertorio personal y entrenamiento de aperturas por repetición.
- Análisis por lotes de partidas importadas en segundo plano.
- Pruebas de extremo a extremo con Playwright en el repositorio.

## Cómo ejecutar
```
npm install
npm run dev        # desarrollo
npm run build && npm start   # producción
npm test           # pruebas (reglas, análisis con Stockfish, persistencia, currículo, entrenamiento)
```
