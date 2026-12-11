/**
 * Calibración y escenarios del plan T+18 (§3.9 de la v2; ola 27 · v3; ola 33 · v7).
 * v7: las horas de PetrIA están medidas y las de los demás proyectos llevan un factor provisional de 1,5 hasta calibrar con las horas
 * reales de PetrIA 1.0 y 1.1. El factor real/estimado se calcula al publicar la 1.0 y otra vez con la 1.1 (horas reales de programación,
 * del foco o cargadas a mano, contra las horas de esas versiones) y se aplica a lo que viene después de PetrIA. No se recorta: se
 * mueven fechas.
 */
import { HORAS_SEMANA_PLAN } from './capacidad';
import { horasDeRama } from './metas-plan';
import { calendarioVivo, capacidadDelDia } from './plan';
import { PLAN_EXT, type BloqueFechado } from './plan-extendido';
import type { PlanState } from './plan-state';
import { cierreProyecto } from './puertas';
import { addDays } from './time';
import type { DayLog } from './types';
import { versionesFechadas } from './proyectos-v7';

/** Horas de una semana del plan (la unidad del calendario viejo). */
export const HORAS_PROG_SEMANA = HORAS_SEMANA_PLAN;
/** Debajo de esto, el plan va más rápido de lo estimado; arriba de MAX, más lento. */
export const FACTOR_MIN = 0.85;
export const FACTOR_MAX = 1.15;
/**
 * Ola 33 (v7): el factor sale de PetrIA, que es el proyecto medido. Se calcula al publicar la 1.0 y otra vez al publicar la 1.1, y
 * se aplica a lo que viene después de PetrIA (las horas de los demás proyectos llevan un 1,5 provisional hasta esta calibración).
 */
export const PROYECTO_CALIBRA = 'P1';
export const VERSIONES_FACTOR = ['1.0', '1.1'] as const;

export interface HorasBloque { id: string; nombre: string; estimadas: number; reales: number; cerrado: boolean; enCurso: boolean }

const r1 = (x: number) => Math.round(x * 10) / 10;

/** Horas de programación que el calendario puso en un bloque hasta una fecha (todas si ya terminó). */
function horasHechas(b: BloqueFechado, hoy: string) {
  const total = b.horas ?? Math.floor(b.semanas * HORAS_PROG_SEMANA);
  if (hoy < b.inicio) return 0;
  if (hoy >= b.fin) return total;
  let h = 0;
  for (let d = b.inicio; d <= hoy; d = addDays(d, 1)) h += capacidadDelDia(d);
  return Math.min(total, h);
}

/** Horas estimadas y reales de cada proyecto que ya empezó (hasta hoy). */
export function horasPorBloque(cal: BloqueFechado[], days: Record<string, DayLog>, plan: PlanState, hoy: string): HorasBloque[] {
  return cal.filter((b) => b.tipo === 'proyecto' && b.inicio <= hoy).map((b) => {
    const cerrado = !!cierreProyecto(plan, b.id) || b.fin < hoy;
    const hasta = b.fin < hoy ? b.fin : hoy;
    return { id: b.id, nombre: b.nombre, estimadas: r1(horasHechas(b, hasta)), reales: horasDeRama(days, 'programacion', b.inicio, hasta, plan.horasManuales), cerrado, enCurso: !cerrado };
  });
}

export interface FilaVersion { version: string; nombre: string; estimadas: number; reales: number | null; publicada?: string; finTrazo?: string }

export interface Calibracion {
  /** El factor está listo cuando publicás PetrIA 1.0 (y se recalcula con la 1.1). */
  listo: boolean;
  /** Con qué versión de PetrIA se calculó ("1.0" o "1.1"). */
  hito: '1.0' | '1.1' | null;
  /** Cuándo termina, en el calendario, la versión que falta (para el texto "se calcula el…"). */
  cuando: string | null;
  factor: number | null;
  estimadas: number;
  reales: number;
  /** Las versiones de PetrIA que calibran, con sus horas. */
  versiones: FilaVersion[];
  filas: HorasBloque[];
  regla: 'rapido' | 'en-plan' | 'lento' | null;
}

/**
 * Ola 33 · el factor real/estimado con PetrIA: horas reales de programación desde el inicio de PetrIA hasta que publicaste la 1.0
 * (o la 1.1) contra las horas de esas versiones (74 y 74 h, medidas). Antes de publicar la 1.0 no hay factor.
 */
export function calibrar(cal: BloqueFechado[], days: Record<string, DayLog>, plan: PlanState, hoy: string): Calibracion {
  const filas = horasPorBloque(cal, days, plan, hoy);
  const b = cal.find((x) => x.id === PROYECTO_CALIBRA);
  const vs = b ? versionesFechadas(PROYECTO_CALIBRA, b, capacidadDelDia, plan, hoy).filter((v) => (VERSIONES_FACTOR as readonly string[]).includes(v.id)) : [];
  const pub = (id: string) => vs.find((v) => v.id === id)?.registro.publicada;
  const hito = pub('1.1') && pub('1.0') ? '1.1' : pub('1.0') ? '1.0' : null;
  const hasta = hito ? pub(hito)! : null;
  const contadas = vs.filter((v) => !!v.registro.publicada && (hito === '1.1' || v.id === '1.0'));
  const estimadas = r1(contadas.reduce((s, v) => s + (v.horas ?? 0), 0));
  // v14: la 1.0 de PetrIA se hizo antes de que arrancara el bloque (21 a 25 nov): las horas cuentan desde que empezó la primera versión.
  const desde = vs.reduce((m, v) => (v.inicio && v.inicio < m ? v.inicio : m), b?.inicio ?? '');
  const reales = b && hasta ? horasDeRama(days, 'programacion', desde, hasta, plan.horasManuales) : 0;
  const factor = hito && estimadas > 0 ? Math.round((reales / estimadas) * 100) / 100 : null;
  const regla = factor == null ? null : factor < FACTOR_MIN ? 'rapido' : factor > FACTOR_MAX ? 'lento' : 'en-plan';
  const proxima = vs.find((v) => !v.registro.publicada);
  const versiones: FilaVersion[] = vs.map((v) => ({
    version: v.id, nombre: v.nombre, estimadas: v.horas ?? 0,
    reales: v.registro.publicada && b ? horasDeRama(days, 'programacion', desde, v.registro.publicada, plan.horasManuales) : null,
    ...(v.registro.publicada ? { publicada: v.registro.publicada } : {}), ...(v.finTrazo ? { finTrazo: v.finTrazo } : {}),
  }));
  return { listo: !!hito, hito, cuando: hito === '1.1' ? null : proxima?.finTrazo ?? null, factor, estimadas, reales: r1(reales), versiones, filas, regla };
}

export interface Sugerencia { texto: string }

/** Lo que dice la regla con la v7: si una versión se atrasa (o va más rápido), se mueven fechas; no se recorta profundidad. */
export function sugerencia(c: Calibracion, finConFactor: string | null, finSinFactor: string | null): Sugerencia | null {
  if (c.regla == null || c.regla === 'en-plan' || !finConFactor || !finSinFactor) return null;
  const dias = Math.round((Date.parse(finConFactor) - Date.parse(finSinFactor)) / 864e5);
  const f = String(c.factor).replace('.', ',');
  return c.regla === 'lento'
    ? { texto: `Vas más lento que lo estimado (factor ${f}): el plan se correría ${dias} días. No se recorta profundidad: en Períodos ves qué bloques correr y lo confirmás.` }
    : { texto: `Vas más rápido que lo estimado (factor ${f}): el plan terminaría ${Math.abs(dias)} días antes. Las fechas no se mueven solas: en Períodos podés adelantar lo que sigue.` };
}

/** Ola 33 · cuántos días mueve el fin del plan cada +10 % de horas en lo que falta (con lo cerrado como está). */
export function diasPorDiezPorCiento(t0?: string, cerrados: string[] = []) {
  return proyectar(1.1, t0, cerrados).deltaDias;
}

export interface Escenario { id: string; nombre: string; factor: number; horas: number; fin: string; supuesto: string }

/**
 * v12.1 · el cierre del plan si lo que falta de los proyectos lleva `factor` veces sus días. Es una proyección: el calendario real
 * tiene fechas explícitas y no se mueve solo (los corrimientos se sugieren y se confirman en Períodos). Cada proyecto sin cerrar se
 * estira (o se acorta) en días hábiles; lo demás mantiene su largo; cada uno empieza al terminar el anterior; la pausa de diciembre y las
 * fechas fijas no son hábiles.
 */
export function proyectar(factor: number, t0?: string, cerrados: string[] = []) {
  const base = calendarioVivo(t0, { factor: null, cerrados: [] });
  const fijas = [...base.filter((b) => b.pausa), ...(PLAN_EXT.capacidad?.fijas ?? [])].map((b) => ({ inicio: b.inicio, fin: b.fin }));
  const bloqueado = (d: string) => fijas.some((x) => d >= x.inicio && d <= x.fin);
  const seq = base.filter((b) => !b.pausa && !b.archivado && b.id !== 'P0');
  const ultimoCerrado = Math.max(-1, ...cerrados.map((id) => seq.findIndex((b) => b.id === id)));
  let libre: string | null = null;
  let horas = 0;
  let fin = seq[0]?.fin ?? '';
  seq.forEach((b, i) => {
    const escala = i > ultimoCerrado && b.tipo === 'proyecto' ? factor : 1;
    horas += (b.horas ?? 0) * escala;
    if (i <= ultimoCerrado) { libre = addDays(b.fin, 1); fin = b.fin; return; }
    let n = 0;
    for (let d = b.inicio; d <= b.fin; d = addDays(d, 1)) if (!bloqueado(d)) n++;
    n = Math.max(1, Math.round(Math.max(1, n) * escala));
    let ini: string = libre ?? b.inicio; // los bloques v12.1 van uno detrás del otro: se encadenan
    while (bloqueado(ini)) ini = addDays(ini, 1);
    let f = ini;
    for (let c = 1; c < n; ) { f = addDays(f, 1); if (!bloqueado(f)) c++; }
    libre = addDays(f, 1);
    if (f > fin) fin = f;
  });
  const finBase = base.reduce((m, b) => (b.fin > m ? b.fin : m), base[0].fin);
  return { horas: Math.round(horas * 10) / 10, fin, deltaDias: Math.round((Date.parse(fin) - Date.parse(finBase)) / 864e5) };
}

/** Los tres escenarios, calculados con el factor (0,85, 1,00 y 1,15) sobre el calendario por horas: no son supuestos escritos a mano. */
export function escenarios(t0?: string, cerrados: string[] = []): Escenario[] {
  const f = (factor: number, id: string, nombre: string, supuesto: string): Escenario => ({ id, nombre, factor, supuesto, ...proyectar(factor, t0, cerrados) });
  return [
    f(FACTOR_MIN, 'rapido', 'Rápido', 'Todo lo que falta lleva el 85 % de las horas estimadas.'),
    f(1, 'en-plan', 'En plan', 'Las horas estimadas, como están.'),
    f(FACTOR_MAX, 'lento', 'Lento', 'Todo lo que falta lleva el 115 % de las horas estimadas.'),
  ];
}
