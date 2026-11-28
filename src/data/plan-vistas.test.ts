import { describe, expect, it } from 'vitest';
import raw from '../../data/plan-extendido.json';
import studyRaw from '../../data/study-roadmaps.json';
import { PLAN, aplicarCalendario } from './plan';
import { PLAN_EXT, validar, type PlanExtendido } from './plan-extendido';
import { emptyPlan, proyectoVacio } from './plan-state';
import { alertaVerificar, alertaVersion, alertas, calendarioCompleto, estadoEn, hoySos, lineaEtapas, perfilMate, refuerzoPara, rutaMate, semaforoPuerta } from './plan-vistas';

const T0 = '2026-11-16';
const copia = () => structuredClone(raw) as unknown as PlanExtendido;

describe('fichas, ventanas y certificaciones (ola 16c)', () => {
  it('v13: los 7 proyectos del año 1 tienen ficha con perfil (con P0B); las 2 ventanas, libro principal; las 5 cert windows, sus certificaciones', () => {
    expect(validar(raw)).toEqual([]);
    const bs = PLAN_EXT.bloques;
    expect(bs.filter((b) => b.tipo === 'proyecto' && b.ficha?.perfil)).toHaveLength(7);
    expect(bs.filter((b) => b.tipo === 'proyecto').map((b) => b.id)).toEqual(['P1', 'P2', 'P3', 'P4', 'P0B', 'P5', 'P8']);
    expect(bs.filter((b) => b.tipo === 'ventana' && b.mate?.principal.length)).toHaveLength(2);
    // Las certificaciones van agrupadas en cert windows (CW1…CW4 y CW8; CW5–CW7 y CW9+ están en el backlog del año 2), cada una con sus certs (las C1…C13 de la v7 quedan archivadas).
    const cw = bs.filter((b) => b.tipo === 'cert');
    expect(cw.map((b) => b.id)).toEqual(['CW1', 'CW2', 'CW3', 'CW4', 'CW8']);
    expect(cw.every((b) => b.certs?.length)).toBe(true);
    expect(bs.find((b) => b.id === 'CW1')!.certs!.map((c) => c.id)).toEqual(['claude-architect', 'gh-foundations']);
    expect(bs.find((b) => b.id === 'CW2')!.certs!.map((c) => c.id)).toEqual(['ai-103']);
    expect(bs.find((b) => b.id === 'CW8')!.certs!.map((c) => c.id)).toEqual(['aws-genai-pro', 'claude-dev']);
    // Renovación: la validez habitual del proveedor, "a verificar".
    expect(bs.find((b) => b.id === 'CW1')!.certs![1].renovacion).toMatchObject({ anos: 3, nota: 'usual validity (to verify)' });
  });

  it('el validador marca un proyecto sin ficha, una ventana que habilita algo que va antes y un perfil de hito roto', () => {
    const d = copia();
    delete d.bloques.find((b) => b.id === 'P4')!.ficha;
    d.bloques.find((b) => b.id === 'W2')!.mate!.habilita = ['P1'];
    d.perfilesHito.push({ despues: 'X9', perfil: 'x', nota: '' });
    const e = validar(d).join('\n');
    expect(e).toMatch(/P4: proyecto sin ficha/);
    expect(e).toMatch(/W2: habilita P1, que va antes/);
    expect(e).toMatch(/el bloque X9 no existe/);
  });

  it('las fases M0 a M10 que dan refuerzo existen en el roadmap de estudio', () => {
    const fases = new Set(studyRaw.roadmaps[0].fases.map((f) => f.id));
    const usadas = [...PLAN_EXT.bloques.map((b) => b.mate?.fase), ...Object.values(PLAN_EXT.matematica.diarios).map((m) => m.fase)].filter(Boolean);
    for (const f of usadas) expect(fases.has(f!)).toBe(true);
  });
});

describe('matemática: un solo roadmap (absorbe la ola 15)', () => {
  it('v13: solo las ventanas W1 y W2 (los tramos diarios m1–m4 están archivados; W3, W4 y las de quant y aeroespacial están en el año 2), en orden y sin solaparse', () => {
    const r = rutaMate(T0);
    expect(r.map((x) => x.id)).toEqual(['W1', 'W2']);
    expect(r.every((x) => x.tipo === 'ventana')).toBe(true);
    for (let i = 1; i < r.length; i++) expect(r[i].inicio > r[i - 1].fin).toBe(true);
    expect(r[0]).toMatchObject({ inicio: '2027-02-25', fin: '2027-04-11', horas: 206, habilita: ['P3'], perfil: 'Algebraico', principal: ['Conamat "Matemáticas simplificadas"'] });
    expect(r.find((x) => x.id === 'W2')).toMatchObject({ inicio: '2027-09-24', fin: '2027-11-08', horas: 205, habilita: ['P8'], perfil: 'Calculista' });
  });

  it('los libros del calendario vivo son los de la v13', () => {
    expect(PLAN.matematica.tramos.find((m) => m.id === 'W1')!.libros).toEqual(['Conamat "Matemáticas simplificadas"']);
    expect(PLAN.matematica.tramos.find((m) => m.id === 'W2')!.libros).toEqual(['Conamat "Matemáticas simplificadas"', 'Mathematics for Machine Learning (Deisenroth)']);
  });

  it('las puertas salen del plan: W1 → P3 y W2 → P8', () => {
    expect(PLAN.programacion.puertas).toEqual({ W1: 'P3', W2: 'P8' });
  });

  it('semáforo 85 / 65', () => {
    expect([semaforoPuerta(0.85), semaforoPuerta(0.84), semaforoPuerta(0.65), semaforoPuerta(0.64)]).toEqual(['verde', 'amarillo', 'amarillo', 'rojo']);
  });

  it('el refuerzo se abre según el tipo de error: concepto → intuición, técnica → banco, profundidad → libro duro', () => {
    const w2 = rutaMate(T0).find((x) => x.id === 'W2')!;
    expect(refuerzoPara(w2, 'concepto').map((r) => r.titulo)).toEqual(['3Blue1Brown', 'MIT 18.01SC']);
    expect(refuerzoPara(w2, 'tecnica').map((r) => r.titulo)).toEqual(['Stewart · Calculus']);
    expect(refuerzoPara(w2, 'profundidad').map((r) => r.titulo)).toEqual(['Strang cap. 1 a 3', 'Parr y Howard · Matrix Calculus']);
    expect(refuerzoPara(w2, 'descuido')).toEqual([]);
  });

  it('hoy sos / vas a ser en matemática; una ventana sin la puerta aprobada no cuenta', () => {
    const r = rutaMate(T0);
    expect(perfilMate(r, '2026-11-20', emptyPlan())).toMatchObject({ sos: null, vasASer: 'Algebraico' });
    // W1 (25 feb a 11 abr) pasó sin aprobar la puerta: no sos Algebraico todavía.
    expect(perfilMate(r, '2027-03-16', emptyPlan())).toMatchObject({ sos: null, vasASer: 'Algebraico' });
    expect(perfilMate(r, '2027-04-20', emptyPlan())).toMatchObject({ sos: null, vasASer: 'Calculista' });
    const p = { ...emptyPlan(), proyectos: { W1: { ...proyectoVacio(), examen: { fecha: '2027-04-08', puntaje: 88 } } } };
    expect(perfilMate(r, '2027-04-20', p).sos).toBe('Algebraico');
    expect(estadoEn(r[0], '2026-11-16')).toBe('proximo');
    expect(estadoEn(r[0], '2027-02-20')).toBe('proximo');
    expect(estadoEn(r[0], '2027-03-01')).toBe('actual');
    expect(estadoEn(r[0], '2027-04-12')).toBe('hecho');
  });
});

describe('v13 · sin versiones de examen en el año 1: Security+ (Cert V6) quedó en el backlog del año 2', () => {
  it('ninguna cert window del calendario tiene versiones del roadmap: no hay aviso de versión ni de verificación', () => {
    const cws = calendarioCompleto(T0).filter((b) => b.tipo === 'cert');
    expect(cws.map((b) => b.id)).toEqual(['CW1', 'CW2', 'CW3', 'CW4', 'CW8']);
    expect(cws.some((b) => b.certs?.some((c) => c.id === 'secplus'))).toBe(false);
    const cw8 = cws.find((b) => b.id === 'CW8')!;
    expect(cw8).toMatchObject({ inicio: '2027-09-05', fin: '2027-09-23' });
    expect(cw8.cert).toBeUndefined();
    expect(alertaVersion(cw8, emptyPlan(), '2026-11-18')).toBeNull();
    expect(alertaVerificar(cw8, emptyPlan(), '2026-11-21')).toBeNull();
    for (const f of ['2026-11-18', '2026-11-21', '2027-05-25', '2027-08-25']) expect(alertas(f, emptyPlan(), T0).some((x) => /^(ver|verif|dec)-/.test(x.id))).toBe(false);
  });
});

describe('etapas, hoy sos y alertas', () => {
  it('una sola etapa (el año 1) con sus 57 semanas de calendario (cada bloque cuenta al menos una) y la actual marcada', () => {
    const e = lineaEtapas('2027-03-01', T0);
    expect(e.map((x) => x.semanas)).toEqual([57]);
    expect(e.map((x) => x.estado)).toEqual(['actual']);
    // Las fechas del año 1 de la v13 (el fin es el absorbedor de consolidación, el 29 nov 2027; PetrIA arranca el 21 nov 2026).
    expect(e.map((x) => [x.inicio, x.fin])).toEqual([['2026-11-21', '2027-11-29']]);
    expect(e[0].bloques).toHaveLength(20);
    expect(e[0]).toMatchObject({ n: 1, nombre: 'Year 1', perfil: 'Senior ML + DevSecOps + Cloud' });
    expect(lineaEtapas('2026-11-20', T0).map((x) => x.estado)).toEqual(['proximo']);
  });

  it('hoy sos: el último proyecto cerrado; vas a ser: el que sigue', () => {
    const p = emptyPlan();
    // El primer bloque es PetrIA (21 nov a 22 dic): antes y durante, vas a ser lo de PetrIA.
    expect(hoySos('2026-11-17', p, T0)).toMatchObject({ sos: null, vasASer: { perfil: 'Full-stack AI Engineer (energía)', con: 'P1 · PetrIA', fin: '2026-12-22' } });
    expect(hoySos('2026-11-21', p, T0)).toMatchObject({ sos: null, vasASer: { perfil: 'Full-stack AI Engineer (energía)', con: 'P1 · PetrIA', fin: '2026-12-22' } });
    // PetrIA ya pasó por fechas pero no se cerró: todavía no sos nada y el que sigue es VitalIA.
    expect(hoySos('2026-12-30', p, T0)).toMatchObject({ sos: null, vasASer: { perfil: 'AI Engineer en salud (.NET, Azure, seguridad)', con: 'P2 · VitalIA' } });
    p.proyectos.P1 = { ...proyectoVacio(), examen: { fecha: '2026-12-20', puntaje: 90 }, tecnica: { diseno: true, ejercicios: 6, defensa: '2026-12-21' }, evidencia: { medido: true, validador: true, informe: true } };
    expect(hoySos('2026-12-30', p, T0)).toMatchObject({ sos: { perfil: 'Full-stack AI Engineer (energía)' }, vasASer: { perfil: 'AI Engineer en salud (.NET, Azure, seguridad)' } });
    // Terminado el año 1 (consolidación del 23 al 29 nov 2027), el hito de la etapa 1 pone el perfil del año.
    expect(hoySos('2027-11-30', emptyPlan(), T0)).toMatchObject({ sos: { perfil: 'Senior ML + DevSecOps + Cloud' }, vasASer: null });
  });

  it('alertas: una cert window que se acerca y una ventana que cierra', () => {
    const a = alertas('2026-11-16', emptyPlan(), T0);
    expect(a.find((x) => x.id === 'cert-CW1')).toMatchObject({ titulo: 'Cert window 1 empieza el 23 dic 2026' });
    expect(a.find((x) => x.id === 'cert-CW1')!.texto).toMatch(/reconfirmá precio y versión al reservar/);
    expect(alertas('2027-04-05', emptyPlan(), T0).find((x) => x.id === 'vent-W1')).toMatchObject({ titulo: 'W1 cierra el 11 abr 2027' });
    const aprobada = { ...emptyPlan(), proyectos: { W1: { ...proyectoVacio(), examen: { fecha: '2027-04-02', puntaje: 90 } } } };
    expect(alertas('2027-04-05', aprobada, T0).some((x) => x.id === 'vent-W1')).toBe(false);
  });

  it('apagar la pausa no mueve el fin del año 1', () => {
    try {
      aplicarCalendario([], false);
      // v13: las fechas son explícitas y no hay pausas de fin de año: el año 1 termina igual el 29 nov 2027.
      expect(lineaEtapas('2027-03-01', T0)[0].fin).toBe('2027-11-29');
    } finally {
      aplicarCalendario([]);
    }
  });
});
