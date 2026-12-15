import type { Lesson } from "./types";

export const LESSONS_4_7: Lesson[] = [
  // ───────────────────────── NIVEL 4 — ESTRATEGIA ─────────────────────────
  {
    id: "4-planes",
    level: 4,
    title: "Planificación a medio y largo plazo",
    summary: "Cómo pasar de «mover piezas» a seguir un plan basado en la posición.",
    category: "strategy",
    sections: [
      {
        heading: "De la evaluación al plan",
        body:
          "Un plan nace de la evaluación: identifica las debilidades del rival (peones débiles, casillas sin defensa, rey expuesto), tus puntos fuertes (piezas activas, mayoría de peones, columnas) y elige un objetivo. Después decide qué piezas necesitas y por qué casillas llegarán. Un plan mediocre seguido con coherencia suele ser mejor que no tener ninguno.",
      },
      {
        heading: "El flanco donde atacar",
        body:
          "Regla general: ataca en el flanco hacia el que apuntan tus peones (donde tienes más espacio). Si tienes mayoría de peones en un flanco, avanzarla crea un peón pasado. Si los reyes enrocan en lados opuestos, ambos bandos suelen lanzar sus peones contra el rey rival: la velocidad decide.",
      },
    ],
    checks: [
      {
        kind: "choice",
        question: "¿Cuál es el primer paso para construir un plan?",
        options: ["Evaluar la posición: debilidades, piezas activas, estructura", "Mover la pieza que más lejos llegue", "Cambiar las damas", "Avanzar el peón de torre"],
        answer: 0,
        explain: "El plan responde a la evaluación. Sin saber qué es débil o fuerte, cualquier plan es azar.",
      },
      {
        kind: "choice",
        question: "Tienes tres peones contra dos en el flanco de dama. ¿Qué plan es típico?",
        options: ["Avanzar la mayoría para crear un peón pasado", "No mover nunca esos peones", "Ofrecer tablas", "Llevar el rey a ese flanco en el medio juego"],
        answer: 0,
        explain: "Una mayoría móvil puede crear un peón pasado, especialmente útil al acercarse el final.",
      },
      {
        kind: "choice",
        question: "Los reyes enrocaron en flancos opuestos. ¿Qué suele decidir la partida?",
        options: ["La velocidad del ataque con peones contra el rey rival", "Quién controla la columna a", "El número de alfiles", "Quién enrocó primero"],
        answer: 0,
        explain: "Con enroques opuestos se puede avanzar peones sin debilitar el propio rey: gana quien llega primero.",
      },
    ],
  },
  {
    id: "4-casillas-caballos",
    level: 4,
    title: "Casillas débiles y caballos fuertes",
    summary: "Puestos avanzados: casillas que ningún peón rival puede atacar.",
    category: "strategy",
    sections: [
      {
        heading: "Qué es una casilla débil",
        body:
          "Una casilla es débil (un «hueco») cuando ya ningún peón rival puede atacarla. Si además está en el campo rival y protegida por un peón tuyo, es un puesto avanzado ideal, sobre todo para un caballo, que desde ahí ataca en todas direcciones y no puede ser expulsado por peones.",
        fen: "r1bq1rk1/1p2bppp/p1np1n2/4p3/4P3/1NN1B3/PPP1BPPP/R2Q1RK1 w - - 0 10",
        arrows: [["c3", "d5"]],
      },
    ],
    checks: [
      {
        kind: "choice",
        question: "Las negras jugaron ...e5 y ...d6. ¿Qué casilla quedó debilitada para siempre?",
        fen: "r1bq1rk1/1p2bppp/p1np1n2/4p3/4P3/1NN1B3/PPP1BPPP/R2Q1RK1 w - - 0 10",
        options: ["d5", "f5", "b5", "e6"],
        answer: 0,
        explain: "Ningún peón negro puede ya controlar d5 (el de c ya no está y el de e avanzó). Es el puesto ideal para un caballo blanco.",
      },
      {
        kind: "move",
        question: "Ocupa el puesto avanzado con tu caballo.",
        fen: "r1bq1rk1/1p2bppp/p1np1n2/4p3/4P3/1NN1B3/PPP1BPPP/R2Q1RK1 w - - 0 10",
        accept: ["c3d5"],
        explain: "Cd5: el caballo se instala en d5, donde no puede ser atacado por peones y presiona c7, e7, f6 y b6.",
      },
      {
        kind: "choice",
        question: "¿Por qué un caballo en un puesto avanzado es tan fuerte?",
        options: ["Porque no puede ser expulsado por peones y controla casillas clave", "Porque vale más que una torre", "Porque no puede ser capturado", "Porque puede retroceder fácilmente"],
        answer: 0,
        explain: "El rival solo puede cambiarlo por una pieza, a menudo su alfil bueno o una torre.",
      },
    ],
  },
  {
    id: "4-peones-debiles",
    level: 4,
    title: "Peones aislados y doblados en el medio juego",
    summary: "Cuándo una debilidad de peones es un problema y cuándo da actividad.",
    category: "strategy",
    sections: [
      {
        heading: "El peón aislado de dama",
        body:
          "Un peón aislado en d4 da actividad (columnas semiabiertas, casillas e5 y c5 para los caballos), pero es débil a largo plazo. Quien lo tiene debe atacar en el medio juego; quien juega contra él debe bloquearlo (idealmente con un caballo en d5), cambiar piezas y atacarlo en el final.",
        fen: "r1bq1rk1/pp2bppp/2n1pn2/8/3P4/2NB1N2/PP3PPP/R1BQ1RK1 b - - 0 9",
      },
      {
        heading: "Peones doblados",
        body:
          "Los peones doblados no siempre son malos: suelen abrir una columna para tus torres y pueden controlar casillas importantes. Son una debilidad cuando el rival puede atacarlos o cuando, en el final, impiden crear un peón pasado.",
      },
    ],
    checks: [
      {
        kind: "choice",
        question: "Las blancas tienen un peón aislado en d4. ¿Qué casilla es ideal para bloquearlo con un caballo negro?",
        fen: "r1bq1rk1/pp2bppp/2n1pn2/8/3P4/2NB1N2/PP3PPP/R1BQ1RK1 b - - 0 9",
        options: ["d5", "e4", "c4", "d6"],
        answer: 0,
        explain: "Un caballo en d5 frena el avance del peón, no puede ser expulsado por peones y es muy activo.",
      },
      {
        kind: "choice",
        question: "Juegas contra un peón aislado. ¿Qué te conviene en general?",
        options: ["Cambiar piezas y llegar a un final", "Evitar cambios y atacar al rey", "Abrir el centro con ...e5 enseguida", "Cambiar tu caballo bloqueador"],
        answer: 0,
        explain: "Con menos piezas, el peón aislado pierde su dinamismo y queda solo como debilidad.",
      },
    ],
  },
  {
    id: "4-columnas",
    level: 4,
    title: "Columnas abiertas y actividad de las torres",
    summary: "Torres en columnas abiertas, séptima fila y torres dobladas.",
    category: "strategy",
    sections: [
      {
        heading: "Las torres necesitan columnas",
        body:
          "Una torre detrás de sus peones apenas juega. En una columna abierta (sin peones) puede penetrar en el campo rival, sobre todo hasta la séptima fila, donde ataca peones y encierra al rey. Doblar torres en una columna abierta suele darte su control.",
        fen: "r4rk1/pp2ppbp/3p1np1/q7/4P3/2N1BP2/PP1Q2PP/R4RK1 w - - 0 12",
      },
    ],
    checks: [
      {
        kind: "move",
        question: "La columna c está abierta. Ocúpala con una torre.",
        fen: "r4rk1/pp2ppbp/3p1np1/q7/4P3/2N1BP2/PP1Q2PP/R4RK1 w - - 0 12",
        accept: ["f1c1", "a1c1"],
        explain: "Tc1 lleva la torre a la columna abierta, presiona c7 y amenaza llegar a la séptima.",
      },
      {
        kind: "choice",
        question: "¿Por qué es tan fuerte una torre en la séptima fila?",
        options: ["Ataca los peones que no han avanzado y limita al rey rival", "Porque no puede ser atacada", "Porque protege a su rey", "Porque bloquea peones pasados"],
        answer: 0,
        explain: "En la séptima la torre ataca peones en sus casillas iniciales y encierra al rey en la octava fila.",
      },
    ],
  },
  {
    id: "4-alfiles",
    level: 4,
    title: "Alfiles buenos y malos",
    summary: "Cómo la estructura de peones decide el valor de un alfil.",
    category: "strategy",
    sections: [
      {
        heading: "Definición",
        body:
          "Un alfil es «malo» cuando tus peones centrales están fijados en casillas de su mismo color: chocan con ellos y su alcance se reduce. Es «bueno» cuando sus peones están en el color contrario. Plan habitual: cambiar tu alfil malo, o colocar los peones en casillas del color contrario a tu alfil.",
        fen: "r1bq1rk1/pp1nbppp/2p1p3/3pP3/3P4/2PB1N2/PP3PPP/R1BQ1RK1 b - - 0 9",
      },
    ],
    checks: [
      {
        kind: "choice",
        question: "Las negras tienen peones en c6, d5 y e6 (casillas blancas). ¿Cuál es su alfil malo?",
        fen: "r1bq1rk1/pp1nbppp/2p1p3/3pP3/3P4/2PB1N2/PP3PPP/R1BQ1RK1 b - - 0 9",
        options: ["El alfil de c8 (casillas blancas)", "El alfil de e7 (casillas negras)", "Ninguno", "Los dos"],
        answer: 0,
        explain: "El alfil de c8 se mueve por casillas blancas, las mismas en que están fijados sus peones: tiene poco alcance.",
      },
      {
        kind: "choice",
        question: "¿Qué es una buena idea con un alfil malo?",
        options: ["Cambiarlo por una pieza activa del rival o sacarlo por delante de los peones", "Dejarlo siempre en su casilla inicial", "Poner más peones en su color", "Cambiarlo por un peón"],
        answer: 0,
        explain: "Si no puedes cambiar la estructura, activa el alfil fuera de la cadena (p. ej. ...b6 y ...Aa6) o cámbialo.",
      },
    ],
  },
  {
    id: "4-transiciones",
    level: 4,
    title: "Ventajas posicionales y transición al final",
    summary: "Cuándo cambiar piezas y cómo convertir una ventaja en un final ganado.",
    category: "strategy",
    sections: [
      {
        heading: "Qué cambiar",
        body:
          "Con ventaja de material, cambia piezas (no peones): cada cambio aumenta el peso relativo de tu ventaja. Con desventaja, cambia peones y conserva piezas, buscando complicaciones. Antes de entrar en un final, evalúa: actividad del rey, peones pasados y estructura. Un final de peones se calcula, no se intuye.",
      },
    ],
    checks: [
      {
        kind: "choice",
        question: "Tienes una pieza de ventaja. ¿Qué estrategia de cambios te conviene?",
        options: ["Cambiar piezas, conservar peones", "Cambiar peones, conservar piezas", "Evitar todos los cambios", "Cambiar solo las damas y nada más"],
        answer: 0,
        explain: "Simplificar reduce el contrajuego del rival y deja tu pieza extra como factor decisivo; los peones te servirán para coronar.",
      },
      {
        kind: "choice",
        question: "Estás peor. ¿Qué tipo de final suele ofrecer más opciones de tablas?",
        options: ["Alfiles de distinto color", "Rey y peones con un peón menos", "Torre contra nada", "Dama contra torre"],
        answer: 0,
        explain: "Con alfiles de distinto color, el defensor puede bloquear en las casillas que el atacante no controla: incluso con uno o dos peones menos son a menudo tablas.",
      },
    ],
  },

  // ───────────────────────── NIVEL 5 — APERTURAS ─────────────────────────
  {
    id: "5-principios",
    level: 5,
    title: "Principios de apertura y tipos de apertura",
    summary: "Abiertas, semiabiertas y cerradas: qué cambia en cada una.",
    category: "opening",
    sections: [
      {
        heading: "Tres familias",
        body:
          "Abiertas (1.e4 e5): el centro se abre pronto, el desarrollo rápido y el ataque al rey mandan. Semiabiertas (1.e4 con otra respuesta: Siciliana, Francesa, Caro-Kann): estructuras asimétricas y planes de largo plazo. Cerradas (1.d4 d5, 1.c4, 1.Cf3): maniobras, lucha por casillas y rupturas de peón. Comprender la estructura resultante importa más que memorizar jugadas.",
      },
    ],
    checks: [
      {
        kind: "choice",
        question: "¿Qué es más importante al aprender una apertura?",
        options: ["Comprender sus planes y estructuras típicas", "Memorizar 20 jugadas de teoría", "Jugar siempre la misma jugada", "Conocer el nombre de todas las variantes"],
        answer: 0,
        explain: "La teoría se olvida; los planes te guían cuando el rival se sale del libro.",
      },
      {
        kind: "choice",
        question: "¿Qué apertura es semiabierta?",
        options: ["1.e4 c5 (Siciliana)", "1.e4 e5 2.Cf3 Cc6 3.Ab5 (Española)", "1.d4 d5 2.c4 (Gambito de dama)", "1.c4 (Inglesa)"],
        answer: 0,
        explain: "La Siciliana responde a 1.e4 sin ...e5, creando un centro asimétrico.",
      },
    ],
  },
  {
    id: "5-abiertas",
    level: 5,
    title: "Ideas de las aperturas abiertas: Italiana y Española",
    summary: "Presión sobre f7 y e5, el plan c3-d4 y la lucha por el centro.",
    category: "opening",
    sections: [
      {
        heading: "La Italiana (1.e4 e5 2.Cf3 Cc6 3.Ac4)",
        body:
          "El alfil apunta a f7, la casilla más débil de las negras al principio (solo la defiende el rey). Plan clásico: c3 y d4 para construir un centro, o el lento d3 con maniobras (Cbd2-f1-g3). Las negras responden con ...Ac5 o ...Cf6 y buscan ...d5 en el momento justo.",
        fen: "r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3",
      },
      {
        heading: "La Española (3.Ab5)",
        body:
          "El alfil presiona al caballo que defiende e5. No gana el peón de inmediato (tras Axc6 dxc6 Cxe5 las negras recuperan con ...Dd4), pero crea una presión duradera. Plan típico de blancas: O-O, Te1, c3 y d4.",
        fen: "r1bqkbnr/pppp1ppp/2n5/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3",
      },
    ],
    checks: [
      {
        kind: "choice",
        question: "En la Italiana, ¿qué casilla negra ataca el alfil de c4?",
        fen: "r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3",
        options: ["f7", "d5", "b5", "e6"],
        answer: 0,
        explain: "f7 solo está defendida por el rey: es el objetivo de muchas trampas y ataques tempranos.",
      },
      {
        kind: "choice",
        question: "En la Española, ¿qué pieza presiona el alfil de b5?",
        fen: "r1bqkbnr/pppp1ppp/2n5/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3",
        options: ["El caballo de c6, defensor de e5", "La dama negra", "El peón de f7", "El rey negro"],
        answer: 0,
        explain: "Al atacar al defensor de e5, las blancas crean presión indirecta sobre el centro negro.",
      },
      {
        kind: "move",
        question: "Italiana: las negras jugaron 3...Ac5. Juega el plan clásico de preparar d4.",
        fen: "r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4",
        accept: ["c2c3"],
        explain: "4.c3 prepara d4 para construir un centro fuerte y ganar tiempo contra el alfil de c5.",
      },
    ],
  },
  {
    id: "5-cerradas",
    level: 5,
    title: "Ideas de las aperturas cerradas: Gambito de dama y Londres",
    summary: "La lucha por d5 y e4, rupturas con c4 y e4, desarrollo armónico.",
    category: "opening",
    sections: [
      {
        heading: "Gambito de dama (1.d4 d5 2.c4)",
        body:
          "No es un verdadero gambito: si las negras toman en c4 (Gambito de dama aceptado), las blancas recuperan el peón fácilmente. La idea de c4 es desafiar el peón de d5 y conseguir más centro. Las negras suelen sostener d5 con ...e6 (Ortodoxa) o ...c6 (Eslava).",
        fen: "rnbqkbnr/ppp1pppp/8/3p4/2PP4/8/PP2PPPP/RNBQKBNR b KQkq c3 0 2",
      },
      {
        heading: "Sistema Londres",
        body:
          "Un sistema sólido: d4, Af4, e3, Cf3, c3, Ad3 y Cbd2. Su fuerza es la solidez y un plan fácil; su riesgo, la pasividad si las negras juegan ...c5 y ...Db6 atacando b2.",
      },
    ],
    checks: [
      {
        kind: "choice",
        question: "¿Cuál es la idea principal de 2.c4 en el Gambito de dama?",
        fen: "rnbqkbnr/ppp1pppp/8/3p4/2PP4/8/PP2PPPP/RNBQKBNR b KQkq c3 0 2",
        options: ["Desafiar el peón de d5 y ganar influencia central", "Regalar un peón para atacar al rey", "Preparar el enroque largo", "Abrir la columna c para la dama"],
        answer: 0,
        explain: "c4 ataca el centro negro desde el flanco. Si ...dxc4, las blancas ocupan el centro con e4.",
      },
      {
        kind: "choice",
        question: "En el Londres, ¿qué jugada negra suele crear problemas inmediatos?",
        options: ["...c5 y ...Db6, presionando b2 y d4", "...h5", "...Ce4 siempre", "...a5"],
        answer: 0,
        explain: "La dama en b6 ataca b2, que el alfil de f4 dejó de defender.",
      },
    ],
  },
  {
    id: "5-repertorio",
    level: 5,
    title: "Construir tu repertorio con blancas y con negras",
    summary: "Una propuesta coherente y fácil de mantener, y cómo ampliarla.",
    category: "opening",
    sections: [
      {
        heading: "Con blancas",
        body:
          "Propuesta inicial: 1.e4 con la Italiana contra 1...e5 (planes claros: c3, d4, ataque a f7), la Alapin 2.c3 contra la Siciliana (evita la teoría más pesada y busca d4), la variante de avance contra la Francesa y la Caro-Kann (espacio y ataque en el flanco de rey). La app registra tus aperturas: cuando una te dé malos resultados, la estudiaremos en profundidad.",
      },
      {
        heading: "Con negras",
        body:
          "Contra 1.e4: 1...e5 (aprendes las posiciones abiertas, básicas para tu formación). Contra 1.d4: el Gambito de dama declinado (...d5, ...e6, ...Cf6, ...Ae7, ...O-O): sólido y con planes clásicos (...c5 o ...dxc4 seguido de ...c5). Contra 1.c4 o 1.Cf3: estructuras similares con ...d5 y ...e6.",
      },
    ],
    checks: [
      {
        kind: "choice",
        question: "¿Qué hace que un repertorio sea bueno para un jugador en formación?",
        options: ["Planes claros y estructuras que se repiten", "Máxima cantidad de teoría", "Cambiar de apertura cada semana", "Jugar solo trampas"],
        answer: 0,
        explain: "Repetir estructuras acumula comprensión: los mismos planes aparecen partida tras partida.",
      },
      {
        kind: "move",
        question: "Repertorio con blancas contra la Siciliana: juega la Alapin.",
        fen: "rnbqkbnr/pp1ppppp/8/2p5/4P3/8/PPPP1PPP/RNBQKBNR w KQkq c6 0 2",
        accept: ["c2c3"],
        explain: "2.c3 prepara d4 para levantar un centro de peones con apoyo.",
      },
    ],
  },
  {
    id: "5-trampas",
    level: 5,
    title: "Trampas y errores frecuentes en la apertura",
    summary: "El mate del pastor, salir con la dama pronto y otros errores típicos.",
    category: "opening",
    sections: [
      {
        heading: "Defender f7 (y f2)",
        body:
          "La trampa más común en niveles iniciales es el ataque Dh5 + Ac4 contra f7. La defensa no es difícil si revisas las amenazas del rival en cada jugada: cubrir f7 con la dama o cortar la diagonal de la dama con ...g6.",
        fen: "r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3",
      },
    ],
    checks: [
      {
        kind: "move",
        question: "Las blancas amenazan Dxf7#. Defiéndete.",
        fen: "r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3",
        accept: ["g7g6", "d8e7", "d8f6"],
        explain: "...g6 ataca la dama y bloquea su línea; ...De7 y ...Df6 defienden f7. Lo que no vale es ...Cf6??, que permite Dxf7#.",
        engineVerified: true,
      },
      {
        kind: "choice",
        question: "Tras 1.e4 e5 2.Dh5 Cc6 3.Ac4 g6 4.Df3, ¿qué jugada defiende correctamente?",
        fen: "r1bqkbnr/pppp1p1p/2n3p1/4p3/2B1P3/5Q2/PPPP1PPP/RNB1K1NR b KQkq - 1 4",
        options: ["4...Cf6", "4...d6", "4...a6", "4...Ag7"],
        answer: 0,
        explain: "4...Cf6 tapa la columna f y desarrolla. Con 4...d6 o 4...Ag7, 5.Dxf7# es mate.",
      },
    ],
  },

  // ───────────────────────── NIVEL 6 — FINALES ─────────────────────────
  {
    id: "6-rey-peones",
    level: 6,
    title: "Rey y peones: oposición, cuadrado y casillas clave",
    summary: "Las herramientas exactas para ganar o salvar finales de peones.",
    category: "endgame",
    sections: [
      {
        heading: "La regla del cuadrado",
        body:
          "Para saber si un rey alcanza a un peón pasado sin ayuda, traza un cuadrado desde el peón hasta la casilla de coronación. Si el rey puede entrar en ese cuadrado en su turno, alcanza al peón.",
        fen: "7k/8/8/p7/4K3/8/8/8 w - - 0 1",
      },
      {
        heading: "Oposición y casillas clave",
        body:
          "Dos reyes en la misma columna con una casilla entre ellos están en oposición: quien NO tiene que mover la «tiene». En rey y peón contra rey, el atacante gana si su rey llega a una casilla clave (para un peón no de torre que no pasó la mitad del tablero: las tres casillas dos filas delante del peón). Si el rey del atacante está en la sexta fila delante de su peón, gana siempre.",
        fen: "8/8/3k4/8/3K4/3P4/8/8 w - - 0 1",
      },
    ],
    checks: [
      {
        kind: "move",
        question: "Juegan blancas. Detén el peón negro de a5.",
        fen: "7k/8/8/p7/4K3/8/8/8 w - - 0 1",
        accept: ["e4d4", "e4d3", "e4d5"],
        explain: "Kd4 (o Kd3/Kd5) entra en el cuadrado del peón y lo alcanza a tiempo. Con Ke3?? a4 el rey queda fuera y el peón corona.",
        engineVerified: true,
      },
      {
        kind: "choice",
        question: "Reyes en d4 y d6, peón blanco en d3, juegan blancas. ¿Qué resultado tiene la posición con juego correcto?",
        fen: "8/8/3k4/8/3K4/3P4/8/8 w - - 0 1",
        options: ["Tablas: las negras tienen la oposición", "Ganan blancas", "Ganan negras", "Depende de quién enroque"],
        answer: 0,
        explain: "Con las blancas al turno, las negras mantienen la oposición y el rey blanco no llega a las casillas clave (c5, d5, e5).",
      },
      {
        kind: "choice",
        question: "¿Cuándo gana siempre el bando con rey y peón (no de torre) contra rey?",
        options: ["Si su rey está en la sexta fila delante del peón", "Si el peón está en la segunda fila", "Si su rey está detrás del peón", "Nunca: siempre es tablas"],
        answer: 0,
        explain: "Con el rey en la sexta delante del peón, gana sin importar quién mueva.",
      },
    ],
  },
  {
    id: "6-torres",
    level: 6,
    title: "Finales de torres: Lucena y Philidor",
    summary: "Las dos posiciones que todo jugador debe conocer.",
    category: "endgame",
    sections: [
      {
        heading: "Philidor (defender)",
        body:
          "Con torre contra torre y peón, el defensor coloca su torre en su tercera fila (la sexta del atacante) para impedir que el rey rival avance. Cuando el peón avanza a esa fila, la torre pasa a la última fila y da jaques por detrás: el rey atacante ya no tiene dónde esconderse.",
      },
      {
        heading: "Lucena (ganar): construir el puente",
        body:
          "Si el rey atacante está delante de su peón en la séptima y el rey rival está cortado, se gana «construyendo un puente»: la torre va a la cuarta fila para luego interponerse ante los jaques laterales del rival.",
        fen: "1K1k4/1P6/8/8/8/8/r7/2R5 w - - 0 1",
      },
    ],
    checks: [
      {
        kind: "choice",
        question: "En la defensa Philidor, ¿dónde coloca el defensor su torre mientras el peón no avanza?",
        options: ["En su tercera fila, cortando al rey atacante", "Detrás del peón rival", "En la primera fila desde el inicio", "Junto a su rey"],
        answer: 0,
        explain: "Desde la tercera fila la torre impide que el rey rival avance; solo cuando el peón llega ahí pasa a dar jaques desde atrás.",
      },
      {
        kind: "choice",
        question: "En la posición Lucena, ¿qué idea gana?",
        fen: "1K1k4/1P6/8/8/8/8/r7/2R5 w - - 0 1",
        options: ["Construir un puente con la torre en la cuarta fila", "Cambiar las torres de inmediato", "Llevar el rey a la columna h", "Coronar enseguida aunque se pierda el peón"],
        answer: 0,
        explain: "Tras cortar al rey rival, la torre en la cuarta fila protege al rey de los jaques laterales y el peón corona.",
      },
    ],
  },
  {
    id: "6-menores",
    level: 6,
    title: "Finales de alfiles y caballos",
    summary: "Alfil de color equivocado, alfiles de distinto color, caballo contra peones.",
    category: "endgame",
    sections: [
      {
        heading: "El alfil de color equivocado",
        body:
          "Rey, alfil y peón de torre contra rey: si la casilla de coronación es del color contrario al alfil y el rey defensor llega a la esquina, es tablas. El atacante no puede expulsarlo.",
        fen: "7k/8/6K1/7P/8/3B4/8/8 w - - 0 1",
      },
      {
        heading: "Caballos y alfiles",
        body:
          "El alfil es mejor en posiciones abiertas con peones en ambos flancos; el caballo, en posiciones cerradas o con peones en un solo flanco. Un caballo tiene muchas dificultades para frenar un peón de torre.",
      },
    ],
    checks: [
      {
        kind: "choice",
        question: "Rey, alfil de casillas blancas y peón h contra rey en h8. ¿Resultado?",
        fen: "7k/8/6K1/7P/8/3B4/8/8 w - - 0 1",
        options: ["Tablas: el alfil no controla h8 (casilla negra)", "Ganan blancas fácilmente", "Ganan negras", "Gana quien mueva"],
        answer: 0,
        explain: "h8 es una casilla negra: el alfil de casillas blancas nunca podrá expulsar de ahí al rey. Es el alfil de color equivocado.",
      },
      {
        kind: "choice",
        question: "¿En qué tipo de posición suele ser mejor el alfil que el caballo?",
        options: ["Abierta, con peones en ambos flancos", "Cerrada, con cadenas de peones bloqueadas", "Con todos los peones en un flanco", "Siempre es igual"],
        answer: 0,
        explain: "El largo alcance del alfil brilla cuando hay líneas abiertas y objetivos lejanos.",
      },
    ],
  },
  {
    id: "6-conversion",
    level: 6,
    title: "Técnica de conversión de ventajas",
    summary: "Cómo ganar una posición ganada sin dar opciones.",
    category: "endgame",
    sections: [
      {
        heading: "El método",
        body:
          "1) Elimina el contrajuego del rival antes de avanzar. 2) Activa el rey. 3) Crea un peón pasado (o un segundo frente de ataque). 4) No te apresures: si no hay prisa, mejora las piezas. 5) Calcula los finales de peones antes de entrar en ellos. La mayoría de partidas ganadas que se escapan se pierden por prisa o por descuidar las amenazas rivales.",
      },
    ],
    checks: [
      {
        kind: "choice",
        question: "Tienes un final con un peón de ventaja. ¿Qué es lo primero?",
        options: ["Neutralizar el contrajuego rival y activar el rey", "Avanzar el peón pasado sin mirar nada", "Ofrecer tablas", "Cambiar todos los peones"],
        answer: 0,
        explain: "Sin contrajuego rival, el peón de más termina decidiendo; con prisa, el rival encuentra recursos.",
      },
      {
        kind: "choice",
        question: "Con ventaja, ¿qué principio describe «no te apresures»?",
        options: ["Si el rival no tiene contrajuego, mejora tus piezas antes de forzar", "Juega siempre la jugada más rápida", "Cambia las damas en cualquier caso", "Avanza todos los peones a la vez"],
        answer: 0,
        explain: "El defensor no puede mejorar su posición; tú sí. Cada mejora hace más fácil el golpe final.",
      },
    ],
  },

  // ───────────────────────── NIVEL 7 — ALTO RENDIMIENTO ─────────────────────────
  {
    id: "7-calculo",
    level: 7,
    title: "Cálculo de variantes",
    summary: "Candidatas, árbol de variantes y comprobación final.",
    category: "calculation",
    sections: [
      {
        heading: "Método",
        body:
          "1) Enumera jugadas candidatas (2-4), empezando por las forzantes. 2) Calcula cada una hasta una posición tranquila que puedas evaluar. 3) No vuelvas a calcular la misma línea una y otra vez: decide. 4) Antes de mover, haz una comprobación de seguridad: ¿qué jaques, capturas y amenazas tiene el rival tras mi jugada?",
        fen: "r1b2k1r/ppp1bppp/8/1B1Q4/5q2/2P5/PPP2PPP/R3R1K1 w - - 1 1",
      },
    ],
    checks: [
      {
        kind: "move",
        question: "Mate en dos. Revisa las jugadas más forzantes, incluso las que parecen imposibles.",
        fen: "r1b2k1r/ppp1bppp/8/1B1Q4/5q2/2P5/PPP2PPP/R3R1K1 w - - 1 1",
        accept: ["d5d8"],
        explain: "Dd8+!! Axd8 Te8#: la dama desvía al alfil que defendía e8 y la torre da mate en la última fila.",
        engineVerified: true,
      },
      {
        kind: "choice",
        question: "¿Qué es lo último que debes hacer antes de jugar una jugada calculada?",
        options: ["Una comprobación de seguridad: jaques, capturas y amenazas del rival", "Recalcular toda la variante desde el principio", "Mirar el reloj del rival", "Nada, si ya calculaste"],
        answer: 0,
        explain: "La comprobación final atrapa el error más frecuente: olvidar una respuesta forzante del rival.",
      },
    ],
  },
  {
    id: "7-evaluacion-profilaxis",
    level: 7,
    title: "Evaluación de posiciones y pensamiento profiláctico",
    summary: "Qué mirar para evaluar, y cómo frenar los planes del rival antes de que aparezcan.",
    category: "strategy",
    sections: [
      {
        heading: "Evaluar",
        body:
          "Los factores, por orden de urgencia: seguridad de los reyes, material, actividad de las piezas, estructura de peones y espacio. Una ventaja dinámica (desarrollo, iniciativa) desaparece si no se usa; una estática (estructura, material) dura.",
      },
      {
        heading: "Profilaxis",
        body:
          "Pregunta en cada jugada: ¿qué quiere hacer mi rival? Si su plan es peligroso, una jugada que lo impida a tiempo vale más que avanzar el tuyo. Los grandes jugadores ganan muchas partidas impidiendo, no atacando.",
      },
    ],
    checks: [
      {
        kind: "choice",
        question: "¿Qué factor suele ser el más urgente al evaluar?",
        options: ["La seguridad de los reyes", "El número de peones en el flanco de dama", "Quién tiene el alfil de casillas blancas", "Quién tiene más espacio"],
        answer: 0,
        explain: "Un ataque contra el rey puede decidir la partida en pocas jugadas, por encima de cualquier ventaja a largo plazo.",
      },
      {
        kind: "choice",
        question: "¿Qué pregunta define el pensamiento profiláctico?",
        options: ["¿Qué quiere hacer mi rival y cómo lo impido?", "¿Cuál es mi mejor ataque?", "¿Qué pieza puedo cambiar?", "¿Cuánto tiempo me queda?"],
        answer: 0,
        explain: "La profilaxis empieza por entender el plan del rival.",
      },
    ],
  },
  {
    id: "7-competicion",
    level: 7,
    title: "Gestión del tiempo, psicología y preparación",
    summary: "Rendir en partidas reales: reloj, emociones y preparación de rivales.",
    category: "strategy",
    sections: [
      {
        heading: "El reloj",
        body:
          "Reparte el tiempo: juega rápido las jugadas conocidas y las obvias, y piensa en los momentos críticos (cambios de estructura, sacrificios, transiciones al final). Evita gastar mucho tiempo en la apertura. En apuros de tiempo, juega jugadas seguras y simples.",
      },
      {
        heading: "Psicología y preparación",
        body:
          "Tras un error, la mayor amenaza es el siguiente error: respira, reevalúa la posición como si fuera nueva. Prepara tus partidas revisando las aperturas del rival y tus propias estadísticas (esta app registra tus aperturas y tus errores típicos). Analiza siempre tus partidas, sobre todo las perdidas.",
      },
    ],
    checks: [
      {
        kind: "choice",
        question: "¿Dónde conviene invertir más tiempo de reflexión?",
        options: ["En los momentos críticos: transiciones, sacrificios, cambios de estructura", "En las primeras jugadas conocidas", "En jugadas forzadas obvias", "Repartido por igual en cada jugada"],
        answer: 0,
        explain: "Las decisiones irreversibles merecen el tiempo; las obvias no.",
      },
      {
        kind: "choice",
        question: "Acabas de cometer un error. ¿Qué actitud ayuda más?",
        options: ["Reevaluar la posición como si fuera nueva y buscar la mejor defensa", "Rendirse", "Jugar rápido para olvidar", "Buscar complicaciones sin calcular"],
        answer: 0,
        explain: "La posición actual es la única que importa; muchos errores se recuperan con buena defensa.",
      },
    ],
  },
];
