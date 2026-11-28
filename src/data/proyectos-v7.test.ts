import { describe, expect, it } from 'vitest';
import { PLAN, calendarioVivo, capacidadDelDia } from './plan';
import { PLAN_EXT } from './plan-extendido';
import { emptyPlan } from './plan-state';
import { daysBetween } from './time';
import { PROY_V7, entregablesHechos, fichaV7, validarV7, versionesFechadas, type ProyectosV7 } from './proyectos-v7';

const cal = calendarioVivo();
const bloque = (id: string) => cal.find((b) => b.id === id)!;

describe('ola 30 · los proyectos del roadmap v7 por dentro', () => {
  it('cada proyecto del plan tiene su ficha v7 con puesto y versiones; el JSON valida (salvo la diferencia de PetrIA, avisada)', () => {
    // v13: PetrIA son 193,5 h (138,5 h que faltan más ~55 h ya hechas), lo mismo que suman sus lotes. PetrIA v0 (archivada) no lleva ficha.
    // Los 8 proyectos del año 1; las fichas del año 2 (AgrIA Sat, Antena Ops, etapas 2 a 4…) siguen guardadas, sin fechas.
    const ids = PLAN_EXT.bloques.filter((b) => b.tipo === 'proyecto' && !b.archivado).map((b) => b.id);
    expect(ids).toEqual(['P0', 'P1', 'P2', 'P3', 'P4', 'P0B', 'P5', 'P8']);
    for (const id of ids) expect(fichaV7(id)?.puesto, id).toBeTruthy();
    expect(Object.keys(PROY_V7.certs)).toHaveLength(13);
    expect(PROY_V7.ventanas.W1.contenido).toBe('probabilidad, estadística, regresión, álgebra lineal base, trigonometría');
    // El JSON valida sin avisos (las versiones de cada proyecto suman las horas de su bloque: VitalIA, 102 h).
    expect(validarV7(PROY_V7, PLAN_EXT.bloques)).toEqual([]);
  });

  it('PetrIA: la ficha trae herramientas con ★ y extras, capa física, ahorro a medir, stack por ambiente y spots', () => {
    const f = fichaV7('P1')!;
    expect(f.puesto).toBe('Full-stack AI Engineer (energy)');
    expect(f.herramientas!.filter((h) => h.estrella).map((h) => h.nombre.split(':')[0])).toEqual(['Sweet spots', 'Valor del pozo', 'Declinación con Arps en P10/P50/P90', 'Lector de partes']);
    expect(f.herramientas!.filter((h) => h.extra).map((h) => h.nombre)).toEqual(['alertas', 'más cuencas', 'cumplimiento', 'yacimiento 3D']);
    expect(f.medir).toEqual({ tipo: 'ahorro', items: ['minutos por parte', 'errores de tipeo', 'horas de Excel por pozo'] });
    expect(f.stack!.ambientes.map((a) => a.ambiente)).toEqual(['Frontend', 'Backend', 'IA por API', 'ML propio', 'DB', 'Infra', 'Cloud']);
    expect(f.spots).toHaveLength(3);
    expect(f.ruido).toMatch(/Cuánto vale cada pozo de Vaca Muerta/);
    // VitalIA: las notificaciones van sin datos clínicos; Constelación mide impacto, no ahorro.
    expect(fichaV7('P2')!.notificaciones!.nota).toBe('sin datos clínicos');
    expect(fichaV7('P0')!.medir!.tipo).toBe('impacto');
  });

  it('versiones: PetrIA con las horas de sus lotes (47 + 48,5 + 40 + 58 = 193,5); el resto repartidas por días y marcadas', () => {
    // §7 del doc: "1.1 →5 Dec · 2.0 6–13 Dec · 3.0 14–22 Dec" (la 1.0 ya pasó, 21–25 nov).
    const vs = fichaV7('P1')!.versiones;
    expect(vs.map((v) => [v.id, v.nombre, v.fin, v.horas, !!v.derivadas])).toEqual([
      ['1.0', 'MVP', '2026-11-25', 47, false],
      ['1.1', 'Producto', '2026-12-05', 48.5, false],
      ['2.0', 'Plataforma', '2026-12-13', 40, false],
      ['3.0', 'Producción', '2026-12-22', 58, false],
    ]);
    expect([vs[0].inicio, vs[2].inicio, vs[3].inicio]).toEqual(['2026-11-21', '2026-12-06', '2026-12-14']);
    // Cada versión empieza después de que termina la anterior y no antes de su propio fin.
    vs.forEach((v, i) => { expect(v.inicio! <= v.fin!, v.id).toBe(true); if (i) expect(v.inicio! > vs[i - 1].fin!, v.id).toBe(true); });
    // La 1.1 de PetrIA trae su alcance en sublista.
    expect(fichaV7('P1')!.versiones[1].alcance[0]).toBe('Herramientas: valor del pozo, declinación, lector de partes');
    const p2 = fichaV7('P2')!.versiones;
    expect(p2.every((v) => v.derivadas)).toBe(true);
    // Las fechas de las versiones salen del §7: VitalIA, AgrIA, Antena, PetrIA Guard y AdversarIA.
    const fechas = (id: string) => fichaV7(id)!.versiones.map((v) => `${v.id} ${v.inicio}→${v.fin}`);
    expect(fechas('P2')).toEqual(['1.0 2027-01-16→2027-01-19', '1.1 2027-01-20→2027-01-24', '2.0 2027-01-25→2027-01-28', '3.0 2027-01-29→2027-02-01']);
    expect(fechas('P3')).toEqual(['1.0 2027-05-13→2027-05-17', '1.1 2027-05-18→2027-05-23', '2.0 2027-05-24→2027-05-27', '3.0 2027-05-28→2027-05-31']);
    expect(fechas('P4')).toEqual(['1.0 2027-07-02→2027-07-09', '1.1 2027-07-10→2027-07-15', '2.0 2027-07-16→2027-07-20', '3.0 2027-07-21→2027-07-28']);
    expect(fechas('P5')).toEqual(['1.0 2027-08-14→2027-08-20', '1.1 2027-08-21→2027-08-24', '2.0 2027-08-25→2027-08-30', '3.0 2027-08-31→2027-09-04']);
    expect(fechas('P8')).toEqual(['1.0 2027-11-09→2027-11-12', '1.1 2027-11-13→2027-11-15', '2.0 2027-11-16→2027-11-20', '3.0 2027-11-21→2027-11-22']);
    // AgrIA Sat pasó al año 2: su ficha y sus versiones siguen, pero sin fechas. Upstream (A6) no tiene 1.1.
    expect(fichaV7('P7')!.versiones.map((v) => [v.id, v.inicio, v.fin])).toEqual(fichaV7('P7')!.versiones.map((v) => [v.id, undefined, undefined]));
    expect(fichaV7('A6')!.versiones.map((v) => v.id)).toEqual(['1.0', '2.0', '3.0']);
    // Constelación: la v1 (en curso, la arman los agentes) en P0; la 2.0 y la 2.1 en P0B.
    expect(fichaV7('P0')!.versiones).toMatchObject([{ id: '1.0', nombre: 'Base', enCurso: true }]);
    expect(fichaV7('P0B')!.versiones.map((v) => [v.id, v.nombre, v.inicio, v.fin])).toEqual([['2.0', 'Con IA', '2027-08-05', '2027-08-08'], ['2.1', 'Completa', '2027-08-09', '2027-08-13']]);
    // VitalIA: sus versiones suman las 102 h del bloque.
    expect(p2.reduce((s, v) => s + v.horas!, 0)).toBe(102);
  });

  it('el validador marca versiones solapadas, fuera del bloque y horas que no suman', () => {
    const d = structuredClone(PROY_V7) as ProyectosV7;
    d.proyectos.P1.versiones[1].inicio = '2026-11-24';
    d.proyectos.P2.versiones[3].fin = '2027-03-01';
    d.proyectos.P1.versiones[3].horas = 56;
    const e = validarV7(d, PLAN_EXT.bloques).join('\n');
    expect(e).toMatch(/P1 1.1: se solapa con la versión anterior/);
    expect(e).toMatch(/P2 3.0: cae fuera de las fechas del bloque/);
    expect(e).toMatch(/P1: las versiones suman 191.5 h y el bloque tiene 193.5/);
    delete (d.proyectos as Record<string, unknown>).P3;
    expect(validarV7(d, PLAN_EXT.bloques)).toContain('P3: sin ficha v7');
  });

  it('versiones fechadas: Trazo reparte las horas sobre el calendario vivo; con la capacidad de cada día caen a ±1 día de las fechas de v13', () => {
    // v13: la 1.0 son 47 h y las 21–25 nov rinden 41,5 h (sin fondo todavía: 9,5 h el fin de semana y 7,5 de lunes a miércoles), así que cierra el 26 (+1 día);
    // las ~55 h ya hechas de PetrIA son aproximadas. 1.1 27 nov–5 dic · 2.0 6–12 dic · 3.0 13–21 dic. Depende de la capacidad por día (5,5 y 7,5 h, +2 h sin fondo).
    const vs = versionesFechadas('P1', bloque('P1'), capacidadDelDia, emptyPlan(), '2026-11-21');
    expect(vs.map((v) => [v.id, v.inicioTrazo, v.finTrazo, v.delta, v.estado])).toEqual([
      ['1.0', '2026-11-21', '2026-11-26', 1, 'en-curso'],
      ['1.1', '2026-11-27', '2026-12-05', 0, 'proxima'],
      ['2.0', '2026-12-06', '2026-12-12', -1, 'proxima'],
      ['3.0', '2026-12-13', '2026-12-21', -1, 'proxima'],
    ]);
    // La última termina con el bloque (22 dic), con un día de margen: las 55 h ya hechas (~) son 5 h menos que la capacidad de esos días.
    expect(vs[3].finTrazo! <= bloque('P1').fin).toBe(true);
    expect(daysBetween(vs[3].finTrazo!, bloque('P1').fin)).toBe(1);
    // Publicada manda sobre la fecha; pasada la fecha sin publicar, atrasada.
    const plan = { ...emptyPlan(), versiones: { P1: { '1.0': { publicada: '2026-11-29', notas: true, video: true } } } };
    const tarde = versionesFechadas('P1', bloque('P1'), capacidadDelDia, plan, '2026-12-15');
    expect(tarde.map((v) => v.estado)).toEqual(['publicada', 'atrasada', 'atrasada', 'en-curso']);
    expect(entregablesHechos(tarde[0].registro)).toBe(2);
    // La v1 de Constelación no tiene fechas: queda en curso.
    expect(versionesFechadas('P0', bloque('P0'), capacidadDelDia, emptyPlan(), '2026-11-21')[0]).toMatchObject({ id: '1.0', estado: 'en-curso' });
  });

  it('el estándar de alto valor son los 12 puntos de la v7, con el detalle de operación y frontend', () => {
    expect(PLAN.programacion.estandar.map((c) => c.id)).toEqual(['produccion', 'datos', 'metricas', 'diseno', 'seguridad', 'llm', 'escala', 'operacion', 'frontend', 'spots', 'entrevista', 'opensource']);
    expect(PLAN.programacion.estandar.find((c) => c.id === 'operacion')!.detalle).toHaveLength(9);
    expect(PLAN.programacion.estandar.find((c) => c.id === 'frontend')!.detalle).toContain('WCAG AA con axe en el CI');
    expect(PROY_V7.estandar.map((e) => e.texto)).toEqual(PLAN.programacion.estandar.map((c) => c.texto));
  });
});
