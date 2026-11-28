/**
 * v13 · lo que es nuevo del plan de un año (29 nov 2026 → 29 nov 2027): las dos plantillas de semana, los videos, las metas de vida
 * (peso, revisiones, ofertas), el "Modo empleo" y la "Mejora 48h". Sale de data/v13.json, que genera scripts/plan-v13.mjs desde
 * docs/prompts/plan-v13.md. Hoja de módulos: no importa nada del resto de la app. Puro.
 */
import raw from '../../data/v13.json';

export type PlantillaSemana = 'proyecto' | 'ventana';

export interface PlantillaDef {
  nombre: string;
  /** Horas netas de la pista principal por día de lunes a viernes y en el fin de semana. */
  lv: number;
  finde: number;
  /** El bloque de fondo (secundaria + comercial): de lunes a viernes y el fin de semana, "HH:MM". */
  fondo: { lv: [string, string]; finde: [string, string] };
  /** Horas de producción de videos por semana (solo en ventana). */
  videosSemana?: number;
}

export interface PuntoPeso { fecha: string; kg: number }
export interface Revision { fecha: string; nombre: string }
export interface CaeraPrimero { tipo?: string; id?: string; etiqueta: string }
export interface PasoMejora { id: string; texto: string; min?: number }

export interface V13Doc {
  plan: 'v13';
  plantillas: Record<PlantillaSemana, PlantillaDef> & {
    /** Si el bloque de 12:00 a 14:00 rinde 5 h netas, la ventana pasa a 5 h por día (+3 semanas de colchón). */
    ventanaAlternativa: { lv: number; finde: number; colchonDias: number };
    revisarVentanaTrasSemanas: number;
  };
  videos: { objetivoSemana: number; plataformas: string[]; publican: string[]; shortsDesde: string; series: string[]; estados: string[] };
  vida: {
    peso: { inicio: number; puntos: PuntoPeso[]; kgPorSemana: number };
    economico: { primeraOferta: string; contratoFirmado: string; fondoDeEmergencia: string };
    personal: string[];
    revisiones: Revision[];
  };
  empleo: { horasSemana: number; lv: number; finde: number; caeraPrimero: CaeraPrimero[] };
  mejora48h: { pasos: PasoMejora[]; reglas: string[] };
  recordatorios: { id: string; fecha: string; texto: string }[];
}

export const V13 = raw as unknown as V13Doc;

/** Las plantillas listas para el motor de capacidad: horas netas por día. */
export const TABLA_PLANTILLAS: Record<PlantillaSemana, { lv: number; finde: number }> = {
  proyecto: { lv: V13.plantillas.proyecto.lv, finde: V13.plantillas.proyecto.finde },
  ventana: { lv: V13.plantillas.ventana.lv, finde: V13.plantillas.ventana.finde },
};
/** La ventana a 5 h por día (la alternativa que se sugiere tras 3 semanas si el bloque de 12:00 a 14:00 rinde 5 h). */
export const TABLA_VENTANA_5H: Record<PlantillaSemana, { lv: number; finde: number }> = {
  proyecto: TABLA_PLANTILLAS.proyecto,
  ventana: { lv: V13.plantillas.ventanaAlternativa.lv, finde: V13.plantillas.ventanaAlternativa.finde },
};

/** El peso que toca en una fecha según los puntos de control (recta entre un punto y el siguiente; el primero parte del peso inicial). */
export function pesoObjetivo(fecha: string, hoyInicio = '2026-11-29'): number {
  const ps: PuntoPeso[] = [{ fecha: hoyInicio, kg: V13.vida.peso.inicio }, ...V13.vida.peso.puntos];
  if (fecha <= ps[0].fecha) return ps[0].kg;
  for (let i = 1; i < ps.length; i++) {
    if (fecha <= ps[i].fecha) {
      const a = Date.parse(`${ps[i - 1].fecha}T00:00:00Z`);
      const b = Date.parse(`${ps[i].fecha}T00:00:00Z`);
      const t = (Date.parse(`${fecha}T00:00:00Z`) - a) / (b - a);
      return Math.round((ps[i - 1].kg + (ps[i].kg - ps[i - 1].kg) * t) * 10) / 10;
    }
  }
  return ps[ps.length - 1].kg;
}
