/**
 * Plan v14 · el arranque real: el año 1 va del sábado 12 dic 2026 (día 1) al 12 dic 2027. Las fechas son nuevas (con la misma capacidad por
 * plantilla), hay cuatro rutinas por defecto (5, 6, 7 y 8 am), una migración que saca el avance anterior (menos PetrIA) a un respaldo,
 * la app secundaria #3 (Draftly), preview-sandbox el 6 feb y rag-cite sin confirmar. Fuente: docs/prompts/plan-v14.md.
 */
import { describe, expect, it } from 'vitest';
import { capacidadSemana, horasDelDia, horasProgDe, plantillaDe, PLANTILLAS } from './capacidad';
import { CAPACIDAD_SEMANA, CAPACIDAD_VENTANA } from './fondo';
import { PLAN_EXT, validar } from './plan-extendido';
import anio2Json from '../../data/anio2.json';
import { bloquesDelAnio, opcionesDelPlan, proponerEmpleo, repartirHoras, repartoDelAnio } from './reparto';
import { TABLA_PLANTILLAS, V13, pesoObjetivo } from './v13';
import { examenesFueraDeVentana } from './reservas-v13';
import { faseComercial, fondoEn, fondoParaRutina, herramientasDeFondo, horasDeFondo, horasExtras, horasPorPista, pistasActivas } from './pistas-dia';
import { HERRAMIENTAS, fechasVersion, herramienta, puedePublicarHerramienta } from './herramientas';
import { puedePublicar } from './iman';
import { metaRevisionSemana, recordatoriosFondo } from './fondo';
import { EXTRAS_FOCO, V122 } from './v12-2';
import { fichaV7, validarV7, versionesFechadas, PROY_V7 } from './proyectos-v7';
import {
  DAY_TYPES, PRESETS_RUTINA, ROUTINES_FILE, ajustarDia, blockMin, planRoutine, presetDe, presetInfo, routineErrors, routineFor, wakeDe,
  type DayType, type PresetRutina,
} from './routines';
import { PLAN, SEMANAS, fechaHito, tramoActivo, tramoEnSemana } from './plan';
import { addDays, toMin } from './time';
import { chequeosRoadmap } from './diferencia';
import { diaDelAnio, rotuloDelDia } from './derive';
import {
  chequeoDelDia, estadoPeso, FECHA_CONTRATO, FECHA_PRIMERA_OFERTA, periodoDeRevision, proximaRevision, PUNTOS_PESO, REVISIONES,
} from './vida';
import { nuevaInvitacion, invitacionCompleta, limiteMejora, PASOS_MEJORA } from './invitacion';
import { migrarV13, migrarV14, INICIO_V14 } from '../state/migrar-v12';
import { avisoRespaldoV14Visto, restaurarRespaldoV14 } from '../state/plan';
import { getState, migrate, resetState, setState } from '../state/store';
import { emptyPlan, type PlanState } from './plan-state';
import { emptyTrain } from './train-catalog';
import { estaPublicado, resumenVideos, tareaDeVideo, videoNuevo, type Video } from './videos';

const CFG = { t0: PLAN_EXT.t0, inicioTrabajo: '2126-10-23' };
const h = (f: string, extra: Partial<Parameters<typeof horasDelDia>[1]> = {}) => horasDelDia(f, { ...CFG, ...extra });

/** Los 19 fines del §4 del doc (el 20 es la consolidación, que absorbe). P0 y PetrIA v0 siguen donde estaban. */
const FINES: [string, string][] = [
  ['P1', '2027-01-05'], ['CW1', '2027-01-15'], ['E1', '2027-01-27'], ['P2', '2027-02-13'], ['CW2', '2027-02-24'], ['E2', '2027-03-08'],
  ['W1', '2027-04-23'], ['CW3', '2027-05-12'], ['E3', '2027-05-24'], ['P3', '2027-06-13'], ['CW4', '2027-07-02'], ['E4', '2027-07-14'],
  ['P4', '2027-08-10'], ['J5', '2027-08-17'], ['P0B', '2027-08-26'], ['P5', '2027-09-17'], ['CW8', '2027-10-06'], ['W2', '2027-11-21'], ['P8', '2027-12-05'],
];
/** Las horas de cada bloque del §4 (PetrIA: lo que falta desde el 12 dic). */
const HORAS: [string, number][] = [
  ['P1', 138.5], ['CW1', 42], ['E1', 54], ['P2', 102], ['CW2', 47], ['E2', 54], ['W1', 206], ['CW3', 82], ['E3', 54], ['P3', 115],
  ['CW4', 82], ['E4', 54], ['P4', 160], ['J5', 30], ['P0B', 50], ['P5', 130], ['CW8', 82], ['W2', 205], ['P8', 85],
];
const FUERA_DE_V14 = ['P0', 'P1V0'];

describe('v14 · los datos del año 1', () => {
  it('el plan es v14, valida y tiene los 20 ítems del doc (19 + la consolidación) más P0 y PetrIA v0, en orden', () => {
    expect(PLAN_EXT.plan).toBe('v14');
    expect(validar(PLAN_EXT)).toEqual([]);
    expect(PLAN_EXT.bloques.map((b) => b.id)).toEqual(['P0', 'P1V0', ...FINES.map(([id]) => id), 'COL']); // P0 (Constelación v1) y PetrIA v0 siguen donde estaban
    expect(PLAN_EXT.t0).toBe('2026-11-16'); // el plan conserva su lunes 1 (es el startDate del teléfono)
  });
  it('las fechas de cada bloque son las del doc y cada uno empieza al día siguiente del anterior', () => {
    for (const [id, fin] of FINES) expect(PLAN_EXT.bloques.find((b) => b.id === id)?.fechas?.fin, id).toBe(fin);
    const fs = PLAN_EXT.bloques.filter((b) => !FUERA_DE_V14.includes(b.id)).map((b) => b.fechas!);
    expect(fs[0].inicio).toBe('2026-12-12'); // PetrIA, el día 1
    for (let i = 1; i < fs.length; i++) {
      const prev = new Date(`${fs[i - 1].fin}T00:00:00Z`).getTime() + 864e5;
      expect(new Date(`${fs[i].inicio}T00:00:00Z`).getTime()).toBe(prev);
    }
    expect(fs[fs.length - 1]).toEqual({ inicio: '2027-12-06', fin: '2027-12-12' });
  });
  it('las horas de cada bloque son las del doc y PetrIA parte de las 138,5 h que faltan desde el 12 dic', () => {
    for (const [id, horas] of HORAS) {
      const b = PLAN_EXT.bloques.find((x) => x.id === id)!;
      expect(b.restante?.horas ?? b.horas, id).toBe(horas);
    }
    expect(PLAN_EXT.bloques.find((b) => b.id === 'P1')?.restante).toEqual({ horas: 138.5, desde: '2026-12-12' });
  });
  it('PetrIA: la 1.0 conserva sus fechas viejas (ya está hecha) y las demás versiones son las del doc', () => {
    expect((fichaV7('P1')?.versiones ?? []).map((v) => [v.id, v.inicio, v.fin])).toEqual([
      ['1.0', '2026-11-21', '2026-11-25'], ['1.1', '2026-12-12', '2026-12-18'], ['2.0', '2026-12-19', '2026-12-26'], ['3.0', '2026-12-27', '2027-01-05'],
    ]);
    expect((fichaV7('P2')?.versiones ?? []).map((v) => [v.id, v.inicio, v.fin])).toEqual([
      ['1.0', '2027-01-28', '2027-01-31'], ['1.1', '2027-02-01', '2027-02-05'], ['2.0', '2027-02-06', '2027-02-09'], ['3.0', '2027-02-10', '2027-02-13'],
    ]);
  });
  it('la etapa 1 va del 12 dic 2026 al 12 dic 2027 y las cinco fases son las del doc', () => {
    expect(PLAN_EXT.etapas[0]).toMatchObject({ n: 1, inicio: '2026-12-12', fin: '2027-12-12' });
    expect((PLAN_EXT.fases ?? []).map((f) => [f.id, f.inicio, f.fin])).toEqual([
      ['F1', '2026-12-12', '2027-03-08'], ['F2', '2027-03-09', '2027-07-14'], ['F3', '2027-07-15', '2027-08-26'], ['F4', '2027-08-27', '2027-10-06'], ['F5', '2027-10-07', '2027-12-05'],
    ]);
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
    expect(PLAN_EXT.bloques.find((b) => b.id === 'P1V0')).toMatchObject({ archivado: true, fechas: { inicio: '2026-11-19', fin: '2026-11-20' } });
  });
});

describe('v14 · capacidad por día y por plantilla (no cambia: solo cambian las fechas)', () => {
  it('semana de proyecto: 5,5 h de lunes a viernes y 7,5 el fin de semana (42,5 por semana)', () => {
    expect(PLANTILLAS?.proyecto).toEqual({ lv: 5.5, finde: 7.5 });
    expect(plantillaDe('2027-07-19')).toBe('proyecto'); // Antena
    expect(h('2027-07-19')).toBe(5.5); // lunes
    expect(h('2027-07-24')).toBe(7.5); // sábado
    expect(h('2027-07-25')).toBe(7.5); // domingo
    expect(CAPACIDAD_SEMANA).toBe(42.5);
  });
  it('semana de ventana: 4,5 h todos los días (31,5 por semana)', () => {
    expect(PLANTILLAS?.ventana).toEqual({ lv: 4.5, finde: 4.5 });
    expect(plantillaDe('2027-03-10')).toBe('ventana'); // Math W1
    expect(h('2027-03-10')).toBe(4.5);
    expect(h('2027-03-13')).toBe(4.5);
    expect(CAPACIDAD_VENTANA).toBe(31.5);
  });
  it('un día libre fijo vale 0 (25 dic 2026 y 1 ene 2027) y no hay pausa de fin de año en 2027', () => {
    expect(h('2026-12-25')).toBe(0);
    expect(h('2027-01-01')).toBe(0);
    expect(h('2026-12-18')).toBe(5.5);
    expect(h('2027-12-21')).toBeGreaterThan(0); // la semana del 20 al 26 dic 2027 ya no se descuenta (el año termina el 12)
  });
  it('Alawys v0.1 ya no le saca una hora a PetrIA: corre en el bloque de fondo del 12 al 18 dic', () => {
    expect(EXTRAS_FOCO).toEqual([]);
    expect(horasExtras('2026-12-14')).toBe(0);
    expect(h('2026-12-12')).toBe(7.5); // sábado: día 1, 7,5 h netas de PetrIA 1.1
    expect(h('2026-12-14')).toBe(5.5); // lunes
    expect(h('2026-12-18')).toBe(5.5);
    expect(pistasActivas('2026-12-14')).toEqual(['secundaria']); // JulIA v1.0 (y Alawys v0.1) en el fondo
  });
  it('el bloque de fondo de 2 h está adentro de la plantilla: con una pista activa no cambia nada', () => {
    expect(h('2027-03-10', { pausadas: ['comercial'] })).toBe(4.5);
    expect(h('2027-03-10', { pausadas: ['secundaria'] })).toBe(4.5);
  });
  it('si no corre ninguna pista (las dos pausadas), las 2 h vuelven a la principal', () => {
    expect(h('2027-03-10', { pausadas: ['secundaria', 'comercial'] })).toBe(6.5);
    expect(h('2027-07-19', { pausadas: ['secundaria', 'comercial'] })).toBe(7.5);
  });
  it('la semana: foco bruto con el bloque de fondo y la principal neta', () => {
    const s = capacidadSemana('2027-07-19'); // proyecto, sin días libres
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

describe('v14 · el motor reproduce el calendario del doc desde el 12 dic', () => {
  it('los 19 fines salen de las horas, las plantillas y los días libres (sin hora extra de Alawys)', () => {
    const r = repartoDelAnio('2026-12-12');
    for (const [id, fin] of FINES) expect(r.find((x) => x.id === id)?.fin, id).toBe(fin);
    expect(r.find((x) => x.id === 'P1')).toMatchObject({ inicio: '2026-12-12', fin: '2027-01-05', dias: 23, horas: 138.5 }); // 25 dic y 1 ene no cuentan
    expect(r.find((x) => x.id === 'CW1')?.inicio).toBe('2027-01-06');
  });
  it('la consolidación (7 días) se achica: conserva su fin del 12 dic 2027', () => {
    const r = repartoDelAnio('2026-12-12');
    const c = r[r.length - 1];
    expect(c).toMatchObject({ id: 'COL', inicio: '2027-12-06', fin: '2027-12-12', dias: 7, absorbe: true });
    expect(c.desborda).toBeUndefined();
  });
  it('el reparto es el de los datos: cada bloque cae en las fechas de data/plan-extendido.json y nada se superpone', () => {
    const r = repartoDelAnio('2026-12-12').filter((x) => !FUERA_DE_V14.includes(x.id));
    expect(r.map((x) => x.id)).toEqual([...FINES.map(([id]) => id), 'COL']);
    for (const x of r) expect({ inicio: x.inicio, fin: x.fin }, x.id).toEqual(PLAN_EXT.bloques.find((b) => b.id === x.id)!.fechas);
    for (let i = 1; i < r.length; i++) expect(r[i].inicio, r[i].id).toBe(addDays(r[i - 1].fin, 1));
  });
  it('el plan extendido valida', () => {
    expect(validar(PLAN_EXT)).toEqual([]);
  });
});

describe('v14 · redondeo por día entero y absorbedores', () => {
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
    const conAtraso = (dias: number) => repartirHoras(base.map((b) => (b.id === 'P8' ? { ...b, horas: b.horas + dias * 5.5 } : b)), '2026-12-12', opcionesDelPlan()); // AdversarIA es de proyecto: 5,5 h por día
    const justo = conAtraso(4);
    expect(justo.find((x) => x.id === 'P8')?.fin).toBe('2027-12-09');
    expect(justo[justo.length - 1]).toMatchObject({ id: 'COL', inicio: '2027-12-10', fin: '2027-12-12', dias: 3 });
    expect(justo[justo.length - 1].desborda).toBeUndefined();
    const demasiado = conAtraso(5);
    expect(demasiado[demasiado.length - 1]).toMatchObject({ id: 'COL', dias: 3, fin: '2027-12-13', desborda: true }); // el fin del año corre un día
  });
});

describe('v14 · Modo empleo: ~29 h por semana y qué cae primero', () => {
  /** Las horas ya hechas de todo lo que terminó antes de `hoy` (así el reparto solo cuenta lo que falta). */
  const hechasAntes = (hoy: string) => Object.fromEntries(PLAN_EXT.bloques.filter((b) => b.fechas!.fin < hoy && b.horas).map((b) => [b.id, b.horas!]));
  it('3 h de lunes a viernes y 7 h el fin de semana = 29 h por semana', () => {
    expect(V13.empleo.lv * 5 + V13.empleo.finde * 2).toBe(29);
  });
  it('con la capacidad del empleo se reparte lo que falta y se muestra la diferencia', () => {
    const p = proponerEmpleo('2027-03-09', hechasAntes('2027-03-09'), [], '2027-03-09');
    expect(p.diferencias.length).toBeGreaterThan(0);
    // Math W1 va más lento con 3 h por día, así que termina más tarde que el 23 abr.
    expect(p.diferencias.find((d) => d.id === 'W1')!.nuevoFin > '2027-04-23').toBe(true);
    // Nada de lo que ya pasó cambia.
    expect(p.diferencias.some((d) => ['P1', 'CW1', 'E1', 'P2', 'CW2', 'E2'].includes(d.id))).toBe(false);
  });
  it('lo primero que cae son las ventanas de búsqueda de marca, después las certificaciones (de la última a la primera)', () => {
    const p = proponerEmpleo('2027-03-09', hechasAntes('2027-03-09'), [], '2027-03-09');
    expect(p.entra).toBe(true);
    expect(p.caen.map((c) => c.id)).toEqual(['J5', 'CW8', 'CW4', 'CW3']);
    expect(p.nuevo.some((r) => r.id === 'J5')).toBe(false);
    expect(p.nuevo[p.nuevo.length - 1].fin).toBe('2027-12-12');
  });
  it('con un empleo que empieza tarde (casi todo hecho), entra sin sacar nada', () => {
    const p = proponerEmpleo('2027-11-22', { ...hechasAntes('2027-11-22'), P8: 60 }, [], '2027-11-22');
    expect(p.caen).toEqual([]);
    expect(p.entra).toBe(true);
  });
});

describe('v14 · apps secundarias, slots comerciales y sus fases', () => {
  const APPS: [string, string, string][] = [
    ['julia', '2026-12-12', '2027-01-01'], ['hangar', '2027-01-02', '2027-01-22'], ['draftly', '2027-01-23', '2027-02-12'], ['handyx', '2027-02-13', '2027-03-05'],
    ['clip-studio', '2027-03-06', '2027-03-26'], ['roofy', '2027-03-27', '2027-04-16'], ['amazon-v2', '2027-04-17', '2027-05-14'], ['stripe-v2', '2027-05-15', '2027-06-11'],
    ['uber-v2', '2027-06-12', '2027-07-09'], ['notion-v2', '2027-07-10', '2027-08-06'], ['spotify-v2', '2027-08-07', '2027-09-03'], ['cursor-v2', '2027-09-04', '2027-10-01'],
  ];
  it('las 12 apps van en orden y cada una arranca al día siguiente de la anterior; desde el 2 oct la secundaria son pilotos', () => {
    const apps = V122.secundarias.filter((a) => !a.piloto);
    expect(apps.map((a) => [a.id, a.inicio, a.fin])).toEqual(APPS);
    for (let i = 1; i < apps.length; i++) expect(apps[i].inicio, apps[i].id).toBe(addDays(apps[i - 1].fin, 1));
    for (const a of apps) {
      expect(a.versiones.map((v) => v.id), a.id).toEqual(['1.0', '2.0', '3.0']);
      expect(a.versiones[0].inicio, a.id).toBe(a.inicio);
      expect(a.versiones[2].fin, a.id).toBe(a.fin);
    }
    const p = V122.secundarias.find((a) => a.piloto)!;
    expect([p.inicio, p.fin]).toEqual(['2027-10-02', '2027-12-12']);
    expect(fondoEn('2027-10-01').secundaria.map((x) => x.app.id)).toEqual(['cursor-v2']);
    expect(fondoEn('2027-11-15').secundaria.map((x) => x.app.id)).toEqual(['pilotos']);
  });
  it('JulIA y Hangar: sus tres versiones (JulIA termina el 1 ene, que es día libre)', () => {
    const julia = V122.secundarias.find((a) => a.id === 'julia')!;
    expect(julia.versiones.map((v) => [v.id, v.inicio, v.fin])).toEqual([['1.0', '2026-12-12', '2026-12-18'], ['2.0', '2026-12-19', '2026-12-25'], ['3.0', '2026-12-26', '2027-01-01']]);
    const hangar = V122.secundarias.find((a) => a.id === 'hangar')!;
    expect(hangar.versiones.map((v) => [v.id, v.inicio, v.fin])).toEqual([['1.0', '2027-01-02', '2027-01-08'], ['2.0', '2027-01-09', '2027-01-15'], ['3.0', '2027-01-16', '2027-01-22']]);
  });
  it('Draftly es la secundaria #3 (antes de HandyX), con su v1.0, v2.0 y v3.0, y corre de fondo', () => {
    const ids = V122.secundarias.map((a) => a.id);
    expect(ids.slice(0, 4)).toEqual(['julia', 'hangar', 'draftly', 'handyx']);
    const d = V122.secundarias.find((a) => a.id === 'draftly')!;
    expect(d.nombre).toBe('Draftly');
    expect(d.versiones.map((v) => [v.id, v.inicio, v.fin])).toEqual([['1.0', '2027-01-23', '2027-01-29'], ['2.0', '2027-01-30', '2027-02-05'], ['3.0', '2027-02-06', '2027-02-12']]);
    expect(d.versiones[1].entregables).toContain('PWA');
    expect(d.versiones[2].entregables).toContain("Reuses Hangar's calls, board and sandbox");
    expect(fondoEn('2027-02-01').secundaria.map((x) => [x.app.id, x.version])).toEqual([['draftly', '2.0']]);
    expect(fondoEn('2027-02-13').secundaria.map((x) => [x.app.id, x.version])).toEqual([['handyx', '1.0']]);
    // Clip Studio v1.0 termina el 12 mar: los shorts de Clip Studio arrancan el 13 mar
    expect(V122.secundarias.find((a) => a.id === 'clip-studio')!.versiones[0].fin).toBe('2027-03-12');
    expect(V13.videos.shortsDesde).toBe('2027-03-13');
  });
  it('los 8 slots: el build son los primeros 7 días y la venta el resto; el #6 es solo build', () => {
    expect(V122.comerciales).toHaveLength(8);
    const slots = V122.comerciales.map((c) => [c.n, c.inicio, c.fin, c.build.fin, c.venta?.inicio ?? null]);
    expect(slots).toEqual([
      [1, '2027-01-06', '2027-01-27', '2027-01-12', '2027-01-13'], [2, '2027-02-14', '2027-03-08', '2027-02-20', '2027-02-21'],
      [3, '2027-03-09', '2027-04-23', '2027-03-15', '2027-03-16'], [4, '2027-04-24', '2027-05-24', '2027-04-30', '2027-05-01'],
      [5, '2027-06-14', '2027-07-14', '2027-06-20', '2027-06-21'], [6, '2027-08-11', '2027-08-17', '2027-08-17', null],
      [7, '2027-09-18', '2027-10-06', '2027-09-24', '2027-09-25'], [8, '2027-10-07', '2027-11-21', '2027-10-13', '2027-10-14'],
    ]);
    const [, , , , , c6, c7, c8] = V122.comerciales;
    expect(c6.venta).toBeNull();
    expect(faseComercial(c6, '2027-08-14')).toBe('build');
    expect([c7.build.inicio, c7.build.fin, c7.venta?.inicio, c7.venta?.fin]).toEqual(['2027-09-18', '2027-09-24', '2027-09-25', '2027-10-06']);
    expect([c8.build.fin, c8.venta?.inicio, c8.venta?.fin]).toEqual(['2027-10-13', '2027-10-14', '2027-11-21']);
    expect(faseComercial(c8, '2027-10-13')).toBe('build');
    expect(faseComercial(c8, '2027-10-14')).toBe('venta');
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
  it('los relevos de las apps secundarias caen el último día hábil: el de JulIA es el 31 dic (el 1 ene es día libre)', () => {
    const plan = { hitos: {}, fondo: {} } as never;
    const RELEVOS: [string, string][] = [
      ['julia', '2026-12-31'], ['hangar', '2027-01-22'], ['draftly', '2027-02-12'], ['handyx', '2027-03-05'], ['clip-studio', '2027-03-26'], ['roofy', '2027-04-16'],
      ['amazon-v2', '2027-05-14'], ['stripe-v2', '2027-06-11'], ['uber-v2', '2027-07-09'], ['notion-v2', '2027-08-06'], ['spotify-v2', '2027-09-03'], ['cursor-v2', '2027-10-01'],
    ];
    for (const [id, fecha] of RELEVOS) {
      const r = recordatoriosFondo(plan, fecha).find((x) => x.id === `v124-relevo-${id}`);
      expect(r?.fecha, id).toBe(fecha);
      expect(recordatoriosFondo(plan, addDays(fecha, -1)).some((x) => x.id === `v124-relevo-${id}`), `${id} un día antes`).toBe(false);
    }
    expect(recordatoriosFondo(plan, '2026-12-31').find((x) => x.id === 'v124-relevo-julia')?.texto).toContain('JulIA → Hangar');
    expect(recordatoriosFondo(plan, '2027-01-01').some((x) => x.id === 'v124-relevo-julia')).toBe(true); // el día libre todavía lo ve
  });
});

describe('v14 · puertas: Imán y "la necesita" (needed by)', () => {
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
  it('las fechas de las herramientas son las del doc, con rag-cite nueva y las del año 2 afuera', () => {
    const fecha = (id: string) => { const h = herramienta(id)!; return fechasVersion(h.versiones[0])?.fin; };
    expect(fecha('bkt')).toBe('2027-01-01'); // se entrega el 31 dic (el 1 ene es día libre)
    expect(fecha('preview-sandbox')).toBe('2027-02-06');
    expect(fecha('showcase-kit')).toBe('2027-02-20');
    expect(fecha('seat-picker')).toBe('2027-03-15');
    expect(fecha('captions')).toBe('2027-03-19');
    expect(fecha('voice-agent')).toBe('2027-04-30');
    expect(fecha('mcp-ar')).toBe('2027-06-13');
    expect(fecha('sgp4-wasm')).toBe('2027-08-10');
    expect(fecha('rag-cite')).toBe('2027-08-18');
    expect(fecha('notify')).toBe('2027-09-17');
    expect(fecha('chatbot-scan')).toBe('2027-12-05');
    for (const id of ['llm-router', 'evals-action', 'usage-meter', 'tour3d']) expect(herramienta(id)).toBeUndefined();
    expect(HERRAMIENTAS.find((h) => h.id === 'mcp-ar')?.versiones.map((v) => v.id)).not.toContain('v2');
  });
  it('Alawys: v0.1 del 12 al 18 dic, v0.2 el 28 ene, v1.0 el 13 feb (con Imán) y v2.0 el 26 ago', () => {
    const alawys = herramienta('alawys')!;
    const v = (id: string) => alawys.versiones.find((x) => x.id === id)!;
    expect(fechasVersion(v('0.1'))).toEqual({ inicio: '2026-12-12', fin: '2026-12-18' });
    expect(fechasVersion(v('0.2'))?.fin).toBe('2027-01-28');
    expect(fechasVersion(v('1.0'))?.fin).toBe('2027-02-13');
    expect(v('1.0').lanzamiento).toBe(true);
    expect(fechasVersion(v('2.0'))?.fin).toBe('2027-08-26');
  });
  it('preview-sandbox (6 feb) nace en Draftly, que la necesita en su v3.0; es una herramienta extraída', () => {
    const t = herramienta('preview-sandbox')!;
    expect(t.kind).toBe('extracted');
    expect(t.versiones[0]).toMatchObject({ origen: 'draftly', donde: 'fecha', fecha: '2027-02-06' });
    expect(V122.secundarias.find((a) => a.id === 'draftly')!.versiones[2].inicio).toBe('2027-02-06'); // el día en que arranca la v3.0 de Draftly
    expect(puedePublicarHerramienta(t, t.versiones[0], { hitos: {}, fondo: {} } as never).faltan).toContain('La necesita: el segundo ítem que la usa');
  });
  it('rag-cite es una propuesta sin confirmar (`aConfirmar`): la única de las herramientas', () => {
    const t = herramienta('rag-cite')!;
    expect(t.aConfirmar).toBe(true);
    expect(t.versiones[0]).toMatchObject({ origen: 'P0B', fecha: '2027-08-18' });
    expect(HERRAMIENTAS.filter((x) => x.aConfirmar).map((x) => x.id)).toEqual(['rag-cite']);
    expect(HERRAMIENTAS.find((x) => x.id !== 'rag-cite')?.aConfirmar).toBeUndefined();
  });
});

describe('v14 · las cuatro rutinas por defecto (5, 6, 7 y 8 am)', () => {
  const TIPOS = PRESETS_RUTINA.flatMap((p) => (['proyecto', 'ventana'] as const).flatMap((t) => (['', '-finde', '-domingo'] as const).map((s) => `r${p}-${t}${s}` as DayType)));
  const horario = (t: DayType, id: string) => { const b = ROUTINES_FILE.dayRoutines[t].blocks.find((x) => x.id === id)!; return `${b.start}-${b.end}`; };
  const LUN = '2027-07-19', SAB = '2027-07-24', DOM = '2027-07-25'; // Antena: semana de proyecto
  const MIE = '2027-03-10', SAB_V = '2027-03-13', DOM_V = '2027-03-14'; // Math W1: semana de ventana

  it('hay cuatro: "Rutina 5 am" a "Rutina 8 am", con su hora de levantarse y de dormir (7,5 h de sueño)', () => {
    expect(PRESETS_RUTINA).toEqual(['5', '6', '7', '8']);
    expect(PRESETS_RUTINA.map((p) => { const i = presetInfo(p); return [i.nombre, i.wake, i.dormir]; })).toEqual([
      ['Rutina 5 am', '05:00', '21:30'], ['Rutina 6 am', '06:00', '22:30'], ['Rutina 7 am', '07:00', '23:30'], ['Rutina 8 am', '08:00', '00:30'],
    ]);
    for (const p of PRESETS_RUTINA) {
      const i = presetInfo(p);
      expect((toMin(i.wake) - toMin(i.dormir) + 1440) % 1440, i.nombre).toBe(7.5 * 60);
      expect(wakeDe(`r${p}-proyecto` as DayType).completo, i.nombre).toBe(i.wake);
    }
    expect(PRESETS_RUTINA.filter((p) => presetInfo(p).recuperacion)).toEqual(['8']); // la de las 8 am es "para días de recuperación"
  });

  it('las 24 rutinas del día (4 × proyecto o ventana × lunes a viernes, sábado y domingo) existen, validan y cubren las 24 h sin huecos', () => {
    expect(TIPOS).toHaveLength(24);
    expect(DAY_TYPES.filter((t) => ROUTINES_FILE.dayRoutines[t].preset)).toHaveLength(24);
    for (const t of TIPOS) expect(DAY_TYPES, t).toContain(t);
    expect(routineErrors(ROUTINES_FILE)).toEqual([]); // valida cada bloque de cada una (ids, horas, áreas, solapes, metas con tareas)
    for (const t of TIPOS) {
      const r = ROUTINES_FILE.dayRoutines[t];
      const p = t[1] as PresetRutina;
      expect(r.preset, t).toBe(p);
      expect(r.label, t).toContain(`Rutina ${p} am`);
      expect(r.plantilla, t).toBe(t.includes('-proyecto') ? 'proyecto' : 'ventana');
      expect(r.reemplaza, t).toBe(/-(finde|domingo)$/.test(t) ? 'weekend' : 'weekday');
      expect(r.soloDias, t).toEqual(t.endsWith('-domingo') ? [7] : undefined);
      expect(r.blocks.reduce((s, b) => s + blockMin(b), 0), t).toBe(24 * 60);
      expect(planRoutine(t, 'completo').reduce((s, x) => s + x.min, 0), t).toBe(24 * 60);
      r.blocks.forEach((b, i) => expect(b.start, `${t}.${b.id} empieza donde termina el anterior`).toBe(r.blocks[(i + r.blocks.length - 1) % r.blocks.length].end)); // el último (sueño) cierra el círculo
      expect(r.blocks[0].start, t).toBe(presetInfo(p).wake);
      expect(r.blocks[r.blocks.length - 1], t).toMatchObject({ id: 'sueno', start: presetInfo(p).dormir });
      expect(r.blocks.some((b) => b.id === 'rutina'), `${t}: ya no hay bloque de despertar`).toBe(false);
    }
  });

  it('routineFor elige la rutina del día por la rutina por defecto (sin elegir, la de las 5 am) y por el día de la semana', () => {
    expect(routineFor(LUN, { plantilla: 'proyecto' })).toBe('r5-proyecto');
    expect(routineFor(MIE, { plantilla: 'ventana' })).toBe('r5-ventana');
    for (const p of PRESETS_RUTINA) {
      expect([LUN, SAB, DOM].map((f) => routineFor(f, { plantilla: 'proyecto', preset: p })), p).toEqual([`r${p}-proyecto`, `r${p}-proyecto-finde`, `r${p}-proyecto-domingo`]);
      expect([MIE, SAB_V, DOM_V].map((f) => routineFor(f, { plantilla: 'ventana', preset: p })), p).toEqual([`r${p}-ventana`, `r${p}-ventana-finde`, `r${p}-ventana-domingo`]);
    }
  });

  it('presetDe: la que elegiste para ese día; si no, la última que usaste; si no, la de las 5 am', () => {
    expect(presetDe(undefined, LUN)).toBe('5');
    expect(presetDe({}, LUN)).toBe('5');
    expect(presetDe({ rutinaPreset: { ultimo: '7' } }, LUN)).toBe('7');
    expect(presetDe({ rutinaPreset: { ultimo: '7', porFecha: { [LUN]: '8' } } }, LUN)).toBe('8');
    expect(presetDe({ rutinaPreset: { ultimo: '7', porFecha: { [LUN]: '8' } } }, SAB)).toBe('7');
  });

  it('los horarios del doc: la de las 5 am (la de fábrica) en semana de proyecto y de ventana', () => {
    expect(horario('r5-proyecto', 'prog')).toBe('05:00-08:30');
    expect(horario('r5-proyecto', 'abi')).toBe('08:30-10:00');
    expect(horario('r5-proyecto', 'trabajo')).toBe('10:00-12:00');
    expect(horario('r5-proyecto', 'prog-tarde')).toBe('12:00-14:30');
    expect(horario('r5-proyecto', 'fondo-sec')).toBe('14:30-15:30');
    expect(horario('r5-proyecto', 'fondo-com')).toBe('15:30-16:30');
    expect(horario('r5-proyecto', 'busqueda')).toBe('16:30-17:30');
    expect(horario('r5-proyecto', 'entreno')).toBe('17:30-20:30');
    expect(horario('r5-proyecto', 'sueno')).toBe('21:30-05:00');
    expect(horario('r5-proyecto-finde', 'prog')).toBe('05:00-08:00');
    expect(horario('r5-proyecto-finde', 'abi')).toBe('08:00-09:30');
    expect(horario('r5-proyecto-finde', 'prog-2')).toBe('09:30-14:30');
    expect(horario('r5-proyecto-finde', 'fondo-sec')).toBe('14:30-15:30');
    expect(horario('r5-proyecto-finde', 'cierre')).toBe('16:30-20:30'); // amigos y familia
    expect(horario('r5-ventana', 'prog-tarde')).toBe('12:00-13:30');
    expect(horario('r5-ventana', 'fondo-sec')).toBe('13:30-14:30');
    expect(horario('r5-ventana', 'busqueda')).toBe('15:30-16:30');
    expect(horario('r5-ventana', 'videos')).toBe('16:30-17:30');
    expect(horario('r5-ventana-finde', 'prog-2')).toBe('09:30-11:30');
    expect(horario('r5-ventana-finde', 'videos')).toBe('11:30-14:30');
    expect(horario('r5-ventana-domingo', 'revision')).toBe('20:30-21:00'); // el domingo, la revisión semanal en el cierre
    expect(ROUTINES_FILE.dayRoutines['r5-proyecto'].blocks.some((b) => b.id === 'videos')).toBe(false);
  });

  it('los horarios del doc: las de las 6, 7 y 8 am', () => {
    expect([horario('r6-proyecto', 'prog'), horario('r6-proyecto', 'prog-tarde'), horario('r6-proyecto', 'fondo-sec'), horario('r6-proyecto', 'busqueda'), horario('r6-proyecto', 'entreno'), horario('r6-proyecto', 'sueno')])
      .toEqual(['06:00-08:30', '12:00-15:30', '15:30-16:30', '17:30-18:30', '18:30-21:30', '22:30-06:00']);
    expect([horario('r6-proyecto-finde', 'prog'), horario('r6-proyecto-finde', 'abi'), horario('r6-proyecto-finde', 'prog-2'), horario('r6-ventana-finde', 'videos'), horario('r6-proyecto-domingo', 'revision')])
      .toEqual(['06:00-09:00', '09:00-10:30', '10:30-15:30', '12:30-15:30', '21:30-22:00']);
    expect([horario('r7-proyecto', 'prog'), horario('r7-proyecto', 'prog-tarde'), horario('r7-proyecto', 'fondo-sec'), horario('r7-proyecto', 'busqueda'), horario('r7-proyecto', 'entreno'), horario('r7-proyecto', 'sueno')])
      .toEqual(['07:00-08:30', '12:00-16:30', '16:30-17:30', '18:30-19:30', '19:30-22:30', '23:30-07:00']);
    expect([horario('r7-ventana', 'prog-tarde'), horario('r7-ventana', 'videos'), horario('r7-proyecto-finde', 'prog-2'), horario('r7-ventana-finde', 'videos')])
      .toEqual(['12:00-15:30', '18:30-19:30', '11:30-16:30', '13:30-16:30']);
    // 8 am: sin bloque 1 de la mañana (arranca con Abi), una transición antes del trabajo y el fondo después del entreno
    expect(ROUTINES_FILE.dayRoutines['r8-proyecto'].blocks.some((b) => b.id === 'prog')).toBe(false);
    expect([horario('r8-proyecto', 'abi'), horario('r8-proyecto', 'transicion'), horario('r8-proyecto', 'prog-tarde'), horario('r8-proyecto', 'busqueda'), horario('r8-proyecto', 'entreno'), horario('r8-proyecto', 'fondo-sec'), horario('r8-proyecto', 'fondo-com'), horario('r8-proyecto', 'sueno')])
      .toEqual(['08:00-09:30', '09:30-10:00', '12:00-18:00', '18:00-19:00', '19:00-22:00', '22:00-23:00', '23:00-00:00', '00:30-08:00']);
    expect([horario('r8-proyecto-finde', 'prog'), horario('r8-proyecto-finde', 'abi'), horario('r8-proyecto-finde', 'prog-2'), horario('r8-proyecto-finde', 'fondo-sec'), horario('r8-proyecto-finde', 'cierre'), horario('r8-ventana-finde', 'videos'), horario('r8-ventana', 'prog-tarde'), horario('r8-ventana', 'videos')])
      .toEqual(['08:00-11:00', '11:00-12:30', '12:30-17:30', '17:30-18:30', '19:30-23:30', '14:30-17:30', '12:00-17:00', '18:00-19:00']);
  });

  it('la de las 8 am pasa la medianoche (bloques `cruza`); las de 5, 6 y 7 am no', () => {
    const cruzan = (p: PresetRutina) => TIPOS.filter((t) => t.startsWith(`r${p}-`)).flatMap((t) => ROUTINES_FILE.dayRoutines[t].blocks.filter((b) => b.cruza).map((b) => `${t}.${b.id}`));
    expect(cruzan('8')).toEqual(['r8-proyecto.fondo-com', 'r8-proyecto-finde.anki', 'r8-proyecto-domingo.revision', 'r8-ventana.fondo-com', 'r8-ventana-finde.anki', 'r8-ventana-domingo.revision']);
    for (const p of ['5', '6', '7'] as const) expect(cruzan(p), p).toEqual([]);
    for (const t of TIPOS.filter((x) => x.startsWith('r8-'))) {
      const b = ROUTINES_FILE.dayRoutines[t].blocks.find((x) => x.cruza)!;
      expect(toMin(b.end) <= toMin(b.start), `${t}.${b.id} termina después de medianoche`).toBe(true);
      expect(blockMin(b), `${t}.${b.id}`).toBeGreaterThan(0);
      expect(blockMin(b), `${t}.${b.id}`).toBeLessThan(120);
    }
    expect(horario('r8-proyecto-finde', 'anki')).toBe('23:50-00:05'); // 15 min de Anki que cruzan las 24:00
  });

  it('el campo `cruza` es lo que deja que un bloque pase la medianoche: sin él, la validación lo rechaza', () => {
    const roto = JSON.parse(JSON.stringify(ROUTINES_FILE)) as typeof ROUTINES_FILE;
    const b = roto.dayRoutines['r8-proyecto'].blocks.find((x) => x.cruza)!;
    delete b.cruza;
    expect(routineErrors(roto)).toContain(`r8-proyecto.${b.id}: termina antes de empezar`);
  });

  it('las cuatro tienen la misma capacidad de la principal en cada tipo de día, por eso las fechas del plan no cambian con la rutina', () => {
    for (const s of ['proyecto', 'proyecto-finde', 'proyecto-domingo', 'ventana', 'ventana-finde', 'ventana-domingo']) {
      expect(new Set(PRESETS_RUTINA.map((p) => horasProgDe(`r${p}-${s}` as DayType))).size, s).toBe(1);
    }
    expect([horasProgDe('r5-proyecto'), horasProgDe('r5-proyecto-finde'), horasProgDe('r5-ventana'), horasProgDe('r5-ventana-finde')]).toEqual([6, 8, 5, 5]);
    // y el reparto no mira la rutina: el calendario del año sale igual
    expect(repartoDelAnio('2026-12-12').find((x) => x.id === 'P8')?.fin).toBe('2027-12-05');
  });

  it('el cierre de 20:30 a 21:30 (5 am) junta recall (20), Anki (15), inglés (15) y leer mañana (10); en las otras corre con la hora de dormir', () => {
    const cierre = (t: DayType) => ROUTINES_FILE.dayRoutines[t].blocks.filter((b) => ['recall', 'anki', 'ingles', 'leer'].includes(b.id));
    expect(cierre('r5-proyecto').map((b) => `${b.start}-${b.end}`)).toEqual(['20:30-20:50', '20:50-21:05', '21:05-21:20', '21:20-21:30']);
    expect(cierre('r6-proyecto').map((b) => `${b.start}-${b.end}`)).toEqual(['21:30-21:50', '21:50-22:05', '22:05-22:20', '22:20-22:30']);
    expect(cierre('r7-proyecto').map((b) => `${b.start}-${b.end}`)).toEqual(['22:30-22:50', '22:50-23:05', '23:05-23:20', '23:20-23:30']);
    expect(cierre('r8-proyecto').map((b) => `${b.start}-${b.end}`)).toEqual(['00:00-00:10', '00:10-00:20', '00:20-00:30']); // 24:00–00:30 (el recall se junta con el cierre)
    for (const p of ['5', '6', '7'] as const) expect(cierre(`r${p}-proyecto` as DayType).map(blockMin), p).toEqual([20, 15, 15, 10]);
  });

  it('el bloque de fondo se reparte entre las pistas activas: dos de 1 h, una de 2 h, o vuelve a la principal', () => {
    const base = planRoutine('r5-proyecto', 'completo');
    const ids = (xs: ReturnType<typeof ajustarDia>) => xs.filter((p) => /fondo/.test(p.block.id)).map((p) => `${p.block.id}:${p.min}`);
    expect(ids(ajustarDia(base, { fondo: { secundaria: { nombre: 'JulIA v1.0' }, comercial: { nombre: '#1 Aquasol', fase: 'build' } } }))).toEqual(['fondo-sec:60', 'fondo-com:60']);
    expect(ids(ajustarDia(base, { fondo: { secundaria: { nombre: 'JulIA v1.0' }, comercial: false } }))).toEqual(['fondo-sec:120']);
    expect(ids(ajustarDia(base, { fondo: { secundaria: false, comercial: { nombre: '#1', fase: 'venta' } } }))).toEqual(['fondo-com:120']);
    const ninguna = ajustarDia(base, { fondo: { secundaria: false, comercial: false } });
    expect(ids(ninguna)).toEqual(['prog-fondo-sec:120']);
    expect(ninguna.find((p) => p.block.id === 'prog-fondo-sec')?.start).toBe('14:30');
    // a las 8 am el fondo va después del entreno (22:00) y, sin pistas, también vuelve a la principal
    const ocho = ajustarDia(planRoutine('r8-proyecto', 'completo'), { fondo: { secundaria: false, comercial: false } });
    expect(ocho.find((p) => p.block.id === 'prog-fondo-sec')).toMatchObject({ start: '22:00', min: 120 });
  });

  it('Abi corre lunes, martes y jueves y camina rápido miércoles y viernes (en cada rutina por defecto)', () => {
    for (const p of PRESETS_RUTINA) {
      const abi = (iso: number) => ajustarDia(planRoutine(`r${p}-proyecto` as DayType, 'completo'), { diaIso: iso }).find((x) => x.block.id === 'abi')!.block;
      for (const d of [1, 2, 4]) expect(abi(d).label, p).toBe('Abi + correr');
      for (const d of [3, 5]) expect(abi(d).label, p).toBe('Abi + caminata rápida');
    }
  });

  it('el domingo trae la revisión semanal en el cierre y su rutina propia, de proyecto y de ventana', () => {
    for (const p of PRESETS_RUTINA) {
      for (const t of ['proyecto', 'ventana'] as const) {
        const dom = `r${p}-${t}-domingo` as DayType;
        expect(ROUTINES_FILE.dayRoutines[dom].blocks.some((b) => b.id === 'revision'), dom).toBe(true);
        expect(ROUTINES_FILE.dayRoutines[`r${p}-${t}-finde` as DayType].blocks.some((b) => b.id === 'revision'), dom).toBe(false);
      }
    }
  });
});

describe('v13 → v14 · migraciones del plan', () => {
  const plan = { ...emptyPlan(), versionPlan: 'v12.4', corrimientos: { P1: { inicio: '2026-12-01', fin: '2026-12-10', confirmado: '2026-11-25' } } };
  it('v13: limpia los corrimientos, pasa la meta de 95 a 80 kg y la semana de fábrica a Push, Pull, Legs; todo queda en el respaldo', () => {
    const viejo = { ...emptyTrain(), goalKg: 95, plan: { template: 'ppl' as const, days: ['pull', 'legs', 'push', 'upper', 'lower', null, null] } };
    const r = migrarV13(plan, viejo, '2026-12-11');
    expect(r.plan.versionPlan).toBe('v13');
    expect(r.plan.corrimientos).toBeUndefined();
    expect(r.plan.respaldoV13).toMatchObject({ fecha: '2026-12-11', goalKg: 95, diasEntreno: ['pull', 'legs', 'push', 'upper', 'lower', null, null], corrimientos: plan.corrimientos });
    expect(r.train.goalKg).toBe(80);
    expect(r.train.plan.days).toEqual(['push', 'pull', 'legs', 'upper', 'lower', null, null]);
  });
  it('v13: respeta lo que cambiaste: una meta propia y una semana propia no se tocan; corre una sola vez', () => {
    const propio = { ...emptyTrain(), goalKg: 88, plan: { template: 'propia' as const, days: ['push', null, 'legs', null, 'pull', null, null] } };
    const r = migrarV13({ ...plan, corrimientos: {} }, propio, '2026-12-11');
    expect(r.train.goalKg).toBe(88);
    expect(r.train.plan.days).toEqual(propio.plan.days);
    expect(r.plan.respaldoV13).toBeUndefined();
    const otra = migrarV13(r.plan, r.train, '2026-12-12');
    expect(otra.plan).toBe(r.plan);
  });

  describe('v14 · el arranque real: lo anterior al 12 dic sale del avance (menos PetrIA y P0) y queda en `respaldoV14`', () => {
    const CORR = { CW1: { inicio: '2026-12-23', fin: '2027-01-03', confirmado: '2026-12-01' } };
    const EMPLEO = { inicio: '2027-03-01', confirmado: '2026-12-02', caen: ['J5'], antes: null };
    const viejo = (): PlanState => ({
      ...emptyPlan(),
      versionPlan: 'v13',
      corrimientos: CORR,
      empleo: EMPLEO,
      hitos: {
        'v12:cert:claude-architect': { hecho: '2026-12-01' }, // Cert V1 (CW1), antes del 12 dic: va al respaldo
        'v12:W1:hito:1': { hecho: '2026-12-03' }, // Math W1, antes del 12 dic: va al respaldo
        'v12:cert:aws-saa': { hecho: '2026-12-20' }, // CW4 pero con fecha posterior al 12 dic: se queda
        'v12:P1:v1.0': { hecho: '2026-11-25' }, // PetrIA: se queda (parte de las 138,5 h)
        'v12:P0:meta:1': { hecho: '2026-11-18' }, // P0: no se toca
        'v12:recordatorio:reserva-claude-gh': { hecho: '2026-12-02' }, // no es de un bloque: se queda
      },
      versiones: {
        P1: { '1.0': { publicada: '2026-11-25' } },
        P2: { '1.0': { publicada: '2026-12-03', notas: true }, '1.1': { publicada: '2026-12-20' } },
      },
      fondo: {
        julia: { versiones: { '1.0': { publicada: '2026-12-05' }, '2.0': { publicada: '2026-12-20' } } },
        'com-1': { versiones: { '1.0': { publicada: '2026-12-08' } }, leads: [{ id: 'l1', nombre: 'Aquasol', contactado: '2026-11-20', estado: 'contactado' }] },
        alawys: { versiones: { '0.1': { publicada: '2026-12-05' } } }, // una herramienta no es una app ni un slot: no se toca
      },
      reservas: { 'claude-architect': { examen: '2027-01-11', reservado: '2026-11-20' } },
      posts: [{ id: 'p1', fecha: '2026-11-24', canales: ['linkedin-en'], pista: 'principal' }],
    } as unknown as PlanState);

    it('mueve al respaldo lo tildado, las versiones publicadas, los corrimientos y el Modo empleo; PetrIA, P0 y todo lo demás quedan', () => {
      const antes = viejo();
      const r = migrarV14(antes, '2026-12-11');
      expect(r.versionPlan).toBe('v14');
      expect(r.corrimientos).toBeUndefined();
      expect(r.empleo).toBeUndefined();
      expect(r.respaldoV14).toEqual({
        fecha: '2026-12-11',
        corrimientos: CORR,
        empleo: EMPLEO,
        hitos: { 'v12:cert:claude-architect': { hecho: '2026-12-01' }, 'v12:W1:hito:1': { hecho: '2026-12-03' } },
        versiones: { P2: { '1.0': { publicada: '2026-12-03', notas: true } } },
        fondo: { julia: { '1.0': { publicada: '2026-12-05' } }, 'com-1': { '1.0': { publicada: '2026-12-08' } } },
      });
      expect(r.hitos).toEqual({
        'v12:cert:aws-saa': { hecho: '2026-12-20' }, 'v12:P1:v1.0': { hecho: '2026-11-25' }, 'v12:P0:meta:1': { hecho: '2026-11-18' }, 'v12:recordatorio:reserva-claude-gh': { hecho: '2026-12-02' },
      });
      expect(r.versiones).toEqual({ P1: { '1.0': { publicada: '2026-11-25' } }, P2: { '1.1': { publicada: '2026-12-20' } } });
      expect(r.fondo!.julia.versiones).toEqual({ '2.0': { publicada: '2026-12-20' } });
      expect(r.fondo!['com-1'].versiones).toEqual({});
      expect(r.fondo!['com-1'].leads).toHaveLength(1); // los leads no se tocan
      expect(r.fondo!.alawys).toEqual(antes.fondo!.alawys);
      expect(r.reservas).toBe(antes.reservas); // los exámenes reservados, tampoco
      expect(r.posts).toBe(antes.posts);
      expect(INICIO_V14).toBe('2026-12-12');
    });

    it('corre una sola vez: la segunda no vuelve a tocar nada (ni borra lo que confirmes después)', () => {
      const r = migrarV14(viejo(), '2026-12-11');
      expect(migrarV14(r, '2026-12-12')).toBe(r);
      const despues = { ...r, corrimientos: { P3: { inicio: '2027-06-01', fin: '2027-06-20', confirmado: '2026-12-15' } } };
      expect(migrarV14(despues, '2026-12-16').corrimientos).toEqual(despues.corrimientos);
      expect(migrarV14(despues, '2026-12-16').respaldoV14).toBe(r.respaldoV14);
    });

    it('sin nada que mover pasa a v14 y no deja respaldo', () => {
      const r = migrarV14({ ...emptyPlan(), versionPlan: 'v13' }, '2026-12-11');
      expect(r.versionPlan).toBe('v14');
      expect(r.respaldoV14).toBeUndefined();
      expect(migrarV14(emptyPlan(), '2026-12-11').versionPlan).toBe('v14');
    });

    it('por el store: un estado guardado con el plan v13 se abre en v14 con su respaldo', () => {
      const guardado = { settings: { names: { me: 'Toti', partner: 'Abi' }, startDate: '2026-11-16', presets: [], blockPresets: [] }, days: {}, plan: viejo() };
      const s = migrate(guardado);
      expect(s.plan.versionPlan).toBe('v14');
      expect(s.plan.respaldoV14).toMatchObject({ fecha: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/), corrimientos: CORR, hitos: { 'v12:cert:claude-architect': { hecho: '2026-12-01' } } });
      expect(s.plan.hitos['v12:P1:v1.0']).toEqual({ hecho: '2026-11-25' });
    });

    it('"Deshacer" (restaurarRespaldoV14) devuelve todo lo de antes y saca el respaldo; el aviso visto se anota sin perderlo', () => {
      localStorage.clear();
      resetState();
      const antes = viejo();
      setState((s) => ({ ...s, plan: migrarV14(antes, '2026-12-11') }));
      expect(getState().plan.hitos['v12:W1:hito:1']).toBeUndefined();
      avisoRespaldoV14Visto('2026-12-12');
      expect(getState().plan.respaldoV14).toMatchObject({ aviso: '2026-12-12', corrimientos: CORR });
      restaurarRespaldoV14();
      const p = getState().plan;
      expect(p.respaldoV14).toBeUndefined();
      expect(p.hitos).toEqual(antes.hitos);
      expect(p.versiones).toEqual(antes.versiones);
      expect(p.fondo).toEqual(antes.fondo);
      expect(p.corrimientos).toEqual(CORR);
      expect(p.empleo).toEqual(EMPLEO);
      expect(p.versionPlan).toBe('v14'); // no vuelve a migrar solo
      restaurarRespaldoV14(); // sin respaldo, no hace nada
      expect(getState().plan).toBe(p);
    });
  });
});

describe('v14 · hitos T+0, T+2, T+12 y T+18 y las metas de vida (data/v13.json)', () => {
  it('los hitos son fechas de revisión: T+0 = 12 dic 2026, T+2 = 13 jun 2027 (primera oferta), T+12 = 13 sep (contrato firmado) y T+18 = 12 dic 2027', () => {
    expect(PLAN.hitos.map((x) => [x.id, fechaHito(x)])).toEqual([['T+0', '2026-12-12'], ['T+2', '2027-06-13'], ['T+12', '2027-09-13'], ['T+18', '2027-12-12']]);
    expect(PLAN.hitos.map((x) => x.titulo)).toEqual(['Arranca el plan', 'Primera oferta', 'Contrato firmado', 'Fin del año 1']);
    expect(PLAN.hitos.map((x) => x.semana)).toEqual([1, 30, 44, 56]);
    expect(PLAN.hitos.find((x) => x.id === 'T+18')?.fin).toBe(true);
    expect(SEMANAS).toBe(56);
    expect(PLAN.t0).toBe('2026-11-16'); // la semana 1 del plan sigue siendo la del lunes 16 nov
  });
  it('las ofertas: la primera antes del 13 jun y un contrato de USD 3 a 5 mil antes del 13 sep (los mismos días que T+2 y T+12)', () => {
    expect(V13.vida.economico).toMatchObject({ primeraOferta: '2027-06-13', contratoFirmado: '2027-09-13' });
    expect([FECHA_PRIMERA_OFERTA, FECHA_CONTRATO]).toEqual([fechaHito(PLAN.hitos.find((x) => x.id === 'T+2')!), fechaHito(PLAN.hitos.find((x) => x.id === 'T+12')!)]);
    const plan = { hitos: {}, fondo: {} } as never;
    expect(recordatoriosFondo(plan, '2027-06-13').some((r) => r.id === 'v13-oferta-1')).toBe(true);
    expect(recordatoriosFondo(plan, '2027-09-13').some((r) => r.id === 'v13-oferta-2')).toBe(true);
  });
  it('el peso baja en recta entre los puntos de control (110 → 97 → 84 → 80)', () => {
    expect(V13.vida.peso.inicio).toBe(110);
    expect(PUNTOS_PESO).toEqual([{ fecha: '2027-03-13', kg: 97 }, { fecha: '2027-06-13', kg: 84 }, { fecha: '2027-07-13', kg: 80 }]);
    expect(pesoObjetivo('2026-12-12')).toBe(110);
    expect(pesoObjetivo('2027-03-13')).toBe(97);
    expect(pesoObjetivo('2027-06-13')).toBe(84);
    expect(pesoObjetivo('2027-07-13')).toBe(80);
    expect(pesoObjetivo('2027-09-01')).toBe(80);
    expect(pesoObjetivo('2027-01-27')).toBeGreaterThan(97);
    expect(pesoObjetivo('2027-01-27')).toBeLessThan(110);
  });
});

describe('v14 · videos, peso, revisiones y la invitación de 48 h', () => {
  const v = (estado: Video['estado'], extra: Partial<Video> = {}): Video => ({ ...videoNuevo(`x${estado}`, 'Un video', '2026-12-14'), estado, ...extra });
  it('la meta son 2 por semana y salen martes y jueves; el martes toca subir el editado', () => {
    expect(resumenVideos([v('subido', { fecha: '2027-03-09' }), v('corregido', { fecha: '2027-03-11' }), v('editado')], '2027-03-10')).toMatchObject({ publicados: 2, meta: 2, listos: 1 });
    expect(estaPublicado(v('idea'))).toBe(false);
    expect(tareaDeVideo('2027-03-09', true, [v('editado')])).toMatchObject({ tono: 'subir' });
    expect(tareaDeVideo('2027-03-09', true, [])).toMatchObject({ tono: 'falta' });
    expect(tareaDeVideo('2027-03-10', true, [])).toMatchObject({ tono: 'grabar' });
    expect(tareaDeVideo('2027-03-13', true, [])?.texto).toMatch(/3 h/);
    expect(tareaDeVideo('2027-03-10', false, [])).toBeNull();
  });
  it('el peso: puntos de control el 13 mar, 13 jun y 13 jul; el domingo se pesa', () => {
    expect(chequeoDelDia('2027-03-13')?.kg).toBe(97);
    expect(chequeoDelDia('2027-06-13')?.kg).toBe(84);
    expect(chequeoDelDia('2027-07-13')?.kg).toBe(80);
    expect(chequeoDelDia('2027-03-14')).toBeUndefined();
    expect(estadoPeso(99, '2027-03-13')).toMatchObject({ objetivo: 97, diferencia: 2, alDia: false });
    expect(estadoPeso(96, '2027-03-13').alDia).toBe(true);
  });
  it('las cuatro revisiones trimestrales (13 mar, 13 jun, 13 sep y 12 dic 2027) y el período que cierra cada una', () => {
    expect(REVISIONES.map((r) => r.fecha)).toEqual(['2027-03-13', '2027-06-13', '2027-09-13', '2027-12-12']);
    expect(proximaRevision('2027-03-14')?.fecha).toBe('2027-06-13');
    expect(periodoDeRevision(REVISIONES[1])).toEqual({ desde: '2027-03-14', hasta: '2027-06-13' });
    expect(periodoDeRevision(REVISIONES[0]).desde).toBe('2026-12-12');
    expect(periodoDeRevision(REVISIONES[3])).toEqual({ desde: '2027-09-14', hasta: '2027-12-12' });
  });
  it('los recordatorios: revisión trimestral, brief del slot #1 el 30 dic, marca el 23 dic y Alawys v0.1 el día 1', () => {
    const plan = { hitos: {}, fondo: {} } as never;
    expect(recordatoriosFondo(plan, '2027-03-13').some((r) => r.id === 'v13-revision-2027-03-13')).toBe(true);
    expect(recordatoriosFondo(plan, '2026-12-30').some((r) => r.id === 'brief-com-1')).toBe(true);
    expect(recordatoriosFondo(plan, '2026-12-29').some((r) => r.id === 'brief-com-1')).toBe(false);
    expect(recordatoriosFondo(plan, '2026-12-23').some((r) => r.id === 'marca-com-1')).toBe(true);
    expect(recordatoriosFondo(plan, '2026-12-22').some((r) => r.id === 'marca-com-1')).toBe(false);
    expect(recordatoriosFondo(plan, '2026-12-12').some((r) => r.id === 'v14-alawys')).toBe(true);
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

describe('v14 · exámenes reservados', () => {
  it('un examen reservado fuera de su ventana se avisa y no se mueve; adentro, no', () => {
    const fuera = examenesFueraDeVentana({ reservas: { 'claude-architect': { examen: '2027-01-02', reservado: '2026-12-13' } }, corrimientos: undefined } as never);
    expect(fuera).toHaveLength(1);
    expect(fuera[0]).toMatchObject({ cert: 'claude-architect', examen: '2027-01-02', bloque: 'CW1', ventana: { inicio: '2027-01-06', fin: '2027-01-15' }, antes: true });
    const despues = examenesFueraDeVentana({ reservas: { 'claude-architect': { examen: '2027-01-20', reservado: '2026-12-13' } } } as never);
    expect(despues[0]).toMatchObject({ antes: false });
    const dentro = examenesFueraDeVentana({ reservas: { 'claude-architect': { examen: '2027-01-11', reservado: '2026-12-13' } } } as never);
    expect(dentro).toHaveLength(0);
  });
});

describe('v14 · los días antes del arranque real y PetrIA 1.0', () => {
  it('del 21 nov al 11 dic (sin bloque) el día es del que viene, PetrIA, no del último del año', () => {
    for (const f of ['2026-11-21', '2026-12-05', '2026-12-11']) expect(tramoActivo(f, '2026-11-16').id).toBe('P1');
    expect(tramoActivo('2027-12-12', '2026-11-16').id).toBe('COL');
    // Las semanas 2 y 3 de la tabla (jueves 26 nov y 3 dic) también son de PetrIA, no de Constelación.
    expect([2, 3].map((s) => tramoEnSemana(s).id)).toEqual(['P1', 'P1']);
  });

  it('el validador del roadmap no marca la 1.0 (hecha antes del bloque) ni el salto hasta el 12 dic', () => {
    expect(validarV7(PROY_V7, PLAN_EXT.bloques)).toEqual([]);
    expect(chequeosRoadmap(PLAN_EXT, () => 0, () => false).filter((c) => c.tipo === 'hueco')).toEqual([]);
  });

  it('las versiones fechadas no vuelven a repartir la 1.0: la 1.1, la 2.0 y la 3.0 comparten las 138,5 h del bloque', () => {
    const b = PLAN_EXT.bloques.find((x) => x.id === 'P1')!;
    const vs = versionesFechadas('P1', { inicio: b.fechas!.inicio, fin: b.fechas!.fin, horas: b.horas, restante: b.restante }, (f) => horasDelDia(f, { ...CFG }), emptyPlan(), '2026-12-12');
    expect(vs[0]).toMatchObject({ id: '1.0', inicio: '2026-11-21', fin: '2026-11-25' });
    expect(vs[0].inicioTrazo).toBeUndefined();
    expect(vs.slice(1).map((v) => [v.id, v.finTrazo])).toEqual([['1.1', '2026-12-19'], ['2.0', '2026-12-26'], ['3.0', '2027-01-05']]);
  });
});

describe('v14 · el día del año', () => {
  it('el sábado 12 dic 2026 es el día 1; antes del arranque dice cuándo arranca; el día 366 es el 12 dic 2027', () => {
    expect([diaDelAnio('2026-12-12'), diaDelAnio('2026-12-13'), diaDelAnio('2027-12-12')]).toEqual([1, 2, 366]);
    expect(rotuloDelDia('2026-12-12')).toBe('día 1');
    expect(rotuloDelDia('2026-12-11')).toBe('arranca el 12 dic');
  });
});

describe('v14 · Alawys v0.1 se arma de paso en el bloque de fondo (12 a 18 dic)', () => {
  it('hasta el 18 dic la secundaria suma la tarea "Armar Alawys v0.1"; después ya no', () => {
    expect(herramientasDeFondo('2026-12-12')).toEqual(['Alawys v0.1']);
    expect(herramientasDeFondo('2026-12-18')).toEqual(['Alawys v0.1']);
    expect(herramientasDeFondo('2026-12-19')).toEqual([]);
    const dia = ajustarDia(planRoutine(routineFor('2026-12-12', { plantilla: 'proyecto', preset: '5' }), 'completo'), { fondo: fondoParaRutina('2026-12-12') });
    expect(dia.find((p) => p.block.id === 'fondo-sec')!.block.tasks).toContain('Armar Alawys v0.1');
    const despues = ajustarDia(planRoutine(routineFor('2026-12-19', { plantilla: 'proyecto', preset: '5' }), 'completo'), { fondo: fondoParaRutina('2026-12-19') });
    expect(despues.find((p) => p.block.id === 'fondo-sec')!.block.tasks).not.toContain('Armar Alawys v0.1');
  });
});
