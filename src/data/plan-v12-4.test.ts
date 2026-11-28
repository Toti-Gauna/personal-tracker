/**
 * Plan v13 (antes v12.4) · lo que fija docs/prompts/plan-v13.md. El §7 (el calendario completo de la principal: 20 ítems) se lee del doc y
 * se compara con los datos; la capacidad por día (las dos plantillas, con el bloque de fondo de 2 h adentro) tiene que reproducir el fin de
 * cada bloque a partir de sus horas; y las reglas de §1 a §3 (absorbedor, días libres, los slots con build y venta, el Imán y "la necesita")
 * tienen su test.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { capacidadSemana, horasDelDia, plantillaDe } from './capacidad';
import { faseComercial, fondoEn, fondoParaRutina, esDiaLibre, horasDeFondo, horasPorPista, pistasActivas } from './pistas-dia';
import { puedePublicar, imanCompleto } from './iman';
import { HERRAMIENTAS, fechasVersion, puedePublicarHerramienta } from './herramientas';
import { sugerirCorrimiento } from './periodos';
import { secuenciaPlan } from './periodos-plan';
import { PLAN_EXT } from './plan-extendido';
import { calendarioCompleto } from './plan-vistas';
import { ajustarDia, planRoutine, type PlannedRoutineBlock } from './routines';
import { addDays } from './time';
import { DIAS_LIBRES, PAUSAS_FONDO, V122 } from './v12-2';

const DOC = readFileSync(join(__dirname, '../../docs/prompts/plan-v13.md'), 'utf8');
const SECCION7 = DOC.slice(DOC.indexOf('## 7. COMPLETE PRINCIPAL SCHEDULE'), DOC.indexOf('## 8. SECONDARY APPS'));
const SECCION82 = DOC.slice(DOC.indexOf('### 8.2 Commercial slots'), DOC.indexOf('## 9. Moved to Year 2'));
const MES: Record<string, number> = { Jan: 1, Feb: 2, Mar: 3, Apr: 4, May: 5, Jun: 6, Jul: 7, Aug: 8, Sep: 9, Oct: 10, Nov: 11, Dec: 12 };
const iso = (y: number, m: number, d: number) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

/**
 * "29 Nov–22 Dec 2026", "23 Dec 2026–15 Jan 2027", "4–15 Jan" (sin año: el de `anio`): el año es el del fin; el del inicio, el mismo o el anterior
 * (si el mes de inicio es posterior al del fin).
 */
function rango(t: string, anio: number): { inicio: string; fin: string } | null {
  const m = /^(\d{1,2})(?: ([A-Z][a-z]{2}))?(?: (\d{4}))?\s*[–-]\s*(\d{1,2}) ([A-Z][a-z]{2})(?: (\d{4}))?/.exec(t);
  if (!m) return null;
  const mf = MES[m[5]];
  const mi = m[2] ? MES[m[2]] : mf;
  const yf = m[6] ? Number(m[6]) : anio;
  const yi = m[3] ? Number(m[3]) : mi > mf ? yf - 1 : yf;
  return { inicio: iso(yi, mi, Number(m[1])), fin: iso(yf, mf, Number(m[4])) };
}

/** Un tramo de un slot ("23–29 Dec", "1 Oct–8 Nov", "12–23": sin mes, el del fin del slot) puesto dentro de las fechas del slot. */
function rangoEnSlot(t: string, slot: { inicio: string; fin: string }): { inicio: string; fin: string } | null {
  const m = /^(\d{1,2})(?: ([A-Z][a-z]{2}))?\s*[–-]\s*(\d{1,2})(?: ([A-Z][a-z]{2}))?$/.exec(t.trim());
  if (!m) return null;
  const mf = m[4] ? MES[m[4]] : Number(slot.fin.slice(5, 7));
  const mi = m[2] ? MES[m[2]] : mf;
  const ubicar = (mes: number, dia: number) => [slot.inicio, slot.fin].map((f) => iso(Number(f.slice(0, 4)), mes, dia)).find((f) => f >= slot.inicio && f <= slot.fin)!;
  return { inicio: ubicar(mi, Number(m[1])), fin: ubicar(mf, Number(m[3])) };
}

const TIPO_DE: Record<string, string> = { P: 'proyecto', C: 'cert', E: 'ingles', M: 'ventana', J: 'busqueda' };
interface Entrada { tipo: string; nombre: string; inicio: string; fin: string; horas: number | null; hechas: number }
/** Los 20 ítems del §7: "1. PetrIA · P · 138.5 h left (~55 h done) · 29 Nov–22 Dec 2026 · …". Los años que faltan siguen al ítem anterior. */
const ENTRADAS: Entrada[] = (() => {
  const out: Entrada[] = [];
  let anio = 2026;
  for (const l of SECCION7.split('\n')) {
    const m = /^(\d+)\. (.+)$/.exec(l);
    if (!m) continue;
    const partes = m[2].split(' · ');
    const iR = partes.findIndex((p) => rango(p, anio));
    if (iR < 0) continue;
    const r = rango(partes[iR], anio)!;
    if (r.fin.slice(0, 4) !== String(anio) && !/\d{4}/.test(partes[iR])) throw new Error(`año ambiguo en ${l}`);
    anio = Number(r.fin.slice(0, 4));
    const h = partes.map((p) => /^([\d.]+) h\b/.exec(p.trim())).find(Boolean);
    const hechas = /\(~(\d+) h done\)/.exec(m[2]);
    out.push({ tipo: TIPO_DE[partes[1]] ?? 'colchon', nombre: partes[0].trim(), ...r, horas: h ? Number(h[1]) : null, hechas: hechas ? Number(hechas[1]) : 0 });
  }
  return out;
})();

/** Los bloques de la principal de los datos, en orden: los 20 ítems del año 1 (sin Constelación v1 ni PetrIA v0 archivada; lo demás está en el backlog del año 2, sin fechas). */
const FOREGROUND = PLAN_EXT.bloques.filter((b) => b.id !== 'P0' && b.id !== 'P1V0');
const CFG = { t0: PLAN_EXT.t0, inicioTrabajo: '2126-10-23' };

describe('v13 · el calendario de la principal sale del §7 del doc', () => {
  it('el doc lista 20 ítems y los datos tienen los mismos, en el mismo orden, con las mismas fechas, horas y tipo', () => {
    expect(ENTRADAS).toHaveLength(20);
    expect(FOREGROUND).toHaveLength(20);
    ENTRADAS.forEach((e, i) => {
      const b = FOREGROUND[i];
      // PetrIA conserva su inicio del 21 nov (sus ~55 h quedan en el historial); el doc cuenta desde hoy, 29 nov, con las 138,5 h que faltan.
      const inicio = i === 0 ? '2026-11-21' : e.inicio;
      expect({ id: b.id, ...b.fechas }, `${e.nombre} (${i + 1})`).toEqual({ id: b.id, inicio, fin: e.fin });
      expect(b.tipo, `${b.id} tipo`).toBe(e.tipo);
      if (e.horas != null) expect(b.horas, `${b.id} horas`).toBe(e.horas + e.hechas);
    });
    // Sin buffer más allá de la consolidación: el plan de un año termina el 29 nov 2027.
    expect(FOREGROUND.at(-1)!.fechas!.fin).toBe('2027-11-29');
    expect(ENTRADAS[0]).toMatchObject({ nombre: 'PetrIA', inicio: '2026-11-29', fin: '2026-12-22', horas: 138.5, hechas: 55 });
    expect(FOREGROUND[0].horas).toBe(193.5);
  });

  it('sin huecos ni solapes: cada bloque empieza al día siguiente del anterior; sin descansos como bloques y solo dos días libres fijos', () => {
    for (let i = 1; i < FOREGROUND.length; i++) expect(FOREGROUND[i].fechas!.inicio, FOREGROUND[i].id).toBe(addDays(FOREGROUND[i - 1].fechas!.fin, 1));
    expect(PLAN_EXT.bloques.some((b) => b.tipo === 'descanso')).toBe(false);
    expect(PLAN_EXT.capacidad?.fijas?.map((f) => [f.inicio, f.fin])).toEqual([['2026-12-25', '2026-12-25'], ['2027-01-01', '2027-01-01']]);
  });

  it('una sola etapa de un año y un solo absorbedor: la Consolidación de 7 días (23–29 nov 2027)', () => {
    expect(PLAN_EXT.etapas.map((e) => e.fin)).toEqual(['2027-11-29']);
    const abs = FOREGROUND.filter((b) => b.tipo === 'colchon' || b.tipo === 'cierre');
    expect(abs.map((b) => [b.id, b.fechas!.inicio, b.fechas!.fin])).toEqual([['COL', '2027-11-23', '2027-11-29']]);
  });
});

describe('v13 · capacidad por día: dos plantillas y el bloque de fondo de 2 h adentro', () => {
  const h = (f: string, extra: Partial<typeof CFG> & { pausadas?: ('secundaria' | 'comercial')[]; sinFondo?: boolean } = {}) => horasDelDia(f, { ...CFG, ...extra });

  it('semana de proyecto 5,5 y 7,5 h; semana de ventana 4,5 h: con una pista o con las dos activas no cambia nada', () => {
    // Lunes 14 dic 2026 (PetrIA, solo JulIA v3.0) y sábado 19 dic.
    expect(plantillaDe('2026-12-14')).toBe('proyecto');
    expect(pistasActivas('2026-12-14')).toEqual(['secundaria']);
    expect(h('2026-12-14')).toBe(5.5);
    expect(h('2026-12-19')).toBe(7.5);
    // Ventana con las dos pistas (martes 29 dic 2026: Cert V1, Hangar v2.0 y el slot #1) y fin de semana de ventana (sábado 9 ene 2027).
    expect(plantillaDe('2026-12-29')).toBe('ventana');
    expect(pistasActivas('2026-12-29')).toEqual(['secundaria', 'comercial']);
    expect(h('2026-12-29')).toBe(4.5);
    expect(h('2027-01-09')).toBe(4.5);
    // Sábado 28 nov: PetrIA ya es semana de proyecto desde el 21 nov (7,5 h), con JulIA activa.
    expect(h('2026-11-28')).toBe(7.5);
    // El foco bruto (la plantilla más las 2 h del bloque de fondo) sigue disponible.
    expect(h('2026-12-14', { sinFondo: true })).toBe(7.5);
    expect(h('2026-12-29', { sinFondo: true })).toBe(6.5);
  });

  it('sin ninguna pista activa las 2 h del bloque de fondo vuelven a la principal', () => {
    // Martes 24 nov 2026: antes de JulIA (26 nov), nada de fondo.
    expect(pistasActivas('2026-11-24')).toEqual([]);
    expect(horasDeFondo('2026-11-24')).toBe(0);
    expect(h('2026-11-24')).toBe(7.5);
    expect(h('2026-11-24')).toBe(h('2026-11-24', { sinFondo: true }));
    // El sábado 28 nov corre JulIA: el bloque es suyo y la principal queda con 7,5.
    expect(h('2026-11-28')).toBe(7.5);
    expect(h('2026-11-28', { sinFondo: true })).toBe(9.5);
  });

  it('pausar una pista a mano no cambia la capacidad mientras quede otra; pausar las dos le devuelve las 2 h a la principal', () => {
    expect(h('2026-12-29', { pausadas: ['comercial'] })).toBe(4.5);
    expect(h('2026-12-29', { pausadas: ['secundaria'] })).toBe(4.5);
    expect(h('2026-12-29', { pausadas: ['comercial', 'secundaria'] })).toBe(6.5);
    expect(h('2026-12-19', { pausadas: ['secundaria'] })).toBe(9.5);
    // El bloque es compartido: 1 h cada una con las dos activas, las 2 h de la que queda con una sola, nada si ya no corre ninguna.
    expect(horasPorPista('2026-12-29')).toEqual({ secundaria: 1, comercial: 1 });
    expect(horasPorPista('2026-12-29', ['comercial'])).toEqual({ secundaria: 2, comercial: 0 });
    expect(horasDeFondo('2026-12-29', ['comercial'])).toBe(2);
    expect(horasDeFondo('2026-12-29', ['comercial', 'secundaria'])).toBe(0);
  });

  it('Alawys v0.1: 5–11 dic 2026, 1 h por día de PetrIA va a construirlo', () => {
    expect(horasDeFondo('2026-12-05')).toBe(2); // el bloque de JulIA; las extras salen de la principal
    expect(h('2026-12-04')).toBe(5.5);
    expect(h('2026-12-05')).toBe(6.5); // sábado: 7,5 − 1
    expect(h('2026-12-07')).toBe(4.5); // lunes: 5,5 − 1
    expect(h('2026-12-11')).toBe(4.5);
    expect(h('2026-12-12')).toBe(7.5); // sábado, ya sin Alawys
  });

  it('los días libres fijos (25 dic 2026 y 1 ene 2027) valen 0; no hay semana de pausa de diciembre ni ventana de PNPT', () => {
    expect(DIAS_LIBRES.map((d) => [d.inicio, d.fin])).toEqual([['2026-12-25', '2026-12-25'], ['2027-01-01', '2027-01-01']]);
    for (const d of DIAS_LIBRES) for (let f = d.inicio; f <= d.fin; f = addDays(f, 1)) { expect(esDiaLibre(f), f).toBe(true); expect(h(f), f).toBe(0); }
    expect(PAUSAS_FONDO.map((p) => [p.id, p.inicio, p.fin])).toEqual([['libre-1', '2026-12-25', '2026-12-25'], ['libre-2', '2027-01-01', '2027-01-01']]);
    // Los días de alrededor sí cuentan (cert window: 4,5 h).
    for (const f of ['2026-12-24', '2026-12-26', '2027-01-02']) { expect(esDiaLibre(f), f).toBe(false); expect(h(f), f).toBe(4.5); }
    expect(esDiaLibre('2026-12-21')).toBe(false);
  });

  it('una semana: 42,5 h de la principal en proyecto y 31,5 en ventana; el foco suma las 14 h del bloque de fondo', () => {
    // Semana del 23 nov 2026: sin JulIA hasta el jueves 26 (las 2 h de lunes a miércoles vuelven a la principal).
    expect(capacidadSemana('2026-11-23')).toMatchObject({ foco: 56.5, principal: 48.5, secundaria: 8, comercial: 0, extras: 0 });
    // Semana de Alawys v0.1 (sábado 5 y domingo 6 dic: 2 h de la principal).
    expect(capacidadSemana('2026-11-30')).toMatchObject({ foco: 56.5, principal: 40.5, secundaria: 14, comercial: 0, extras: 2 });
    // Proyecto con JulIA: 42,5 h netas y las 14 h del bloque para ella.
    expect(capacidadSemana('2026-12-14')).toMatchObject({ foco: 56.5, principal: 42.5, secundaria: 14, comercial: 0 });
    // Semana del 21 dic (25 dic libre; lunes y martes de proyecto, el resto de cert window): 6 días de capacidad.
    expect(capacidadSemana('2026-12-21')).toMatchObject({ foco: 41, principal: 29, secundaria: 8, comercial: 4 });
    // Ventana (Math W1) con las dos pistas: 31,5 h netas; 7 h para cada una.
    expect(capacidadSemana('2027-03-08')).toMatchObject({ foco: 45.5, principal: 31.5, secundaria: 7, comercial: 7 });
    // Sin ninguna pista en proyecto, la principal toma las 14 h; con solo la comercial pausada no cambia lo neto de la principal.
    expect(capacidadSemana('2027-07-12', ['secundaria', 'comercial'])).toMatchObject({ principal: 56.5, secundaria: 0, comercial: 0 });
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

  it('Math W1 (25 feb–11 abr) son 206 h en 46 días de 4,5 h (207 de capacidad, con el redondeo por día entero) y sus 4 tramos son los del doc', () => {
    const w1 = FOREGROUND.find((b) => b.id === 'W1')!;
    expect(w1).toMatchObject({ nombre: 'Math W1', horas: 206, fechas: { inicio: '2027-02-25', fin: '2027-04-11' } });
    let cap = 0;
    for (let d = w1.fechas!.inicio; d <= w1.fechas!.fin; d = addDays(d, 1)) cap += h(d);
    expect(cap).toBe(207);
    // Los tramos "Aritmética 25 Feb–6 Mar (41 h) · Álgebra 7–19 Mar (62 h) · …" del §7 son los hitos del bloque (también Math W2).
    for (const [id, num] of [['W1', 7], ['W2', 18]] as const) {
      const linea = SECCION7.split('\n').find((l) => l.startsWith(`${num}. `))!;
      const tramos = [...linea.matchAll(/(\d{1,2})(?: ([A-Z][a-z]{2}))?[–-](\d{1,2}) ([A-Z][a-z]{2}) \((\d+) h\)/g)].map((m) => ({ ...rango(`${m[1]}${m[2] ? ` ${m[2]}` : ''}–${m[3]} ${m[4]}`, 2027)!, horas: Number(m[5]) }));
      const b = FOREGROUND.find((x) => x.id === id)!;
      // Las horas de cada tramo están en el JSON (`horas`), aunque `HitoMate` todavía no las declare.
      expect(b.hitos!.map((x) => ({ inicio: x.inicio, fin: x.fin, horas: (x as typeof x & { horas: number }).horas })), id).toEqual(tramos);
      expect(tramos.reduce((s, x) => s + x.horas, 0), id).toBe(b.horas);
    }
  });
});

describe('v13 · absorbedor: 3 días como mínimo y las fechas libres no se mueven', () => {
  const seq = secuenciaPlan(calendarioCompleto());
  const libres = DIAS_LIBRES.map(({ inicio, fin }) => ({ inicio, fin }));

  it('solo la Consolidación absorbe; ninguna fecha libre fija se mueve', () => {
    expect(seq.filter((t) => t.absorbe).map((t) => t.id)).toEqual(['COL']);
    expect(seq.some((t) => /^DES/.test(t.id))).toBe(false);
    // PetrIA 2 días tarde cruza el 25 dic: lo que sigue se corre y ninguno empieza ni termina en un día libre (25 dic o 1 ene).
    const s = sugerirCorrimiento(seq, 'P1', '2026-12-24', libres);
    expect(s.find((c) => c.id === 'CW1')).toMatchObject({ nuevoInicio: '2026-12-26', nuevoFin: '2027-01-05' });
    for (const f of libres) for (const c of s) {
      expect(c.nuevoInicio >= f.inicio && c.nuevoInicio <= f.fin, `${c.id} empieza en un día libre`).toBe(false);
      expect(c.nuevoFin >= f.inicio && c.nuevoFin <= f.fin, `${c.id} termina en un día libre`).toBe(false);
    }
  });

  it('un atraso de 2 días corre todo el plan y la Consolidación se achica de 7 a 5 días: el fin del plan no se mueve', () => {
    const s = sugerirCorrimiento(seq, 'P4', '2027-07-30', libres);
    const abs = s.filter((c) => c.absorbe);
    expect(abs.map((c) => c.id)).toEqual(['COL']);
    expect(abs[0]).toMatchObject({ nuevoInicio: '2027-11-25', nuevoFin: '2027-11-29' });
    expect(s.at(-1)!.nuevoFin).toBe('2027-11-29');
  });

  it('un atraso de 5 días (más de lo que aguanta): queda en 3 días y el fin del plan se corre (sin buffer)', () => {
    const s = sugerirCorrimiento(seq, 'P8', '2027-11-27', libres);
    const abs = s.filter((c) => c.absorbe);
    expect(abs.map((c) => c.id)).toEqual(['COL']);
    expect((Date.parse(abs[0].nuevoFin) - Date.parse(abs[0].nuevoInicio)) / 864e5 + 1).toBe(3);
    expect(s.at(-1)!.nuevoFin > '2027-11-29').toBe(true);
  });
});

describe('v13 · slots comerciales: build los días 1 a 7, venta del día 8 en adelante', () => {
  it('el §8.2 del doc: las fechas de cada slot, su build y su venta coinciden con los datos (que los derivan: días 1 a 7 y del 8 en adelante)', () => {
    const filas = SECCION82.split('\n').flatMap((l) => {
      const m = /^#(\d+) (.+)$/.exec(l);
      if (!m) return [];
      const t = m[2].split(' · ').map((x) => x.trim());
      const slot = rango(t[0], 2027)!;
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
    expect(faseComercial(c1, '2026-12-29')).toBe('build');
    expect(faseComercial(c1, '2026-12-30')).toBe('venta');
    expect(faseComercial(V122.comerciales[5], '2027-08-04')).toBe('build'); // #6 dura 7 días: solo build
    expect(V122.comerciales[5].venta).toBeNull();
  });

  it('los 8 slots ya tienen rubro y marca (no queda ninguno por elegir); el #1 pasa por Navidad y Año Nuevo: ahí se ve la pausa y el slot sigue después', () => {
    for (const c of V122.comerciales) { expect(c.marca, `#${c.n}`).toBeTruthy(); expect(c.sector, `#${c.n}`).toBeTruthy(); }
    const c1 = V122.comerciales.find((c) => c.n === 1)!;
    expect(c1.venta).toEqual({ inicio: '2026-12-30', fin: '2027-01-15' });
    expect(fondoEn('2026-12-24').comercial?.n).toBe(1);
    expect(fondoEn('2026-12-25')).toMatchObject({ comercial: null, secundaria: [], pausa: { nombre: 'Navidad' } });
    expect(fondoEn('2026-12-26').comercial?.n).toBe(1);
    expect(fondoEn('2026-12-26').pausa).toBeNull();
    expect(fondoEn('2027-01-01')).toMatchObject({ comercial: null, secundaria: [], pausa: { nombre: 'Año Nuevo' } });
    expect(fondoEn('2027-01-02').comercial?.n).toBe(1);
  });
});

describe('v13 · la rutina del día con el bloque de fondo (proyecto 15:00–17:00; ventana 14:00–16:00 y fin de semana 15:00–17:00)', () => {
  const hhmm = (p: PlannedRoutineBlock[], id: string) => p.find((x) => x.block.id === id);

  it('semana de ventana, lunes a viernes: bloque 2 de 12:00 a 14:00, secundaria 14–15 y comercial 15–16, con su nombre y su fase', () => {
    const f = fondoParaRutina('2026-12-29'); // martes: Hangar v2.0 y el slot #1 (build)
    expect(f).toEqual({ secundaria: { nombre: 'Hangar v2.0' }, comercial: { nombre: '#1 Aquasol and water parks', fase: 'build' } });
    const dia = ajustarDia(planRoutine('semana-ventana', 'completo'), { fondo: f });
    expect(hhmm(dia, 'prog-tarde')).toMatchObject({ start: '12:00', min: 120 });
    expect(hhmm(dia, 'fondo-sec')).toMatchObject({ start: '14:00', min: 60 });
    expect(hhmm(dia, 'fondo-sec')!.block.label).toBe('Secundaria · Hangar v2.0');
    expect(hhmm(dia, 'fondo-com')).toMatchObject({ start: '15:00', min: 60 });
    expect(hhmm(dia, 'fondo-com')!.block.label).toBe('Comercial · #1 Aquasol and water parks · build');
    expect(hhmm(dia, 'busqueda')).toMatchObject({ start: '16:00', min: 60 });
    expect(hhmm(dia, 'videos')).toMatchObject({ start: '17:00', min: 60 });
    expect(hhmm(dia, 'leer')).toMatchObject({ start: '21:50', min: 10 });
    // La venta (día 8 del slot) cambia el trabajo del bloque.
    const venta = ajustarDia(planRoutine('semana-ventana', 'completo'), { fondo: fondoParaRutina('2027-01-05') });
    expect(hhmm(venta, 'fondo-com')!.block.label).toMatch(/venta$/);
    expect(hhmm(venta, 'fondo-com')!.block.tasks![0]).toMatch(/Pitch a la marca y a 10 negocios parecidos/);
  });

  it('con una sola pista las 2 h son de ella; sin ninguna (pausadas a mano o día libre) vuelven a la principal como un bloque 2 de 2 h más', () => {
    // Semana de proyecto con solo JulIA v3.0 (lunes 14 dic): el bloque entero de 15:00 a 17:00 es suyo.
    const sola = ajustarDia(planRoutine('semana-proyecto', 'completo'), { fondo: fondoParaRutina('2026-12-14') });
    expect(hhmm(sola, 'prog-tarde')).toMatchObject({ start: '12:00', min: 180 });
    expect(hhmm(sola, 'fondo-sec')).toMatchObject({ start: '15:00', min: 120 });
    expect(hhmm(sola, 'fondo-com')).toBeUndefined();
    expect(hhmm(sola, 'busqueda')).toMatchObject({ start: '17:00', min: 60 });
    // Lo pausado a mano (uso de Claude sobre el umbral) devuelve la hora: sin pista activa, el bloque es de la principal.
    const pausado = fondoParaRutina('2026-12-14', { julia: '2026-12-14' });
    expect(pausado).toEqual({ secundaria: false, comercial: false });
    const sin = ajustarDia(planRoutine('semana-proyecto', 'completo'), { fondo: pausado });
    expect(hhmm(sin, 'fondo-sec')).toBeUndefined();
    expect(hhmm(sin, 'fondo-com')).toBeUndefined();
    expect(hhmm(sin, 'prog-fondo-sec')).toMatchObject({ start: '15:00', min: 120 });
    expect(hhmm(sin, 'prog-fondo-sec')!.block.rama).toBe('programacion');
    // 25 dic 2026 es un día libre fijo: ninguna de las dos pistas corre.
    expect(fondoParaRutina('2026-12-25')).toEqual({ secundaria: false, comercial: false });
    // Con las dos activas, pausar solo la comercial deja a la secundaria con las 2 h.
    const solo = fondoParaRutina('2026-12-29', { 'com-1': '2026-12-29' });
    expect(solo.comercial).toBe(false);
    expect(solo.secundaria).toEqual({ nombre: 'Hangar v2.0' });
    const sec = ajustarDia(planRoutine('semana-ventana', 'completo'), { fondo: solo });
    expect(hhmm(sec, 'fondo-sec')).toMatchObject({ start: '14:00', min: 120 });
    expect(hhmm(sec, 'fondo-com')).toBeUndefined();
  });

  it('el fin de semana: de proyecto, bloque 2 de 10:00 a 15:00 y fondo 15:00–17:00; de ventana, bloque 2 de 10:00 a 12:00, videos 12:00–15:00 y fondo 15:00–17:00', () => {
    const dia = ajustarDia(planRoutine('semana-proyecto-finde', 'completo'), { fondo: fondoParaRutina('2026-12-19') });
    expect(hhmm(dia, 'prog-2')).toMatchObject({ start: '10:00', min: 300 });
    expect(hhmm(dia, 'fondo-sec')).toMatchObject({ start: '15:00', min: 120 });
    expect(hhmm(dia, 'cierre')).toMatchObject({ start: '17:00', min: 240 });
    const vent = ajustarDia(planRoutine('semana-ventana-finde', 'completo'), { fondo: fondoParaRutina('2027-01-09') });
    expect(hhmm(vent, 'prog-2')).toMatchObject({ start: '10:00', min: 120 });
    expect(hhmm(vent, 'videos')).toMatchObject({ start: '12:00', min: 180 });
    expect(hhmm(vent, 'fondo-sec')).toMatchObject({ start: '15:00', min: 60 });
    expect(hhmm(vent, 'fondo-com')).toMatchObject({ start: '16:00', min: 60 });
    expect(hhmm(vent, 'cierre')).toMatchObject({ start: '17:00', min: 240 });
    // El domingo suma la revisión semanal de las 20:30.
    const dom = ajustarDia(planRoutine('semana-proyecto-domingo', 'completo'), { fondo: fondoParaRutina('2026-12-20') });
    expect(hhmm(dom, 'cierre')).toMatchObject({ start: '17:00', min: 210 });
    expect(hhmm(dom, 'revision')).toMatchObject({ start: '20:30', min: 30 });
  });
});

describe('v13 · el Imán y "la necesita"', () => {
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

  it('las herramientas nacen donde dice el doc (§6): bkt el 16 dic 2026, showcase-kit el 8 feb, captions el 10 feb, seat-picker el 3 mar, voice-agent el 18 abr y preview-sandbox el 11 ago 2027', () => {
    const fin = (id: string) => fechasVersion(HERRAMIENTAS.find((h) => h.id === id)!.versiones[0])!.fin;
    expect(['bkt', 'showcase-kit', 'captions', 'seat-picker', 'voice-agent', 'preview-sandbox'].map(fin)).toEqual(['2026-12-16', '2027-02-08', '2027-02-10', '2027-03-03', '2027-04-18', '2027-08-11']);
    expect(['mcp-ar', 'sgp4-wasm', 'notify', 'chatbot-scan'].map(fin)).toEqual(['2027-05-31', '2027-07-28', '2027-09-04', '2027-11-22']);
    const alawys = HERRAMIENTAS.find((h) => h.id === 'alawys')!;
    expect(fechasVersion(alawys.versiones.find((v) => v.id === '0.1')!)).toEqual({ inicio: '2026-12-05', fin: '2026-12-11' });
    expect(fechasVersion(alawys.versiones.find((v) => v.id === '0.2')!)).toEqual({ inicio: '2027-01-16', fin: '2027-01-16' });
    expect(fechasVersion(alawys.versiones.find((v) => v.id === '1.0')!)!.fin).toBe('2027-02-01');
    expect(fechasVersion(alawys.versiones.find((v) => v.id === '2.0')!)).toEqual({ inicio: '2027-08-05', fin: '2027-08-13' });
  });
});
