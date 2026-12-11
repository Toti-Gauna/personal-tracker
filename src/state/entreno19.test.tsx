import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { planRoutine } from '../data/routines';
import { emptyTrain } from '../data/train-catalog';
import type { Routine, TrainState } from '../data/train-types';
import { getState, migrate, register, resetState, startDay } from './store';
import { finishTraining, goToExercise, logSet, nudge, setRir, startTraining, tildarCalentamiento, undoLastSet } from './train';

const t = () => getState().train;
const day = (date: string) => getState().days[date];

describe('ola 19 · lo guardado de antes pasa a las rutinas nuevas sin perder nada', () => {
  const vieja = (id: string, name: string): Routine => ({ id, name, desc: name, before: [], exercises: [{ id: `${id}-x`, name: 'Algo', sets: 3, repMin: 8, repMax: 10, rest: 90, kind: 'torso' }], after: [] });
  const antes = (): TrainState => ({
    ...emptyTrain(), v: undefined,
    routines: ['push', 'pull', 'legs', 'upper', 'lower', 'full'].map((id) => vieja(id, id)),
    plan: { template: 'ppl', days: ['push', 'pull', 'legs', 'upper', 'lower', 'full', 'descanso'] },
    sessions: [{ id: 's1', date: '2026-11-10', routineId: 'legs', routineName: 'Piernas', minutes: 60, athletes: ['me'], sets: [{ ex: 'legs-x', who: 'me', i: 1, kg: 100, reps: 8 }], skipped: [], deload: false, note: '', records: [] }],
    leftovers: { legs: ['legs-x'] },
  });

  it('archiva Push, Pull y Piernas (con su historial) y suma las seis nuevas; la semana de fábrica pasa a la nueva', () => {
    const s = migrate({ train: antes(), settings: null }).train;
    expect(s.v).toBe(3);
    const vivas = s.routines.filter((r) => !r.archivada).map((r) => r.id);
    expect(vivas).toEqual(['full', 'push-a', 'pull-a', 'push-b', 'pull-b', 'legs-a', 'legs-b', 'upper', 'lower']);
    expect(s.routines.filter((r) => r.archivada).map((r) => r.id)).toEqual(['viejo-push', 'viejo-pull', 'viejo-legs', 'viejo-upper', 'viejo-lower']);
    // Upper y Lower nuevas reemplazan a las de la ola 5 (que quedan archivadas con lo suyo).
    expect(s.routines.find((r) => r.id === 'upper')!.exercises).toHaveLength(8);
    expect(s.routines.find((r) => r.id === 'lower')!.exercises).toHaveLength(8);
    // v13: lunes Push, martes Pull, miércoles Legs, jueves Upper y viernes Lower.
    expect(s.plan.days).toEqual(['push', 'pull', 'legs', 'upper', 'lower', null, null]);
    // El historial sigue apuntando a la rutina archivada.
    expect(s.sessions[0].routineId).toBe('viejo-legs');
    expect(s.leftovers).toEqual({ 'viejo-legs': ['legs-x'] });
    // Migrar de nuevo no duplica nada.
    expect(migrate({ train: s, settings: null }).train.routines).toHaveLength(14);
  });

  it('una semana propia conserva sus días y un entreno en curso sigue en su rutina', () => {
    const a = antes();
    a.plan = { template: 'propia', days: ['push', null, 'legs', 'full', null, 'pull', null] };
    a.active = { routineId: 'legs', date: '2026-11-11', startedAt: 1, athletes: ['me'], order: ['legs-x'], idx: 0, sets: [], draft: {}, who: 'me', restMode: 'each', rest: {}, limitMin: 70, noLimit: false, deload: false };
    const s = migrate({ train: a, settings: null }).train;
    expect(s.plan.days).toEqual(['push', null, 'legs', 'full', null, 'pull', null]);
    expect(s.active?.routineId).toBe('viejo-legs');
  });
});

describe('ola 19 · la sesión: calentamiento, RIR y el día', () => {
  const D = '2026-11-17'; // martes de la semana 1: Pull A (v13: lunes Push, martes Pull, miércoles Legs)
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 10, 17, 18, 0));
    resetState();
    register('Toti', 'Abi', '2026-11-16');
    startDay('completo', '04:00', D);
  });
  afterEach(() => vi.useRealTimers());

  it('el calentamiento se tilda y se destilda', () => {
    startTraining('legs-a', D, false);
    expect(t().active!.warmDone).toEqual([]);
    tildarCalentamiento('caminadora');
    expect(t().active!.warmDone).toEqual(['caminadora']);
    tildarCalentamiento('movilidad-pierna');
    tildarCalentamiento('caminadora');
    expect(t().active!.warmDone).toEqual(['movilidad-pierna']);
  });

  it('el RIR que te quedó es opcional: se guarda en la serie, se saca tocándolo de nuevo y no se arrastra a la siguiente', () => {
    startTraining('legs-a', D, false);
    nudge('me', 'kg', 100);
    setRir('me', 1);
    expect(t().active!.draft.me).toMatchObject({ rir: 1 });
    setRir('me', 1);
    expect(t().active!.draft.me!.rir).toBeUndefined();
    setRir('me', 2);
    logSet();
    expect(t().active!.sets[0]).toMatchObject({ ex: 'hack-squat', kg: 100, reps: 8, rir: 2 });
    expect(t().active!.draft.me!.rir).toBeUndefined();
    logSet();
    expect(t().active!.sets[1].rir).toBeUndefined();
    undoLastSet();
    undoLastSet();
    expect(t().active!.draft.me).toMatchObject({ rir: 2 });
    finishTraining();
  });

  it('un ejercicio en peso corporal se marca sin kilos', () => {
    startTraining('pull-b', D, false);
    const i = t().active!.order.indexOf('dead-hang');
    goToExercise(i);
    expect(t().active!.draft.me).toMatchObject({ kg: 0, reps: 30 });
    logSet();
    expect(t().active!.sets[0]).toMatchObject({ ex: 'dead-hang', kg: 0, reps: 30 });
  });

  it('el entreno de 17:30 a 20:30 estira los músculos de la rutina del día', () => {
    const entreno = day(D).blocks.find((b) => b.key === 'entreno')!;
    expect(entreno.title).toBe('Entrenamiento');
    expect(entreno.tasks.map((x) => x.t)).toEqual(['Ir al gimnasio y volver', 'Entrenar: la rutina del día', 'Estirar: espalda, bíceps, antebrazo y dorsal']);
  });

  it('el jueves se estira lo de Upper y el viernes lo de Lower; el sábado no hay entreno que estirar', () => {
    startDay('completo', '04:00', '2026-11-19');
    startDay('completo', '04:00', '2026-11-20');
    expect(day('2026-11-19').blocks.find((b) => b.key === 'entreno')!.tasks[2].t).toBe('Estirar: pecho, hombros, espalda, bíceps y tríceps');
    expect(day('2026-11-20').blocks.find((b) => b.key === 'entreno')!.tasks[2].t).toBe('Estirar: cuádriceps, isquiotibiales, glúteos, aductores y gemelos');
  });

  it('el entreno (v14, Rutina 5 am) son 3 h de 17:30 a 20:30: ir al gimnasio y volver, la rutina del día y el estiramiento', () => {
    const e = day(D).blocks.find((b) => b.key === 'entreno')!;
    expect(e.start).toBe('17:30');
    expect(e.min).toBe(180);
    expect(e.tasks.map((x) => x.t)).toEqual(['Ir al gimnasio y volver', 'Entrenar: la rutina del día', 'Estirar: espalda, bíceps, antebrazo y dorsal']);
  });
});

describe('ola 19 · sábado y domingo son libres, también a las 08:00', () => {
  it('la rutina de las 08:00 de un sábado no tiene entreno y la tarde queda para descansar hasta las 21:00', () => {
    for (const tipo of ['weekend', 'busqueda-intensiva-finde'] as const) {
      const p = planRoutine(tipo, 'tarde');
      expect(p.some((x) => x.block.id === 'entreno')).toBe(false);
      const c = p.find((x) => x.block.id === 'cierre')!;
      expect([c.start, c.min]).toEqual(['18:00', 180]);
    }
    // En semana: entreno de 18:00 a 20:00 (con las caminatas) y cierre de 20:00 a 21:00.
    const sem = planRoutine('busqueda-intensiva', 'tarde');
    expect(sem.find((x) => x.block.id === 'entreno')).toMatchObject({ start: '18:00', min: 120 });
    expect(sem.find((x) => x.block.id === 'cierre')).toMatchObject({ start: '20:00', min: 60 });
  });
});

function nudgeKg() {
  act(() => { nudge('me', 'kg', 100); });
}
