/**
 * v13 · PetrIA arrancó el 21 nov 2026 y llevaba ~55 h al 28 nov (el plan de un año cuenta desde las 138,5 h que faltan). Para no contar
 * las horas dos veces, la app revisa una sola vez lo que ya tenés registrado del 21 al 28 nov (foco y horas a mano) y, si es menos de
 * lo que dice el plan, ofrece sumar la diferencia como horas a mano, con los números a la vista. Nada se suma solo. Puro.
 */
import { horasDeRama } from './metas-plan';
import type { PlanState } from './plan-state';
import { addDays } from './time';
import type { DayLog } from './types';

export const PETRIA_DESDE = '2026-11-21';
export const PETRIA_HASTA = '2026-11-28';
/** Lo que el plan dice que estaba hecho al 28 nov. */
export const PETRIA_HECHAS = 55;

export interface ChequeoPetria { registradas: number; esperadas: number; falta: number; dias: string[] }

export function chequeoPetria(days: Record<string, DayLog>, manual: PlanState['horasManuales']): ChequeoPetria {
  const registradas = horasDeRama(days, 'programacion', PETRIA_DESDE, PETRIA_HASTA, manual);
  const dias: string[] = [];
  for (let d = PETRIA_DESDE; d <= PETRIA_HASTA; d = addDays(d, 1)) dias.push(d);
  return { registradas, esperadas: PETRIA_HECHAS, falta: Math.max(0, Math.round((PETRIA_HECHAS - registradas) * 10) / 10), dias };
}

/**
 * La diferencia repartida en partes iguales entre los 8 días, sobre lo que ya tiene cada día (las horas a mano mandan sobre el foco de
 * ese día, así que se suma a lo que había: no se pierde nada).
 */
export function sumarDiferencia(days: Record<string, DayLog>, manual: PlanState['horasManuales'], falta: number): Record<string, { programacion?: number; matematica?: number }> {
  const out = { ...(manual ?? {}) } as Record<string, { programacion?: number; matematica?: number }>;
  const dias: string[] = [];
  for (let d = PETRIA_DESDE; d <= PETRIA_HASTA; d = addDays(d, 1)) dias.push(d);
  const parte = falta / dias.length;
  for (const d of dias) {
    const ya = horasDeRama({ [d]: days[d] ?? ({ blocks: [], focus: [] } as unknown as DayLog) }, 'programacion', d, d, manual);
    out[d] = { ...(out[d] ?? {}), programacion: Math.round((ya + parte) * 100) / 100 };
  }
  return out;
}
