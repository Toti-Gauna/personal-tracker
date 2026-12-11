import { PLAN, T0_PLAN, bimestreDelPlan, fechaHito } from './plan';
import { acumulado, mejoraDia } from './mejora';
import { addDays, daysBetween } from './time';
import type { DayLog } from './types';

/** Día número N desde que instalaste (el día de la instalación es el 0). */
export const dayNumber = (startDate: string, date: string) => Math.max(0, daysBetween(startDate, date));

/** v14 · el día del año 1: el sábado 12 dic 2026 (T+0) es el día 1. Antes del arranque es 0 o menos. (La instalación sigue en `startDate`: el 16 nov.) */
export const diaDelAnio = (date: string) => daysBetween(fechaHito(PLAN.hitos.find((h) => h.id === 'T+0')!), date) + 1;
/** El rótulo del día: "día 3", o "arranca el 12 dic" antes del día 1. */
export const rotuloDelDia = (date: string) => { const n = diaDelAnio(date); return n >= 1 ? `día ${n}` : 'arranca el 12 dic'; };

/** El bimestre del plan T+18 (desde T0 = startDate) con su nombre: el tuyo o el sugerido. */
export function bimester(startDate: string | undefined, date: string, names: Record<number, string> = {}) {
  const b = bimestreDelPlan(date, startDate || T0_PLAN);
  return { n: b.n, name: names[b.n]?.trim() || PLAN.nombresBimestre[b.n - 1] || `B${b.n}`, week: b.semana, weeks: b.semanas };
}

/** Mejora de ayer (el último día registrado antes de hoy). */
export function mejoraAyer(days: Record<string, DayLog>, date: string) {
  const prev = days[addDays(date, -1)];
  return prev ? mejoraDia(prev) : 0;
}

export function mejoraAcumulada(days: Record<string, DayLog>, upTo: string) {
  return acumulado(
    Object.keys(days)
      .filter((k) => k <= upTo)
      .sort()
      .map((k) => mejoraDia(days[k])),
  );
}

/** Días seguidos con alguna meta cumplida, contando hoy si ya cumpliste una (si no, desde ayer). */
export function racha(days: Record<string, DayLog>, date: string) {
  let n = 0;
  let d = date;
  if (!(days[d] && mejoraDia(days[d]) > 0)) d = addDays(d, -1);
  while (days[d] && mejoraDia(days[d]) > 0) {
    n++;
    d = addDays(d, -1);
  }
  return n;
}
