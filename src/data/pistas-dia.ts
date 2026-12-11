/**
 * v12.4 · qué corre de fondo cada día. v13: las dos pistas de fondo (apps secundarias y slots comerciales) comparten UN bloque de 2 h
 * por día (15:00 a 17:00 en semana de proyecto y el fin de semana, 14:00 a 16:00 en semana de ventana) que ya está dentro de la plantilla
 * del día, nunca después. Cuando ninguna de las dos tiene algo activo (o las pausaste a mano las dos), esas 2 h vuelven a la principal;
 * si queda una sola, el bloque sigue siendo de ella. En cada día libre fijo no corre ninguna.
 * Hoja de módulos: la usan la capacidad (`capacidad.ts`) y lo de fondo (`fondo.ts`). Puro.
 */
import type { Ajustes } from './routines';
import { DIAS_LIBRES, EXTRAS_FOCO, PAUSAS_FONDO, V122, type Comercial, type Secundaria } from './v12-2';

export type PistaFondo = 'secundaria' | 'comercial';

export interface FondoActivo {
  secundaria: { app: Secundaria; version: string }[];
  comercial: Comercial | null;
  pausa: (typeof PAUSAS_FONDO)[number] | null;
}

/** Qué corre de fondo una fecha (en una pausa fija, nada: se ve la pausa). */
export function fondoEn(fecha: string): FondoActivo {
  const pausa = PAUSAS_FONDO.find((p) => p.inicio <= fecha && fecha <= p.fin) ?? null;
  if (pausa) return { secundaria: [], comercial: null, pausa };
  return {
    secundaria: V122.secundarias.flatMap((app) => app.versiones.filter((v) => v.inicio <= fecha && fecha <= v.fin).map((v) => ({ app, version: v.id }))),
    comercial: V122.comerciales.find((c) => c.inicio <= fecha && fecha <= c.fin) ?? null,
    pausa: null,
  };
}

/** ¿Ese día es un día libre fijo? (la pausa del 20–26 dic 2027 y los dos descansos: no se trabaja, ni de fondo). */
export const esDiaLibre = (fecha: string) => DIAS_LIBRES.some((d) => d.inicio <= fecha && fecha <= d.fin);

/** v14 · lo que se arma de paso en el bloque de fondo ese día: las herramientas con ventana propia (Alawys v0.1, del 12 al 18 dic) con su nombre y versión. */
export const herramientasDeFondo = (fecha: string): string[] =>
  V122.herramientas.flatMap((h) => h.versiones.filter((v) => v.donde === 'fecha' && !!v.hasta && v.fecha! <= fecha && fecha <= v.hasta).map((v) => `${h.nombre} v${v.id}`));

/** Las pistas de fondo con algo activo ese día, sin las que pausaste a mano. */
export function pistasActivas(fecha: string, pausadas: readonly PistaFondo[] = []): PistaFondo[] {
  const f = fondoEn(fecha);
  const out: PistaFondo[] = [];
  if (f.secundaria.length && !pausadas.includes('secundaria')) out.push('secundaria');
  if (f.comercial && !pausadas.includes('comercial')) out.push('comercial');
  return out;
}

/** v13 · las horas del bloque de fondo que comparten las dos pistas (por día). */
export const HORAS_BLOQUE_FONDO = 2;

/** Las horas de fondo de un día: las 2 h del bloque compartido si alguna pista está activa; 0 si no corre ninguna (esas 2 h vuelven a la principal). */
export const horasDeFondo = (fecha: string, pausadas: readonly PistaFondo[] = []): number => (esDiaLibre(fecha) || !pistasActivas(fecha, pausadas).length ? 0 : HORAS_BLOQUE_FONDO);

/** Las horas de la principal que un día se llevan las extras del plan (Alawys v0.1: 1 h por día de PetrIA, del 5 al 11 dic 2026). */
export const horasExtras = (fecha: string): number => (esDiaLibre(fecha) ? 0 : EXTRAS_FOCO.filter((x) => x.inicio <= fecha && fecha <= x.fin).reduce((s, x) => s + x.horas, 0));

/**
 * v13 · las horas que cada pista usa de su bloque compartido un día: con las dos activas, 1 h cada una; con una sola, las 2 h son de ella;
 * con ninguna, nada (el bloque vuelve a la principal).
 */
export function horasPorPista(fecha: string, pausadas: readonly PistaFondo[] = []): Record<PistaFondo, number> {
  const act = pistasActivas(fecha, pausadas);
  const cada = act.length ? HORAS_BLOQUE_FONDO / act.length : 0;
  return { secundaria: act.includes('secundaria') ? cada : 0, comercial: act.includes('comercial') ? cada : 0 };
}

/** La fase de un slot comercial un día: los primeros 7 días son de build; del día 8 en adelante, de venta (los de 7 días o menos, solo build). */
export const faseComercial = (c: Comercial, fecha: string): 'build' | 'venta' => (c.venta && c.venta.inicio <= fecha && fecha <= c.venta.fin ? 'venta' : 'build');
/** El nombre de un slot comercial: la marca, el rubro si todavía no hay marca o "a definir". */
export const nombreSlot = (c: Pick<Comercial, 'n' | 'marca' | 'sector'>, elegida?: string) => `#${c.n} ${c.marca ?? elegida ?? c.sector ?? 'a definir'}`;

/**
 * v12.4 · lo que corre de fondo ese día, en la forma que pide la rutina del día (`Ajustes.fondo`). Lo pausado a mano (el uso de Claude)
 * se ve como sin nada activo: su hora vuelve a la principal. `pausados` son ids de apps y slots pausados desde esa fecha.
 */
export function fondoParaRutina(fecha: string, pausados: Record<string, string | undefined> = {}, elegidas: Record<string, string | undefined> = {}): NonNullable<Ajustes['fondo']> {
  const f = fondoEn(fecha);
  const activo = (id: string) => !(pausados[id] && pausados[id]! <= fecha);
  const app = f.secundaria.find((x) => activo(x.app.id));
  const slot = f.comercial && activo(f.comercial.id) ? f.comercial : null;
  return {
    secundaria: app ? { nombre: `${app.app.nombre} v${app.version}`, ...(herramientasDeFondo(fecha).length ? { tambien: herramientasDeFondo(fecha) } : {}) } : false,
    comercial: slot ? { nombre: nombreSlot(slot, elegidas[slot.id]), fase: faseComercial(slot, fecha) } : false,
  };
}
