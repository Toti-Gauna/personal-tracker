/**
 * Plan v13 · el plan de un año (29 nov 2026 → 29 nov 2027): la capacidad por plantilla, el reparto por horas, los absorbedores,
 * el redondeo por día entero y las dos ramas del plan (con y sin trabajo). Fuente: docs/prompts/plan-v13.md.
 */
import { describe, expect, it } from 'vitest';
import { capacidadSemana, horasDelDia, plantillaDe, PLANTILLAS } from './capacidad';
import { CAPACIDAD_SEMANA, CAPACIDAD_VENTANA } from './fondo';
import { PLAN_EXT, validar } from './plan-extendido';
import { bloquesDelAnio, opcionesDelPlan, proponerEmpleo, repartirHoras, repartoDelAnio } from './reparto';
import { TABLA_PLANTILLAS, V13, pesoObjetivo } from './v13';

const CFG = { t0: PLAN_EXT.t0, inicioTrabajo: '2126-10-23' };
const h = (f: string, extra: Partial<Parameters<typeof horasDelDia>[1]> = {}) => horasDelDia(f, { ...CFG, ...extra });

/** Los 19 fines del §7 del doc (el 20 es la consolidación, que absorbe). */
const FINES: [string, string][] = [
  ['P1', '2026-12-22'], ['CW1', '2027-01-03'], ['E1', '2027-01-15'], ['P2', '2027-02-01'], ['CW2', '2027-02-12'], ['E2', '2027-02-24'],
  ['W1', '2027-04-11'], ['CW3', '2027-04-30'], ['E3', '2027-05-12'], ['P3', '2027-05-31'], ['CW4', '2027-06-19'], ['E4', '2027-07-01'],
  ['P4', '2027-07-28'], ['J5', '2027-08-04'], ['P0B', '2027-08-13'], ['P5', '2027-09-04'], ['CW8', '2027-09-23'], ['W2', '2027-11-08'], ['P8', '2027-11-22'],
];

describe('v13 · los datos del año 1', () => {
  it('el plan es v13, valida y tiene los 20 ítems en el orden del doc', () => {
    expect(PLAN_EXT.plan).toBe('v13');
    expect(validar(PLAN_EXT)).toEqual([]);
    expect(PLAN_EXT.bloques.map((b) => b.id)).toEqual([...FINES.map(([id]) => id), 'COL']);
  });
  it('las fechas de cada bloque son las del doc y cada uno empieza al día siguiente del anterior', () => {
    for (const [id, fin] of FINES) expect(PLAN_EXT.bloques.find((b) => b.id === id)?.fechas?.fin).toBe(fin);
    const fs = PLAN_EXT.bloques.map((b) => b.fechas!);
    for (let i = 1; i < fs.length; i++) {
      const prev = new Date(`${fs[i - 1].fin}T00:00:00Z`).getTime() + 864e5;
      expect(new Date(`${fs[i].inicio}T00:00:00Z`).getTime()).toBe(prev);
    }
    expect(fs[fs.length - 1]).toEqual({ inicio: '2027-11-23', fin: '2027-11-29' });
  });
  it('lo que quedó fuera del año 1 no se borró: pasa al backlog del año 2, sin fechas', () => {
    const a2 = PLAN_EXT.anio2!;
    expect(a2.bloques.length).toBe(52);
    expect(a2.bloques.every((b) => !('fechas' in b))).toBe(true);
    expect(a2.bloques.some((b) => b.id === 'W3')).toBe(true);
    expect(a2.bloques.some((b) => b.id === 'P0')).toBe(true);
  });
});

describe('v13 · capacidad por día y por plantilla', () => {
  it('semana de proyecto: 5,5 h de lunes a viernes y 7,5 el fin de semana (42,5 por semana)', () => {
    expect(PLANTILLAS?.proyecto).toEqual({ lv: 5.5, finde: 7.5 });
    expect(plantillaDe('2027-07-12')).toBe('proyecto'); // Antena
    expect(h('2027-07-12')).toBe(5.5); // lunes
    expect(h('2027-07-17')).toBe(7.5); // sábado
    expect(h('2027-07-18')).toBe(7.5); // domingo
    expect(CAPACIDAD_SEMANA).toBe(42.5);
  });
  it('semana de ventana: 4,5 h todos los días (31,5 por semana)', () => {
    expect(PLANTILLAS?.ventana).toEqual({ lv: 4.5, finde: 4.5 });
    expect(plantillaDe('2027-03-10')).toBe('ventana'); // Math W1
    expect(h('2027-03-10')).toBe(4.5);
    expect(h('2027-03-13')).toBe(4.5);
    expect(CAPACIDAD_VENTANA).toBe(31.5);
  });
  it('un día libre fijo vale 0 (25 dic 2026 y 1 ene 2027)', () => {
    expect(h('2026-12-25')).toBe(0);
    expect(h('2027-01-01')).toBe(0);
    expect(h('2026-12-18')).toBe(5.5);
  });
  it('Alawys v0.1 se lleva 1 h por día de PetrIA del 5 al 11 dic 2026', () => {
    expect(h('2026-12-04')).toBe(5.5);
    expect(h('2026-12-07')).toBe(4.5); // lunes
    expect(h('2026-12-05')).toBe(6.5); // sábado: 7,5 − 1
    expect(h('2026-12-12')).toBe(7.5);
  });
  it('el bloque de fondo de 2 h está adentro de la plantilla: con una pista activa no cambia nada', () => {
    expect(h('2027-03-10', { pausadas: ['comercial'] })).toBe(4.5);
    expect(h('2027-03-10', { pausadas: ['secundaria'] })).toBe(4.5);
  });
  it('si no corre ninguna pista (las dos pausadas), las 2 h vuelven a la principal', () => {
    expect(h('2027-03-10', { pausadas: ['secundaria', 'comercial'] })).toBe(6.5);
    expect(h('2027-07-12', { pausadas: ['secundaria', 'comercial'] })).toBe(7.5);
  });
  it('la semana: foco bruto con el bloque de fondo y la principal neta', () => {
    const s = capacidadSemana('2027-07-12'); // proyecto, sin días libres
    expect(s.principal).toBe(42.5);
    expect(s.foco).toBe(56.5);
    const v = capacidadSemana('2027-03-08'); // ventana
    expect(v.principal).toBe(31.5);
    expect(v.foco).toBe(45.5);
    expect(capacidadSemana('2027-03-08', ['secundaria', 'comercial']).principal).toBe(45.5);
  });
  it('las plantillas del plan y las de data/v13.json dicen lo mismo', () => {
    expect(TABLA_PLANTILLAS).toEqual(PLAN_EXT.capacidad!.plantillas);
  });
});

describe('v13 · el reparto por horas reproduce el calendario del doc', () => {
  it('los 19 fines salen de las horas, las plantillas, los días libres y Alawys', () => {
    const r = repartoDelAnio('2026-11-29');
    for (const [id, fin] of FINES) expect(r.find((x) => x.id === id)?.fin, id).toBe(fin);
    expect(r.find((x) => x.id === 'P1')?.inicio).toBe('2026-11-29');
  });
  it('la consolidación (7 días) se achica: conserva su fin del 29 nov 2027', () => {
    const r = repartoDelAnio('2026-11-29');
    const c = r[r.length - 1];
    expect(c).toMatchObject({ id: 'COL', inicio: '2027-11-23', fin: '2027-11-29', dias: 7, absorbe: true });
    expect(c.desborda).toBeUndefined();
  });
});

describe('v13 · redondeo por día entero y absorbedores', () => {
  const o = { capacidad: () => 4.5, libre: () => false };
  it('un bloque ocupa días enteros: lo que sobra del último día no pasa al siguiente', () => {
    const r = repartirHoras([{ id: 'A', horas: 10, plantilla: 'ventana' }, { id: 'B', horas: 4.5, plantilla: 'ventana' }], '2027-03-01', o);
    expect(r[0]).toMatchObject({ inicio: '2027-03-01', fin: '2027-03-03', dias: 3 }); // 13,5 h de capacidad para 10 h
    expect(r[1]).toMatchObject({ inicio: '2027-03-04', fin: '2027-03-04', dias: 1 }); // empieza el día siguiente, no comparte
  });
  it('un bloque de horas justas termina el mismo día (sin un día de más)', () => {
    const r = repartirHoras([{ id: 'A', horas: 9, plantilla: 'ventana' }], '2027-03-01', o);
    expect(r[0]).toMatchObject({ fin: '2027-03-02', dias: 2 });
  });
  it('los días libres no cuentan: un bloque que los cruza termina más tarde', () => {
    const libre = (f: string) => f === '2027-03-02';
    const r = repartirHoras([{ id: 'A', horas: 9, plantilla: 'ventana' }], '2027-03-01', { ...o, libre });
    expect(r[0]).toMatchObject({ inicio: '2027-03-01', fin: '2027-03-03', dias: 2 });
  });
  it('el absorbedor se achica y conserva su fin si le quedan 3 días hábiles', () => {
    const r = repartirHoras([{ id: 'A', horas: 9, plantilla: 'ventana' }, { id: 'COL', horas: 0, plantilla: 'ventana', absorbe: true, finFijo: '2027-03-08' }], '2027-03-01', o);
    expect(r[1]).toMatchObject({ inicio: '2027-03-03', fin: '2027-03-08', dias: 6, absorbe: true });
    expect(r[1].desborda).toBeUndefined();
  });
  it('el absorbedor no baja de 3 días: si no le quedan, queda en 3 y corre el fin del plan', () => {
    const r = repartirHoras([{ id: 'A', horas: 18, plantilla: 'ventana' }, { id: 'COL', horas: 0, plantilla: 'ventana', absorbe: true, finFijo: '2027-03-05' }], '2027-03-01', o);
    expect(r[0].fin).toBe('2027-03-04');
    expect(r[1]).toMatchObject({ inicio: '2027-03-05', fin: '2027-03-07', dias: 3, desborda: true });
  });
  it('la consolidación real aguanta un atraso de 4 días (de 7 a 3), no más', () => {
    const base = bloquesDelAnio();
    const atrasado = base.map((b) => (b.id === 'P8' ? { ...b, horas: b.horas + 4 * 4.5 + 0.5 } : b)); // ~4 días de ventana más en AdversarIA… es proyecto: 5,5 h por día
    const r = repartirHoras(atrasado, '2026-11-29', opcionesDelPlan());
    const c = r[r.length - 1];
    expect(c.fin).toBe('2027-11-29');
    expect(c.dias).toBeGreaterThanOrEqual(3);
  });
});

describe('v13 · Modo empleo: ~29 h por semana y qué cae primero', () => {
  /** Las horas ya hechas de todo lo que terminó antes de `hoy` (así el reparto solo cuenta lo que falta). */
  const hechasAntes = (hoy: string) => Object.fromEntries(PLAN_EXT.bloques.filter((b) => b.fechas!.fin < hoy && b.horas).map((b) => [b.id, b.horas!]));
  it('3 h de lunes a viernes y 7 h el fin de semana = 29 h por semana', () => {
    expect(V13.empleo.lv * 5 + V13.empleo.finde * 2).toBe(29);
  });
  it('con la capacidad del empleo se reparte lo que falta y se muestra la diferencia', () => {
    const p = proponerEmpleo('2027-03-01', hechasAntes('2027-03-01'), [], '2027-03-01');
    expect(p.diferencias.length).toBeGreaterThan(0);
    // Math W1 va más lento con 3 h por día, así que termina más tarde que el 11 abr.
    expect(p.diferencias.find((d) => d.id === 'W1')!.nuevoFin > '2027-04-11').toBe(true);
    // Nada de lo que ya pasó cambia.
    expect(p.diferencias.some((d) => ['P1', 'CW1', 'E1', 'P2', 'CW2', 'E2'].includes(d.id))).toBe(false);
  });
  it('lo primero que cae son las ventanas de búsqueda de marca, después las certificaciones (de la última a la primera)', () => {
    const p = proponerEmpleo('2027-03-01', hechasAntes('2027-03-01'), [], '2027-03-01');
    expect(p.entra).toBe(true);
    expect(p.caen.map((c) => c.id)).toEqual(['J5', 'CW8', 'CW4', 'CW3']);
    expect(p.nuevo.some((r) => r.id === 'J5')).toBe(false);
    expect(p.nuevo[p.nuevo.length - 1].fin).toBe('2027-11-29');
  });
  it('con un empleo que empieza tarde, entra sin sacar nada', () => {
    const p = proponerEmpleo('2027-11-01', hechasAntes('2027-11-01'), [], '2027-11-01');
    expect(p.caen).toEqual([]);
  });
});

describe('v13 · metas de vida', () => {
  it('el peso baja en recta entre los puntos de control (110 → 97 → 84 → 80)', () => {
    expect(pesoObjetivo('2026-11-29')).toBe(110);
    expect(pesoObjetivo('2027-02-28')).toBe(97);
    expect(pesoObjetivo('2027-05-31')).toBe(84);
    expect(pesoObjetivo('2027-06-30')).toBe(80);
    expect(pesoObjetivo('2027-09-01')).toBe(80);
    expect(pesoObjetivo('2027-01-13')).toBeGreaterThan(97);
    expect(pesoObjetivo('2027-01-13')).toBeLessThan(110);
  });
});
