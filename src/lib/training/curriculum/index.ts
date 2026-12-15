import { LESSONS_1_3 } from "./levels-1-3";
import { LESSONS_4_7 } from "./levels-4-7";
import type { Lesson, Level } from "./types";

export * from "./types";

export const LEVELS: Level[] = [
  { level: 1, title: "Fundamentos", description: "Reglas completas, valor de las piezas, rey y centro." },
  { level: 2, title: "Fundamentos estratégicos", description: "Desarrollo, centro, estructuras de peones, coordinación." },
  { level: 3, title: "Táctica", description: "Clavadas, ataques dobles, descubiertos, desviaciones, rayos X y combinaciones." },
  { level: 4, title: "Estrategia", description: "Planes, casillas débiles, columnas, alfiles buenos y malos, transiciones." },
  { level: 5, title: "Aperturas", description: "Principios, ideas de las aperturas, repertorio y trampas." },
  { level: 6, title: "Finales", description: "Rey y peones, oposición, torres, piezas menores y conversión." },
  { level: 7, title: "Alto rendimiento", description: "Cálculo, evaluación, profilaxis, tiempo, psicología y preparación." },
];

export const LESSONS: Lesson[] = [...LESSONS_1_3, ...LESSONS_4_7];

export function lessonById(id: string): Lesson | undefined {
  return LESSONS.find((l) => l.id === id);
}
