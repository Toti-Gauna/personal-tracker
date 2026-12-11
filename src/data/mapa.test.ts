import { describe, expect, it } from 'vitest';
import { filasMapa } from './mapa';
import { emptyPlan } from './plan-state';
import { emptyStudy } from './study-catalog';

describe('mapa en ramas', () => {
  it('arriba T+18, abajo T+0 y HEAD en hoy; lo que viene después de HEAD es futuro', () => {
    const f = filasMapa('2026-12-19', 'mes', emptyPlan(), emptyStudy());
    // v14: T+0 es el arranque real del 12 dic 2026 y T+18 el fin del año 1: la revisión del 12 dic 2027.
    expect(f[0]).toMatchObject({ hito: 'T+18', fecha: '2027-12-12' });
    expect(f[f.length - 1]).toMatchObject({ hito: 'T+0', fecha: '2026-12-12' });
    const head = f.findIndex((x) => x.tipo === 'head');
    expect(f[head].texto).toBe('PetrIA · semana 2 de 4');
    expect(f.slice(1, head).every((x) => x.futuro || x.tipo === 'gap')).toBe(true);
    expect(f.slice(head + 1).every((x) => !x.futuro)).toBe(true);
    // Un día de English E#1 (16–27 ene), HEAD dice el nombre del bloque; en la Cert window 1, también la semana.
    expect(filasMapa('2027-01-16', 'mes', emptyPlan(), emptyStudy()).find((x) => x.tipo === 'head')!.texto).toBe('English E#1');
    expect(filasMapa('2027-01-10', 'mes', emptyPlan(), emptyStudy()).find((x) => x.tipo === 'head')!.texto).toBe('Cert window 1 · semana 1 de 1');
    // La entrega de PetrIA es el 5 ene.
    expect(filasMapa('2026-12-14', 'todo', emptyPlan(), emptyStudy()).find((x) => x.id === 'fin-P1')?.fecha).toBe('2027-01-05');
    // T+2 (revisión del 13 jun 2027) entra en la vista del mes cuando se acerca.
    expect(filasMapa('2027-05-27', 'mes', emptyPlan(), emptyStudy()).some((x) => x.hito === 'T+2')).toBe(true);
    // Ordenadas de la más nueva a la más vieja (T+0, la raíz, va siempre abajo de todo: los eventos del 16 al 22 nov, de antes del arranque del 12 dic, quedan sobre ella).
    const fechas = f.filter((x) => x.tipo !== 'gap' && x.hito !== 'T+0').map((x) => x.fecha);
    expect([...fechas].sort().reverse()).toEqual(fechas);
  });

  it('T+18: los proyectos, las cert windows, las semanas de inglés y de búsqueda y las ventanas', () => {
    const f = filasMapa('2026-12-14', 'todo', emptyPlan(), emptyStudy());
    const ids = f.map((x) => x.id);
    for (const id of ['fin-P1', 'fin-P8', 'fin-CW1', 'fin-CW8', 'fin-E1', 'fin-J5', 'fin-W1', 'fin-W2']) expect(ids).toContain(id);
    // P1 a P5, P8 y la 2.0/2.1 de Constelación (P0B); P0 y PetrIA v0 (archivado) cierran el 18 y el 20 nov, antes del arranque del 12 dic (T+0), y quedan fuera de la vista completa.
    expect(ids.filter((x) => x.startsWith('fin-P'))).toHaveLength(7);
    expect(ids).not.toContain('fin-P0');
    expect(ids).not.toContain('fin-P1V0');
    expect(f.some((x) => x.tipo === 'gap')).toBe(false);
  });
});

describe('mapa · hitos y stand-by (Ola 8b)', () => {
  it('Trimestre: los hitos iniciales, ordenados por fecha, con clipping y rombos', async () => {
    const { HITOS } = await import('./hitos');
    const { setClippingActivo } = await import('./clipping-activo');
    setClippingActivo(true);
    const f = filasMapa('2026-11-15', 'trimestre', emptyPlan(), emptyStudy(), '2026-11-16');
    const h = f.filter((x) => x.hitoId);
    // v14: PetrIA cierra el 5 ene y VitalIA el 13 feb (en el primer trimestre); W1 cierra el 23 abr y AgrIA arranca el 25 may y cierra el 13 jun (en los siguientes). Los hitos de idiomas (plan de 6 años archivado) y de clipping (pausado) se conservan en el mapa.
    expect(h).toHaveLength(30);
    expect(HITOS).toHaveLength(45);
    expect(h.filter((x) => x.rama === 'ingles').map((x) => x.hitoId)).toEqual(['ingles-83', 'ingles-41']);
    const fechas = h.map((x) => x.fecha);
    expect([...fechas].sort().reverse()).toEqual(fechas);
    expect(h[h.length - 1]).toMatchObject({ fecha: '2026-11-16', rama: 'main', hito: 'T+0' });
    expect(h.find((x) => x.hitoId === 'programacion-62')).toMatchObject({ fecha: '2027-02-13', rama: 'programacion', hitoTipo: 'grande' }); // VitalIA
    expect(h.find((x) => x.hitoId === 'programacion-34')).toMatchObject({ fecha: '2027-01-05' }); // PetrIA
    expect(h.find((x) => x.hitoId === 'programacion-13')).toMatchObject({ fecha: '2026-11-18' }); // P0 v1
    // W1 cierra el 23 abr y AgrIA arranca el 25 may: ya no caen en el primer trimestre.
    expect(h.some((x) => x.hitoId === 'matematica-76')).toBe(false);
    expect(h.some((x) => x.hitoId === 'programacion-77')).toBe(false);
    const t2 = filasMapa('2027-03-01', 'trimestre', emptyPlan(), emptyStudy(), '2026-11-16').filter((x) => x.hitoId);
    expect(t2.find((x) => x.hitoId === 'matematica-76')).toMatchObject({ fecha: '2027-04-23' }); // W1 cierra
    expect(t2.find((x) => x.hitoId === 'programacion-77')).toMatchObject({ fecha: '2027-05-25', rama: 'programacion', desde: 'matematica' });
    // AgrIA cierra el 13 jun: cae en el trimestre siguiente.
    const t3 = filasMapa('2027-06-01', 'trimestre', emptyPlan(), emptyStudy(), '2026-11-16').filter((x) => x.hitoId);
    expect(t3.find((x) => x.hitoId === 'programacion-97')).toMatchObject({ fecha: '2027-06-13', hitoTipo: 'grande' });
    expect(h.filter((x) => x.rama === 'clipping').map((x) => x.hitoId).reverse()).toEqual(['clip-gta6', 'clip-usd-150', 'clip-dashboard-v1', 'clip-usd-350', 'clip-retainer-1', 'clip-usd-700']);
    expect(h.filter((x) => x.hitoTipo === 'grande')).toHaveLength(9);
    expect(f[0].hito).toBe('T+18');
    // Pausado (sin bloque asignado) los hitos del clipping no salen del mapa.
    setClippingActivo(false);
    const pausado = filasMapa('2026-11-15', 'trimestre', emptyPlan(), emptyStudy(), '2026-11-16').filter((x) => x.hitoId);
    expect(pausado.filter((x) => x.rama === 'clipping')).toHaveLength(0);
    expect(pausado).toHaveLength(h.length - 6);
  });

  it('marcar un hito como hecho lo pasa a trazo lleno y HEAD sigue en hoy', () => {
    const plan = { ...emptyPlan(), hitos: { 'programacion-13': { hecho: '2026-11-25' } } };
    const f = filasMapa('2026-11-25', 'trimestre', plan, emptyStudy(), '2026-11-16');
    const p0 = f.find((x) => x.hitoId === 'programacion-13')!;
    expect(p0).toMatchObject({ estado: 'hecho', futuro: false });
    expect(f.find((x) => x.tipo === 'head')!.fecha).toBe('2026-11-25');
  });

  it('el orden de las filas no cambia al marcar o desmarcar hitos', () => {
    const base = filasMapa('2026-11-25', 'trimestre', emptyPlan(), emptyStudy(), '2026-11-16');
    for (const id of ['programacion-13', 'trabajo-2', 'ingles-3']) {
      const plan = { ...emptyPlan(), hitos: { [id]: { hecho: '2026-11-25' } } };
      const f = filasMapa('2026-11-25', 'trimestre', plan, emptyStudy(), '2026-11-16');
      expect(f.map((x) => x.id)).toEqual(base.map((x) => x.id));
    }
    const mes = filasMapa('2026-11-25', 'mes', emptyPlan(), emptyStudy(), '2026-11-16').map((x) => x.id);
    const plan = { ...emptyPlan(), hitos: { 'programacion-13': { hecho: '2026-11-25' } } };
    expect(filasMapa('2026-11-25', 'mes', plan, emptyStudy(), '2026-11-16').map((x) => x.id)).toEqual(mes);
  });

  it('un hito de búsqueda que pasó sin cumplirse queda vencido con fecha nueva propuesta', () => {
    const f = filasMapa('2026-12-12', 'trimestre', emptyPlan(), emptyStudy(), '2026-11-16');
    const rec = f.find((x) => x.texto === 'Primera entrevista con recruiter')!;
    expect(rec).toMatchObject({ estado: 'vencido', propuesta: '2026-12-26' });
    expect(f.find((x) => x.texto.startsWith('Aritmética · test'))!.estado).toBe('pendiente');
  });

  it('con Handyx en pausa sus filas van en stand-by', () => {
    const plan = { ...emptyPlan(), pausas: [{ id: 'p', objetivo: 'handyx', desde: '2026-11-16', motivo: 'búsqueda intensiva', guardado: {} }] };
    const f = filasMapa('2026-12-14', 'trimestre', plan, emptyStudy(), '2026-11-16');
    expect(f.filter((x) => x.rama === 'handyx').every((x) => x.standby)).toBe(true);
    expect(f.filter((x) => x.rama === 'programacion').some((x) => x.standby)).toBe(false);
  });
});
