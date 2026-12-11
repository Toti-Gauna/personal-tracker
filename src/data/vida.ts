/**
 * v13 · las metas de vida del año (sección 2 del plan): el peso (110 → 97 → 84 → 80 kg, una pesada cada domingo), las ofertas
 * (la primera antes del 31 may, un contrato firmado de USD 3 a 5 mil antes del 31 ago) y las cuatro revisiones trimestrales
 * (28 feb, 31 may, 31 ago y 29 nov de 2027). Los hitos son fechas de revisión, no predicciones. Puro.
 */
import { addDays } from './time';
import { V13, pesoObjetivo, type PuntoPeso, type Revision } from './v13';

export type { PuntoPeso, Revision };
export const PUNTOS_PESO = V13.vida.peso.puntos;
export const REVISIONES = V13.vida.revisiones;
export const PESO_INICIAL = V13.vida.peso.inicio;
export const FECHA_PRIMERA_OFERTA = V13.vida.economico.primeraOferta;
export const FECHA_CONTRATO = V13.vida.economico.contratoFirmado;
export { pesoObjetivo };

/** El punto de control de peso que cae justo ese día, si hay uno. */
export const chequeoDelDia = (fecha: string): PuntoPeso | undefined => PUNTOS_PESO.find((p) => p.fecha === fecha);
/** El próximo punto de control de peso (hoy incluido). */
export const proximoChequeo = (hoy: string): PuntoPeso | undefined => PUNTOS_PESO.find((p) => p.fecha >= hoy);

/** Cuánto falta (o sobra) para el peso que toca ese día: negativo es que estás por debajo del objetivo. */
export function estadoPeso(kg: number, fecha: string) {
  const objetivo = pesoObjetivo(fecha);
  const diferencia = Math.round((kg - objetivo) * 10) / 10;
  return { objetivo, diferencia, alDia: diferencia <= 0 };
}

/** Si el ritmo que pedís pasa de 1 kg por semana, antes va un chequeo médico. */
export const kgPorSemana = (kgAntes: number, fechaAntes: string, kgAhora: number, fechaAhora: string) => {
  const sem = (Date.parse(`${fechaAhora}T00:00:00Z`) - Date.parse(`${fechaAntes}T00:00:00Z`)) / (7 * 864e5);
  return sem > 0 ? Math.round(((kgAntes - kgAhora) / sem) * 10) / 10 : 0;
};
export const RITMO_MAXIMO = V13.vida.peso.kgPorSemana;

/** La revisión trimestral de ese día, si cae una. */
export const revisionDelDia = (fecha: string): Revision | undefined => REVISIONES.find((r) => r.fecha === fecha);
/** La próxima revisión trimestral (hoy incluido) y la anterior (para el período que cierra). */
export const proximaRevision = (hoy: string): Revision | undefined => REVISIONES.find((r) => r.fecha >= hoy);
export const periodoDeRevision = (r: Revision): { desde: string; hasta: string } => {
  const i = REVISIONES.findIndex((x) => x.fecha === r.fecha);
  return { desde: i > 0 ? addDays(REVISIONES[i - 1].fecha, 1) : '2026-12-12', hasta: r.fecha };
};

/** ¿Es domingo? Día de pesada. */
export const esDiaDePesada = (fecha: string) => new Date(`${fecha}T12:00:00Z`).getUTCDay() === 0;
