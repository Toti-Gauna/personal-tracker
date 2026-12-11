/**
 * Plan v13 · el plan de un año (29 nov 2026 → 29 nov 2027): la capacidad por plantilla, el reparto por horas, los absorbedores,
 * el redondeo por día entero y las dos ramas del plan (con y sin trabajo). Fuente: docs/prompts/plan-v13.md.
 */
import { describe, expect, it } from 'vitest';
import { capacidadSemana, horasDelDia, plantillaDe, PLANTILLAS } from './capacidad';
import { CAPACIDAD_SEMANA, CAPACIDAD_VENTANA } from './fondo';
import { PLAN_EXT, validar } from './plan-extendido';
import anio2Json from '../../data/anio2.json';
import { bloquesDelAnio, opcionesDelPlan, proponerEmpleo, repartirHoras, repartoDelAnio } from './reparto';
import { TABLA_PLANTILLAS, V13, pesoObjetivo } from './v13';
import { examenesFueraDeVentana } from './reservas-v13';
import { chequeoPetria, sumarDiferencia } from './petria-horas';
import { faseComercial, fondoEn, horasDeFondo, horasPorPista, pistasActivas } from './pistas-dia';
import { HERRAMIENTAS, fechasVersion, herramienta, puedePublicarHerramienta } from './herramientas';
import { puedePublicar } from './iman';
import { metaRevisionSemana, recordatoriosFondo } from './fondo';
import { V122 } from './v12-2';
import { DAY_TYPES, ROUTINES_FILE, ajustarDia, domingoDe, planRoutine, routineFor } from './routines';
import { chequeoDelDia, estadoPeso, periodoDeRevision, proximaRevision, REVISIONES } from './vida';
import { nuevaInvitacion, invitacionCompleta, limiteMejora, PASOS_MEJORA } from './invitacion';
import { migrarV13 } from '../state/migrar-v12';
import { emptyPlan } from './plan-state';
import { emptyTrain } from './train-catalog';
import { estaPublicado, resumenVideos, tareaDeVideo, videoNuevo, type Video } from './videos';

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
    expect(PLAN_EXT.bloques.map((b) => b.id)).toEqual(['P0', 'P1V0', ...FINES.map(([id]) => id), 'COL']); // P0 (Constelación v1) y PetrIA v0 siguen donde estaban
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
    const a2 = anio2Json.plan as unknown as { bloques: { id: string }[] };
    expect(a2.bloques.length).toBe(50);
    expect(a2.bloques.every((b) => !('fechas' in b))).toBe(true);
    expect((PLAN_EXT as { anio2?: unknown }).anio2).toBeUndefined(); // sale de la carga inicial: vive en data/anio2.json
    expect(a2.bloques.some((b) => b.id === 'W3')).toBe(true);
    expect(a2.bloques.some((b) => b.id === 'P0')).toBe(false); // P0 no se estaciona: sus metas siguen como las cargaste
    const p0 = PLAN_EXT.bloques.find((b) => b.id === 'P0');
    expect(p0).toMatchObject({ nombre: 'Constelación v1', fechas: { inicio: '2026-11-16', fin: '2026-11-18' } });
    expect(PLAN_EXT.bloques.find((b) => b.id === 'P1V0')?.archivado).toBe(true);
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

describe('v13 · apps secundarias, slots comerciales y sus fases', () => {
  it('las 11 apps van en orden, con Hangar segunda, y desde el 26 ago la secundaria son pilotos', () => {
    const ids = V122.secundarias.map((a) => a.id);
    expect(ids.slice(0, 3)).toEqual(['julia', 'hangar', 'handyx']);
    expect(V122.secundarias.filter((a) => !a.piloto)).toHaveLength(11);
    const hangar = V122.secundarias.find((a) => a.id === 'hangar')!;
    expect([hangar.inicio, hangar.fin]).toEqual(['2026-12-17', '2027-01-06']);
    expect(hangar.versiones.map((v) => [v.id, v.inicio, v.fin])).toEqual([['1.0', '2026-12-17', '2026-12-23'], ['2.0', '2026-12-24', '2026-12-30'], ['3.0', '2026-12-31', '2027-01-06']]);
    const p = V122.secundarias.find((a) => a.piloto)!;
    expect(p.inicio).toBe('2027-08-26');
    expect(fondoEn('2027-09-15').secundaria.map((x) => x.app.id)).toEqual(['pilotos']);
  });
  it('los 8 slots: el build son los primeros 7 días y la venta el resto; el #6 es solo build', () => {
    expect(V122.comerciales).toHaveLength(8);
    const [c1, , , , , c6, c7, c8] = V122.comerciales;
    expect([c1.inicio, c1.fin, c1.build.fin, c1.venta?.inicio]).toEqual(['2026-12-23', '2027-01-15', '2026-12-29', '2026-12-30']);
    expect(c6.venta).toBeNull();
    expect(faseComercial(c6, '2027-08-04')).toBe('build');
    expect([c7.build.inicio, c7.build.fin, c7.venta?.inicio, c7.venta?.fin]).toEqual(['2027-09-05', '2027-09-11', '2027-09-12', '2027-09-23']);
    expect([c8.build.fin, c8.venta?.inicio, c8.venta?.fin]).toEqual(['2027-09-30', '2027-10-01', '2027-11-08']);
    expect(faseComercial(c8, '2027-09-30')).toBe('build');
    expect(faseComercial(c8, '2027-10-01')).toBe('venta');
  });
  it('el bloque de fondo es de 2 h: 1 h cada pista con las dos, 2 h con una sola, y nada sin pistas', () => {
    expect(pistasActivas('2027-03-10')).toEqual(['secundaria', 'comercial']);
    expect(horasPorPista('2027-03-10')).toEqual({ secundaria: 1, comercial: 1 });
    expect(horasPorPista('2027-03-10', ['comercial'])).toEqual({ secundaria: 2, comercial: 0 });
    expect(horasDeFondo('2027-03-10', ['secundaria', 'comercial'])).toBe(0);
    expect(horasDeFondo('2026-12-25')).toBe(0);
  });
  it('la meta de revisión de la semana sigue el reparto de las 2 h', () => {
    expect(metaRevisionSemana('2027-03-08')).toMatchObject({ walkthroughMin: 7 * 60, comercialMin: 7 * 60 });
    expect(metaRevisionSemana('2027-03-08', ['comercial'])).toMatchObject({ walkthroughMin: 14 * 60, comercialMin: 0 });
  });
});

describe('v13 · puertas: Imán y "la necesita" (needed by)', () => {
  it('el lanzamiento (v3.0) pide los 8 puntos del Imán; antes del lanzamiento, no', () => {
    expect(puedePublicar({ version: '1.0', lanzamiento: '3.0' }).ok).toBe(true);
    const r = puedePublicar({ version: '3.0', lanzamiento: '3.0' });
    expect(r.ok).toBe(false);
    expect(r.faltan.filter((x) => x.startsWith('Imán')).length).toBe(8);
  });
  it('una herramienta extraída no se publica sin el segundo ítem que la necesita', () => {
    const h = herramienta('showcase-kit')!;
    expect(h.kind).toBe('extracted');
    const v = h.versiones[0];
    const sin = puedePublicarHerramienta(h, v, { hitos: {}, fondo: {} } as never);
    expect(sin.ok).toBe(false);
    expect(sin.faltan).toContain('La necesita: el segundo ítem que la usa');
    const con = puedePublicarHerramienta(h, v, { hitos: {}, fondo: { [h.id]: { necesitadoPor: 'com-2' } } } as never);
    expect(con.faltan).not.toContain('La necesita: el segundo ítem que la usa');
  });
  it('las fechas de las herramientas son las del doc, con preview-sandbox nueva y las del año 2 afuera', () => {
    const fecha = (id: string) => { const h = herramienta(id)!; return fechasVersion(h.versiones[0])?.fin; };
    expect(fecha('bkt')).toBe('2026-12-16');
    expect(fecha('showcase-kit')).toBe('2027-02-08');
    expect(fecha('captions')).toBe('2027-02-10');
    expect(fecha('seat-picker')).toBe('2027-03-03');
    expect(fecha('voice-agent')).toBe('2027-04-18');
    expect(fecha('preview-sandbox')).toBe('2027-08-11');
    expect(fecha('notify')).toBe('2027-09-04');
    expect(fecha('chatbot-scan')).toBe('2027-11-22');
    for (const id of ['llm-router', 'evals-action', 'usage-meter', 'tour3d']) expect(herramienta(id)).toBeUndefined();
    expect(HERRAMIENTAS.find((h) => h.id === 'mcp-ar')?.versiones.map((v) => v.id)).not.toContain('v2');
  });
});

describe('v13 · la rutina de cada semana', () => {
  it('el día toma la rutina de la semana de proyecto o de ventana, y hay una variante del domingo', () => {
    expect(routineFor('2027-07-12', { plantilla: 'proyecto' })).toBe('semana-proyecto');
    expect(routineFor('2027-07-17', { plantilla: 'proyecto' })).toBe('semana-proyecto-finde');
    expect(routineFor('2027-07-18', { plantilla: 'proyecto' })).toBe('semana-proyecto-domingo');
    expect(routineFor('2027-03-10', { plantilla: 'ventana' })).toBe('semana-ventana');
    expect(routineFor('2027-03-14', { plantilla: 'ventana' })).toBe('semana-ventana-domingo');
    expect(domingoDe('semana-ventana-finde')).toBe('semana-ventana-domingo');
    expect(DAY_TYPES.filter((t) => ROUTINES_FILE.dayRoutines[t].plantilla)).toHaveLength(6);
  });
  it('los seis días cubren las 24 h y respetan los horarios del doc', () => {
    const horario = (t: Parameters<typeof planRoutine>[0], id: string) => { const b = ROUTINES_FILE.dayRoutines[t].blocks.find((x) => x.id === id)!; return `${b.start}-${b.end}`; };
    expect(horario('semana-proyecto', 'prog')).toBe('05:30-08:30');
    expect(horario('semana-proyecto', 'abi')).toBe('08:30-10:00');
    expect(horario('semana-proyecto', 'trabajo')).toBe('10:00-12:00');
    expect(horario('semana-proyecto', 'prog-tarde')).toBe('12:00-15:00');
    expect(horario('semana-proyecto', 'fondo-sec')).toBe('15:00-16:00');
    expect(horario('semana-proyecto', 'busqueda')).toBe('17:00-18:00');
    expect(horario('semana-proyecto', 'entreno')).toBe('18:00-21:00');
    expect(horario('semana-ventana', 'prog-tarde')).toBe('12:00-14:00');
    expect(horario('semana-ventana', 'fondo-sec')).toBe('14:00-15:00');
    expect(horario('semana-ventana', 'busqueda')).toBe('16:00-17:00');
    expect(horario('semana-ventana', 'videos')).toBe('17:00-18:00');
    expect(horario('semana-ventana-finde', 'videos')).toBe('12:00-15:00');
    expect(horario('semana-proyecto-finde', 'fondo-sec')).toBe('15:00-16:00');
    expect(horario('semana-ventana-domingo', 'revision')).toBe('20:30-21:00');
    expect(ROUTINES_FILE.dayRoutines['semana-proyecto'].blocks.some((b) => b.id === 'videos')).toBe(false);
    for (const t of DAY_TYPES.filter((x) => ROUTINES_FILE.dayRoutines[x].plantilla)) {
      const min = planRoutine(t, 'completo').reduce((s, p) => s + p.min, 0);
      expect(min, t).toBe(24 * 60);
    }
  });
  it('el cierre de 21:00 a 22:00 junta recall (20), Anki (15), inglés (15) y leer mañana (10)', () => {
    const cierre = ROUTINES_FILE.dayRoutines['semana-proyecto'].blocks.filter((b) => ['recall', 'anki', 'ingles', 'leer'].includes(b.id));
    expect(cierre.map((b) => `${b.start}-${b.end}`)).toEqual(['21:00-21:20', '21:20-21:35', '21:35-21:50', '21:50-22:00']);
  });
  it('el bloque de fondo se reparte entre las pistas activas: dos de 1 h, una de 2 h, o vuelve a la principal', () => {
    const base = planRoutine('semana-proyecto', 'completo');
    const ids = (xs: ReturnType<typeof ajustarDia>) => xs.filter((p) => /fondo/.test(p.block.id)).map((p) => `${p.block.id}:${p.min}`);
    expect(ids(ajustarDia(base, { fondo: { secundaria: { nombre: 'JulIA v1.0' }, comercial: { nombre: '#1 Aquasol', fase: 'build' } } }))).toEqual(['fondo-sec:60', 'fondo-com:60']);
    expect(ids(ajustarDia(base, { fondo: { secundaria: { nombre: 'JulIA v1.0' }, comercial: false } }))).toEqual(['fondo-sec:120']);
    expect(ids(ajustarDia(base, { fondo: { secundaria: false, comercial: { nombre: '#1', fase: 'venta' } } }))).toEqual(['fondo-com:120']);
    const ninguna = ajustarDia(base, { fondo: { secundaria: false, comercial: false } });
    expect(ids(ninguna)).toEqual(['prog-fondo-sec:120']);
    expect(ninguna.find((p) => p.block.id === 'prog-fondo-sec')?.start).toBe('15:00');
  });
  it('Abi corre lunes, martes y jueves y camina rápido miércoles y viernes', () => {
    const abi = (iso: number) => ajustarDia(planRoutine('semana-proyecto', 'completo'), { diaIso: iso }).find((p) => p.block.id === 'abi')!.block;
    for (const d of [1, 2, 4]) expect(abi(d).label).toBe('Abi + correr');
    for (const d of [3, 5]) expect(abi(d).label).toBe('Abi + caminata rápida');
  });
});

describe('v13 · migración del plan de un año', () => {
  const plan = { ...emptyPlan(), versionPlan: 'v12.4', corrimientos: { P1: { inicio: '2026-12-01', fin: '2026-12-10', confirmado: '2026-11-25' } } };
  it('limpia los corrimientos, pasa la meta de 95 a 80 kg y la semana de fábrica a Push, Pull, Legs; todo queda en el respaldo', () => {
    const viejo = { ...emptyTrain(), goalKg: 95, plan: { template: 'ppl' as const, days: ['pull', 'legs', 'push', 'upper', 'lower', null, null] } };
    const r = migrarV13(plan, viejo, '2026-11-29');
    expect(r.plan.versionPlan).toBe('v13');
    expect(r.plan.corrimientos).toBeUndefined();
    expect(r.plan.respaldoV13).toMatchObject({ fecha: '2026-11-29', goalKg: 95, diasEntreno: ['pull', 'legs', 'push', 'upper', 'lower', null, null], corrimientos: plan.corrimientos });
    expect(r.train.goalKg).toBe(80);
    expect(r.train.plan.days).toEqual(['push', 'pull', 'legs', 'upper', 'lower', null, null]);
  });
  it('respeta lo que cambiaste: una meta propia y una semana propia no se tocan; corre una sola vez', () => {
    const propio = { ...emptyTrain(), goalKg: 88, plan: { template: 'propia' as const, days: ['push', null, 'legs', null, 'pull', null, null] } };
    const r = migrarV13({ ...plan, corrimientos: {} }, propio, '2026-11-29');
    expect(r.train.goalKg).toBe(88);
    expect(r.train.plan.days).toEqual(propio.plan.days);
    expect(r.plan.respaldoV13).toBeUndefined();
    const otra = migrarV13(r.plan, r.train, '2026-12-01');
    expect(otra.plan).toBe(r.plan);
  });
});

describe('v13 · videos, peso, revisiones y la invitación de 48 h', () => {
  const v = (estado: Video['estado'], extra: Partial<Video> = {}): Video => ({ ...videoNuevo(`x${estado}`, 'Un video', '2027-01-01'), estado, ...extra });
  it('la meta son 2 por semana y salen martes y jueves; el martes toca subir el editado', () => {
    expect(resumenVideos([v('subido', { fecha: '2027-03-09' }), v('corregido', { fecha: '2027-03-11' }), v('editado')], '2027-03-10')).toMatchObject({ publicados: 2, meta: 2, listos: 1 });
    expect(estaPublicado(v('idea'))).toBe(false);
    expect(tareaDeVideo('2027-03-09', true, [v('editado')])).toMatchObject({ tono: 'subir' });
    expect(tareaDeVideo('2027-03-09', true, [])).toMatchObject({ tono: 'falta' });
    expect(tareaDeVideo('2027-03-10', true, [])).toMatchObject({ tono: 'grabar' });
    expect(tareaDeVideo('2027-03-13', true, [])?.texto).toMatch(/3 h/);
    expect(tareaDeVideo('2027-03-10', false, [])).toBeNull();
  });
  it('el peso: puntos de control el 28 feb, 31 may y 30 jun; el domingo se pesa', () => {
    expect(chequeoDelDia('2027-02-28')?.kg).toBe(97);
    expect(chequeoDelDia('2027-03-01')).toBeUndefined();
    expect(estadoPeso(99, '2027-02-28')).toMatchObject({ objetivo: 97, diferencia: 2, alDia: false });
    expect(estadoPeso(96, '2027-02-28').alDia).toBe(true);
  });
  it('las cuatro revisiones trimestrales y el período que cierra cada una', () => {
    expect(REVISIONES.map((r) => r.fecha)).toEqual(['2027-02-28', '2027-05-31', '2027-08-31', '2027-11-29']);
    expect(proximaRevision('2027-03-01')?.fecha).toBe('2027-05-31');
    expect(periodoDeRevision(REVISIONES[1])).toEqual({ desde: '2027-03-01', hasta: '2027-05-31' });
    expect(periodoDeRevision(REVISIONES[0]).desde).toBe('2026-11-29');
  });
  it('los recordatorios: revisión trimestral, brief del slot #1 el 16 dic y marca el 9 dic', () => {
    const plan = { hitos: {}, fondo: {} } as never;
    expect(recordatoriosFondo(plan, '2027-02-28').some((r) => r.id === 'v13-revision-2027-02-28')).toBe(true);
    expect(recordatoriosFondo(plan, '2026-12-16').some((r) => r.id === 'brief-com-1')).toBe(true);
    expect(recordatoriosFondo(plan, '2026-12-09').some((r) => r.id === 'marca-com-1')).toBe(true);
  });
  it('la invitación a entrevista arma la lista de 48 h con sus 4 pasos y vence a los 2 días', () => {
    const i = nuevaInvitacion('i1', { empresa: 'Acme', rol: 'AI Engineer' }, '2027-03-01');
    expect(PASOS_MEJORA).toHaveLength(4);
    expect(limiteMejora(i)).toBe('2027-03-03');
    expect(limiteMejora({ ...i, entrevista: '2027-03-02' })).toBe('2027-03-02');
    expect(invitacionCompleta(i)).toBe(false);
    expect(invitacionCompleta({ hechos: Object.fromEntries(PASOS_MEJORA.map((p) => [p.id, true])) })).toBe(true);
  });
});

describe('v13 · horas de PetrIA y exámenes reservados', () => {
  it('sin nada registrado faltan las ~55 h; sumarlas las reparte en 8 días sin tocar lo que ya había', () => {
    const c = chequeoPetria({}, undefined);
    expect(c).toMatchObject({ registradas: 0, esperadas: 55, falta: 55 });
    const m = sumarDiferencia({}, undefined, 55);
    expect(Object.keys(m)).toHaveLength(8);
    expect(Object.values(m).reduce((s, x) => s + (x.programacion ?? 0), 0)).toBeCloseTo(55, 1);
    const con = chequeoPetria({}, m);
    expect(con.falta).toBe(0);
  });
  it('un examen reservado fuera de su ventana se avisa y no se mueve; adentro, no', () => {
    const fuera = examenesFueraDeVentana({ reservas: { 'claude-architect': { examen: '2026-12-17', reservado: '2026-11-20' } }, corrimientos: undefined } as never);
    expect(fuera).toHaveLength(1);
    expect(fuera[0]).toMatchObject({ cert: 'claude-architect', examen: '2026-12-17', bloque: 'CW1', antes: true });
    const dentro = examenesFueraDeVentana({ reservas: { 'claude-architect': { examen: '2026-12-28', reservado: '2026-11-20' } } } as never);
    expect(dentro).toHaveLength(0);
  });
});
