/**
 * v13 · rama "Modo empleo" del plan (sección 1.4): cuando marcás "oferta firmada" con su fecha de inicio, la capacidad baja a ~29 h por
 * semana (3 h de lunes a viernes y 7 h el fin de semana), lo que falta se vuelve a repartir y se sugiere qué cae primero: las ventanas
 * de búsqueda de marca, las certificaciones y Math W3. Se ve la diferencia y no cambia nada hasta que la confirmes. Puro.
 */
import { fijasDeReservas } from './certs-v12';
import { horasDeRama } from './metas-plan';
import { claveHito } from './periodos-plan';
import { PLAN_EXT } from './plan-extendido';
import type { PlanState } from './plan-state';
import { proponerEmpleo, type PropuestaEmpleo } from './reparto';
import type { DayLog, Rama } from './types';

const RAMA_DE: Record<string, Rama> = { proyecto: 'programacion', cert: 'programacion', ventana: 'matematica', ingles: 'ingles', busqueda: 'trabajo' };

/** Las horas que ya hiciste de cada bloque del año 1 (lo tildado como hecho vale todo; si no, lo registrado desde que empezó). */
export function horasHechasPorBloque(days: Record<string, DayLog>, plan: Pick<PlanState, 'hitos' | 'horasManuales'>, hoy: string): Record<string, number> {
  const out: Record<string, number> = {};
  for (const b of PLAN_EXT.bloques) {
    if (!b.fechas || !b.horas) continue;
    if (plan.hitos?.[claveHito.bloque(b.id)]?.hecho) { out[b.id] = b.restante?.horas ?? b.horas; continue; }
    const rama = RAMA_DE[b.tipo];
    const desde = b.restante?.desde ?? b.fechas.inicio;
    if (!rama || desde > hoy) continue;
    const tope = b.restante?.horas ?? b.horas;
    out[b.id] = Math.min(tope, horasDeRama(days, rama, desde, b.fechas.fin < hoy ? b.fechas.fin : hoy, plan.horasManuales));
  }
  return out;
}

/** La propuesta del Modo empleo con lo que ya hiciste y los exámenes reservados como días fijos. */
export function propuestaDelEmpleo(days: Record<string, DayLog>, plan: PlanState, hoy: string, inicio: string): PropuestaEmpleo {
  return proponerEmpleo(inicio, horasHechasPorBloque(days, plan, hoy), fijasDeReservas(plan), hoy);
}

/** ¿Hay una propuesta que cambia algo? */
export const cambiaAlgo = (p: PropuestaEmpleo) => p.diferencias.length > 0 || p.caen.length > 0;
