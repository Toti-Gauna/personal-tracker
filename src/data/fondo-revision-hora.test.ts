import { beforeEach, describe, expect, it } from 'vitest';
import { editarRevision, pausarItem } from '../state/fondo';
import { darPorHecho, deshacerHecho } from '../state/dia';
import { getState, register, resetState, startDay, toggleTask } from '../state/store';
import { MIN_HORA_FONDO, revisionSemana, sincronizarRevision } from './fondo';

const DIA = '2026-12-29'; // martes de una semana de ventana (Cert V1): Hangar v2.0 (14:00–15:00) y el slot #1, Aquasol (15:00–16:00)
const bloque = (k: string) => getState().days[DIA].blocks.find((b) => b.key === k)!;
const log = () => getState().plan.revisionFondo ?? [];

beforeEach(() => { resetState(); register('Toti', 'Abi', '2026-11-16'); startDay('completo', '04:00', DIA); });

describe('v13 · tildar una hora de fondo anota 60 min de revisión a esa pista (120 si la otra no tiene nada activo)', () => {
  it('el día arma las dos horas de fondo con su nombre (14:00 la secundaria, 15:00 la comercial)', () => {
    expect(bloque('fondo-sec')).toMatchObject({ start: '14:00', min: 60, title: 'Secundaria · Hangar v2.0' });
    expect(bloque('fondo-com')).toMatchObject({ start: '15:00', min: 60, title: 'Comercial · #1 Aquasol and water parks · build' });
    expect(log()).toEqual([]);
  });

  it('tildar todos los pasos anota 60 min a la app (walkthrough); destildar los saca; con la comercial, a su slot', () => {
    for (const t of bloque('fondo-sec').tasks) toggleTask(DIA, 'fondo-sec', t.id);
    expect(log()).toEqual([expect.objectContaining({ id: `rev-${DIA}-fondo-sec`, fecha: DIA, min: MIN_HORA_FONDO, item: 'hangar', tipo: 'walkthrough', bloque: 'fondo-sec' })]);
    // Un paso sin tildar: la hora no está hecha y la entrada se va.
    toggleTask(DIA, 'fondo-sec', bloque('fondo-sec').tasks[0].id);
    expect(log()).toEqual([]);
    for (const t of bloque('fondo-com').tasks) toggleTask(DIA, 'fondo-com', t.id);
    expect(log()).toEqual([expect.objectContaining({ item: 'com-1', tipo: 'comercial', min: 60 })]);
    expect(revisionSemana(log(), '2026-12-28')).toMatchObject({ min: 60, comercial: 60 });
  });

  it('con una sola pista activa el bloque de fondo es de 2 h y tildarlo anota 120 min a esa pista', () => {
    // Lunes 14 dic (semana de proyecto): solo JulIA v3.0, que se queda con las 2 h de 15:00 a 17:00; el slot #1 empieza el 23 dic.
    const solo = '2026-12-14';
    startDay('completo', '04:00', solo);
    const b = getState().days[solo].blocks.find((x) => x.key === 'fondo-sec')!;
    expect(b).toMatchObject({ start: '15:00', min: 120, title: 'Secundaria · JulIA v3.0' });
    expect(getState().days[solo].blocks.some((x) => x.key === 'fondo-com')).toBe(false);
    for (const t of b.tasks) toggleTask(solo, 'fondo-sec', t.id);
    expect(log()).toEqual([expect.objectContaining({ id: `rev-${solo}-fondo-sec`, min: 120, item: 'julia', tipo: 'walkthrough', bloque: 'fondo-sec' })]);
  });

  it('darla por hecha también anota; deshacerlo la saca; los minutos editados (40) se quedan aunque la destildes', () => {
    darPorHecho(DIA, 'fondo-sec');
    expect(log()).toHaveLength(1);
    editarRevision(`rev-${DIA}-fondo-sec`, 40);
    expect(log()[0].min).toBe(40);
    deshacerHecho(DIA, 'fondo-sec');
    expect(log()).toHaveLength(1); // editada: no se pierde
    expect(log()[0].min).toBe(40);
    // Tildar de nuevo no la duplica.
    darPorHecho(DIA, 'fondo-sec');
    expect(log()).toHaveLength(1);
    expect(sincronizarRevision(log(), getState().days[DIA])).toBe(log());
  });

  it('un bloque devuelto a la principal (sin pista activa) no anota nada', () => {
    // Sin ninguna pista a la vista (Cursor v2 pausada a mano desde el 10 ago 2027; no hay slot comercial esos días): las 2 h son de la principal.
    pausarItem('cursor-v2', '2027-08-10');
    startDay('completo', '04:00', '2027-08-10');
    const b = getState().days['2027-08-10'].blocks.find((x) => x.key === 'prog-fondo-sec')!;
    expect(b).toMatchObject({ start: '15:00', min: 120 });
    for (const t of b.tasks) toggleTask('2027-08-10', 'prog-fondo-sec', t.id);
    expect(log()).toEqual([]);
  });
});
