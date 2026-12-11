import { describe, expect, it } from 'vitest';
import { horasDelDia, horasPorSemana } from './capacidad';
import { fecharDiarios, horasMateDelDia } from './mate-horas';
import { PLAN_EXT, calendario, calendarioHoras } from './plan-extendido';

const T0 = '2026-11-16';
const cal = (inicioTrabajo: string, o: Parameters<typeof calendario>[1] = {}) => {
  const cfg = { t0: T0, inicioTrabajo };
  return calendario(PLAN_EXT, { ...o, horas: { capacidad: (f) => horasDelDia(f, cfg) } });
};
const fechas = (c: ReturnType<typeof cal>) => Object.fromEntries(c.map((b) => [b.id, [b.inicio, b.fin]]));

const SIN_TRABAJO = '2126-10-23'; // v12.1: sin fecha de trabajo nuevo, el corte queda a 100 años

describe('v14 · calendario con fechas explícitas y capacidad por plantilla (proyecto 5,5 y 7,5 h, ventana 4,5 h) con el bloque de fondo de 2 h', () => {
  it('horas por semana de cada rutina: 46,2 de proyecto en la del plan con las dos horas de fondo (60,2 sin ellas) y 29 con trabajo (archivada)', () => {
    expect(horasPorSemana('busqueda-intensiva')).toBeCloseTo(46.17, 2);
    expect(horasPorSemana('con-trabajo')).toBe(29);
  });

  it('capacidad por día: plantilla de proyecto 5,5 h de lunes a viernes y 7,5 el fin de semana, de ventana 4,5 h; las 2 h del bloque de fondo vuelven a la principal si no corre ninguna pista; los días libres fijos, 0', () => {
    const cfg = { t0: T0, inicioTrabajo: SIN_TRABAJO };
    expect(horasDelDia('2026-11-19', cfg)).toBe(7.5); // jueves de proyecto, todavía no corre nada de fondo (JulIA arranca el 12 dic): 5,5 + las 2 h del bloque
    expect(horasDelDia('2026-11-21', cfg)).toBe(9.5); // sábado: 7,5 + 2
    expect(horasDelDia('2026-11-28', cfg)).toBe(9.5); // sábado de antes del arranque: todavía sin pistas de fondo
    expect(horasDelDia('2026-12-05', cfg)).toBe(9.5); // v14: no hay descuento de Alawys v0.1 (no resta 1 h de la principal)
    expect(horasDelDia('2026-12-12', cfg)).toBe(7.5); // sábado de arranque, con JulIA: el bloque de fondo es suyo
    expect(horasDelDia('2026-12-14', cfg)).toBe(5.5); // lunes de PetrIA con JulIA y Alawys v0.1 (12–18 dic): sin descuento
    expect(horasDelDia('2026-12-21', cfg)).toBe(5.5); // lunes de PetrIA con JulIA
    expect(horasDelDia('2026-12-26', cfg)).toBe(7.5); // sábado de PetrIA (plantilla de proyecto)
    expect(horasDelDia('2027-01-09', cfg)).toBe(4.5); // sábado en la Cert window 1: plantilla de ventana, con las dos pistas de fondo
    expect(horasDelDia('2027-01-16', { ...cfg, inicioTrabajo: '2027-01-16' })).toBe(4.5); // el inicio del trabajo no cambia la capacidad: no hay rutina con trabajo
    expect(horasDelDia('2027-01-23', cfg)).toBe(4.5); // sábado en English E#1 (ventana)
    // Los días libres fijos (25 dic 2026 y 1 ene 2027) valen 0 aunque apagues la pausa: son del plan. No hay semana de pausa en diciembre de 2027.
    expect(horasDelDia('2026-12-25', cfg)).toBe(0);
    expect(horasDelDia('2026-12-25', { ...cfg, pausas: false })).toBe(0);
    expect(horasDelDia('2027-01-01', cfg)).toBe(0);
    expect(horasDelDia('2027-12-21', cfg)).toBe(7.5);
    expect(horasDelDia('2027-12-27', cfg)).toBe(7.5);
    expect(horasDelDia('2028-12-21', cfg)).toBe(7.5);
    // Sin horas por día (calendario viejo): la semana de arranque a 3,5 h y la rutina del plan (6,7 h de lunes a viernes y 6,4 el fin de semana, con las dos horas de fondo aparte).
    const viejo = { ...cfg, antesTrabajo: null, aniosPausa: undefined };
    expect(horasDelDia('2026-11-18', viejo)).toBe(3.5);
    expect(horasDelDia('2026-11-25', viejo)).toBeCloseTo(6.67, 2);
    expect(horasDelDia('2026-11-28', viejo)).toBeCloseTo(6.42, 2);
    expect(horasDelDia('2026-11-29', viejo)).toBeCloseTo(6.42, 2);
  });

  it('cada bloque cae en su fecha del plan: P0 del 16 al 18 nov, PetrIA v0 (archivada) 19–20 nov, PetrIA 138,5 h del 12 dic al 5 ene', () => {
    const c = cal(SIN_TRABAJO);
    expect(c.find((b) => b.id === 'P0')).toMatchObject({ inicio: '2026-11-16', fin: '2026-11-18', horas: 0 });
    expect(c.find((b) => b.id === 'P1V0')).toMatchObject({ inicio: '2026-11-19', fin: '2026-11-20', horas: 0 });
    expect(c.find((b) => b.id === 'P1')).toMatchObject({ inicio: '2026-12-12', fin: '2027-01-05', horas: 138.5, roadmap: { fin: '2027-01-05' } });
    // Con fechas explícitas, Trazo y el plan coinciden día por día.
    for (const b of c.filter((x) => x.roadmap)) expect(b.fin, b.id).toBe(b.roadmap!.fin);
    // El año 1 termina con la consolidación, el 12 dic 2027 (el absorbedor: sin horas).
    expect(c[c.length - 1]).toMatchObject({ id: 'COL', inicio: '2027-12-06', fin: '2027-12-12', horas: 0 });
  });

  it('ventanas, certificaciones y descansos tienen sus días; en la v14 no hay pausa de fin de año (solo los días libres del 25 dic y el 1 ene)', () => {
    const c = cal(SIN_TRABAJO);
    const dias = (id: string) => { const b = c.find((x) => x.id === id)!; return (Date.parse(b.fin) - Date.parse(b.inicio)) / 864e5 + 1; };
    expect(dias('W1')).toBe(46);
    expect(c.find((b) => b.id === 'W1')).toMatchObject({ inicio: '2027-03-09', fin: '2027-04-23', horas: 206 });
    expect(dias('W2')).toBe(46);
    expect(c.find((b) => b.id === 'W2')).toMatchObject({ inicio: '2027-10-07', fin: '2027-11-21', horas: 205 });
    expect(dias('CW1')).toBe(10);
    expect(c.find((b) => b.id === 'CW1')).toMatchObject({ inicio: '2027-01-06', fin: '2027-01-15', horas: 42 });
    // Los descansos ya no son bloques: son días libres fijos de la capacidad.
    expect(c.some((b) => b.tipo === 'descanso' && !b.pausa)).toBe(false);
    // No hay pausas: ni la de dic 2027 ni el PNPT (CW9) están en el año 1.
    expect(c.some((b) => b.pausa || b.id.startsWith('PAUSA'))).toBe(false);
    expect(c.some((b) => b.id === 'CW9')).toBe(false);
  });

  it('cargar el inicio del trabajo no mueve las fechas: son las del plan', () => {
    expect(fechas(cal('2027-06-01'))).toEqual(fechas(cal(SIN_TRABAJO)));
  });

  it('un factor de calibración no corre las fechas por su cuenta (los atrasos se sugieren y se confirman)', () => {
    const cfg = { t0: T0, inicioTrabajo: SIN_TRABAJO };
    const base = calendarioHoras(PLAN_EXT, { horas: { capacidad: (d) => horasDelDia(d, cfg) } });
    const lento = calendarioHoras(PLAN_EXT, { horas: { capacidad: (d) => horasDelDia(d, cfg), factor: 1.15, cerrados: ['P0', 'P1', 'P2'] } });
    expect(lento.find((b) => b.id === 'P2')).toMatchObject({ inicio: base.find((b) => b.id === 'P2')!.inicio, horas: 102 }); // v14: VitalIA 102 h
    expect(lento.find((b) => b.id === 'P3')).toMatchObject({ inicio: '2027-05-25', fin: '2027-06-13' });
    expect(lento[lento.length - 1].fin).toBe(base[base.length - 1].fin);
  });

  it('con menos horas reales en los días que pasaron, el calendario no se corre solo', () => {
    const reales: Record<string, number> = {};
    for (let d = new Date('2026-12-14T12:00'); d < new Date('2026-12-26T12:00'); d.setDate(d.getDate() + 1)) reales[d.toISOString().slice(0, 10)] = 3;
    const base = calendarioHoras(PLAN_EXT, { horas: { capacidad: (d) => horasDelDia(d, { t0: T0, inicioTrabajo: SIN_TRABAJO }) } });
    const real = calendarioHoras(PLAN_EXT, { horas: { capacidad: (d) => horasDelDia(d, { t0: T0, inicioTrabajo: SIN_TRABAJO, hoy: '2026-12-26', reales }) } });
    expect(real.find((b) => b.id === 'P1')!.fin).toBe(base.find((b) => b.id === 'P1')!.fin);
  });
});

describe('matemática por horas (v12.1: sin tramos diarios; la del cierre y cero dentro de una ventana)', () => {
  const ventanas = [{ inicio: '2027-01-15', fin: '2027-02-03' }];
  const o = { inicioTrabajo: SIN_TRABAJO, ventanas };

  it('fuera de las ventanas, la rutina del plan da 15 min por día a matemática; dentro de una ventana, cero', () => {
    expect(horasMateDelDia('2026-11-25', o)).toBe(0.25);
    expect(horasMateDelDia('2027-01-20', o)).toBe(0);
    expect(horasMateDelDia('2027-02-06', o)).toBe(0.25);
  });

  it('fechar tramos diarios sigue andando (para el plan archivado): las ventanas pausan el diario', () => {
    const d = fecharDiarios([{ id: 'x', horas: 20 }], T0, '2028-07-25', o);
    expect(d[0]).toMatchObject({ id: 'x', inicio: T0 });
    const sinVentana = fecharDiarios([{ id: 'x', horas: 20 }], T0, '2028-07-25', { ...o, ventanas: [] });
    expect(sinVentana[0].fin < d[0].fin).toBe(true);
  });
});
