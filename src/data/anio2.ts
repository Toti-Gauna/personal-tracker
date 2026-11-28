/**
 * v13 · el backlog del año 2 (data/anio2.json): lo que quedó fuera del año 1, en el orden de v12.4 y sin fechas. Nada se borró.
 * Se carga recién cuando se abre la página Año 2, para no pesar en la carga inicial.
 */
import type { Anio2Plan } from './plan-extendido';

export interface Anio2Datos {
  nota: string;
  plan: Anio2Plan;
  /** Slots comerciales y herramientas que pasan al año 2. */
  fondo: { comerciales?: unknown[]; herramientas?: unknown[]; versionesHerramientas?: unknown[] };
}

export const cargarAnio2 = async (): Promise<Anio2Datos> => (await import('../../data/anio2.json')).default as unknown as Anio2Datos;
