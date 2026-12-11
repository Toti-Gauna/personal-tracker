import { describe, expect, it } from 'vitest';
import { emptyPlan } from '../data/plan-state';
import { avisoRespaldoV124Visto, restaurarRespaldoV124, restaurarRespaldoV14 } from './plan';
import { migrarPlanV124 } from './migrar-v12';
import { getState, migrate, resetState } from './store';

const CS = { P1: { inicio: '2026-11-25', fin: '2026-12-16', confirmado: '2026-11-25' }, CW1: { inicio: '2026-12-17', fin: '2026-12-22', confirmado: '2026-11-25' } };

describe('v14 · la migración limpia los corrimientos confirmados y deja un respaldo para deshacer', () => {
  const guardado = () => ({
    settings: { names: { me: 'Toti', partner: 'Abi' }, startDate: '2026-11-16', presets: [], blockPresets: [] },
    days: { '2026-11-24': { date: '2026-11-24', wake: '04:00', routine: 'completo', dayType: 'busqueda-intensiva', blocks: [], notes: ['una nota'], focus: [{ key: 'prog', plan: '', focusMin: 90, at: '05:00' }] } },
    plan: {
      ...emptyPlan(), corrimientos: CS,
      proyectos: { CW1: { examen: { fecha: '2026-12-16', puntaje: 90 } } },
      hitos: { 'v12:P1:v1.0': { hecho: '2026-11-25' } },
      fondo: { 'com-1': { leads: [{ id: 'l1', nombre: 'Aquasol', contactado: '2026-11-20', estado: 'contactado' }] } },
      posts: [{ id: 'p1', fecha: '2026-11-24', canales: ['linkedin-en'], pista: 'principal' }],
    },
  });

  it('saca los corrimientos, los guarda en el respaldo y no toca exámenes, horas, tildes, notas, leads ni posts', () => {
    const s = migrate(guardado());
    // v13 y v14: `migrarV13` y `migrarV14` corren después de `migrarPlanV124` y vuelven a limpiar los corrimientos (ya no hay ninguno que respaldar de nuevo:
    // el respaldo es el de v12.4; lo tildado de PetrIA, los leads y los posts no se tocan, así que v14 no deja respaldo propio).
    expect(s.plan.versionPlan).toBe('v14');
    expect(s.plan.corrimientos).toBeUndefined();
    expect(s.plan.respaldoV124).toEqual({ corrimientos: CS, fecha: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/) });
    expect(s.plan.respaldoV13).toBeUndefined();
    expect(s.plan.respaldoV14).toBeUndefined();
    expect(s.plan.proyectos.CW1.examen).toEqual({ fecha: '2026-12-16', puntaje: 90 });
    expect(s.plan.hitos['v12:P1:v1.0']).toEqual({ hecho: '2026-11-25' });
    expect(s.plan.fondo!['com-1'].leads).toHaveLength(1);
    expect(s.plan.posts).toHaveLength(1);
    expect(s.days['2026-11-24'].notes).toEqual(['una nota']);
    expect(s.days['2026-11-24'].focus[0].focusMin).toBe(90);
  });

  it('un plan que ya estaba en v12.4 con corrimientos confirmados: v13 los limpia otra vez y los guarda en su propio respaldo', () => {
    const viejo = { ...guardado(), plan: { ...guardado().plan, versionPlan: 'v12.4' } };
    const s = migrate(viejo);
    expect(s.plan.versionPlan).toBe('v14');
    expect(s.plan.corrimientos).toBeUndefined();
    expect(s.plan.respaldoV13).toMatchObject({ corrimientos: CS, fecha: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/) });
    expect(s.plan.respaldoV124).toBeUndefined();
    expect(s.plan.respaldoV14).toBeUndefined();
    // Lo demás no se toca.
    expect(s.plan.proyectos.CW1.examen).toEqual({ fecha: '2026-12-16', puntaje: 90 });
    expect(s.plan.fondo!['com-1'].leads).toHaveLength(1);
  });

  it('un plan que ya estaba en v13: v14 saca los corrimientos y lo tildado antes del 12 dic (menos PetrIA) a su respaldo, y "Deshacer" lo devuelve', () => {
    const v13 = { ...guardado(), plan: { ...guardado().plan, versionPlan: 'v13', hitos: { 'v12:P1:v1.0': { hecho: '2026-11-25' }, 'v12:P2:v1.0': { hecho: '2026-12-01' }, 'v12:P2:v2.0': { hecho: '2026-12-20' } } } };
    const s = migrate(v13);
    expect(s.plan.versionPlan).toBe('v14');
    expect(s.plan.corrimientos).toBeUndefined();
    expect(s.plan.respaldoV13).toBeUndefined();
    expect(s.plan.respaldoV14).toMatchObject({ corrimientos: CS, hitos: { 'v12:P2:v1.0': { hecho: '2026-12-01' } }, fecha: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/) });
    expect(s.plan.respaldoV14!.hitos).not.toHaveProperty(['v12:P1:v1.0']);
    // PetrIA (138,5 h) y lo tildado desde el 12 dic se quedan; lo anterior de otros bloques del año 1 sale del avance.
    expect(s.plan.hitos['v12:P1:v1.0']).toEqual({ hecho: '2026-11-25' });
    expect(s.plan.hitos['v12:P2:v2.0']).toEqual({ hecho: '2026-12-20' });
    expect(s.plan.hitos['v12:P2:v1.0']).toBeUndefined();
    expect(s.plan.proyectos.CW1.examen).toEqual({ fecha: '2026-12-16', puntaje: 90 });
    resetState(s);
    restaurarRespaldoV14();
    expect(getState().plan.corrimientos).toEqual(CS);
    expect(getState().plan.hitos['v12:P2:v1.0']).toEqual({ hecho: '2026-12-01' });
    expect(getState().plan.respaldoV14).toBeUndefined();
  });

  it('corre una sola vez (la segunda no borra lo que confirmes después) y sin corrimientos no deja respaldo', () => {
    const una = migrarPlanV124(guardado().plan as never, '2026-11-26');
    const otra = migrarPlanV124({ ...una, corrimientos: { P2: { inicio: '2026-12-29', fin: '2027-01-09', confirmado: '2026-12-01' } } }, '2026-12-02');
    expect(otra.corrimientos).toEqual({ P2: { inicio: '2026-12-29', fin: '2027-01-09', confirmado: '2026-12-01' } });
    expect(migrarPlanV124(emptyPlan(), '2026-11-26')).toMatchObject({ versionPlan: 'v12.4' });
    expect(migrarPlanV124(emptyPlan(), '2026-11-26').respaldoV124).toBeUndefined();
  });

  it('"Deshacer" devuelve los corrimientos de antes y saca el respaldo; el aviso visto se anota sin perderlo', () => {
    resetState(migrate(guardado()));
    avisoRespaldoV124Visto('2026-11-26');
    expect(getState().plan.respaldoV124).toMatchObject({ aviso: '2026-11-26' });
    restaurarRespaldoV124();
    expect(getState().plan.corrimientos).toEqual(CS);
    expect(getState().plan.respaldoV124).toBeUndefined();
  });
});
