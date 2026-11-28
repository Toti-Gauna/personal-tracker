import { describe, expect, it } from 'vitest';
import raw from '../../data/plan-extendido.json';
import { esDiaDePausa, horasDelDia } from './capacidad';
import { chequeosRoadmap, diferenciaMate, diferenciaRoadmap, resumenDiferencia, textoDelta } from './diferencia';
import { PLAN, calendarioVivo } from './plan';
import { PLAN_EXT, type PlanExtendido } from './plan-extendido';

const cfg = { t0: '2026-11-16', inicioTrabajo: '2027-01-04' };
// v13: las ventanas de matemática usan la plantilla de ventana (4,5 h por día); los bloques de proyecto, la de proyecto (5,5 h entre semana, 7,5 el finde).
const capacidad = (f: string) => horasDelDia(f, cfg);
const pausa = (f: string) => esDiaDePausa(f);

describe('diferencia contra el plan v13 (fechas explícitas)', () => {
  it('cada bloque con fechas tiene su fila con las fechas de Trazo y los días de diferencia', () => {
    const filas = diferenciaRoadmap(calendarioVivo());
    // Los 22 bloques de v13 (los 20 del año 1, Constelación v1 y PetrIA v0 archivada); los días libres fijos no son bloques y las pausas que inserta el motor no tienen fila.
    expect(filas).toHaveLength(22);
    expect(filas.some((x) => x.id.startsWith('PAUSA'))).toBe(false);
    expect(filas.find((x) => x.id === 'P1')).toMatchObject({ horas: 193.5, inicio: '2026-11-21', fin: '2026-12-22', roadmap: { inicio: '2026-11-21', fin: '2026-12-22' }, deltaInicio: 0, deltaFin: 0 });
    // Con fechas explícitas el motor las respeta: ninguna fila se corre.
    expect(filas.filter((x) => x.deltaInicio !== 0 || x.deltaFin !== 0)).toEqual([]);
    expect(filas.find((x) => x.id === 'P1V0')!.nota).toMatch(/no cuentan para la PetrIA de v12.1/);
  });

  it('el resumen: el año 1 termina el 29 nov 2027, en fecha; nada se adelanta ni se atrasa', () => {
    const r = resumenDiferencia(diferenciaRoadmap(calendarioVivo()))!;
    expect(r).toMatchObject({ fin: '2027-11-29', finRoadmap: '2027-11-29', delta: 0, horas: 1827.5, masAntes: null, masDespues: null });
    expect(resumenDiferencia([])).toBeNull();
  });

  it('textos de la diferencia', () => {
    expect([textoDelta(0), textoDelta(-10), textoDelta(1), textoDelta(-1)]).toEqual(['en fecha', '10 días antes', '1 día después', '1 día antes']);
  });

  it('lo que no cierra, con la cuenta: con la capacidad de v13 las fechas del doc reproducen las horas de cada bloque (no hay desvíos); no hay huecos ni solapes', () => {
    // Un bloque ocupa días enteros: lo que sobra del último día no es un desvío. Con las plantillas de v13 (proyecto 5,5 y 7,5 h; ventana 4,5 h; el bloque de fondo
    // ya está adentro) no queda ningún bloque con más capacidad que horas: el PNPT (CW9) y su examen de 5 días pasaron al año 2.
    const ch = chequeosRoadmap(PLAN_EXT, capacidad, pausa);
    expect(ch).toEqual([]);
  });

  it('un hueco o un solape entre bloques se avisa (los días libres fijos no son hueco)', () => {
    const d = structuredClone(raw) as unknown as PlanExtendido;
    // v13: E1 termina el 15 ene 2027 y CW2 empieza el 2 feb 2027; VitalIA, corrida a 18 ene–4 feb, deja 2 días libres y pisa 3.
    d.bloques.find((b) => b.id === 'P2')!.roadmap = { inicio: '2027-01-18', fin: '2027-02-04' };
    const ch = chequeosRoadmap(d, capacidad, pausa).filter((c) => c.tipo !== 'horas');
    expect(ch.map((c) => c.texto)).toEqual(['Entre E1 y P2 quedan 2 días sin bloque', 'P2 y CW2 se pisan 3 días']);
    expect(ch[1].calculo).toBe('P2 termina el 4 feb 2027 y CW2 empieza el 2 feb 2027');
    // Los dos días libres fijos (25 dic 2026 y 1 ene 2027) caen dentro de la Cert window 1: no hay huecos en el plan.
    expect(chequeosRoadmap(PLAN_EXT, capacidad, pausa).filter((c) => c.tipo === 'hueco')).toEqual([]);
  });

  it('matemática diaria: los tramos m1–m4 están archivados en v12.1, no hay filas', () => {
    expect(diferenciaMate(PLAN_EXT, PLAN.matematica.tramos)).toEqual([]);
  });
});
