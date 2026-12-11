import { describe, expect, it } from 'vitest';
import { UMBRAL_ATRASO_DIAS, atrasoPrincipal, recuperaPausando } from './atraso';
import { medir } from './periodos';
import { arbolPlan } from './periodos-plan';
import { calendarioCompleto } from './plan-vistas';
import { emptyPlan } from './plan-state';
import { esDiaLibre, pistasActivas } from './pistas-dia';
import { addDays } from './time';
import { confirmarCorrimiento } from '../state/plan';
import { getState, register, resetState } from '../state/store';

const cal = calendarioCompleto();
const plan = (extra: Partial<ReturnType<typeof emptyPlan>> = {}) => ({ ...emptyPlan(), ...extra });
const atraso = (hoy: string, p = plan()) => atrasoPrincipal(arbolPlan(cal, { plan: p }).map((x) => medir(x, hoy)), cal, p, hoy);

describe('v14 · el atraso acumulado de la principal (alerta cuando pasa de 7 días)', () => {
  it('al día: sin atraso y sin alerta; el fin del plan es el 12 dic 2027 (una estimación)', () => {
    const a = atraso('2026-12-12');
    expect(a).toMatchObject({ dias: 0, finPlan: '2027-12-12', finEstimado: '2027-12-12', excede: false, sugerencias: [] });
    expect(a.bloque).toBeUndefined();
  });

  it('la Consolidación (7 días, hasta 3) absorbe los primeros atrasos: PetrIA sin trabajo el 16 dic no mueve el fin del plan', () => {
    const a = atraso('2026-12-16');
    expect(a).toMatchObject({ dias: 0, finEstimado: '2027-12-12', excede: false, sugerencias: [] });
    expect(a.bloque).toBeUndefined();
  });

  it('PetrIA con 0 de trabajo el 20 dic (8 días adentro): el fin se corre ~4 días y todavía no alerta (el umbral es más de 7)', () => {
    expect(UMBRAL_ATRASO_DIAS).toBe(7);
    const a = atraso('2026-12-20');
    expect(a.bloque).toMatchObject({ id: 'P1', nombre: 'PetrIA' });
    expect(a.dias).toBeGreaterThanOrEqual(4);
    expect(a.dias).toBeLessThanOrEqual(UMBRAL_ATRASO_DIAS);
    expect(a.finEstimado > '2027-12-12').toBe(true);
    expect(a.excede).toBe(false);
    expect(a.sugerencias).toEqual([]);
  });

  it('más de 7 días: da el nuevo fin estimado y sugiere pausar las dos pistas (2 h por día para la principal) y, después, solo la secundaria', () => {
    const hoy = '2026-12-24';
    const a = atraso(hoy);
    expect(a.excede).toBe(true);
    expect(a.dias).toBeGreaterThan(UMBRAL_ATRASO_DIAS);
    expect(a.finEstimado > '2027-12-12').toBe(true);
    // Las dos pistas comparten un bloque de 2 h: pausar solo la comercial no devuelve nada (la secundaria sigue en su bloque).
    expect(a.sugerencias.map((x) => x.pista)).toEqual(['ambas', 'secundaria']);
    for (const x of a.sugerencias) expect(x.horas).toBeGreaterThan(0);
    // Pausar las dos devuelve 2 h por cada día con alguna pista activa entre hoy y el nuevo fin (los días libres y los que no tienen nada de fondo no suman).
    let dias = 0;
    for (let d = hoy; d <= a.finEstimado; d = addDays(d, 1)) if (!esDiaLibre(d) && pistasActivas(d).length) dias++;
    expect(a.sugerencias[0]).toMatchObject({ pista: 'ambas', horas: dias * 2 });
    expect(a.sugerencias[0].diasRecuperados).toBeGreaterThan(0);
  });

  it('el atraso ya confirmado cuenta: los corrimientos que corren el cierre final suman al acumulado', () => {
    resetState();
    register('Toti', 'Abi', '2026-11-16');
    // La Consolidación (6–12 dic 2027) corrida 8 días: el plan termina el 20 dic 2027.
    confirmarCorrimiento([{ id: 'COL', nuevoInicio: '2027-12-14', nuevoFin: '2027-12-20' }], '2026-12-14');
    const p = getState().plan;
    const viva = calendarioCompleto();
    const a = atrasoPrincipal(arbolPlan(viva, { plan: p }).map((x) => medir(x, '2026-12-14')), viva, p, '2026-12-14');
    expect(a).toMatchObject({ finEstimado: '2027-12-20', dias: 8, excede: true });
    resetState();
  });

  it('pausar una pista a mano le devuelve horas a la principal: las dos, 2 h por día; una sola, solo los días en que la otra no tiene nada activo', () => {
    // 28 dic–11 ene: JulIA y después Hangar todos los días y el slot #1 desde el 6 ene; el 1 ene es libre (14 días con 2 h).
    expect(recuperaPausando('ambas', '2026-12-28', '2027-01-11')).toMatchObject({ horas: 28 });
    // La secundaria sola devuelve las 2 h los 8 días sin slot (28 dic–5 ene, sin el 1 ene); con el slot activo el bloque sigue siendo de él.
    expect(recuperaPausando('secundaria', '2026-12-28', '2027-01-11')).toMatchObject({ horas: 16 });
    // La comercial sola no devuelve nada mientras corra una secundaria (siempre hay una hasta el 12 dic 2027).
    expect(recuperaPausando('comercial', '2026-12-28', '2027-01-11')).toEqual({ horas: 0, dias: 0 });
    // Todo el slot #1 (6–27 ene, sin días libres): 22 días × 2 h.
    expect(recuperaPausando('ambas', '2027-01-06', '2027-01-27')).toMatchObject({ horas: 44 });
    // Sin ningún slot comercial (19–25 jul de 2027) no hay nada que devolver de lo comercial; las dos devuelven los 14 h de la semana.
    expect(recuperaPausando('comercial', '2027-07-19', '2027-07-25')).toEqual({ horas: 0, dias: 0 });
    expect(recuperaPausando('ambas', '2027-07-19', '2027-07-25')).toMatchObject({ horas: 14 });
  });
});
