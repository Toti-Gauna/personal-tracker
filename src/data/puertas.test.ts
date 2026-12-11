import { beforeEach, describe, expect, it } from 'vitest';
import { guardarExamen, setTecnica, toggleAgentico } from '../state/plan';
import { getState, register, resetState, startDay } from '../state/store';
import { PLAN } from './plan';
import { emptyPlan, proyectoVacio } from './plan-state';
import { cierreProyecto, contadoresAgenticos, puertaBloqueando, semanasGanadas } from './puertas';

const T0 = '2026-11-16';

describe('colchón (ola 16b: reemplaza a las semanas ganadas del calendario comprimido)', () => {
  it('parte de la semana de colchón de la etapa 1 (COL, Consolidation + external test, 6–12 dic 2027), sin atrasos', () => {
    expect(semanasGanadas(emptyPlan(), '2026-12-12', T0)).toEqual({ total: 1, base: 1, proyectos: 0, puertas: 0 });
  });

  it('suma lo que un proyecto cierra antes de su meta y resta la semana de tope si se pasa', () => {
    const p = emptyPlan();
    const evidencia = { medido: true, validador: true, informe: true };
    p.proyectos.P0 = { ...proyectoVacio(), examen: { fecha: '2026-11-18', puntaje: 90 }, evidencia };
    p.proyectos.P1 = { ...proyectoVacio(), examen: { fecha: '2026-12-18', puntaje: 90 }, tecnica: { diseno: true, ejercicios: 6, defensa: '2026-12-19' }, evidencia };
    expect(cierreProyecto(p, 'P1')).toBe('2026-12-19');
    // P1 cerró 17 días antes de su meta (5 ene, v14): 92,5 h de programación libres (con las 5,5 y 7,5 h por día; el 25 dic y el 1 ene valen cero), tres semanas
    // del plan (24,5 h cada una) ganadas. PetrIA v0 (archivada, 19–20 nov) y P0 (sin atraso) no cuentan.
    expect(semanasGanadas(p, '2026-12-20', T0)).toMatchObject({ total: 4, proyectos: 3 });
    // P1 sin cerrar después de su meta: usa la semana de tope.
    const q = emptyPlan();
    q.proyectos.P0 = p.proyectos.P0;
    expect(semanasGanadas(q, '2027-01-05', T0)).toMatchObject({ total: 1, proyectos: 0 }); // todavía a tiempo (último día)
    expect(semanasGanadas(q, '2027-01-06', T0)).toMatchObject({ total: 0, proyectos: -1 });
  });

  it('sin las tres pruebas de evidencia el proyecto no cierra (ola 16c)', () => {
    const p = emptyPlan();
    p.proyectos.P1 = { ...proyectoVacio(), examen: { fecha: '2027-01-03', puntaje: 95 }, tecnica: { diseno: true, ejercicios: 6, defensa: '2027-01-04' }, evidencia: { medido: true, validador: true } };
    expect(cierreProyecto(p, 'P1')).toBeNull();
    p.proyectos.P1.evidencia!.informe = true;
    expect(cierreProyecto(p, 'P1')).toBe('2027-01-04');
    // P0 tampoco cierra sin evidencia, aunque no lleve entrevista técnica.
    p.proyectos.P0 = { ...proyectoVacio(), examen: { fecha: '2026-11-18', puntaje: 90 } };
    expect(cierreProyecto(p, 'P0')).toBeNull();
  });

  it('sin la entrevista técnica completa el proyecto no se cierra', () => {
    const p = emptyPlan();
    p.proyectos.P1 = { ...proyectoVacio(), examen: { fecha: '2027-01-03', puntaje: 95 }, tecnica: { diseno: true, ejercicios: 5 } };
    expect(cierreProyecto(p, 'P1')).toBeNull();
  });
});

describe('puertas de matemática', () => {
  beforeEach(() => {
    resetState();
    register('Toti', 'Abi', T0);
  });

  it('P3 no arranca sin aprobar W1: la programación del día pasa a matemática pura', () => {
    // v14: W1 va del 9 mar al 23 abr 2027, siguen Cert window 3 y E3, y P3 (AgrIA) arranca el 25 may.
    expect(puertaBloqueando('2027-05-24', getState().plan, T0)).toBeNull();
    expect(puertaBloqueando('2027-05-25', getState().plan, T0)).toBe('W1');
    expect(puertaBloqueando('2027-05-31', getState().plan, T0)).toBe('W1');
    startDay('completo', '04:30', '2027-05-31');
    const prog = getState().days['2027-05-31'].blocks.filter((b) => /^prog/.test(b.key));
    // Un lunes de proyecto con Stripe v2 (sin slot comercial activo: su bloque de 2 h es de la secundaria): los dos bloques de deep focus pasan a matemática.
    expect(prog.map((b) => b.key)).toEqual(['prog', 'prog-tarde']);
    for (const b of prog) expect(b).toMatchObject({ rama: 'matematica', title: 'Matemática pura · puerta W1' });
    // El bloque de fondo (secundaria) y la búsqueda no se tocan.
    expect(getState().days['2027-05-31'].blocks.find((b) => b.key === 'fondo-sec')!.rama).not.toBe('matematica');
  });

  it('con W1 aprobada (85 % o más) P3 arranca normal, y la atrasada se descuenta del colchón', () => {
    guardarExamen('W1', '2027-05-07', 88);
    expect(puertaBloqueando('2027-05-31', getState().plan, T0)).toBeNull();
    startDay('completo', '04:30', '2027-05-31');
    expect(getState().days['2027-05-31'].blocks.find((b) => b.key === 'prog')!.rama).toBe('programacion');
    // W1 cerró el 23 abr y se aprobó el 7 may: 2 semanas que se descuentan del colchón.
    expect(semanasGanadas(getState().plan, '2027-05-31', T0).puertas).toBe(2);
  });

  it('P8 también tiene puerta (W2); P6 y W3 pasaron al año 2, y Antena (P4) no tiene', () => {
    // v14: solo W1 → P3 y W2 → P8. P8 (AdversarIA) arranca el 22 nov 2027, después de W2 (7 oct–21 nov).
    expect(PLAN.programacion.puertas).toEqual({ W1: 'P3', W2: 'P8' });
    expect(puertaBloqueando('2027-11-21', emptyPlan(), T0)).toBeNull(); // último día de W2
    expect(puertaBloqueando('2027-11-22', emptyPlan(), T0)).toBe('W2');
    expect(puertaBloqueando('2027-12-05', emptyPlan(), T0)).toBe('W2'); // último día de P8
    expect(puertaBloqueando('2027-12-08', emptyPlan(), T0)).toBeNull(); // la Consolidación no tiene puerta
    expect(puertaBloqueando('2027-07-20', emptyPlan(), T0)).toBeNull(); // P4 no tiene puerta
    // Aprobada W2 con 85 % o más, P8 arranca normal.
    const p = emptyPlan();
    p.proyectos.W2 = { ...proyectoVacio(), examen: { fecha: '2027-11-21', puntaje: 85 } };
    expect(puertaBloqueando('2027-11-24', p, T0)).toBeNull();
  });
});

describe('Perfil · portfolio agéntico', () => {
  beforeEach(() => {
    resetState();
    register('Toti', 'Abi', T0);
  });

  it('MCP publicados, agentes con trazas y defensas aprobadas, de 8 (P0, PetrIA, VitalIA, AgrIA, Antena, Constelación 2.0, PetrIA Guard y AdversarIA; PetrIA v0 archivada no cuenta)', () => {
    toggleAgentico('P0', 'mcp');
    toggleAgentico('P1', 'mcp');
    toggleAgentico('P1', 'agente');
    setTecnica('P1', { defensa: '2026-12-18' });
    expect(contadoresAgenticos(getState().plan)).toEqual({ total: 8, mcp: 2, agentes: 1, defensas: 1 });
  });
});
