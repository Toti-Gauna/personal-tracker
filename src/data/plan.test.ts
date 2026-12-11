import { describe, expect, it } from 'vitest';
import { PLAN_EXT, calendario } from './plan-extendido';
import {
  BIMESTRES, PLAN, SEMANAS, TRAMOS, aplicarCalendario, capacidadDelDia, semanasDeTramo, bimestreDelPlan, corteHandyx, entregasDelPlan, etapas, faseIngles, faseTrabajo, fechaHito, finSemana, inicioSemana, metasSemanaPlan, nombreTramo,
  proximasEntregas, semanaDelPlan, tramoActivo, tramoMatematica, ventanaW,
} from './plan';
import { addDays } from './time';

const T0 = '2026-11-16';

describe('el calendario del plan (v14: fechas explícitas, del 16 nov 2026 al 12 dic 2027; el año 1 arranca de verdad el sábado 12 dic 2026)', () => {
  it('56 semanas de calendario: del lunes 16 nov 2026 al domingo 12 dic 2027 (T+18 = fin del año 1, la consolidación del 6 al 12 dic 2027)', () => {
    expect(SEMANAS).toBe(56);
    expect(semanaDelPlan(T0)).toBe(1);
    expect(semanaDelPlan('2027-12-12')).toBe(56);
    expect(semanaDelPlan('2027-11-21')).toBe(53);
    expect(semanaDelPlan('2026-11-15')).toBe(0);
    // La consolidación (6–12 dic 2027) es el absorbedor que cierra el año 1; no tiene pausas adentro.
    expect(TRAMOS.find((t) => t.id === 'COL')).toMatchObject({ inicio: '2027-12-06', fin: '2027-12-12' });
    expect(TRAMOS.find((t) => t.id === 'COL')!.pausas ?? []).toEqual([]);
    expect(tramoActivo('2029-03-01').id).toBe('COL');
  });

  it('los hitos T+0/T+2/T+12/T+18 son fechas de revisión: T+0 = 12 dic 2026, T+2 = 13 jun 2027, T+12 = 13 sep y T+18 = 12 dic de 2027 (la fecha exacta manda sobre la semana)', () => {
    expect(PLAN.hitos.map((h) => [h.id, fechaHito(h)])).toEqual([['T+0', '2026-12-12'], ['T+2', '2027-06-13'], ['T+12', '2027-09-13'], ['T+18', '2027-12-12']]);
    expect(PLAN.hitos.map((h) => h.semana)).toEqual([1, 30, 44, 56]);
  });

  it('7 bimestres: 6 de 9 semanas y el último de 2 (la semana de AdversarIA y la de la consolidación)', () => {
    expect(BIMESTRES).toBe(7);
    const b = Array.from({ length: 7 }, (_, i) => bimestreDelPlan(inicioSemana(i * 9 + 1)));
    expect(b.slice(0, 3).map((x) => [x.n, x.inicio, x.fin])).toEqual([[1, '2026-11-16', '2027-01-17'], [2, '2027-01-18', '2027-03-21'], [3, '2027-03-22', '2027-05-23']]);
    expect([b[5].n, b[5].inicio, b[5].fin, b[5].semanas]).toEqual([6, '2027-09-27', '2027-11-28', 9]);
    expect([b[6].n, b[6].inicio, b[6].fin, b[6].semanas]).toEqual([7, '2027-11-29', '2027-12-12', 2]);
    // B1 conserva su nombre; los demás salen de lo que hay de programación en cada uno.
    expect(PLAN.nombresBimestre[0]).toBe('El despegue');
    expect(PLAN.nombresBimestre[1]).toBe('VitalIA y Cert window 2');
    expect(PLAN.nombresBimestre[6]).toBe('AdversarIA');
    expect(PLAN.nombresBimestre).toHaveLength(7);
    for (const r of Object.keys(PLAN.metasBimestre) as (keyof typeof PLAN.metasBimestre)[]) expect(PLAN.metasBimestre[r]).toHaveLength(7);
    expect(PLAN.metasBimestre.programacion[0]).toBe('P0 Constelación, P1V0 PetrIA v0 (archived), P1 PetrIA, Cert window 1 y E1');
    expect(PLAN.metasBimestre.programacion[1]).toBe('E1, P2 VitalIA, Cert window 2, E2 y W1');
  });

  it('el calendario del año 1 son 22 bloques sin huecos de días ni pausas, salvo el salto del 20 nov al 12 dic (el 25 dic y el 1 ene son días libres, no bloques)', () => {
    // 22 bloques (P0, P1V0 archivado, P1 … P8 y la consolidación); la pausa de fin de año de 2027 y el cierre CIE2 ya no existen.
    expect(TRAMOS).toHaveLength(22);
    expect(TRAMOS.filter((t) => t.pausa)).toEqual([]);
    const bloques = TRAMOS.filter((t) => !t.pausa);
    expect(bloques).toHaveLength(22);
    // Cada bloque empieza al día siguiente del anterior; la única excepción es PetrIA (P1), que arranca el 12 dic 2026 (P0 y P1V0 quedan donde estaban).
    for (let i = 1; i < bloques.length; i++) {
      if (bloques[i].id === 'P1') expect(bloques[i - 1]).toMatchObject({ id: 'P1V0', fin: '2026-11-20' });
      else expect(bloques[i].inicio).toBe(addDays(bloques[i - 1].fin!, 1));
    }
    expect(bloques[0].inicio).toBe(T0);
    // El año 1 cierra con la consolidación, el 12 dic 2027.
    expect(bloques[bloques.length - 1]).toMatchObject({ id: 'COL', fin: '2027-12-12' });
    expect(TRAMOS.some((t) => t.id === 'CW9' || t.id === 'CIE2')).toBe(false);
    // Las horas de cada bloque son las de la v14; los de días fijos sin horas (P0, P1V0, COL) dan 0.
    for (const t of bloques) expect(t.horas).toBe(PLAN_EXT.bloques.find((b) => b.id === t.id)!.horas ?? 0);
    const sum = (e: number) => TRAMOS.filter((t) => t.etapa === e && !t.pausa).reduce((a, t) => a + (t.horas ?? 0), 0);
    expect([sum(1), sum(2)]).toEqual([1772.5, 0]);
  });

  it('las fechas coinciden con el calendario del plan extendido (fechas explícitas de la v14)', () => {
    const cal = calendario(PLAN_EXT, { horas: { capacidad: capacidadDelDia } }).filter((b) => b.etapa <= 2);
    expect(TRAMOS.map((t) => [t.id, t.inicio, t.fin])).toEqual(cal.map((b) => [b.id, b.inicio, b.fin]));
    expect(TRAMOS.find((t) => t.id === 'COL')).toMatchObject({ tipo: 'colchon', nombre: 'Consolidación', inicio: '2027-12-06', fin: '2027-12-12' });
    // P0 queda como estaba (16–18 nov); las horas del 19–20 nov van a PetrIA v0 (archivado) y no cuentan. PetrIA arranca el 12 dic.
    expect(TRAMOS.find((t) => t.id === 'P0')).toMatchObject({ inicio: '2026-11-16', fin: '2026-11-18' });
    expect(TRAMOS.find((t) => t.id === 'P1V0')).toMatchObject({ nombre: 'PetrIA v0 (archived)', horas: 0, inicio: '2026-11-19', fin: '2026-11-20' });
    expect(TRAMOS.find((t) => t.id === 'P1')).toMatchObject({ nombre: 'PetrIA', industria: 'petróleo', extra: 0, extraPosible: 0, horas: 138.5, inicio: '2026-12-12', fin: '2027-01-05' });
    expect(TRAMOS.find((t) => t.id === 'P1')!.version).toBeUndefined();
    expect(TRAMOS.find((t) => t.id === 'CW1')).toMatchObject({ tipo: 'cert', nombre: 'Cert window 1', horas: 42, inicio: '2027-01-06', fin: '2027-01-15' });
    expect(TRAMOS.find((t) => t.id === 'E1')).toMatchObject({ tipo: 'ingles', horas: 54, inicio: '2027-01-16', fin: '2027-01-27' });
    expect(TRAMOS.find((t) => t.id === 'J5')).toMatchObject({ tipo: 'busqueda', inicio: '2027-08-11', fin: '2027-08-17' });
    expect(TRAMOS.find((t) => t.id === 'P2')).toMatchObject({ nombre: 'VitalIA', horas: 102, inicio: '2027-01-28', fin: '2027-02-13' });
    // La Multiplatform week (SUM) quedó en el backlog del año 2 (data/anio2.json), sin fechas.
    expect(TRAMOS.some((t) => t.id === 'SUM')).toBe(false);
    expect(TRAMOS.find((t) => t.id === 'P0B')).toMatchObject({ tipo: 'proyecto', nombre: 'Constelación 2.0 + 2.1', horas: 50, inicio: '2027-08-18', fin: '2027-08-26' });
    expect(TRAMOS.find((t) => t.id === 'COL')).toMatchObject({ tipo: 'colchon', etapa: 1 });
    // Las certificaciones de la v7 (C1…C8) pasan a las cert windows CW1…CW8.
    expect(TRAMOS.some((t) => /^C\d$/.test(t.id))).toBe(false);
  });

  it('apagar la pausa no cambia T+18 (en la v14 no hay pausas: la consolidación termina el 12 dic 2027 con o sin ellas)', () => {
    const fin = () => TRAMOS.find((t) => t.id === 'COL')!.fin!;
    try {
      aplicarCalendario(['P1']);
      expect(TRAMOS.find((t) => t.id === 'P1')).toMatchObject({ extra: 0, extraPosible: 0, horas: 138.5 });
      expect(SEMANAS).toBe(56);
      aplicarCalendario([], false);
      expect(TRAMOS.some((t) => t.pausa)).toBe(false);
      expect(fin()).toBe('2027-12-12');
    } finally {
      aplicarCalendario([]);
    }
    expect(SEMANAS).toBe(56);
  });

  it('cargar el inicio del trabajo no corre el calendario: la v14 tiene fechas explícitas y no hay rutina con trabajo', () => {
    try {
      const fin = () => TRAMOS.find((t) => t.id === 'COL')!.fin!;
      aplicarCalendario([], true, { t0: T0, inicioTrabajo: '2027-03-01' });
      expect(fin()).toBe('2027-12-12');
      aplicarCalendario([], true, { t0: T0, inicioTrabajo: '2026-12-01' });
      expect(fin()).toBe('2027-12-12');
    } finally {
      aplicarCalendario([]);
    }
  });

  it('matemática: solo las ventanas W1 y W2 (W3 y W4 pasaron al año 2; los tramos diarios m1–m4 están archivados); fuera de una ventana toca la próxima', () => {
    const m = PLAN.matematica.tramos.map((x) => [x.id, x.inicio, x.fin, x.horas]);
    expect(m).toEqual([['W1', '2027-03-09', '2027-04-23', 206], ['W2', '2027-10-07', '2027-11-21', 205]]);
    expect(PLAN.matematica.tramos.find((x) => x.id === 'W2')).toMatchObject({ habilita: 'P8' });
    expect(tramoMatematica('2026-11-21').id).toBe('W1');
    expect(tramoMatematica('2027-03-01').id).toBe('W1');
    expect(tramoMatematica('2027-06-01').id).toBe('W2');
    // Después de la última ventana, queda la última.
    expect(tramoMatematica('2027-12-01').id).toBe('W2');
  });
});

describe('qué toca en cada fecha', () => {
  const caso = (fecha: string) => {
    const t = tramoActivo(fecha);
    const b = bimestreDelPlan(fecha);
    return { semana: semanaDelPlan(fecha), bim: `B${b.n} · semana ${b.semana} de ${b.semanas}`, tramo: `${t.id} ${t.semana}/${t.semanas}` };
  };

  it('16 nov 2026: semana 1, B1, P0 Constelación v1 (3 días); el 19 nov PetrIA v0 (archivado) y el sábado 12 dic arranca PetrIA (4 semanas de calendario)', () => {
    expect(caso('2026-11-16')).toEqual({ semana: 1, bim: 'B1 · semana 1 de 9', tramo: 'P0 1/1' });
    expect(caso('2026-11-19')).toEqual({ semana: 1, bim: 'B1 · semana 1 de 9', tramo: 'P1V0 1/1' });
    expect(caso('2026-12-12')).toEqual({ semana: 4, bim: 'B1 · semana 4 de 9', tramo: 'P1 1/4' });
    // Entre PetrIA v0 (hasta el 20 nov) y el arranque real (12 dic) no hay bloque: esos días son del que viene.
    expect(caso('2026-11-21').tramo).toBe('P1 1/4');
    expect(caso('2026-12-11').tramo).toBe('P1 1/4');
    expect(faseTrabajo('2026-11-16').id).toBe('busqueda');
    // El plan de idiomas de 6 años y Handyx quedan archivados/pausados, pero sus datos se conservan.
    expect(faseIngles('2026-11-16')).toMatchObject({ id: 'a1-mwm', nombre: 'Measure What Matters', desde: 1, hasta: 6 });
    expect(corteHandyx('2026-11-16')).toMatchObject({ id: 'lanzar', semana: 1, semanas: 13 });
  });

  it('PetrIA del 12 dic al 5 ene (25 días, 138,5 h); el 6 ene arranca la Cert window 1 y el 16 ene English E#1', () => {
    expect(caso('2026-12-22')).toEqual({ semana: 6, bim: 'B1 · semana 6 de 9', tramo: 'P1 2/4' });
    expect(caso('2027-01-05')).toEqual({ semana: 8, bim: 'B1 · semana 8 de 9', tramo: 'P1 4/4' });
    expect(nombreTramo(tramoActivo('2027-01-05'))).toBe('PetrIA · petróleo');
    expect(etapas('2027-01-05')[0]).toMatchObject({ titulo: 'P1 · PetrIA · petróleo' });
    expect(caso('2027-01-06')).toEqual({ semana: 8, bim: 'B1 · semana 8 de 9', tramo: 'CW1 1/1' });
    expect(caso('2027-01-15').tramo).toBe('CW1 1/1');
    expect(caso('2027-01-16')).toEqual({ semana: 9, bim: 'B1 · semana 9 de 9', tramo: 'E1 1/2' });
    expect(ventanaW('2027-01-16').prox?.id).toBe('W1');
  });

  it('el calendario va por días: VitalIA del 28 ene al 13 feb, después Cert window 2 (14–24 feb), English E#2 y W1 desde el 9 mar', () => {
    expect(caso('2027-01-28').tramo).toMatch(/^P2 1\//);
    expect(caso('2027-02-13').tramo).toMatch(/^P2 /);
    expect(caso('2027-02-14').tramo).toMatch(/^CW2 /);
    expect(caso('2027-02-25').tramo).toMatch(/^E2 /);
    expect(caso('2027-03-09').tramo).toBe('W1 1/7');
  });

  it('febrero a junio 2027: W1 del 9 mar al 23 abr, Cert window 3 desde el 24 abr y AgrIA desde el 25 may', () => {
    expect(caso('2027-04-23').tramo).toBe('W1 7/7');
    expect(caso('2027-04-24').tramo).toBe('CW3 1/3');
    expect(caso('2027-05-25').tramo).toMatch(/^P3 1\//);
    expect(ventanaW('2027-03-10').ahora?.id).toBe('W1');
    expect(ventanaW('2027-02-01').ahora).toBeUndefined();
    expect(ventanaW('2027-06-01').ahora).toBeUndefined();
    expect(tramoMatematica('2027-03-01').id).toBe('W1');
    // Antes de la ventana, la matemática toca la próxima.
    expect(tramoMatematica('2027-02-01').id).toBe('W1');
    expect(faseTrabajo('2027-02-01').id).toBe('trabajo-nuevo');
  });

  it('15 nov 2027: semana 53, B6 y la ventana W2 (semana 6 de 7); AdversarIA arranca el 22 nov; Handyx (pausado) ya pasó su decisión', () => {
    expect(caso('2027-11-15')).toEqual({ semana: 53, bim: 'B6 · semana 8 de 9', tramo: 'W2 6/7' });
    expect(caso('2027-11-22')).toEqual({ semana: 54, bim: 'B6 · semana 9 de 9', tramo: 'P8 1/2' });
    expect(corteHandyx('2027-11-15')).toBeNull();
    expect(etapas('2027-11-15')[4].titulo).toBe('Según la decisión');
  });

  it('12 dic 2027: fin del año 1 (semana 56, B7 de 2 semanas, consolidación); después de T+18 sigue la consolidación', () => {
    expect(caso('2027-12-12')).toEqual({ semana: 56, bim: 'B7 · semana 2 de 2', tramo: 'COL 1/1' });
    expect(caso('2027-11-29')).toEqual({ semana: 55, bim: 'B7 · semana 1 de 2', tramo: 'P8 2/2' });
    expect(caso('2027-12-05').tramo).toBe('P8 2/2');
    expect(caso('2027-12-06')).toEqual({ semana: 56, bim: 'B7 · semana 2 de 2', tramo: 'COL 1/1' });
    // En la v14 no hay pausa de fin de año de 2027 ni PNPT: las semanas posteriores al año 1 siguen en la consolidación.
    expect(tramoActivo('2027-12-22').id).toBe('COL');
    expect(tramoActivo('2029-03-01').id).toBe('COL');
  });

  it('para cada día del plan hay semana, bimestre, tramo y etapa de cada rama', () => {
    for (let d = T0; d <= '2027-12-12'; d = addDays(d, 1)) {
      const s = semanaDelPlan(d);
      expect(s).toBeGreaterThanOrEqual(1);
      expect(s).toBeLessThanOrEqual(56);
      expect(tramoActivo(d).id).toBeTruthy();
      const e = etapas(d);
      expect(e).toHaveLength(6);
      for (const x of e) expect(x.avance).toBeGreaterThan(0);
    }
  });

  it('con otro T0, todo se corre junto', () => {
    expect(tramoActivo('2026-12-19', '2026-11-23').id).toBe('P1');
    expect(semanaDelPlan('2026-11-23', '2026-11-23')).toBe(1);
  });
});

describe('entregas y metas de la semana', () => {
  it('las entregas entre ramas salen del plan', () => {
    expect(proximasEntregas('2026-12-14', 4).map((e) => [e.fecha, `${e.de}→${e.a}`, e.texto])).toEqual([
      ['2027-01-05', 'programacion→trabajo', 'PetrIA entra al portfolio con tráiler y landing'],
      ['2027-02-13', 'programacion→trabajo', 'VitalIA entra al portfolio con tráiler y landing'],
      ['2027-03-09', 'matematica→programacion', 'Ventana W1 de 7 semanas: la base de AgrIA'],
      ['2027-06-13', 'programacion→trabajo', 'AgrIA entra al portfolio con tráiler y landing'],
    ]);
    // Ola 21: el Cambridge C1 entra al CV cuando termina su fase de examen.
    expect(entregasDelPlan().find((e) => e.de === 'ingles')).toMatchObject({ a: 'trabajo', fecha: '2027-10-03' });
    expect(entregasDelPlan().length).toBeGreaterThan(10);
  });

  it('hasta T+2 (13 jun 2027), la semana de búsqueda; después, con trabajo', () => {
    expect(metasSemanaPlan('2026-11-16').find((m) => m.id === 'postulaciones')?.meta).toBe(35);
    expect(metasSemanaPlan('2027-05-31').some((m) => m.id === 'postulaciones')).toBe(true);
    expect(metasSemanaPlan('2027-06-07').some((m) => m.id === 'postulaciones')).toBe(false);
  });
});
