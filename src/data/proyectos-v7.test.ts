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
    // v14: PetrIA tiene 138,5 h por hacer desde el 12 dic (sus lotes suman 193,5 h: las ~55 h de antes ya están hechas y el validador lo sabe). PetrIA v0 (archivada) no lleva ficha.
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
    // §4 del doc de v14: "1.1: 12–18 dic · 2.0: 19–26 dic · 3.0: 27 dic–5 ene" (la 1.0 ya pasó, 21–25 nov: se queda con sus fechas).
    const vs = fichaV7('P1')!.versiones;
    expect(vs.map((v) => [v.id, v.nombre, v.fin, v.horas, !!v.derivadas])).toEqual([
      ['1.0', 'MVP', '2026-11-25', 47, false],
      ['1.1', 'Producto', '2026-12-18', 48.5, false],
      ['2.0', 'Plataforma', '2026-12-26', 40, false],
      ['3.0', 'Producción', '2027-01-05', 58, false],
    ]);
    expect([vs[0].inicio, vs[1].inicio, vs[2].inicio, vs[3].inicio]).toEqual(['2026-11-21', '2026-12-12', '2026-12-19', '2026-12-27']);
    // Los lotes suman 193,5 h y el bloque tiene las 138,5 que faltan (la diferencia son las ~55 h ya hechas).
    expect(vs.reduce((t, v) => t + v.horas!, 0)).toBe(193.5);
    expect(bloque('P1').horas).toBe(138.5);
    // Cada versión empieza después de que termina la anterior y no antes de su propio fin.
    vs.forEach((v, i) => { expect(v.inicio! <= v.fin!, v.id).toBe(true); if (i) expect(v.inicio! > vs[i - 1].fin!, v.id).toBe(true); });
    // La 1.1 de PetrIA trae su alcance en sublista.
    expect(fichaV7('P1')!.versiones[1].alcance[0]).toBe('Herramientas: valor del pozo, declinación, lector de partes');
    const p2 = fichaV7('P2')!.versiones;
    expect(p2.every((v) => v.derivadas)).toBe(true);
    // Las fechas de las versiones salen del §4: VitalIA, AgrIA, Antena, PetrIA Guard y AdversarIA.
    const fechas = (id: string) => fichaV7(id)!.versiones.map((v) => `${v.id} ${v.inicio}→${v.fin}`);
    expect(fechas('P2')).toEqual(['1.0 2027-01-28→2027-01-31', '1.1 2027-02-01→2027-02-05', '2.0 2027-02-06→2027-02-09', '3.0 2027-02-10→2027-02-13']);
    expect(fechas('P3')).toEqual(['1.0 2027-05-25→2027-05-29', '1.1 2027-05-30→2027-06-04', '2.0 2027-06-05→2027-06-08', '3.0 2027-06-09→2027-06-13']);
    expect(fechas('P4')).toEqual(['1.0 2027-07-15→2027-07-22', '1.1 2027-07-23→2027-07-28', '2.0 2027-07-29→2027-08-02', '3.0 2027-08-03→2027-08-10']);
    expect(fechas('P5')).toEqual(['1.0 2027-08-27→2027-09-02', '1.1 2027-09-03→2027-09-06', '2.0 2027-09-07→2027-09-12', '3.0 2027-09-13→2027-09-17']);
    expect(fechas('P8')).toEqual(['1.0 2027-11-22→2027-11-25', '1.1 2027-11-26→2027-11-28', '2.0 2027-11-29→2027-12-03', '3.0 2027-12-04→2027-12-05']);
    // AgrIA Sat pasó al año 2: su ficha y sus versiones siguen, pero sin fechas. Upstream (A6) no tiene 1.1.
    expect(fichaV7('P7')!.versiones.map((v) => [v.id, v.inicio, v.fin])).toEqual(fichaV7('P7')!.versiones.map((v) => [v.id, undefined, undefined]));
    expect(fichaV7('A6')!.versiones.map((v) => v.id)).toEqual(['1.0', '2.0', '3.0']);
    // Constelación: la v1 (en curso, la arman los agentes) en P0; la 2.0 y la 2.1 en P0B.
    expect(fichaV7('P0')!.versiones).toMatchObject([{ id: '1.0', nombre: 'Base', enCurso: true }]);
    expect(fichaV7('P0B')!.versiones.map((v) => [v.id, v.nombre, v.inicio, v.fin])).toEqual([['2.0', 'Con IA', '2027-08-18', '2027-08-22'], ['2.1', 'Completa', '2027-08-23', '2027-08-26']]);
    // VitalIA: sus versiones suman las 102 h del bloque.
    expect(p2.reduce((s, v) => s + v.horas!, 0)).toBe(102);
  });

  it('el validador marca versiones solapadas, fuera del bloque y horas que no suman', () => {
    const d = structuredClone(PROY_V7) as ProyectosV7;
    d.proyectos.P1.versiones[1].inicio = '2026-11-24';
    d.proyectos.P2.versiones[3].fin = '2027-03-01';
    // PetrIA tiene horas por hacer (`restante`: el bloque son las 138,5 h que faltan): su suma no se compara. VitalIA y AgrIA sí.
    d.proyectos.P1.versiones[3].horas = 56;
    d.proyectos.P3.versiones[3].horas = 26;
    const e = validarV7(d, PLAN_EXT.bloques).join('\n');
    expect(e).toMatch(/P1 1.1: se solapa con la versión anterior/);
    expect(e).toMatch(/P2 3.0: cae fuera de las fechas del bloque/);
    expect(e).toMatch(/P3: las versiones suman 113 h y el bloque tiene 115/);
    expect(e).not.toMatch(/P1: las versiones suman/);
    // La 1.0 de PetrIA (21–25 nov) se hizo antes de que arrancara el bloque: no cuenta como "fuera de las fechas".
    expect(e).not.toMatch(/P1 1.0: cae fuera/);
    delete (d.proyectos as Record<string, unknown>).P3;
    expect(validarV7(d, PLAN_EXT.bloques)).toContain('P3: sin ficha v7');
  });

  it('versiones fechadas: Trazo reparte las horas sobre el calendario vivo; con la capacidad de cada día caen a ±1 día de las fechas del doc de v14', () => {
    // v14: PetrIA tiene 138,5 h por hacer desde el 12 dic (las ~55 h de antes ya están hechas: la 1.0, de 47 h, es del 21–25 nov). El doc fija 1.1 12–18 dic ·
    // 2.0 19–26 dic · 3.0 27 dic–5 ene; con la capacidad por día (5,5 y 7,5 h, el bloque de fondo ya está adentro) Trazo las reparte a ±1 día.
    const vs = versionesFechadas('P1', bloque('P1'), capacidadDelDia, emptyPlan(), '2026-12-12');
    // La 1.0 se hizo antes de que arrancara el bloque: no se vuelve a repartir sobre las horas que faltan.
    expect(vs[0]).toMatchObject({ id: '1.0', inicio: '2026-11-21', fin: '2026-11-25' });
    expect(vs[0].inicioTrazo).toBeUndefined();
    expect(vs.slice(1).map((v) => [v.id, v.inicioTrazo, v.finTrazo, v.delta, v.estado])).toEqual([
      ['1.1', '2026-12-12', '2026-12-19', 1, 'en-curso'],
      ['2.0', '2026-12-20', '2026-12-26', 0, 'proxima'],
      ['3.0', '2026-12-27', '2027-01-05', 0, 'proxima'],
    ]);
    // La última termina con el bloque (5 ene): la capacidad de esos días son 142,5 h para 138,5 h (el redondeo por día entero).
    expect(vs[3].finTrazo! <= bloque('P1').fin).toBe(true);
    expect(daysBetween(vs[3].finTrazo!, bloque('P1').fin)).toBe(0);
  });

  it('versiones fechadas: publicada manda sobre la fecha, pasada la fecha sin publicar es atrasada, y la v1 de Constelación queda en curso', () => {
    // Publicada manda sobre la fecha; pasada la fecha sin publicar, atrasada (el 2 ene la 3.0 está en curso: 27 dic–5 ene).
    const plan = { ...emptyPlan(), versiones: { P1: { '1.0': { publicada: '2026-11-25', notas: true, video: true } } } };
    const tarde = versionesFechadas('P1', bloque('P1'), capacidadDelDia, plan, '2027-01-02');
    expect(tarde.map((v) => v.estado)).toEqual(['publicada', 'atrasada', 'atrasada', 'en-curso']);
    expect(entregablesHechos(tarde[0].registro)).toBe(2);
    // La v1 de Constelación no tiene fechas: queda en curso.
    expect(versionesFechadas('P0', bloque('P0'), capacidadDelDia, emptyPlan(), '2026-12-12')[0]).toMatchObject({ id: '1.0', estado: 'en-curso' });
  });

  it('el estándar de alto valor son los 12 puntos de la v7, con el detalle de operación y frontend', () => {
    expect(PLAN.programacion.estandar.map((c) => c.id)).toEqual(['produccion', 'datos', 'metricas', 'diseno', 'seguridad', 'llm', 'escala', 'operacion', 'frontend', 'spots', 'entrevista', 'opensource']);
    expect(PLAN.programacion.estandar.find((c) => c.id === 'operacion')!.detalle).toHaveLength(9);
    expect(PLAN.programacion.estandar.find((c) => c.id === 'frontend')!.detalle).toContain('WCAG AA con axe en el CI');
    expect(PROY_V7.estandar.map((e) => e.texto)).toEqual(PLAN.programacion.estandar.map((c) => c.texto));
  });
});
