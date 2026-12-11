/**
 * v12.1 · la migración del estado guardado, aditiva e idempotente: no borra nada (horas, lo hecho, el historial de recall, las notas
 * y las metas de P0 quedan como están).
 *  - Las certificaciones aprobadas con los ids de la v7 (C1…C13, un bloque por cert o por par) pasan a sus ids de v12.1
 *    (`plan.hitos['v12:cert:<id>']`); lo de antes queda guardado.
 *  - Suma la actividad de papers y el mazo "20 LLM concepts" (bloqueado) si faltan.
 *  - Las horas del 19 y 20 nov no se tocan: caen por fecha en "PetrIA v0 (archivado)" y no cuentan para la PetrIA de v12.1.
 */
import { conMazoLLM } from '../data/mazos';
import { PAPERS_ID, actividadPapers } from '../data/papers';
import { claveHito } from '../data/periodos-plan';
import { PLAN_EXT } from '../data/plan-extendido';
import type { EstadoVersion, PlanState } from '../data/plan-state';
import { V122 } from '../data/v12-2';
import { defaultPlan } from '../data/train-catalog';
import type { TrainState } from '../data/train-types';
import type { StudyState } from '../data/study-types';

/** Cert de la v7 (id del bloque) → certs de v12.1. */
export const CERT_V7_A_V12: Record<string, string[]> = {
  C8: ['claude-architect', 'gh-foundations'], C1: ['aws-saa'], C2: ['secplus'], C3: ['aws-mla'], C9: ['aws-genai-pro'], C10: ['ai-103'],
  C4: ['pnpt'], C5: ['cka'], C6: ['cks'], C7: ['aws-scs'], C11: ['gh-actions'], C12: ['aws-sap'], C13: ['ghas'],
};

export function migrarPlanV12(plan: PlanState): PlanState {
  let hitos = plan.hitos;
  for (const [viejo, nuevos] of Object.entries(CERT_V7_A_V12)) {
    const ex = plan.proyectos?.[viejo]?.examen;
    if (!ex) continue;
    for (const id of nuevos) {
      const k = claveHito.cert(id);
      if (!hitos[k]?.hecho) hitos = { ...hitos, [k]: { ...(hitos[k] ?? {}), hecho: ex.fecha } };
    }
  }
  return hitos === plan.hitos ? plan : { ...plan, hitos };
}

/**
 * v12.4 · el plan nuevo trae todas las fechas re-armadas desde el 21 nov 2026: los corrimientos confirmados con el plan anterior ya no
 * tienen sentido y se limpian, pero se guardan en `respaldoV124` para deshacerlo. No toca los exámenes reservados, las horas, lo tildado,
 * las notas, los leads ni los posts. Una sola vez (`versionPlan`).
 */
export function migrarPlanV124(plan: PlanState, hoy: string): PlanState {
  if (plan.versionPlan === 'v12.4' || plan.versionPlan === 'v13' || plan.versionPlan === 'v14') return plan;
  const cs = plan.corrimientos ?? {};
  if (!Object.keys(cs).length) return { ...plan, versionPlan: 'v12.4' };
  const { corrimientos: _c, ...resto } = plan;
  void _c;
  return { ...resto, versionPlan: 'v12.4', respaldoV124: { corrimientos: cs, fecha: hoy } } as PlanState;
}

export function migrarStudyV12(st: StudyState, hoy: string): StudyState {
  // v12.2: los papers van en el Block 1 (estaban en "leer"); si faltan, se suman.
  const conPapers = st.activities.some((a) => a.id === PAPERS_ID) ? st.activities : [...st.activities, actividadPapers()];
  const activities = conPapers.some((a) => a.id === PAPERS_ID && a.block === 'leer') ? conPapers.map((a) => (a.id === PAPERS_ID ? { ...a, block: 'prog' } : a)) : conPapers;
  const cards = conMazoLLM(st.cards, hoy);
  return activities === st.activities && cards.length === st.cards.length ? st : { ...st, activities, cards };
}

/**
 * v13 · el plan de un año (29 nov 2026 → 29 nov 2027) trae todas las fechas nuevas: los corrimientos que habías confirmado con el
 * plan anterior se limpian, la meta de peso pasa de 95 a 80 kg (solo si seguía en 95) y la semana de entreno pasa a lunes Push, martes
 * Pull y miércoles Legs (solo si seguía como la de fábrica). Todo lo de antes se guarda en `respaldoV13` para deshacerlo. No toca los
 * exámenes reservados, las horas, lo tildado, las notas, los leads, los posts ni el historial de peso. Una sola vez (`versionPlan`).
 */
export function migrarV13(plan: PlanState, train: TrainState, hoy: string): { plan: PlanState; train: TrainState } {
  if (plan.versionPlan === 'v13' || plan.versionPlan === 'v14') return { plan, train };
  const cs = plan.corrimientos ?? {};
  const deFabricaAntes = ['pull', 'legs', 'push', 'upper', 'lower', null, null];
  const semanaDeFabrica = train.plan.template === 'ppl' && train.plan.days.length === 7 && train.plan.days.every((d, i) => d === deFabricaAntes[i]);
  const meta95 = train.goalKg === 95;
  const respaldo: NonNullable<PlanState['respaldoV13']> = {
    fecha: hoy,
    ...(Object.keys(cs).length ? { corrimientos: cs } : {}),
    ...(meta95 ? { goalKg: 95 } : {}),
    ...(semanaDeFabrica ? { diasEntreno: train.plan.days } : {}),
  };
  const { corrimientos: _c, ...resto } = plan;
  void _c;
  return {
    plan: { ...resto, versionPlan: 'v13', ...(Object.keys(respaldo).length > 1 ? { respaldoV13: respaldo } : {}) } as PlanState,
    train: { ...train, ...(meta95 ? { goalKg: 80 } : {}), ...(semanaDeFabrica ? { plan: defaultPlan() } : {}) },
  };
}

/** v14 · el día 1 del plan es el sábado 12 dic 2026: lo que tiene fecha antes no cuenta como avance. */
export const INICIO_V14 = '2026-12-12';

/**
 * v14 · arranque real (12 dic 2026 → 12 dic 2027). Todas las fechas del plan son nuevas, así que el avance anterior se trata como cero,
 * menos PetrIA (quedan 138,5 h): los corrimientos y el Modo empleo de antes, lo tildado con fecha anterior al 12 dic en los bloques del
 * año 1 y las versiones publicadas de las apps y los slots salen del avance y se guardan en `respaldoV14` (vuelven con "Deshacer").
 * No toca las horas, las notas, los leads, los posts, los exámenes reservados, P0 ni PetrIA. Una sola vez (`versionPlan`).
 */
export function migrarV14(plan: PlanState, hoy: string): PlanState {
  if (plan.versionPlan === 'v14') return plan;
  const respaldo: NonNullable<PlanState['respaldoV14']> = { fecha: hoy };
  if (Object.keys(plan.corrimientos ?? {}).length) respaldo.corrimientos = plan.corrimientos;
  if (plan.empleo) respaldo.empleo = plan.empleo;
  // Lo tildado con fecha anterior al 12 dic en los bloques del año 1 (PetrIA y P0 se quedan como están).
  const bloques = PLAN_EXT.bloques.filter((b) => b.fechas && !['P0', 'P1V0', 'P1'].includes(b.id));
  const certs = new Set(bloques.flatMap((b) => (b.certs ?? []).map((c) => c.id)));
  const esDelAnio = (k: string) => {
    const m = /^v12:([^:]+)(?::|$)/.exec(k);
    if (!m) return false;
    return m[1] === 'cert' ? certs.has(k.split(':')[2]) : bloques.some((b) => b.id === m[1]);
  };
  const hitos: Record<string, { hecho?: string; fecha?: string }> = {};
  for (const [k, h] of Object.entries(plan.hitos ?? {})) if (esDelAnio(k) && h.hecho && h.hecho < INICIO_V14) hitos[k] = h;
  if (Object.keys(hitos).length) respaldo.hitos = hitos;
  const versiones: Record<string, Record<string, EstadoVersion>> = {};
  for (const [id, vs] of Object.entries(plan.versiones ?? {})) {
    if (id === 'P1' || id === 'P0') continue;
    const viejas = Object.fromEntries(Object.entries(vs).filter(([, v]) => v.publicada && v.publicada < INICIO_V14));
    if (Object.keys(viejas).length) versiones[id] = viejas;
  }
  if (Object.keys(versiones).length) respaldo.versiones = versiones;
  const fondo: Record<string, Record<string, { publicada?: string; foreground?: string }>> = {};
  for (const [id, e] of Object.entries(plan.fondo ?? {})) {
    if (!V122.secundarias.some((s) => s.id === id) && !V122.comerciales.some((c) => c.id === id)) continue;
    const viejas = Object.fromEntries(Object.entries(e.versiones ?? {}).filter(([, v]) => v.publicada && v.publicada < INICIO_V14));
    if (Object.keys(viejas).length) fondo[id] = viejas;
  }
  if (Object.keys(fondo).length) respaldo.fondo = fondo;

  const { corrimientos: _c, empleo: _e, ...resto } = plan;
  void _c; void _e;
  const sinHitos = Object.fromEntries(Object.entries(plan.hitos ?? {}).filter(([k]) => !respaldo.hitos?.[k]));
  const sinVersiones = Object.fromEntries(Object.entries(plan.versiones ?? {}).map(([id, vs]) => [id, Object.fromEntries(Object.entries(vs).filter(([v]) => !respaldo.versiones?.[id]?.[v]))]));
  const sinFondo = Object.fromEntries(Object.entries(plan.fondo ?? {}).map(([id, e]) => [id, e.versiones ? { ...e, versiones: Object.fromEntries(Object.entries(e.versiones).filter(([v]) => !respaldo.fondo?.[id]?.[v])) } : e]));
  const hayCambios = Object.keys(respaldo).length > 1;
  return {
    ...resto,
    hitos: sinHitos,
    ...(plan.versiones ? { versiones: sinVersiones } : {}),
    ...(plan.fondo ? { fondo: sinFondo } : {}),
    versionPlan: 'v14',
    ...(hayCambios ? { respaldoV14: respaldo } : {}),
  } as PlanState;
}
