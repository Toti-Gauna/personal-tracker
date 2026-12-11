/**
 * Plan v14 (antes v13 y v12.4) · lo que fija docs/prompts/plan-v14.md. El §4 (el calendario completo de la principal: 20 ítems) y el §6 (los
 * 8 slots comerciales) se leen del doc y se comparan con los datos; la capacidad por día (las dos plantillas, con el bloque de fondo de 2 h
 * adentro) tiene que reproducir el fin de cada bloque a partir de sus horas; y las reglas de capacidad (absorbedor, días libres, los slots con
 * build y venta, el Imán y "la necesita") tienen su test.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { capacidadSemana, horasDelDia, plantillaDe } from './capacidad';
import { faseComercial, fondoEn, fondoParaRutina, esDiaLibre, horasDeFondo, horasExtras, horasPorPista, pistasActivas } from './pistas-dia';
import { puedePublicar, imanCompleto } from './iman';
import { HERRAMIENTAS, fechasVersion, puedePublicarHerramienta } from './herramientas';
import { sugerirCorrimiento } from './periodos';
import { secuenciaPlan } from './periodos-plan';
import { PLAN_EXT } from './plan-extendido';
import { calendarioCompleto } from './plan-vistas';
import { ajustarDia, planRoutine, type PlannedRoutineBlock } from './routines';
import { addDays } from './time';
import { DIAS_LIBRES, EXTRAS_FOCO, PAUSAS_FONDO, V122 } from './v12-2';

const DOC = readFileSync(join(__dirname, '../../docs/prompts/plan-v14.md'), 'utf8');
const SECCION4 = DOC.slice(DOC.indexOf('## 4. PRINCIPAL TRACK'), DOC.indexOf('## 5. SECONDARY APPS'));
const SECCION6 = DOC.slice(DOC.indexOf('## 6. COMMERCIAL'), DOC.indexOf('## 7. TOOLS'));
const MES: Record<string, number> = { ene: 1, feb: 2, mar: 3, abr: 4, may: 5, jun: 6, jul: 7, ago: 8, sep: 9, oct: 10, nov: 11, dic: 12 };
const iso = (y: number, m: number, d: number) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

/**
 * "12 dic–5 ene", "6–15 ene" (sin año: el de `anio`, el año en que terminó el ítem anterior) o "6–12 dic 2027" (con año): el inicio cae en `anio`
 * y el fin en el mismo año, o en el siguiente si el mes del fin es anterior al del inicio. Con el año escrito, es el del fin.
 */
function rango(t: string, anio: number): { inicio: string; fin: string } | null {
  const m = /^(\d{1,2})(?: ([a-z]{3}))?(?: (\d{4}))?\s*[–-]\s*(\d{1,2}) ([a-z]{3})(?: (\d{4}))?/.exec(t);
  if (!m) return null;
  const mf = MES[m[5]];
  const mi = m[2] ? MES[m[2]] : mf;
  const yf = m[6] ? Number(m[6]) : (m[3] ? Number(m[3]) : anio) + (mf < mi ? 1 : 0);
  const yi = m[3] ? Number(m[3]) : mi > mf ? yf - 1 : yf;
  return { inicio: iso(yi, mi, Number(m[1])), fin: iso(yf, mf, Number(m[4])) };
}

/** Un tramo de un slot ("6–12 ene", "14–20 feb", "from 25 sep": sin mes, el del fin del slot) puesto dentro de las fechas del slot. */
function rangoEnSlot(t: string, slot: { inicio: string; fin: string }): { inicio: string; fin: string } | null {
  const ubicar = (mes: number, dia: number) => [slot.inicio, slot.fin].map((f) => iso(Number(f.slice(0, 4)), mes, dia)).find((f) => f >= slot.inicio && f <= slot.fin)!;
  const desde = /^from (\d{1,2}) ([a-z]{3})$/.exec(t.trim()); // "sell from 25 sep": hasta el fin del slot
  if (desde) return { inicio: ubicar(MES[desde[2]], Number(desde[1])), fin: slot.fin };
  const m = /^(\d{1,2})(?: ([a-z]{3}))?\s*[–-]\s*(\d{1,2})(?: ([a-z]{3}))?$/.exec(t.trim());
  if (!m) return null;
  const mf = m[4] ? MES[m[4]] : Number(slot.fin.slice(5, 7));
  const mi = m[2] ? MES[m[2]] : mf;
  return { inicio: ubicar(mi, Number(m[1])), fin: ubicar(mf, Number(m[3])) };
}

/** El doc no marca el tipo de cada ítem: sale del nombre (Cert, Inglés, Matemática, Marca y búsqueda, Consolidación; el resto es un proyecto). */
const tipoDe = (nombre: string) => (/^Cert\b/.test(nombre) ? 'cert' : /^Ingl[eé]s\b/.test(nombre) ? 'ingles' : /^Matem[aá]tica\b/.test(nombre) ? 'ventana' : /^Marca\b/.test(nombre) ? 'busqueda' : /^Consolidaci[oó]n\b/.test(nombre) ? 'colchon' : 'proyecto');
interface Entrada { tipo: string; nombre: string; inicio: string; fin: string; horas: number | null }
/** Los 20 ítems del §4: "1 PetrIA · 138,5 h · 12 dic–5 ene (1.1: …)". El año de un ítem sin año es el del anterior; empieza en 2026. */
const ENTRADAS: Entrada[] = (() => {
  const out: Entrada[] = [];
  let anio = 2026;
  for (const l of SECCION4.split('\n')) {
    const m = /^(\d+) (.+)$/.exec(l);
    if (!m) continue;
    const partes = m[2].split(' · ');
    const iR = partes.findIndex((p) => rango(p, anio));
    if (iR < 0) continue;
    const r = rango(partes[iR], anio)!;
    anio = Number(r.fin.slice(0, 4));
    const h = partes.map((p) => /^([\d,]+) h$/.exec(p.trim())).find(Boolean);
    out.push({ tipo: tipoDe(partes[0].trim()), nombre: partes[0].trim(), ...r, horas: h ? Number(h[1].replace(',', '.')) : null });
  }
  return out;
})();

/** Los bloques de la principal de los datos, en orden: los 20 ítems del año 1 (sin Constelación v1 ni PetrIA v0 archivada; lo demás está en el backlog del año 2, sin fechas). */
const FOREGROUND = PLAN_EXT.bloques.filter((b) => b.id !== 'P0' && b.id !== 'P1V0');
const CFG = { t0: PLAN_EXT.t0, inicioTrabajo: '2126-10-23' };

describe('v14 · el calendario de la principal sale del §4 del doc', () => {
  it('el doc lista 20 ítems y los datos tienen los mismos, en el mismo orden, con las mismas fechas, horas y tipo', () => {
    expect(ENTRADAS).toHaveLength(20);
    expect(FOREGROUND).toHaveLength(20);
    ENTRADAS.forEach((e, i) => {
      const b = FOREGROUND[i];
      // v14: el doc cuenta desde el 12 dic con las 138,5 h que faltan de PetrIA (lo anterior vale cero): ya no hay horas hechas que sumar.
      expect({ id: b.id, ...b.fechas }, `${e.nombre} (${i + 1})`).toEqual({ id: b.id, inicio: e.inicio, fin: e.fin });
      expect(b.tipo, `${b.id} tipo`).toBe(e.tipo);
      if (e.horas != null) expect(b.horas, `${b.id} horas`).toBe(e.horas);
    });
    // Sin buffer más allá de la consolidación: el plan de un año termina el 12 dic 2027.
    expect(FOREGROUND.at(-1)!.fechas!.fin).toBe('2027-12-12');
    expect(ENTRADAS[0]).toMatchObject({ nombre: 'PetrIA', inicio: '2026-12-12', fin: '2027-01-05', horas: 138.5 });
    expect(FOREGROUND[0].horas).toBe(138.5);
  });

  it('sin huecos ni solapes: cada bloque empieza al día siguiente del anterior; sin descansos como bloques y solo dos días libres fijos', () => {
    for (let i = 1; i < FOREGROUND.length; i++) expect(FOREGROUND[i].fechas!.inicio, FOREGROUND[i].id).toBe(addDays(FOREGROUND[i - 1].fechas!.fin, 1));
    expect(PLAN_EXT.bloques.some((b) => b.tipo === 'descanso')).toBe(false);
    expect(PLAN_EXT.capacidad?.fijas?.map((f) => [f.inicio, f.fin])).toEqual([['2026-12-25', '2026-12-25'], ['2027-01-01', '2027-01-01']]);
  });

  it('una sola etapa de un año y un solo absorbedor: la Consolidación de 7 días (6–12 dic 2027)', () => {
    expect(PLAN_EXT.etapas.map((e) => [e.inicio, e.fin])).toEqual([['2026-12-12', '2027-12-12']]);
    const abs = FOREGROUND.filter((b) => b.tipo === 'colchon' || b.tipo === 'cierre');
    expect(abs.map((b) => [b.id, b.fechas!.inicio, b.fechas!.fin])).toEqual([['COL', '2027-12-06', '2027-12-12']]);
  });
});

describe('v14 · capacidad por día: dos plantillas y el bloque de fondo de 2 h adentro', () => {
  const h = (f: string, extra: Partial<typeof CFG> & { pausadas?: ('secundaria' | 'comercial')[]; sinFondo?: boolean } = {}) => horasDelDia(f, { ...CFG, ...extra });

  it('semana de proyecto 5,5 y 7,5 h; semana de ventana 4,5 h: con una pista o con las dos activas no cambia nada', () => {
    // Lunes 14 dic 2026 (PetrIA, solo JulIA v1.0) y sábado 19 dic.
    expect(plantillaDe('2026-12-14')).toBe('proyecto');
    expect(pistasActivas('2026-12-14')).toEqual(['secundaria']);
    expect(h('2026-12-14')).toBe(5.5);
    expect(h('2026-12-19')).toBe(7.5);
    // Ventana con las dos pistas (martes 12 ene 2027: Cert V1, Hangar v2.0 y el slot #1) y fin de semana de ventana (sábado 9 ene 2027).
    expect(plantillaDe('2027-01-12')).toBe('ventana');
    expect(pistasActivas('2027-01-12')).toEqual(['secundaria', 'comercial']);
    expect(h('2027-01-12')).toBe(4.5);
    expect(h('2027-01-09')).toBe(4.5);
    // Sábado 12 dic (día 1): semana de proyecto, PetrIA 1.1 con 7,5 h netas y JulIA activa.
    expect(h('2026-12-12')).toBe(7.5);
    // El foco bruto (la plantilla más las 2 h del bloque de fondo) sigue disponible.
    expect(h('2026-12-14', { sinFondo: true })).toBe(7.5);
    expect(h('2027-01-12', { sinFondo: true })).toBe(6.5);
  });

  it('sin ninguna pista activa las 2 h del bloque de fondo vuelven a la principal', () => {
    // Martes 24 nov 2026: antes del arranque real (12 dic, con JulIA), nada de fondo.
    expect(pistasActivas('2026-11-24')).toEqual([]);
    expect(horasDeFondo('2026-11-24')).toBe(0);
    expect(h('2026-11-24')).toBe(7.5);
    expect(h('2026-11-24')).toBe(h('2026-11-24', { sinFondo: true }));
    // El sábado 12 dic corre JulIA: el bloque es suyo y la principal queda con 7,5.
    expect(h('2026-12-12')).toBe(7.5);
    expect(h('2026-12-12', { sinFondo: true })).toBe(9.5);
  });

  it('pausar una pista a mano no cambia la capacidad mientras quede otra; pausar las dos le devuelve las 2 h a la principal', () => {
    expect(h('2027-01-12', { pausadas: ['comercial'] })).toBe(4.5);
    expect(h('2027-01-12', { pausadas: ['secundaria'] })).toBe(4.5);
    expect(h('2027-01-12', { pausadas: ['comercial', 'secundaria'] })).toBe(6.5);
    expect(h('2026-12-19', { pausadas: ['secundaria'] })).toBe(9.5);
    // El bloque es compartido: 1 h cada una con las dos activas, las 2 h de la que queda con una sola, nada si ya no corre ninguna.
    expect(horasPorPista('2027-01-12')).toEqual({ secundaria: 1, comercial: 1 });
    expect(horasPorPista('2027-01-12', ['comercial'])).toEqual({ secundaria: 2, comercial: 0 });
    expect(horasDeFondo('2027-01-12', ['comercial'])).toBe(2);
    expect(horasDeFondo('2027-01-12', ['comercial', 'secundaria'])).toBe(0);
  });

  it('Alawys v0.1: 12–18 dic 2026 se arma en el bloque de fondo (con JulIA v1.0); ya no le saca 1 h por día a PetrIA', () => {
    expect(EXTRAS_FOCO).toEqual([]);
    for (let f = '2026-12-12'; f <= '2026-12-18'; f = addDays(f, 1)) { expect(horasExtras(f), f).toBe(0); expect(horasDeFondo(f), f).toBe(2); }
    expect(h('2026-12-12')).toBe(7.5); // sábado (día 1): la plantilla entera
    expect(h('2026-12-13')).toBe(7.5);
    expect(h('2026-12-14')).toBe(5.5); // lunes: sin el −1 h de la v13
    expect(h('2026-12-18')).toBe(5.5);
    expect(h('2026-12-19')).toBe(7.5); // sábado, ya sin Alawys
  });

  it('los días libres fijos (25 dic 2026 y 1 ene 2027) valen 0; no hay semana de pausa de diciembre ni ventana de PNPT', () => {
    expect(DIAS_LIBRES.map((d) => [d.inicio, d.fin])).toEqual([['2026-12-25', '2026-12-25'], ['2027-01-01', '2027-01-01']]);
    for (const d of DIAS_LIBRES) for (let f = d.inicio; f <= d.fin; f = addDays(f, 1)) { expect(esDiaLibre(f), f).toBe(true); expect(h(f), f).toBe(0); }
    expect(PAUSAS_FONDO.map((p) => [p.id, p.inicio, p.fin])).toEqual([['libre-1', '2026-12-25', '2026-12-25'], ['libre-2', '2027-01-01', '2027-01-01']]);
    // Los días de alrededor sí cuentan (PetrIA, semana de proyecto: 5,5 h de lunes a viernes y 7,5 el fin de semana).
    for (const [f, horas] of [['2026-12-24', 5.5], ['2026-12-26', 7.5], ['2027-01-02', 7.5]] as const) { expect(esDiaLibre(f), f).toBe(false); expect(h(f), f).toBe(horas); }
    expect(esDiaLibre('2026-12-21')).toBe(false);
  });

  it('una semana: 42,5 h de la principal en proyecto y 31,5 en ventana; el foco suma las 14 h del bloque de fondo', () => {
    // Semana del 7 dic 2026: sin JulIA hasta el sábado 12 (las 2 h de lunes a viernes vuelven a la principal); sin horas extras (ya no hay).
    expect(capacidadSemana('2026-12-07')).toMatchObject({ foco: 56.5, principal: 52.5, secundaria: 4, comercial: 0, extras: 0 });
    // Proyecto con JulIA: 42,5 h netas y las 14 h del bloque para ella.
    expect(capacidadSemana('2026-12-14')).toMatchObject({ foco: 56.5, principal: 42.5, secundaria: 14, comercial: 0 });
    // Semana del 21 dic (25 dic libre; PetrIA todos los días): 6 días de capacidad.
    expect(capacidadSemana('2026-12-21')).toMatchObject({ foco: 49, principal: 37, secundaria: 12, comercial: 0 });
    // Ventana (Math W1) con las dos pistas: 31,5 h netas; 7 h para cada una.
    expect(capacidadSemana('2027-03-08')).toMatchObject({ foco: 45.5, principal: 31.5, secundaria: 7, comercial: 7 });
    // Sin ninguna pista en proyecto, la principal toma las 14 h; con solo la comercial pausada no cambia lo neto de la principal.
    expect(capacidadSemana('2027-07-19', ['secundaria', 'comercial'])).toMatchObject({ principal: 56.5, secundaria: 0, comercial: 0 });
    expect(capacidadSemana('2027-03-08', ['comercial'])).toMatchObject({ principal: 31.5, secundaria: 14, comercial: 0 });
  });

  it('con las horas de cada bloque y esa capacidad, el calendario del doc se reproduce: cada bloque termina el día que se juntan sus horas', () => {
    const fallan: string[] = [];
    let n = 0;
    ENTRADAS.forEach((e, i) => {
      const b = FOREGROUND[i];
      // La Consolidación mide días, no horas.
      if (e.horas == null) return;
      let acc = 0;
      let d = e.inicio;
      for (; d <= '2029-12-31'; d = addDays(d, 1)) { acc += h(d); if (acc >= e.horas - 1e-9) break; }
      n++;
      if (d !== e.fin) fallan.push(`${b.id} ${e.inicio}→${d} (doc ${e.fin})`);
    });
    expect(n).toBe(19);
    expect(fallan).toEqual([]);
  });

  it('Math W1 (9 mar–23 abr) son 206 h en 46 días de 4,5 h (207 de capacidad, con el redondeo por día entero) y sus 4 tramos son los del doc', () => {
    const w1 = FOREGROUND.find((b) => b.id === 'W1')!;
    expect(w1).toMatchObject({ nombre: 'Math W1', horas: 206, fechas: { inicio: '2027-03-09', fin: '2027-04-23' } });
    let cap = 0;
    for (let d = w1.fechas!.inicio; d <= w1.fechas!.fin; d = addDays(d, 1)) cap += h(d);
    expect(cap).toBe(207);
    // Los tramos "(Aritmética 9–18 mar · Álgebra 19–31 mar · …)" del §4 son los hitos del bloque (también Math W2). El doc de v14 ya no
    // dice las horas de cada tramo: las fechas salen del doc y las horas (que suman las del bloque) están en el JSON (`horas`).
    for (const [id, num] of [['W1', 7], ['W2', 18]] as const) {
      const linea = SECCION4.split('\n').find((l) => l.startsWith(`${num} `))!;
      const tramos = [...linea.slice(linea.indexOf('(')).matchAll(/(\d{1,2})(?: ([a-z]{3}))?[–-](\d{1,2}) ([a-z]{3})/g)].map((m) => rango(`${m[1]}${m[2] ? ` ${m[2]}` : ''}–${m[3]} ${m[4]}`, 2027)!);
      const b = FOREGROUND.find((x) => x.id === id)!;
      expect(tramos, id).toHaveLength(id === 'W1' ? 4 : 5);
      expect(b.hitos!.map((x) => ({ inicio: x.inicio, fin: x.fin })), id).toEqual(tramos);
      expect(b.hitos!.reduce((t, x) => t + (x as typeof x & { horas: number }).horas, 0), id).toBe(b.horas);
    }
  });
});

describe('v14 · absorbedor: 3 días como mínimo y las fechas libres no se mueven', () => {
  const seq = secuenciaPlan(calendarioCompleto());
  const libres = DIAS_LIBRES.map(({ inicio, fin }) => ({ inicio, fin }));

  it('solo la Consolidación absorbe; ninguna fecha libre fija se mueve', () => {
    expect(seq.filter((t) => t.absorbe).map((t) => t.id)).toEqual(['COL']);
    expect(seq.some((t) => /^DES/.test(t.id))).toBe(false);
    // PetrIA (12 dic–5 ene, con el 25 dic y el 1 ene adentro) 2 días tarde: lo que sigue se corre y ninguno empieza ni termina en un día libre (25 dic o 1 ene).
    const s = sugerirCorrimiento(seq, 'P1', '2027-01-07', libres);
    expect(s.find((c) => c.id === 'CW1')).toMatchObject({ nuevoInicio: '2027-01-08', nuevoFin: '2027-01-17' });
    for (const f of libres) for (const c of s) {
      expect(c.nuevoInicio >= f.inicio && c.nuevoInicio <= f.fin, `${c.id} empieza en un día libre`).toBe(false);
      expect(c.nuevoFin >= f.inicio && c.nuevoFin <= f.fin, `${c.id} termina en un día libre`).toBe(false);
    }
  });

  it('un atraso de 2 días corre todo el plan y la Consolidación se achica de 7 a 5 días: el fin del plan no se mueve', () => {
    const s = sugerirCorrimiento(seq, 'P4', '2027-08-12', libres);
    const abs = s.filter((c) => c.absorbe);
    expect(abs.map((c) => c.id)).toEqual(['COL']);
    expect(abs[0]).toMatchObject({ nuevoInicio: '2027-12-08', nuevoFin: '2027-12-12' });
    expect(s.at(-1)!.nuevoFin).toBe('2027-12-12');
  });

  it('un atraso de 5 días (más de lo que aguanta): queda en 3 días y el fin del plan se corre (sin buffer)', () => {
    const s = sugerirCorrimiento(seq, 'P8', '2027-12-10', libres);
    const abs = s.filter((c) => c.absorbe);
    expect(abs.map((c) => c.id)).toEqual(['COL']);
    expect((Date.parse(abs[0].nuevoFin) - Date.parse(abs[0].nuevoInicio)) / 864e5 + 1).toBe(3);
    expect(s.at(-1)!.nuevoFin > '2027-12-12').toBe(true);
  });
});

describe('v14 · slots comerciales: build los días 1 a 7, venta del día 8 en adelante', () => {
  it('el §6 del doc: las fechas de cada slot, su build y su venta coinciden con los datos (que los derivan: días 1 a 7 y del 8 en adelante)', () => {
    const filas = SECCION6.split('\n').flatMap((l) => {
      const m = /^#(\d+) (.+)$/.exec(l);
      if (!m) return [];
      const t = m[2].split(' · ').map((x) => x.trim());
      const slot = t.map((x) => rango(x, 2027)).find(Boolean)!;
      const fases = t.find((x) => /^build/.test(x))!;
      const b = /^build (\d[^,]*)/.exec(fases); // "build only": todo el slot es build
      const s = /sell (.+)$/.exec(fases);
      return [{ n: Number(m[1]), slot, build: b ? rangoEnSlot(b[1], slot)! : slot, sell: s ? rangoEnSlot(s[1], slot) : null }];
    });
    expect(filas).toHaveLength(8);
    for (const f of filas) {
      const c = V122.comerciales.find((x) => x.n === f.n)!;
      expect({ inicio: c.inicio, fin: c.fin }, `#${f.n}`).toEqual(f.slot);
      expect(c.build, `#${f.n} build`).toEqual(f.build);
      // Si el doc no dice "sell", la venta es lo que sigue al build hasta el fin del slot (o nada si el slot es solo build).
      expect(c.venta, `#${f.n} venta`).toEqual(f.sell ?? (f.build.fin < f.slot.fin ? { inicio: addDays(f.build.fin, 1), fin: f.slot.fin } : null));
    }
  });

  it('los 8 slots: build de 7 días, venta el resto; los de 7 días o menos, solo build', () => {
    expect(V122.comerciales).toHaveLength(8);
    expect(V122.comerciales.map((c) => c.n)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    for (const c of V122.comerciales) {
      const dias = (Date.parse(c.fin) - Date.parse(c.inicio)) / 864e5 + 1;
      if (dias <= 7) {
        expect(c.build, `#${c.n}`).toEqual({ inicio: c.inicio, fin: c.fin });
        expect(c.venta, `#${c.n}`).toBeNull();
      } else {
        expect(c.build, `#${c.n}`).toEqual({ inicio: c.inicio, fin: addDays(c.inicio, 6) });
        expect(c.venta, `#${c.n}`).toEqual({ inicio: addDays(c.inicio, 7), fin: c.fin });
      }
    }
    const c1 = V122.comerciales[0];
    expect(faseComercial(c1, '2027-01-12')).toBe('build');
    expect(faseComercial(c1, '2027-01-13')).toBe('venta');
    expect(faseComercial(V122.comerciales[5], '2027-08-14')).toBe('build'); // #6 dura 7 días: solo build
    expect(V122.comerciales[5].venta).toBeNull();
  });

  it('los 8 slots ya tienen rubro y marca (no queda ninguno por elegir); la secundaria pasa por Navidad y Año Nuevo: ahí se ve la pausa y lo de fondo sigue después', () => {
    for (const c of V122.comerciales) { expect(c.marca, `#${c.n}`).toBeTruthy(); expect(c.sector, `#${c.n}`).toBeTruthy(); }
    const c1 = V122.comerciales.find((c) => c.n === 1)!;
    expect(c1).toMatchObject({ inicio: '2027-01-06', fin: '2027-01-27', build: { inicio: '2027-01-06', fin: '2027-01-12' }, venta: { inicio: '2027-01-13', fin: '2027-01-27' } });
    // v14: el slot #1 ya no pasa por las fiestas (empieza el 6 ene); JulIA (v2.0 el 24 dic) y Hangar (desde el 2 ene) sí.
    expect(fondoEn('2026-12-24').comercial).toBeNull();
    expect(fondoEn('2026-12-24').secundaria.map((x) => `${x.app.nombre} v${x.version}`)).toEqual(['JulIA v2.0']);
    expect(fondoEn('2026-12-25')).toMatchObject({ comercial: null, secundaria: [], pausa: { nombre: 'Navidad' } });
    expect(fondoEn('2026-12-26').secundaria.map((x) => `${x.app.nombre} v${x.version}`)).toEqual(['JulIA v3.0']);
    expect(fondoEn('2026-12-26').pausa).toBeNull();
    expect(fondoEn('2027-01-01')).toMatchObject({ comercial: null, secundaria: [], pausa: { nombre: 'Año Nuevo' } });
    expect(fondoEn('2027-01-02').secundaria.map((x) => `${x.app.nombre} v${x.version}`)).toEqual(['Hangar v1.0']);
    expect(fondoEn('2027-01-06').comercial?.n).toBe(1);
  });
});

describe('v14 · la rutina del día con el bloque de fondo (preset 5 am: proyecto 14:30–16:30; ventana 13:30–15:30 y fin de semana 14:30–16:30)', () => {
  const hhmm = (p: PlannedRoutineBlock[], id: string) => p.find((x) => x.block.id === id);

  it('semana de ventana, lunes a viernes: bloque 2 de 12:00 a 13:30, secundaria 13:30–14:30 y comercial 14:30–15:30, con su nombre y su fase', () => {
    const f = fondoParaRutina('2027-01-12'); // martes: Hangar v2.0 y el slot #1 (build)
    expect(f).toEqual({ secundaria: { nombre: 'Hangar v2.0' }, comercial: { nombre: '#1 Aquasol and water parks', fase: 'build' } });
    const dia = ajustarDia(planRoutine('r5-ventana', 'completo'), { fondo: f });
    expect(hhmm(dia, 'prog-tarde')).toMatchObject({ start: '12:00', min: 90 });
    expect(hhmm(dia, 'fondo-sec')).toMatchObject({ start: '13:30', min: 60 });
    expect(hhmm(dia, 'fondo-sec')!.block.label).toBe('Secundaria · Hangar v2.0');
    expect(hhmm(dia, 'fondo-com')).toMatchObject({ start: '14:30', min: 60 });
    expect(hhmm(dia, 'fondo-com')!.block.label).toBe('Comercial · #1 Aquasol and water parks · build');
    expect(hhmm(dia, 'busqueda')).toMatchObject({ start: '15:30', min: 60 });
    expect(hhmm(dia, 'videos')).toMatchObject({ start: '16:30', min: 60 });
    expect(hhmm(dia, 'leer')).toMatchObject({ start: '21:20', min: 10 });
    // La venta (día 8 del slot) cambia el trabajo del bloque.
    const venta = ajustarDia(planRoutine('r5-ventana', 'completo'), { fondo: fondoParaRutina('2027-01-13') });
    expect(hhmm(venta, 'fondo-com')!.block.label).toMatch(/venta$/);
    expect(hhmm(venta, 'fondo-com')!.block.tasks![0]).toMatch(/Pitch a la marca y a 10 negocios parecidos/);
  });

  it('con una sola pista las 2 h son de ella; sin ninguna (pausadas a mano o día libre) vuelven a la principal como un bloque 2 de 2 h más', () => {
    // Semana de proyecto con solo JulIA v1.0 (lunes 14 dic): el bloque entero de 14:30 a 16:30 es suyo.
    const sola = ajustarDia(planRoutine('r5-proyecto', 'completo'), { fondo: fondoParaRutina('2026-12-14') });
    expect(hhmm(sola, 'prog-tarde')).toMatchObject({ start: '12:00', min: 150 });
    expect(hhmm(sola, 'fondo-sec')).toMatchObject({ start: '14:30', min: 120 });
    expect(hhmm(sola, 'fondo-com')).toBeUndefined();
    expect(hhmm(sola, 'busqueda')).toMatchObject({ start: '16:30', min: 60 });
    // Lo pausado a mano (uso de Claude sobre el umbral) devuelve la hora: sin pista activa, el bloque es de la principal.
    const pausado = fondoParaRutina('2026-12-14', { julia: '2026-12-14' });
    expect(pausado).toEqual({ secundaria: false, comercial: false });
    const sin = ajustarDia(planRoutine('r5-proyecto', 'completo'), { fondo: pausado });
    expect(hhmm(sin, 'fondo-sec')).toBeUndefined();
    expect(hhmm(sin, 'fondo-com')).toBeUndefined();
    expect(hhmm(sin, 'prog-fondo-sec')).toMatchObject({ start: '14:30', min: 120 });
    expect(hhmm(sin, 'prog-fondo-sec')!.block.rama).toBe('programacion');
    // 25 dic 2026 es un día libre fijo: ninguna de las dos pistas corre.
    expect(fondoParaRutina('2026-12-25')).toEqual({ secundaria: false, comercial: false });
    // Con las dos activas, pausar solo la comercial deja a la secundaria con las 2 h.
    const solo = fondoParaRutina('2027-01-12', { 'com-1': '2027-01-12' });
    expect(solo.comercial).toBe(false);
    expect(solo.secundaria).toEqual({ nombre: 'Hangar v2.0' });
    const sec = ajustarDia(planRoutine('r5-ventana', 'completo'), { fondo: solo });
    expect(hhmm(sec, 'fondo-sec')).toMatchObject({ start: '13:30', min: 120 });
    expect(hhmm(sec, 'fondo-com')).toBeUndefined();
  });

  it('el fin de semana: de proyecto, bloque 2 de 09:30 a 14:30 y fondo 14:30–16:30; de ventana, bloque 2 de 09:30 a 11:30, videos 11:30–14:30 y fondo 14:30–16:30', () => {
    const dia = ajustarDia(planRoutine('r5-proyecto-finde', 'completo'), { fondo: fondoParaRutina('2026-12-19') });
    expect(hhmm(dia, 'prog-2')).toMatchObject({ start: '09:30', min: 300 });
    expect(hhmm(dia, 'fondo-sec')).toMatchObject({ start: '14:30', min: 120 });
    expect(hhmm(dia, 'cierre')).toMatchObject({ start: '16:30', min: 240 });
    const vent = ajustarDia(planRoutine('r5-ventana-finde', 'completo'), { fondo: fondoParaRutina('2027-01-09') });
    expect(hhmm(vent, 'prog-2')).toMatchObject({ start: '09:30', min: 120 });
    expect(hhmm(vent, 'videos')).toMatchObject({ start: '11:30', min: 180 });
    expect(hhmm(vent, 'fondo-sec')).toMatchObject({ start: '14:30', min: 60 });
    expect(hhmm(vent, 'fondo-com')).toMatchObject({ start: '15:30', min: 60 });
    expect(hhmm(vent, 'cierre')).toMatchObject({ start: '16:30', min: 240 });
    // El domingo suma la revisión semanal de las 20:30.
    const dom = ajustarDia(planRoutine('r5-proyecto-domingo', 'completo'), { fondo: fondoParaRutina('2026-12-20') });
    expect(hhmm(dom, 'cierre')).toMatchObject({ start: '16:30', min: 240 });
    expect(hhmm(dom, 'revision')).toMatchObject({ start: '20:30', min: 30 });
  });
});

describe('v14 · el Imán y "la necesita"', () => {
  const imanOk = {
    hook: 'x', video: 'https://v', demo: 'https://d', metrica: { valor: '4 min → 20 s', como: 'cronometrado' }, noticia: { link: 'https://n', linea: 'l' },
    readme: true, adrs: true, tests: true, empresas: ['Acme'], posts: { teaser: 'a', build: 'b', launch: 'c' },
  };

  it('v3.0 de cada app (principal y secundaria) y el único lanzamiento de cada slot comercial piden el Imán; las versiones de antes, no', () => {
    expect(puedePublicar({ version: '3.0', lanzamiento: '3.0' }).ok).toBe(false);
    expect(puedePublicar({ version: '3.0', lanzamiento: '3.0', iman: imanOk }).ok).toBe(true);
    expect(puedePublicar({ version: '2.0', lanzamiento: '3.0' }).ok).toBe(true);
    expect(imanCompleto(imanOk)).toBe(true);
    // Comercial: una sola versión, que es el lanzamiento: Imán + seguridad.
    expect(puedePublicar({ version: '1.0', lanzamiento: '1.0', comercial: true, iman: imanOk, seguridad: [true, true, true, true, true] }).ok).toBe(true);
    expect(puedePublicar({ version: '1.0', lanzamiento: '1.0', comercial: true }).ok).toBe(false);
  });

  it('una herramienta extraída no se publica sin "la necesita"; Alawys v1.0 pide el Imán (el único lanzamiento del año 1); la interna nunca', () => {
    const todo = (h: string, v: string) => Object.fromEntries(Array.from({ length: 5 }, (_, i) => [`v12:tool:${h}:${v}:${i + 1}`, { hecho: '2027-01-01' }]));
    const extraidas = HERRAMIENTAS.filter((h) => h.kind === 'extracted');
    expect(extraidas.map((h) => h.id)).toEqual(expect.arrayContaining(['showcase-kit', 'captions', 'seat-picker', 'voice-agent', 'preview-sandbox', 'notify']));
    expect(extraidas).toHaveLength(6);
    for (const h of extraidas) {
      const v = h.versiones[0];
      expect(puedePublicarHerramienta(h, v, { hitos: todo(h.id, v.id) }).faltan, h.id).toContain('La necesita: el segundo ítem que la usa');
      expect(puedePublicarHerramienta(h, v, { hitos: todo(h.id, v.id), fondo: { [h.id]: { necesitadoPor: 'otro' } } }).faltan, h.id).not.toContain('La necesita: el segundo ítem que la usa');
    }
    const alawys = HERRAMIENTAS.find((h) => h.id === 'alawys')!;
    const v1 = alawys.versiones.find((v) => v.id === '1.0')!;
    expect(v1.lanzamiento).toBe(true);
    expect(puedePublicarHerramienta(alawys, v1, { hitos: todo('alawys', '1.0') }).faltan).toEqual(['El Imán (es un lanzamiento)']);
    // mcp-ar v2 pasó al año 2: en el año 1 el único lanzamiento es Alawys v1.0.
    expect(HERRAMIENTAS.flatMap((h) => h.versiones.filter((v) => v.lanzamiento).map((v) => `${h.id} ${v.id}`))).toEqual(['alawys 1.0']);
    const escrow = HERRAMIENTAS.find((h) => h.kind === 'interna')!;
    expect(puedePublicarHerramienta(escrow, escrow.versiones[0], { hitos: todo(escrow.id, '1.0') }).ok).toBe(false);
  });

  it('las herramientas nacen donde dice el doc (§7): bkt el 1 ene 2027, preview-sandbox el 6 feb, showcase-kit el 20 feb, seat-picker el 15 mar, captions el 19 mar y voice-agent el 30 abr', () => {
    const fin = (id: string) => fechasVersion(HERRAMIENTAS.find((h) => h.id === id)!.versiones[0])!.fin;
    expect(['bkt', 'preview-sandbox', 'showcase-kit', 'seat-picker', 'captions', 'voice-agent'].map(fin)).toEqual(['2027-01-01', '2027-02-06', '2027-02-20', '2027-03-15', '2027-03-19', '2027-04-30']);
    expect(['mcp-ar', 'sgp4-wasm', 'notify', 'chatbot-scan'].map(fin)).toEqual(['2027-06-13', '2027-08-10', '2027-09-17', '2027-12-05']);
    // rag-cite (v14, propuesta sin confirmar): ~18 ago.
    const ragCite = HERRAMIENTAS.find((h) => h.id === 'rag-cite')!;
    expect(ragCite.aConfirmar).toBe(true);
    expect(fin('rag-cite')).toBe('2027-08-18');
    const alawys = HERRAMIENTAS.find((h) => h.id === 'alawys')!;
    expect(fechasVersion(alawys.versiones.find((v) => v.id === '0.1')!)).toEqual({ inicio: '2026-12-12', fin: '2026-12-18' });
    expect(fechasVersion(alawys.versiones.find((v) => v.id === '0.2')!)).toEqual({ inicio: '2027-01-28', fin: '2027-01-28' });
    expect(fechasVersion(alawys.versiones.find((v) => v.id === '1.0')!)!.fin).toBe('2027-02-13');
    expect(fechasVersion(alawys.versiones.find((v) => v.id === '2.0')!)).toEqual({ inicio: '2027-08-18', fin: '2027-08-26' });
  });
});
