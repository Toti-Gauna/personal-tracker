import { describe, expect, it } from 'vitest';
import { avanceMeta, capitulosPlaneados, cierraEnMes, filasAnio, filasBimestre, metasMesGeneradas, metasSemanaGeneradas, semanasDelBimestre, type CtxPlan } from './metas-plan';
import { PLAN } from './plan';
import { emptyPlan } from './plan-state';
import { emptyStudy } from './study-catalog';
import { emptyTrain } from './train-catalog';

const T0 = '2026-11-16';
const ctx = (over: Partial<CtxPlan> = {}): CtxPlan => ({ plan: emptyPlan(), days: {}, study: emptyStudy(), train: emptyTrain(), t0: T0, ...over });

describe('metas generadas desde el plan', () => {
  it('la semana sigue la fase: búsqueda hasta T+2 y con trabajo después', () => {
    const s5 = metasSemanaGeneradas('2026-12-14', T0);
    expect(s5.find((m) => m.clave === 'postulaciones')?.meta).toBe(35);
    // v14: PetrIA va del 12 dic al 5 ene, así que los puntos del estándar están en su semana (la del 11 ene ya es la Cert window 1).
    expect(metasSemanaGeneradas('2026-12-21', T0).find((m) => m.clave === 'casillas:P1')).toMatchObject({ texto: 'Puntos del estándar', meta: 12 });
    expect(s5.find((m) => m.clave === 'casillas:P1')).toMatchObject({ texto: 'Puntos del estándar', meta: 12 });
    expect(metasSemanaGeneradas('2027-01-04', T0).find((m) => m.clave === 'casillas:P1')).toMatchObject({ texto: 'Puntos del estándar', meta: 12 });
    expect(metasSemanaGeneradas('2027-01-11', T0).find((m) => m.clave === 'casillas:P1')).toBeUndefined();
    // v14: T+2 (13 jun 2027, la semana 30) es la fecha de revisión de la primera oferta; desde ahí rigen las metas de la fase con trabajo.
    expect(metasSemanaGeneradas('2027-05-31', T0).find((m) => m.clave === 'postulaciones')?.meta).toBe(35);
    expect(metasSemanaGeneradas('2027-06-07', T0).find((m) => m.clave === 'postulaciones')).toBeUndefined();
    const s20 = metasSemanaGeneradas('2027-06-21', T0);
    expect(s20.find((m) => m.clave === 'postulaciones')).toBeUndefined();
    // Ola 27: con trabajo, idiomas son 6,5 h por semana y programación 29.
    expect(s20.find((m) => m.clave === 'horas-ingles')?.meta).toBe(6.5);
    expect(s20.find((m) => m.clave === 'horas-prog')?.meta).toBe(29);
    expect(metasSemanaGeneradas('2026-11-10', T0)).toEqual([]);
  });

  it('la semana 1 trae las tareas de la etapa actual', () => {
    const s1 = metasSemanaGeneradas('2026-11-18', T0);
    expect(s1.filter((m) => /^s-e\d/.test(m.id))).toHaveLength(PLAN.etapaActual.semana.metas.length);
  });

  it('el mes de T0 trae las metas del mes 1; diciembre, lo que cierra y la búsqueda prorrateada', () => {
    const nov = metasMesGeneradas('2026-11-20', T0);
    // v12.1 (respuesta 7): la meta de Handyx del mes 1 no sale, Handyx está en pausa.
    expect(nov.filter((m) => m.origen === 'plan').map((m) => m.texto)).toEqual(PLAN.etapaActual.mes.metas.filter((m) => m.rama !== 'handyx').map((m) => m.texto));
    const dic = metasMesGeneradas('2026-12-14', T0);
    // v14: PetrIA se entrega el 5 de enero y la Cert window 1 cierra el 15; VitalIA, el 13 de febrero, y la Cert window 2, el 24. En diciembre no cierra ninguno.
    expect(dic.find((m) => m.clave === 'casillas:P1')).toBeUndefined();
    expect(dic.find((m) => m.clave === 'casillas:P2')).toBeUndefined();
    expect(dic.find((m) => m.id === 'm-cert-CW1')).toBeUndefined();
    const ene = metasMesGeneradas('2027-01-10', T0);
    expect(ene.find((m) => m.clave === 'casillas:P1')?.texto).toBe('PetrIA con los 12 puntos del estándar');
    expect(ene.find((m) => m.id === 'm-cert-CW1')?.texto).toBe('Cert window 1 aprobada');
    expect(ene.find((m) => m.clave === 'casillas:P2')).toBeUndefined();
    const feb = metasMesGeneradas('2027-02-10', T0);
    expect(feb.find((m) => m.clave === 'casillas:P1')).toBeUndefined();
    expect(feb.find((m) => m.clave === 'casillas:P2')?.texto).toBe('VitalIA con los 12 puntos del estándar');
    expect(feb.find((m) => m.id === 'm-cert-CW2')?.texto).toBe('Cert window 2 aprobada');
    // Marzo no cierra ningún proyecto (la ventana W1 sigue hasta el 23 abr): no hay puntos del estándar.
    expect(metasMesGeneradas('2027-03-10', T0).find((m) => /^casillas/.test(m.clave ?? ''))).toBeUndefined();
    expect(dic.find((m) => m.clave === 'postulaciones')?.meta).toBe(155);
    expect(dic.filter((m) => m.origen === 'chequeo').map((m) => m.texto)).toEqual(['Registro de laboratorios de seguridad', 'Medidas del mes']);
    // El calendario por semanas termina en T+18 (12 dic 2027, la semana 56): diciembre trae metas hasta ahí y enero de 2028 no.
    expect(metasMesGeneradas('2027-12-10', T0).length).toBeGreaterThan(0);
    expect(metasMesGeneradas('2028-01-10', T0)).toEqual([]);
  });

  it('los simulacros de Cambridge C1 entran como chequeo durante la preparación (semanas 20 a 46), no después', () => {
    const chequeo = (f: string) => metasMesGeneradas(f, T0).some((m) => m.origen === 'chequeo' && m.texto === 'Simulacro de Cambridge C1 (sobre 180)');
    expect(chequeo('2027-05-10')).toBe(true);
    expect(chequeo('2027-09-10')).toBe(true);
    expect(chequeo('2026-12-10')).toBe(false);
    expect(chequeo('2028-04-10')).toBe(false);
  });

  it('idiomas en el mes: las horas de inglés, sin los hitos del plan de 6 años (archivado en v12.1)', () => {
    const dic = metasMesGeneradas('2026-12-10', T0);
    expect(dic.find((m) => m.id === 'm-ing')).toMatchObject({ rama: 'ingles', unidad: 'h' });
    expect(dic.some((m) => /^m-idioma-/.test(m.id))).toBe(false);
    const oct = metasMesGeneradas('2027-10-10', T0);
    expect(oct.some((m) => /^m-idioma-/.test(m.id))).toBe(false);
  });

  it('lo que cierra en diciembre, enero y febrero (v14): el arranque T+0, la entrevista, PetrIA, la Cert window 1, VitalIA, la Cert window 2, W1, T+2 y T+18', () => {
    const c = cierraEnMes('2026-12-01', [{ fecha: '2026-12-17', rol: 'AI Engineer' }], T0);
    // Diciembre de 2026 no entrega ningún proyecto: PetrIA arranca el 12 dic (T+0) y se entrega en enero.
    expect(c.map((x) => [x.fecha, x.rama, x.texto])).toEqual([
      ['2026-12-12', 'main', 'T+0 · Arranca el plan'],
      ['2026-12-17', 'trabajo', 'Entrevista · AI Engineer'],
    ]);
    // PetrIA se entrega el 5 de enero y la Cert window 1 cierra el 15 (no hay semana de pausa de fin de año).
    const e = cierraEnMes('2027-01-01', [], T0);
    expect(e.map((x) => [x.fecha, x.rama, x.texto])).toEqual([['2027-01-05', 'programacion', 'PetrIA entregado y examen de programación'], ['2027-01-15', 'programacion', 'Examen de Cert window 1']]);
    const f = cierraEnMes('2027-02-01', [], T0);
    expect(f.map((x) => [x.fecha, x.rama, x.texto]).filter((x) => x[1] === 'programacion')).toEqual([['2027-02-13', 'programacion', 'VitalIA entregado y examen de programación'], ['2027-02-24', 'programacion', 'Examen de Cert window 2']]);
    expect(f.some((x) => x.rama === null)).toBe(false);
    // La ventana W1 arranca el 9 de marzo.
    expect(cierraEnMes('2027-03-01', [], T0)[0]).toMatchObject({ fecha: '2027-03-09', rama: 'matematica' });
    // T+2 es la fecha de revisión de la primera oferta: el 13 de junio de 2027.
    expect(cierraEnMes('2027-06-01', [], T0).map((x) => [x.fecha, x.rama, x.texto])).toContainEqual(['2027-06-13', 'main', 'T+2 · Primera oferta']);
    // Diciembre de 2027 cierra con T+18 (el 12 dic); no hay PNPT ni pausa del 20–26 dic.
    expect(cierraEnMes('2027-12-01', [], T0).map((x) => [x.fecha, x.rama, x.texto]).filter((x) => x[1] === 'main')).toEqual([['2027-12-12', 'main', 'T+18 · Fin del año 1']]);
    expect(cierraEnMes('2028-01-01', [], T0)).toEqual([]);
  });

  it('los contadores suman lo de la semana; las horas también salen de las sesiones de foco', () => {
    const plan = { ...emptyPlan(), contadores: { '2026-12-14': { postulaciones: 4, 'horas-prog': 1 } } };
    const days = { '2026-12-14': { date: '2026-12-14', wake: '04:00', routine: 'completo' as const, notes: [], focus: [{ key: 'prog', plan: 'p', focusMin: 90, at: '07:00' }], blocks: [{ key: 'prog', n: 1, title: 'Prog', short: 'prog', area: 'ing' as const, kind: 'pomodoro' as const, start: '06:30', min: 120, fixed: false, rama: 'programacion' as const, tasks: [] }] } };
    const c = ctx({ plan, days });
    expect(avanceMeta({ id: 'a', texto: 'Postulaciones', meta: 35, clave: 'postulaciones', origen: 'plan' }, '2026-12-14', '2026-12-20', c).v).toBe(4);
    expect(avanceMeta({ id: 'b', texto: 'Horas', meta: 25, clave: 'horas-prog', origen: 'plan' }, '2026-12-14', '2026-12-20', c).v).toBe(2.5);
    expect(avanceMeta({ id: 'c', texto: 'Tarea', origen: 'propia', hecho: 1 }, '2026-12-14', '2026-12-20', c)).toEqual({ v: 1, auto: false });
  });
});

describe('proyecto', () => {
  it('los puntos del estándar (los 12 de la v7; las casillas viejas no cuentan) y el examen de 85 % o más salen del estado del proyecto', () => {
    const plan = { ...emptyPlan(), proyectos: { P1: { estandar: { ux: true, produccion: true, seguridad: true }, tiempo: { nucleo: 0, producto: 0, lanzamiento: 0 }, revisiones: [], examen: { fecha: '2026-12-27', puntaje: 88 } } } };
    const c = ctx({ plan });
    expect(avanceMeta({ id: 'a', texto: 'Faro', meta: 6, clave: 'casillas:P1', origen: 'plan' }, '2026-12-01', '2026-12-31', c)).toEqual({ v: 2, auto: true });
    expect(avanceMeta({ id: 'b', texto: 'Examen', meta: 1, clave: 'examen:P1', origen: 'plan' }, '2026-12-01', '2026-12-31', c).v).toBe(1);
  });
});

const LETRA_PAUSA = '—';

describe('bimestre y año', () => {
  it('B1 tiene 9 semanas de calendario (v14): PetrIA y Cert window 1; hay 7 bimestres, el último de 2 semanas', () => {
    const b1 = semanasDelBimestre(1, T0);
    // La semana es del tramo que tiene el jueves: el jueves 19 nov es de PetrIA v0 (archivada), así que la semana 1 lleva su letra; PetrIA va del 12 dic al 5 ene
    // (las semanas 4 a 7) y la Cert window 1 del 6 al 15 ene (las semanas 8 y 9). Las semanas 2 y 3 son de antes del arranque real: no son de ningún bloque y no se fijan.
    expect(b1.semanas).toHaveLength(9);
    expect(b1.semanas[0].letra).toBe('P1V0');
    expect(b1.semanas.slice(3).map((s) => s.letra)).toEqual(['P1', 'P1', 'P1', 'P1', 'C', 'C']);
    expect(b1.leyenda).toEqual(expect.arrayContaining(['P1V0 PetrIA v0 (archived)', 'P1 PetrIA', 'C Cert window 1']));
    expect(b1.leyenda).not.toContain('E1 English E#1'); // English E#1 es del 16 al 27 ene: arranca en el B2
    expect(b1.fin).toBe('2027-01-17');
    expect(semanasDelBimestre(5, T0).semanas).toHaveLength(9);
    expect(semanasDelBimestre(6, T0).semanas).toHaveLength(9);
    expect(semanasDelBimestre(7, T0).semanas.map((s) => s.letra)).toEqual(['P8', '·']); // AdversarIA y la consolidación
    // v14: no hay pausa de fin de año (ni PNPT): ninguna semana lleva la letra de la pausa.
    expect([1, 2, 3, 4, 5, 6, 7].some((n) => semanasDelBimestre(n, T0).semanas.some((s) => s.letra === LETRA_PAUSA))).toBe(false);
  });

  it('los capítulos del bimestre salen del texto del plan', () => {
    expect(capitulosPlaneados('Aritmética 1–11')).toBe(11);
    expect(capitulosPlaneados('Álgebra 13–17, Geo y trig 1–10')).toBe(15);
    expect(capitulosPlaneados('Mathematics for ML')).toBe(0);
  });

  it('una meta por rama; la editada reemplaza al texto del plan', () => {
    const f = filasBimestre(1, '2026-12-14', ctx(), { 'b1-salud': 'Mi meta' });
    expect(f.map((x) => x.rama)).toEqual(['programacion', 'matematica', 'trabajo', 'ingles', 'handyx', 'salud']);
    expect(f.find((x) => x.rama === 'salud')?.titulo).toBe('Mi meta');
    expect(f.find((x) => x.rama === 'programacion')?.titulo).toBe(PLAN.metasBimestre.programacion[0]);
    expect(filasBimestre(3, '2026-12-14', ctx(), {}).every((x) => x.avance === 0)).toBe(true);
  });

  it('el año 1 toma los 80 kg (la meta de peso de v13) y Handyx de tus metas personales', () => {
    const f = filasAnio('2026-12-14', ctx(), {}, { salud: { v: 88.4, target: 80, unit: 'kg' }, handyx: { v: 41, target: 100 } });
    expect(f.find((x) => x.rama === 'salud')?.lado).toBe('88,4 kg');
    expect(f.find((x) => x.rama === 'handyx')?.lado).toBe('41/100');
    expect(f).toHaveLength(6);
  });
});
