/**
 * v13 · protocolo "Mejora 48h" (sección 5): después de una invitación a entrevista, 48 h para armar una mejora de lo que hace esa
 * empresa. Reconocimiento de 30 min (solo información pública) → un flujo mejorado hecho con Alawys o agentes en el bloque de fondo →
 * enlace privado + video de 90 s + 1 página → mostrarlo al final de la entrevista. Puro.
 */
import type { Invitacion } from './plan-state';
import { addDays } from './time';
import { V13 } from './v13';

export const PASOS_MEJORA = V13.mejora48h.pasos;
export const REGLAS_MEJORA = V13.mejora48h.reglas;

export function nuevaInvitacion(id: string, datos: { empresa: string; rol: string; entrevista?: string }, hoy: string): Invitacion {
  return { id, empresa: datos.empresa.trim(), rol: datos.rol.trim(), creada: hoy, ...(datos.entrevista ? { entrevista: datos.entrevista } : {}), hechos: {} };
}

/** Cuándo vencen las 48 h: dos días después de la invitación (o la entrevista, si es antes). */
export function limiteMejora(inv: Pick<Invitacion, 'creada' | 'entrevista'>): string {
  const l = addDays(inv.creada, 2);
  return inv.entrevista && inv.entrevista < l ? inv.entrevista : l;
}

export const pasosHechos = (inv: Pick<Invitacion, 'hechos'>) => PASOS_MEJORA.filter((p) => inv.hechos[p.id]).length;
export const invitacionCompleta = (inv: Pick<Invitacion, 'hechos'>) => pasosHechos(inv) === PASOS_MEJORA.length;
/** El nombre que va en el material: la mejora lleva "concepto no oficial", nunca la marca de la empresa. */
export const ROTULO_MEJORA = 'concepto no oficial, sin relación con la marca';
