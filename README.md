# Chess Master AI — tu entrenador personal de ajedrez

Aplicación privada, de un solo usuario y en español para aprender ajedrez de forma progresiva:
juegas contra Stockfish, cada partida se analiza y se convierte en una clase, tus errores se
convierten en ejercicios con repetición espaciada y una academia de 7 niveles exige dominar cada
nivel antes de pasar al siguiente.

## Requisitos
- **Node.js 22.13 o superior** (recomendado 24 LTS; usa la base de datos SQLite integrada `node:sqlite`).
- Windows, macOS o Linux. No hace falta instalar nada más: Stockfish va incluido (WASM).

## Instalación (Windows, PowerShell)
```powershell
git clone https://github.com/cristhianmau12-sys/Ajedrez-Master.git
cd Ajedrez-Master
npm install
npm run build
npm start
```
Abre http://localhost:3000. La primera vez te pedirá crear tu contraseña (mínimo 10 caracteres).
Para desarrollo usa `npm run dev`. Para las pruebas, `npm test`.

> Si la abres solo en tu PC por `http://localhost`, funciona tal cual. Si la sirves por HTTP en otra
> máquina de tu red (sin HTTPS), define `CHESS_INSECURE_COOKIE=1` para que la sesión funcione.

## Variables de entorno (archivo `.env.local`, opcional)
| Variable | Para qué |
|---|---|
| `ANTHROPIC_API_KEY` | Activa las explicaciones redactadas por IA (Claude). Sin ella, el entrenador explica igualmente a partir del motor. |
| `CHESS_AI_MODEL` | Modelo de IA (por defecto `claude-opus-5-5`). |
| `CHESS_DATA_DIR` | Carpeta de datos (por defecto `./data`). Ahí están la base de datos y las copias diarias. |
| `CHESS_INSECURE_COOKIE` | `1` para permitir la sesión sin HTTPS fuera de localhost. |

## Qué incluye
- **Jugar**: contra Stockfish por Elo (1400–2700, escala del motor) o niveles iniciales, con reloj opcional.
  *Modo aprendizaje* (evaluación en vivo, pistas por niveles, preguntas, pausa tras un error con opción de deshacer)
  y *modo competitivo* (sin ayudas; análisis al terminar).
- **Informe de partida**: precisión (método público de Lichess), errores, errores graves, oportunidades perdidas,
  momentos decisivos, evaluación por fases, alternativa mejor con línea verificada, y un ejercicio por cada error.
- **Entrenar**: sesiones adaptativas según tus debilidades, repetición espaciada (SM-2), profundidad de cálculo
  que sube con tu acierto, importación de puzzles reales de Lichess (CC0).
- **Academia**: 7 niveles y lecciones con pruebas; las jugadas de las pruebas están verificadas con Stockfish en `tests/curriculum.test.ts`.
- **Inicio y Progreso**: nivel, rendimiento estimado (solo con 5+ partidas válidas y marcado como estimación),
  victorias/tablas/derrotas, evolución de precisión, debilidades y fortalezas con su evidencia, aperturas, objetivos semanales.
- **Privacidad**: contraseña única (scrypt), sesiones con cookie httpOnly, todo en tu equipo, copia de seguridad diaria,
  exportación PGN/JSON y restauración.

## Reglas de diseño
- Stockfish hace el análisis; la IA solo lo explica. Cualquier jugada o evaluación de la IA que no esté en los datos del motor
  se rechaza y se usa la explicación determinista.
- No hay datos ficticios: si no hay datos suficientes, la app lo dice.

Estado detallado y siguientes pasos: [ROADMAP.md](ROADMAP.md).
