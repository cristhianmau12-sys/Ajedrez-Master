import type { Lesson } from "./types";

export const LESSONS_1_3: Lesson[] = [
  // ───────────────────────── NIVEL 1 — FUNDAMENTOS ─────────────────────────
  {
    id: "1-piezas",
    level: 1,
    title: "Cómo se mueven y capturan las piezas",
    summary: "El movimiento de cada pieza, cómo captura y qué la hace fuerte o débil.",
    category: "rules",
    sections: [
      {
        heading: "Las piezas de largo alcance",
        body:
          "La torre se mueve en línea recta por filas y columnas; el alfil, en diagonal; la dama combina ambos. Ninguna puede saltar piezas: si algo bloquea la línea, su alcance termina ahí. Por eso estas piezas ganan fuerza cuando la posición se abre y pierden valor cuando están encerradas detrás de sus propios peones.",
        fen: "4k3/8/8/3Q4/8/8/8/4K3 w - - 0 1",
      },
      {
        heading: "El caballo",
        body:
          "El caballo salta en forma de L (dos casillas en una dirección y una en perpendicular) y es la única pieza que puede saltar por encima de otras. Siempre cambia de color de casilla al moverse. En el centro controla hasta 8 casillas; en una esquina solo 2. De ahí el refrán: «caballo en el borde, caballo que se pierde».",
        fen: "4k3/8/8/8/4N3/8/8/4K3 w - - 0 1",
      },
      {
        heading: "El peón y el rey",
        body:
          "El peón avanza una casilla (dos desde su casilla inicial) pero captura en diagonal, una casilla hacia delante. Nunca retrocede. El rey se mueve una casilla en cualquier dirección y jamás puede colocarse en una casilla atacada.",
      },
    ],
    checks: [
      {
        kind: "choice",
        question: "¿Cuántas casillas controla un caballo situado en e4 en un tablero vacío?",
        fen: "4k3/8/8/8/4N3/8/8/4K3 w - - 0 1",
        options: ["4", "6", "8", "12"],
        answer: 2,
        explain: "Desde el centro el caballo llega a 8 casillas: c3, c5, d2, d6, f2, f6, g3 y g5.",
      },
      {
        kind: "move",
        question: "Tu caballo puede capturar la dama negra. Hazlo.",
        fen: "4k3/8/8/3q4/8/4N3/8/4K3 w - - 0 1",
        accept: ["e3d5"],
        explain: "Nxd5: el caballo salta de e3 a d5 y captura la dama, que no estaba defendida.",
        engineVerified: true,
      },
      {
        kind: "choice",
        question: "¿Cómo captura un peón?",
        options: [
          "Hacia delante, en línea recta",
          "En diagonal, una casilla hacia delante",
          "En cualquier dirección, una casilla",
          "Solo al paso",
        ],
        answer: 1,
        explain: "El peón avanza recto pero captura en diagonal hacia delante. Por eso un peón bloqueado de frente no puede capturar la pieza que lo bloquea.",
      },
    ],
  },
  {
    id: "1-jaque-mate",
    level: 1,
    title: "Jaque, jaque mate y tablas",
    summary: "Cuándo termina la partida: mate, ahogado, repetición, 50 jugadas y material insuficiente.",
    category: "rules",
    sections: [
      {
        heading: "Jaque y cómo salir de él",
        body:
          "Un rey atacado está en jaque. Solo hay tres formas de salir: mover el rey a una casilla segura, capturar la pieza que da jaque, o interponer una pieza en la línea del jaque (imposible contra un caballo o un peón). Si no existe ninguna, es jaque mate y la partida termina.",
      },
      {
        heading: "El mate del pasillo",
        body:
          "Un rey enrocado detrás de sus tres peones sin mover puede quedar atrapado en su primera fila: una torre o dama que llega a esa fila da mate. Por eso a veces se juega h3 (o h6) para dar «aire» al rey.",
        fen: "6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1",
        arrows: [["a1", "a8"]],
      },
      {
        heading: "Las tablas",
        body:
          "Ahogado: el bando al turno no está en jaque pero no tiene jugadas legales. Es tablas, no victoria; cuidado al tener mucha ventaja. También son tablas la triple repetición de una posición, 50 jugadas sin capturas ni movimientos de peón, el material insuficiente (por ejemplo rey contra rey y alfil) y el acuerdo mutuo.",
        fen: "7k/5Q2/6K1/8/8/8/8/8 b - - 0 1",
      },
    ],
    checks: [
      {
        kind: "move",
        question: "Da jaque mate en una jugada.",
        fen: "6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1",
        accept: ["a1a8"],
        explain: "Ta8#: el rey negro no puede escapar porque sus propios peones le quitan las casillas de la segunda fila.",
        engineVerified: true,
      },
      {
        kind: "choice",
        question: "Juegan negras. ¿Cómo termina la partida?",
        fen: "7k/5Q2/6K1/8/8/8/8/8 b - - 0 1",
        options: ["Ganan blancas por mate", "Tablas por ahogado", "Tablas por material insuficiente", "La partida continúa"],
        answer: 1,
        explain: "El rey negro no está en jaque y no tiene ninguna casilla legal: es ahogado y la partida es tablas.",
      },
      {
        kind: "move",
        question: "Da mate en una (sin ahogar al rival).",
        fen: "k7/8/1QK5/8/8/8/8/8 w - - 0 1",
        accept: ["b6b7"],
        explain: "Db7#: la dama, protegida por el rey en c6, ataca a8 y le quita todas las casillas. Cuidado con jugadas como Dc7, que ahogan.",
        engineVerified: true,
      },
    ],
  },
  {
    id: "1-especiales",
    level: 1,
    title: "Enroque, promoción y captura al paso",
    summary: "Las tres reglas especiales y sus condiciones exactas.",
    category: "rules",
    sections: [
      {
        heading: "Enroque",
        body:
          "El rey se mueve dos casillas hacia una torre y la torre salta al otro lado. Condiciones: ni el rey ni esa torre se han movido, no hay piezas entre ellos, el rey no está en jaque, y ni la casilla que atraviesa ni la de destino están atacadas. Enrocar pone al rey a salvo y conecta las torres en una sola jugada.",
        fen: "r3k2r/pppq1ppp/2npbn2/2b1p3/2B1P3/2NPBN2/PPPQ1PPP/R3K2R w KQkq - 0 1",
      },
      {
        heading: "Promoción",
        body:
          "Un peón que llega a la última fila se transforma en dama, torre, alfil o caballo. Casi siempre se elige dama; a veces un caballo da jaque doble o una torre evita un ahogado.",
      },
      {
        heading: "Captura al paso",
        body:
          "Si un peón avanza dos casillas y queda al lado de un peón rival en su quinta fila, ese peón rival puede capturarlo como si hubiera avanzado una sola casilla. Solo se permite en la jugada inmediatamente siguiente.",
        fen: "4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1",
        arrows: [["e5", "d6"]],
      },
    ],
    checks: [
      {
        kind: "move",
        question: "Las negras acaban de jugar ...d7-d5. Captura al paso.",
        fen: "4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1",
        accept: ["e5d6"],
        explain: "exd6 a.p.: tu peón de e5 captura el peón de d5 moviéndose a d6.",
      },
      {
        kind: "move",
        question: "Pon tu rey a salvo enrocando corto.",
        fen: "r3k2r/pppq1ppp/2npbn2/2b1p3/2B1P3/2NPBN2/PPPQ1PPP/R3K2R w KQkq - 0 1",
        accept: ["e1g1"],
        explain: "O-O: el rey va a g1 y la torre a f1. El rey queda protegido por los peones f2, g2 y h2.",
      },
      {
        kind: "choice",
        question: "¿En cuál de estos casos NO puedes enrocar?",
        options: [
          "Tu torre de a1 está atacada",
          "La casilla f1 por la que pasa el rey está atacada",
          "Ya moviste tu dama",
          "Tu rival ya enrocó",
        ],
        answer: 1,
        explain: "El rey no puede atravesar ni llegar a una casilla atacada. Que la torre esté atacada no impide enrocar.",
      },
      {
        kind: "move",
        question: "Corona tu peón con jaque.",
        fen: "8/P7/8/8/8/k7/8/1K6 w - - 0 1",
        accept: ["a7a8q"],
        explain: "a8=D+: la nueva dama da jaque por la columna a y el final está ganado.",
        engineVerified: true,
      },
    ],
  },
  {
    id: "1-valor",
    level: 1,
    title: "Valor relativo de las piezas",
    summary: "Peón 1, caballo 3, alfil 3, torre 5, dama 9: cómo usarlo para decidir cambios.",
    category: "rules",
    sections: [
      {
        heading: "La escala clásica",
        body:
          "Peón = 1, caballo = 3, alfil = 3, torre = 5, dama = 9. El rey no tiene valor numérico porque perderlo es perder la partida. Estos números son una guía: una pieza activa vale más que una pasiva, y la pareja de alfiles suele valer algo más que alfil y caballo.",
      },
      {
        heading: "Contar antes de cambiar",
        body:
          "Antes de capturar, cuenta: ¿cuántas veces atacas y cuántas defiende el rival? ¿Qué entregas y qué recibes? Si capturas con una pieza que vale menos que la capturada, sueles ganar aunque te la recapturen.",
      },
    ],
    checks: [
      {
        kind: "choice",
        question: "¿Te conviene cambiar tu torre por un alfil y un peón del rival?",
        options: ["Sí, ganas material", "No, pierdes aproximadamente un punto", "Es exactamente igual", "Depende solo del turno"],
        answer: 1,
        explain: "Torre (5) contra alfil + peón (3 + 1 = 4): en principio pierdes un punto de material.",
      },
      {
        kind: "move",
        question: "Tu peón de d4 puede capturar dos piezas. Elige la mejor captura.",
        fen: "4k3/8/8/2q1r3/3P4/8/8/6K1 w - - 0 1",
        accept: ["d4c5"],
        explain: "dxc5 gana la dama (9) en lugar de la torre (5).",
        engineVerified: true,
      },
      {
        kind: "choice",
        question: "¿Qué vale más en la mayoría de posiciones?",
        options: ["Dos torres", "Una dama", "Tres piezas menores siempre", "Un caballo y un alfil"],
        answer: 0,
        explain: "Dos torres suman 10 puntos frente a los 9 de la dama; caballo y alfil suman 6.",
      },
    ],
  },
  {
    id: "1-rey-centro",
    level: 1,
    title: "Protección del rey y control del centro",
    summary: "Las dos ideas que guían las primeras jugadas de cualquier partida.",
    category: "opening",
    sections: [
      {
        heading: "Por qué importa el centro",
        body:
          "Las casillas d4, e4, d5 y e5 están a la misma distancia de todo el tablero. Las piezas colocadas o que influyen en el centro llegan rápido a cualquier flanco. Por eso las mejores primeras jugadas (1.e4, 1.d4, 1.Cf3, 1.c4) luchan por esas casillas.",
        fen: "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1",
      },
      {
        heading: "El rey en la apertura",
        body:
          "Con muchas piezas en el tablero, el rey en el centro es un blanco: cuando se abren columnas centrales queda expuesto. La regla práctica: desarrolla las piezas menores y enroca en las primeras 10 jugadas.",
      },
    ],
    checks: [
      {
        kind: "move",
        question: "Primera jugada: ocupa el centro con un peón.",
        fen: "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
        accept: ["e2e4", "d2d4"],
        explain: "1.e4 o 1.d4 ocupan el centro y abren líneas para la dama y un alfil.",
      },
      {
        kind: "choice",
        question: "¿Cuál de estas primeras jugadas contribuye menos al centro?",
        options: ["1.e4", "1.d4", "1.Cf3", "1.h4"],
        answer: 3,
        explain: "1.h4 no controla ninguna casilla central ni desarrolla piezas.",
      },
      {
        kind: "choice",
        question: "¿Cuál es la principal razón para enrocar pronto?",
        options: [
          "Ganar un tiempo de desarrollo",
          "Poner el rey a salvo y conectar las torres",
          "Es obligatorio antes de la jugada 10",
          "Para poder mover la dama",
        ],
        answer: 1,
        explain: "El enroque aleja al rey del centro, donde se abren líneas, y activa una torre.",
      },
    ],
  },

  // ───────────────────── NIVEL 2 — FUNDAMENTOS ESTRATÉGICOS ─────────────────────
  {
    id: "2-desarrollo",
    level: 2,
    title: "Desarrollo de piezas",
    summary: "Sacar las piezas a casillas activas, con tiempo y sin mover dos veces la misma.",
    category: "opening",
    sections: [
      {
        heading: "Las reglas del desarrollo",
        body:
          "1) Caballos antes que alfiles, a casillas que miren al centro (f3, c3, f6, c6). 2) No muevas la misma pieza dos veces sin motivo. 3) No saques la dama demasiado pronto: será atacada y perderás tiempos. 4) Enroca. 5) Conecta las torres. Cada jugada de apertura debería mejorar una pieza o el control del centro.",
        fen: "r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3",
      },
      {
        heading: "Contar tiempos",
        body:
          "Si tras 8 jugadas tu rival tiene 4 piezas desarrolladas y enrocó, y tú tienes 2, estás «atrasado en desarrollo». En posiciones abiertas eso suele castigarse con un ataque directo.",
      },
    ],
    checks: [
      {
        kind: "move",
        question: "Tras 1.e4 e5 2.Cf3 Cc6, desarrolla una pieza menor a una buena casilla.",
        fen: "r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3",
        accept: ["f1c4", "f1b5", "b1c3"],
        explain: "Ac4 (Italiana), Ab5 (Española) o Cc3 desarrollan con influencia en el centro.",
      },
      {
        kind: "choice",
        question: "Tras 1.e4 e5 2.Cc3, las negras juegan 2...Dh4?!. ¿Cuál es el problema principal?",
        options: [
          "La dama queda expuesta y las blancas ganan tiempos atacándola",
          "La dama queda clavada",
          "Es ilegal",
          "Pierde el enroque",
        ],
        answer: 0,
        explain: "3.Cf3 desarrolla atacando la dama: las negras tendrán que moverla otra vez y las blancas ganan tiempos de desarrollo.",
      },
      {
        kind: "choice",
        question: "¿Qué jugada respeta mejor los principios de desarrollo tras 1.e4 e5?",
        options: ["2.Cf3", "2.a4", "2.Dh5", "2.Re2"],
        answer: 0,
        explain: "2.Cf3 desarrolla una pieza, ataca e5 y prepara el enroque.",
      },
    ],
  },
  {
    id: "2-centro-espacio",
    level: 2,
    title: "Ocupación del centro, espacio y movilidad",
    summary: "Peones centrales, ventaja de espacio y cómo afecta a la movilidad de las piezas.",
    category: "strategy",
    sections: [
      {
        heading: "Centro de peones",
        body:
          "Dos peones en d4 y e4 (o d5 y e5) forman un centro fuerte que quita casillas al rival. Pero un centro debe estar apoyado por piezas: si no, se convierte en blanco de ataque. Las aperturas hipermodernas (como la defensa India de Rey) dejan que el rival ocupe el centro para atacarlo después.",
        fen: "rnbqkb1r/pppppp1p/5np1/8/2PPP3/8/PP3PPP/RNBQKBNR b KQkq - 0 3",
      },
      {
        heading: "Espacio y movilidad",
        body:
          "Quien tiene más espacio tiene más casillas para maniobrar. Quien tiene menos espacio debe cambiar piezas para no ahogarse y buscar rupturas de peón (por ejemplo ...c5 o ...f5) para liberar su juego.",
      },
    ],
    checks: [
      {
        kind: "choice",
        question: "Tienes menos espacio y tus piezas se estorban. ¿Qué plan suele ayudar?",
        options: ["Cambiar piezas y buscar una ruptura de peón", "Evitar todos los cambios", "Mover el rey al centro", "Avanzar todos los peones del flanco de rey"],
        answer: 0,
        explain: "Con poco espacio, cada cambio deja más sitio a las piezas restantes, y una ruptura abre líneas.",
      },
      {
        kind: "choice",
        question: "¿Qué hace que un centro de peones sea débil?",
        options: ["Que no esté apoyado por piezas", "Que esté en casillas negras", "Tener dos peones centrales", "Haber enrocado"],
        answer: 0,
        explain: "Un centro sin apoyo de piezas puede ser atacado y destruido; con apoyo, restringe al rival.",
      },
    ],
  },
  {
    id: "2-estructuras",
    level: 2,
    title: "Estructuras de peones básicas",
    summary: "Islas, peones aislados, doblados, retrasados y pasados.",
    category: "strategy",
    sections: [
      {
        heading: "Debilidades de peón",
        body:
          "Peón aislado: no tiene peones propios en columnas vecinas, así que solo lo pueden defender piezas. Peones doblados: dos peones en la misma columna; se estorban y no se protegen entre sí. Peón retrasado: se quedó atrás respecto a sus vecinos y no puede avanzar con seguridad. Cuantas más «islas» de peones, más difícil defenderlas.",
        fen: "4k3/pp3ppp/8/8/3P4/2P5/P1P2PPP/4K3 w - - 0 1",
      },
      {
        heading: "El peón pasado",
        body:
          "Un peón sin peones rivales delante ni en columnas vecinas es pasado: nada salvo las piezas puede frenarlo. En los finales suele decidir la partida. Regla clásica: los peones pasados deben avanzar.",
      },
    ],
    checks: [
      {
        kind: "choice",
        question: "En esta posición, ¿qué debilidad tienen los peones blancos de c2 y c3?",
        fen: "4k3/pp3ppp/8/8/3P4/2P5/P1P2PPP/4K3 w - - 0 1",
        options: ["Son peones doblados", "Son peones pasados", "Son peones colgantes", "No tienen debilidad"],
        answer: 0,
        explain: "Están en la misma columna: son peones doblados y no se protegen entre sí.",
      },
      {
        kind: "choice",
        question: "¿Cuántas islas de peones tienen las blancas en la posición anterior (a2; c2, c3, d4; f2, g2, h2)?",
        fen: "4k3/pp3ppp/8/8/3P4/2P5/P1P2PPP/4K3 w - - 0 1",
        options: ["1", "2", "3", "4"],
        answer: 2,
        explain: "Tres islas: a; c-d; f-g-h. La columna b y la e separan los grupos.",
      },
      {
        kind: "choice",
        question: "¿Qué es un peón pasado?",
        options: [
          "Un peón que ya pasó la mitad del tablero",
          "Un peón sin peones rivales delante en su columna ni en las vecinas",
          "Un peón que capturó al paso",
          "Un peón defendido por otro peón",
        ],
        answer: 1,
        explain: "Ningún peón rival puede frenarlo ni capturarlo en su camino a la coronación.",
      },
    ],
  },
  {
    id: "2-coordinacion-rey",
    level: 2,
    title: "Coordinación de piezas y seguridad del rey",
    summary: "Piezas que se protegen entre sí y cómo no debilitar el enroque.",
    category: "king-safety",
    sections: [
      {
        heading: "Piezas que trabajan juntas",
        body:
          "Las piezas coordinadas se defienden mutuamente y atacan los mismos objetivos. Una pieza que no participa (por ejemplo, una torre sin columna o un alfil bloqueado) es como jugar con material de menos. Pregunta clave en cada jugada: ¿cuál es mi peor pieza y cómo la mejoro?",
      },
      {
        heading: "No debilites el enroque",
        body:
          "Mover los peones delante del rey enrocado (g4, h4, f4 tras enrocar corto) crea casillas débiles y abre líneas hacia tu rey. Hazlo solo con un motivo concreto. Si el rival acumula piezas cerca de tu rey, trae defensores antes de que sea tarde.",
        fen: "r1bq1rk1/pppp1ppp/2n2n2/2b1p3/2B1P1P1/2N2N2/PPPP1P1P/R1BQ1RK1 b - g3 0 6",
      },
    ],
    checks: [
      {
        kind: "choice",
        question: "Las blancas acaban de jugar g4 con su rey enrocado en g1. ¿Qué consecuencia tiene?",
        fen: "r1bq1rk1/pppp1ppp/2n2n2/2b1p3/2B1P1P1/2N2N2/PPPP1P1P/R1BQ1RK1 b - g3 0 6",
        options: [
          "Debilita las casillas f3 y h3 y la diagonal hacia el rey",
          "Mejora la seguridad del rey",
          "Prepara el enroque largo",
          "No tiene ninguna consecuencia",
        ],
        answer: 0,
        explain: "El peón de g ya no protege f3 ni h3, y el rey queda más expuesto. Las negras pueden pensar en ...Cxg4.",
      },
      {
        kind: "choice",
        question: "¿Qué pregunta te ayuda más a coordinar tus piezas?",
        options: ["¿Cuál es mi peor pieza y cómo la mejoro?", "¿Qué pieza puedo cambiar ya?", "¿Cuántos peones tengo?", "¿Puedo mover la dama otra vez?"],
        answer: 0,
        explain: "Mejorar la pieza menos activa es el plan más universal cuando no hay tácticas.",
      },
    ],
  },

  // ───────────────────────── NIVEL 3 — TÁCTICA ─────────────────────────
  {
    id: "3-clavadas",
    level: 3,
    title: "Clavadas",
    summary: "Una pieza no puede moverse sin exponer otra más valiosa detrás.",
    category: "tactics",
    sections: [
      {
        heading: "Absoluta y relativa",
        body:
          "En una clavada absoluta, la pieza clavada protege a su rey: moverla es ilegal. En una relativa, protege otra pieza valiosa: puede moverse, pero se pierde lo de detrás. Solo alfiles, torres y damas pueden clavar. Para explotar una clavada, ataca la pieza clavada con más piezas (sobre todo peones), porque no puede huir.",
        fen: "4k3/8/2q5/8/P7/8/8/4KB2 w - - 0 1",
        arrows: [["f1", "b5"]],
      },
    ],
    checks: [
      {
        kind: "move",
        question: "Clava y gana la dama negra.",
        fen: "4k3/8/2q5/8/P7/8/8/4KB2 w - - 0 1",
        accept: ["f1b5"],
        explain: "Ab5: la dama queda clavada contra el rey. Si Dxb5, axb5 y has cambiado un alfil por la dama.",
        engineVerified: true,
      },
      {
        kind: "choice",
        question: "¿Qué piezas pueden crear una clavada?",
        options: ["Solo la dama", "Alfil, torre y dama", "Caballo y alfil", "Todas excepto el rey"],
        answer: 1,
        explain: "Se necesita una pieza que actúe en línea (de largo alcance). El caballo salta, así que no clava.",
      },
      {
        kind: "choice",
        question: "Una pieza rival está clavada a su rey. ¿Cuál es la idea más eficaz?",
        options: ["Atacarla de nuevo, si es posible con un peón", "Cambiar la pieza que clava", "Ignorarla", "Esperar a que el rival enroque"],
        answer: 0,
        explain: "La pieza clavada no puede escapar: cada atacante adicional, sobre todo uno barato, amenaza ganarla.",
      },
    ],
  },
  {
    id: "3-dobles",
    level: 3,
    title: "Ataques dobles",
    summary: "Una sola jugada que crea dos amenazas: el rival solo puede parar una.",
    category: "tactics",
    sections: [
      {
        heading: "La táctica más frecuente",
        body:
          "Un ataque doble amenaza dos objetivos a la vez. El caballo es el especialista porque sus ataques no pueden bloquearse; la dama, por su alcance; y el peón, porque ataca piezas más valiosas que él. Busca piezas rivales sin defensa y el rey: son los objetivos ideales.",
        fen: "r3k3/8/8/1N6/8/8/8/4K3 w - - 0 1",
        arrows: [["b5", "c7"]],
      },
    ],
    checks: [
      {
        kind: "move",
        question: "Gana la torre con un ataque doble.",
        fen: "r3k3/8/8/1N6/8/8/8/4K3 w - - 0 1",
        accept: ["b5c7"],
        explain: "Cc7+: jaque al rey y ataque a la torre de a8. Tras mover el rey, Cxa8.",
        engineVerified: true,
      },
      {
        kind: "move",
        question: "Gana la torre negra con la dama.",
        fen: "r5k1/8/8/8/8/8/8/4K2Q w - - 0 1",
        accept: ["h1d5"],
        explain: "Dd5+: jaque por la diagonal d5-g8 y, a la vez, ataque a la torre de a8 por la diagonal d5-a8. Tras mover el rey, Dxa8.",
        engineVerified: true,
      },
      {
        kind: "move",
        question: "Usa un peón para atacar dos piezas a la vez.",
        fen: "4k3/8/8/2n1b3/8/3PK3/8/8 w - - 0 1",
        accept: ["d3d4"],
        explain: "d4: el peón, defendido por el rey, ataca el caballo de c5 y el alfil de e5. Una de las dos piezas cae.",
        engineVerified: true,
      },
    ],
  },
  {
    id: "3-descubiertos",
    level: 3,
    title: "Ataques descubiertos y jaque doble",
    summary: "Mover una pieza para destapar el ataque de otra.",
    category: "tactics",
    sections: [
      {
        heading: "Dos amenazas con una jugada",
        body:
          "Cuando una pieza propia tapa la línea de una torre, alfil o dama, al moverla se «descubre» un ataque. La pieza que se mueve puede crear su propia amenaza: el rival tendrá que atender ambas. Si las dos piezas dan jaque a la vez es un jaque doble, y la única defensa es mover el rey.",
        fen: "4k3/8/3q4/8/4N3/8/8/4R1K1 w - - 0 1",
        arrows: [
          ["e4", "d6"],
          ["e1", "e8"],
        ],
      },
    ],
    checks: [
      {
        kind: "move",
        question: "Usa un jaque descubierto para ganar la dama.",
        fen: "4k3/8/3q4/8/4N3/8/8/4R1K1 w - - 0 1",
        accept: ["e4d6"],
        explain: "Cxd6+: el caballo captura la dama y a la vez descubre el jaque de la torre de e1 (además el caballo también da jaque: jaque doble).",
        engineVerified: true,
      },
      {
        kind: "choice",
        question: "Ante un jaque doble, ¿cuál es la única defensa posible?",
        options: ["Interponer una pieza", "Capturar una de las piezas que dan jaque", "Mover el rey", "Enrocar"],
        answer: 2,
        explain: "No puedes bloquear ni capturar dos atacantes a la vez: solo queda mover el rey.",
      },
    ],
  },
  {
    id: "3-desviacion",
    level: 3,
    title: "Desviación y sobrecarga",
    summary: "Obligar a un defensor a abandonar su tarea, o explotar que defiende demasiado.",
    category: "tactics",
    sections: [
      {
        heading: "Defensores con demasiado trabajo",
        body:
          "Una pieza sobrecargada defiende dos cosas a la vez; si la obligas a atender una, la otra cae. La desviación es el mecanismo: un sacrificio o una amenaza que aparta al defensor de la casilla clave. Pregunta en cada posición: ¿qué protege cada pieza rival, y qué pasa si la obligo a moverse?",
        fen: "3qr1k1/5ppp/8/8/8/8/4QPPP/4R1K1 w - - 0 1",
      },
    ],
    checks: [
      {
        kind: "move",
        question: "La dama negra defiende la torre de e8 y la primera fila. Explótalo.",
        fen: "3qr1k1/5ppp/8/8/8/8/4QPPP/4R1K1 w - - 0 1",
        accept: ["e2e8"],
        explain: "Dxe8+! Dxe8 Txe8#: la dama negra se ve obligada a recapturar y deja la primera fila sin defensa.",
        engineVerified: true,
      },
      {
        kind: "choice",
        question: "¿Qué significa que una pieza está sobrecargada?",
        options: ["Que está atacada dos veces", "Que tiene que defender dos cosas a la vez", "Que no tiene casillas", "Que está clavada"],
        answer: 1,
        explain: "Si una pieza sostiene dos defensas, basta con forzarla a cumplir una para que la otra se derrumbe.",
      },
    ],
  },
  {
    id: "3-rayos-x",
    level: 3,
    title: "Rayos X (enfilada)",
    summary: "Atacar una pieza valiosa que, al apartarse, deja expuesta otra detrás.",
    category: "tactics",
    sections: [
      {
        heading: "La clavada al revés",
        body:
          "En la enfilada la pieza de delante es la más valiosa (a menudo el rey o la dama). Debe apartarse y entonces se captura la que estaba detrás en la misma línea. Revisa siempre las líneas (filas, columnas y diagonales) donde hay dos piezas rivales alineadas.",
        fen: "8/8/2k4r/8/8/8/8/R5K1 w - - 0 1",
        arrows: [["a1", "a6"]],
      },
    ],
    checks: [
      {
        kind: "move",
        question: "El rey y la torre negros están en la misma fila. Aprovéchalo.",
        fen: "8/8/2k4r/8/8/8/8/R5K1 w - - 0 1",
        accept: ["a1a6"],
        explain: "Ta6+: el rey tiene que salir de la sexta fila y la torre de h6 queda indefensa: Txh6.",
        engineVerified: true,
      },
      {
        kind: "choice",
        question: "¿En qué se diferencia una enfilada de una clavada?",
        options: [
          "En la enfilada la pieza de delante es la más valiosa",
          "La enfilada solo la hace el caballo",
          "No hay diferencia",
          "La clavada siempre da jaque",
        ],
        answer: 0,
        explain: "Clavada: delante la menos valiosa (no quiere moverse). Enfilada: delante la más valiosa (tiene que moverse).",
      },
    ],
  },
  {
    id: "3-combinaciones",
    level: 3,
    title: "Sacrificios y combinaciones",
    summary: "Entregar material para obtener algo mayor: mate o ganancia decisiva.",
    category: "calculation",
    sections: [
      {
        heading: "Jugadas forzadas primero",
        body:
          "Una combinación es una secuencia forzada, casi siempre con jaques, capturas y amenazas, que justifica un sacrificio. Para encontrarlas revisa en orden: jaques, capturas, amenazas (también las que parecen absurdas, como sacrificar la dama). El mate ahogado es un ejemplo clásico: el rey queda rodeado por sus propias piezas y un caballo da mate.",
        fen: "r6k/6pp/8/6N1/8/1Q6/8/6K1 w - - 0 1",
      },
    ],
    checks: [
      {
        kind: "move",
        question: "Mate ahogado en una.",
        fen: "6rk/6pp/8/6N1/8/8/8/6K1 w - - 0 1",
        accept: ["g5f7"],
        explain: "Cf7#: el rey está rodeado por su torre y sus peones; nadie puede capturar el caballo.",
        engineVerified: true,
      },
      {
        kind: "move",
        question: "Empieza la combinación que termina en mate (pista: jaques forzantes y el mate ahogado).",
        fen: "r6k/6pp/8/6N1/8/1Q6/8/6K1 w - - 0 1",
        accept: ["g5f7"],
        explain: "Cf7+ Rg8 Ch6+ (jaque doble con la dama) Rh8 Dg8+!! Txg8 Cf7#. Si 2...Rf8, Df7#. Cada jugada es un jaque: por eso la secuencia es forzada.",
        engineVerified: true,
      },
      {
        kind: "choice",
        question: "¿En qué orden conviene revisar las jugadas candidatas al buscar una combinación?",
        options: ["Jaques, capturas, amenazas", "Desarrollo, enroque, centro", "Amenazas, capturas, jaques", "Jugadas de peón primero"],
        answer: 0,
        explain: "Las jugadas más forzantes limitan las respuestas del rival y se calculan con más seguridad.",
      },
    ],
  },
];
