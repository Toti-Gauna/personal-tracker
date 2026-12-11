import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CAPACIDAD_SEMANA, CAPACIDAD_VENTANA, avisoRevision, faltaForeground, fondoEn, metaRevisionSemana, periodosComerciales, periodosSecundarias, recordatoriosFondo, revisionSemana, solapes, sugerenciaPausas } from './fondo';
import { capacidadSemana } from './capacidad';
import { PASOS_ANTES, imanCompleto, puedePublicar, puntosIman, type Iman } from './iman';
import { MIN_ABSORBEDOR, corrimientoDeFondo, medir, reiniciarDesde, sugerirCorrimiento, type Tramo } from './periodos';
import { secuenciaPlan } from './periodos-plan';
import { calendarioCompleto } from './plan-vistas';
import { horasEntre } from './plan';
import { addDays } from './time';
import { esDiaLibre } from './pistas-dia';
import { DIAS_LIBRES, V122 } from './v12-2';

const cal = calendarioCompleto();
const seq = secuenciaPlan(cal);
// v14: los dos días libres fijos (25 dic 2026 y 1 ene 2027): no se usan nunca.
const fijas = DIAS_LIBRES.map(({ inicio, fin }) => ({ inicio, fin }));
const fila = (cs: { id: string; nuevoInicio: string; nuevoFin: string }[]) => cs.map((c) => `${c.id} ${c.nuevoInicio}→${c.nuevoFin}`);

describe('v14 · el absorbedor frena el corrimiento (3 días como mínimo)', () => {
  // Una secuencia a mano: A, un absorbedor de 8 días y B.
  const sec: Tramo[] = [
    { id: 'A', inicio: '2027-06-01', fin: '2027-06-05' },
    { id: 'ABS', inicio: '2027-06-06', fin: '2027-06-13', absorbe: true },
    { id: 'B', inicio: '2027-06-14', fin: '2027-06-20' },
  ];

  it('un absorbedor con lugar absorbe el atraso: empieza más tarde y termina igual, y lo que sigue no se mueve', () => {
    const s = sugerirCorrimiento(sec, 'A', '2027-06-07');
    expect(fila(s)).toEqual(['A 2027-06-01→2027-06-07', 'ABS 2027-06-08→2027-06-13']);
    expect(s.at(-1)).toMatchObject({ absorbe: true });
  });

  it('si el absorbedor quedaría con menos de 3 días, queda en 3 y el atraso sigue hasta el próximo bloque', () => {
    expect(MIN_ABSORBEDOR).toBe(3);
    const s = sugerirCorrimiento(sec, 'A', '2027-06-11');
    expect(fila(s)).toEqual(['A 2027-06-01→2027-06-11', 'ABS 2027-06-12→2027-06-14', 'B 2027-06-15→2027-06-21']);
  });

  it('un día libre fijo no cuenta como día del bloque ni se usa: el atrasado y lo que sigue lo saltean', () => {
    const libres = [{ inicio: '2027-06-08', fin: '2027-06-09' }];
    const s = sugerirCorrimiento(sec, 'A', '2027-06-07', libres);
    // Los 2 días que le faltan a A caen el 6 y el 7 (el 8 y el 9 son libres); el absorbedor arranca el 10 y conserva su fin.
    expect(fila(s)).toEqual(['A 2027-06-01→2027-06-07', 'ABS 2027-06-10→2027-06-13']);
    // Adelantarse (empezar de nuevo antes) agranda al absorbedor: conserva su fin.
    expect(fila(reiniciarDesde(sec, 'A', '2027-05-28'))).toEqual(['A 2027-05-28→2027-06-01', 'ABS 2027-06-02→2027-06-13']);
  });

  it('el plan real: solo la Consolidación (7 días, 6–12 dic 2027) absorbe: aguanta un atraso de hasta 4 días y el plan no termina más tarde', () => {
    const abs = seq.filter((t) => t.absorbe);
    expect(abs.map((t) => `${t.id} ${t.inicio}→${t.fin}`)).toEqual(['COL 2027-12-06→2027-12-12']);
    // Antena (15 jul–10 ago 2027) 2 días tarde: corre todo lo que sigue y la Consolidación se achica a 5 días (8–12 dic), con el mismo fin.
    const s = sugerirCorrimiento(seq, 'P4', '2027-08-12', fijas);
    expect(fila(s).slice(0, 3)).toEqual(['P4 2027-07-15→2027-08-12', 'J5 2027-08-13→2027-08-19', 'P0B 2027-08-20→2027-08-28']);
    expect(s.find((c) => c.id === 'COL')).toMatchObject({ nuevoInicio: '2027-12-08', nuevoFin: '2027-12-12', absorbe: true });
    expect(s.at(-1)).toMatchObject({ id: 'COL', absorbe: true });
    expect(s.at(-1)!.nuevoFin).toBe('2027-12-12');
    // AdversarIA 5 días tarde (hasta el 10 dic) ya no entra: la Consolidación queda en 3 días y el plan se corre un día más (sin buffer).
    const largo = sugerirCorrimiento(seq, 'P8', '2027-12-10', fijas);
    expect(fila(largo)).toEqual(['P8 2027-11-22→2027-12-10', 'COL 2027-12-11→2027-12-13']);
    expect(largo.at(-1)!.nuevoFin > '2027-12-12').toBe(true);
  });

  it('un examen reservado y los días libres fijos no se mueven', () => {
    const cw1 = cal.find((b) => b.id === 'CW1')!;
    const fuera = secuenciaPlan(cal, [{ inicio: '2027-01-27', fin: '2027-01-27' }]);
    expect(fuera.find((b) => b.id === 'CW1')!.fija).toBeUndefined(); // esa reserva cae en English E#1 (16–27 ene), no en la cert window 1 (6–15 ene)
    const conV1 = secuenciaPlan(cal, [{ inicio: cw1.fin, fin: cw1.fin }]);
    expect(conV1.find((b) => b.id === 'CW1')).toMatchObject({ fija: true });
    // PetrIA 2 días tarde con el examen de Cert V1 reservado (6–15 ene): esa ventana no se corre; los días que le faltan a PetrIA y lo que
    // sigue caen después (los 2 días que le faltan a PetrIA son el 16 y el 17 ene), y ningún bloque empieza ni termina en el 25 dic ni el 1 ene.
    const s = sugerirCorrimiento(conV1, 'P1', '2027-01-07', fijas);
    expect(s.some((c) => c.id === 'CW1')).toBe(false);
    expect(fila(s).slice(0, 3)).toEqual(['P1 2026-12-12→2027-01-17', 'E1 2027-01-18→2027-01-29', 'P2 2027-01-30→2027-02-15']);
    for (const f of [...fijas, { inicio: cw1.inicio, fin: cw1.fin }]) for (const c of s) {
      expect(c.nuevoInicio >= f.inicio && c.nuevoInicio <= f.fin, `${c.id} empieza en una fecha fija`).toBe(false);
      expect(c.nuevoFin >= f.inicio && c.nuevoFin <= f.fin, `${c.id} termina en una fecha fija`).toBe(false);
    }
    // Sin la reserva, Cert V1 se corre los 2 días (10 días hábiles: 8–17 ene). Los dos días libres caen adentro de PetrIA (12 dic–5 ene): ningún
    // bloque que sigue los cruza, pero el atrasado y lo que sigue tampoco empiezan ni terminan en ellos.
    const libre = sugerirCorrimiento(seq, 'P1', '2027-01-07', fijas);
    expect(libre.find((c) => c.id === 'CW1')).toMatchObject({ nuevoInicio: '2027-01-08', nuevoFin: '2027-01-17' });
    for (const f of fijas) for (const c of libre) {
      expect(c.nuevoInicio >= f.inicio && c.nuevoInicio <= f.fin, `${c.id} empieza en un día libre`).toBe(false);
      expect(c.nuevoFin >= f.inicio && c.nuevoFin <= f.fin, `${c.id} termina en un día libre`).toBe(false);
    }
  });

  it('lo de fondo dentro de una ventana corrida se corre con ella (sugerencia)', () => {
    const s = sugerirCorrimiento(seq, 'P4', '2027-08-12', fijas);
    const c6 = V122.comerciales.find((c) => c.n === 6)!;
    expect(fila(corrimientoDeFondo([c6], seq, s))).toEqual(['com-6 2027-08-13→2027-08-19']);
    expect(fila(corrimientoDeFondo([V122.comerciales.find((c) => c.n === 7)!], seq, s))).toEqual(['com-7 2027-09-20→2027-10-08']);
    // Las versiones de Cursor v2 (4 sep–1 oct) también se corren; la 3.0 de 14 días queda en 14.
    const cursor = V122.secundarias.find((a) => a.id === 'cursor-v2')!;
    expect(fila(corrimientoDeFondo(cursor.versiones.map((v) => ({ id: `${cursor.id}:v${v.id}`, nombre: cursor.nombre, inicio: v.inicio, fin: v.fin })), seq, s))).toEqual([
      'cursor-v2:v1.0 2027-09-06→2027-09-12', 'cursor-v2:v2.0 2027-09-13→2027-09-19', 'cursor-v2:v3.0 2027-09-20→2027-10-03',
    ]);
    // Un slot que no toca los bloques corridos no se mueve.
    expect(corrimientoDeFondo([V122.comerciales.find((c) => c.n === 1)!], seq, s)).toEqual([]);
    expect(corrimientoDeFondo([V122.comerciales.find((c) => c.n === 5)!], seq, s)).toEqual([]);
  });
});

describe('v14 · pistas de fondo', () => {
  it('las 12 apps secundarias y Pilots van una por vez, seguidas, del 12 dic 2026 al 12 dic 2027, y los 8 slots no se pisan', () => {
    expect(V122.secundarias.map((s) => `${s.nombre} ${s.inicio}→${s.fin}`)).toEqual([
      'JulIA 2026-12-12→2027-01-01', 'Hangar 2027-01-02→2027-01-22', 'Draftly 2027-01-23→2027-02-12', 'HandyX 2027-02-13→2027-03-05', 'Clip Studio 2027-03-06→2027-03-26',
      'Roofy 2027-03-27→2027-04-16', 'Amazon v2 2027-04-17→2027-05-14', 'Stripe v2 2027-05-15→2027-06-11', 'Uber v2 2027-06-12→2027-07-09', 'Notion v2 2027-07-10→2027-08-06',
      'Spotify v2 2027-08-07→2027-09-03', 'Cursor v2 2027-09-04→2027-10-01', 'Pilots 2027-10-02→2027-12-12',
    ]);
    expect(solapes(V122.secundarias)).toEqual([]);
    // Una detrás de otra, sin huecos: cada una empieza el día siguiente a la anterior.
    V122.secundarias.slice(1).forEach((s, i) => expect(s.inicio, s.nombre).toBe(addDays(V122.secundarias[i].fin, 1)));
    // Las apps "v2" pesadas llevan 4 semanas (v3.0 dura dos); Pilots es una sola versión (la prueba externa de lo construido).
    expect(V122.secundarias.filter((s) => /v2$/.test(s.nombre)).every((s) => s.versiones.length === 3)).toBe(true);
    expect(V122.secundarias.at(-1)!.versiones).toHaveLength(1);
    expect(solapes(V122.comerciales)).toEqual([]);
    expect(V122.comerciales).toHaveLength(8);
    expect(V122.comerciales.filter((c) => !c.marca).map((c) => c.n)).toEqual([]);
  });

  it('qué corre de fondo: nada antes del 12 dic; JulIA v1.0 sola el 12 dic; Hangar v1.0 y Aquasol el 6 ene; Pilots hasta el final; nada en Navidad ni en Año Nuevo', () => {
    // Antes del arranque real (12 dic 2026) no corre nada de fondo.
    expect(fondoEn('2026-12-11')).toMatchObject({ secundaria: [], comercial: null, pausa: null });
    expect(fondoEn('2026-12-12')).toMatchObject({ secundaria: [{ version: '1.0' }], comercial: null, pausa: null });
    // El slot #1 arranca el 6 ene: el 14 dic corre solo JulIA v1.0.
    expect(fondoEn('2026-12-14').comercial).toBeNull();
    expect(fondoEn('2026-12-14').secundaria.map((s) => `${s.app.nombre} v${s.version}`)).toEqual(['JulIA v1.0']);
    expect(fondoEn('2027-01-06').comercial?.marca).toBe('Aquasol and water parks');
    expect(fondoEn('2027-01-06').secundaria.map((s) => `${s.app.nombre} v${s.version}`)).toEqual(['Hangar v1.0']);
    // Desde el 2 oct la secundaria son los Pilots, hasta el 12 dic 2027: nunca queda un día sin secundaria.
    expect(fondoEn('2027-08-10')).toMatchObject({ comercial: null, pausa: null });
    expect(fondoEn('2027-08-10').secundaria.map((s) => `${s.app.nombre} v${s.version}`)).toEqual(['Spotify v2 v1.0']);
    expect(fondoEn('2027-11-01').secundaria.map((s) => s.app.nombre)).toEqual(['Pilots']);
    expect(fondoEn('2027-12-12').secundaria.map((s) => s.app.nombre)).toEqual(['Pilots']);
    expect(fondoEn('2027-12-13')).toMatchObject({ secundaria: [], comercial: null, pausa: null });
    // Las dos pausas fijas (no hay semana de pausa de diciembre ni ventana de PNPT): ahí no corre nada, y el día de al lado sí.
    expect(fondoEn('2026-12-25')).toMatchObject({ secundaria: [], comercial: null, pausa: { nombre: 'Navidad' } });
    expect(fondoEn('2027-01-01')).toMatchObject({ secundaria: [], comercial: null, pausa: { nombre: 'Año Nuevo' } });
    expect(fondoEn('2026-12-26').pausa).toBeNull();
    // Una app a la vez: el 15 abr 2027 corre solo Roofy v3.0.
    expect(fondoEn('2027-04-15').secundaria.map((s) => `${s.app.nombre} v${s.version}`)).toEqual(['Roofy v3.0']);
  });

  it('en una pausa fija lo de fondo se ve en pausa, no atrasado; fuera de ella, el estado normal', () => {
    const com = periodosComerciales({ hitos: {} });
    // Las dos pausas fijas (25 dic y 1 ene) las llevan todos los ítems de fondo. El slot #1 (6–27 ene) ya no pasa por ellas: JulIA (12 dic–1 ene) sí.
    const c1 = com.find((c) => c.id === 'com-1')!;
    expect(c1.pausas?.map((p) => [p.inicio, p.fin])).toEqual([['2026-12-25', '2026-12-25'], ['2027-01-01', '2027-01-01']]);
    const sec = periodosSecundarias({ hitos: {} });
    const julia = sec.find((s) => s.id === 'julia')!;
    expect(julia.pausas?.map((p) => [p.inicio, p.fin])).toEqual([['2026-12-25', '2026-12-25'], ['2027-01-01', '2027-01-01']]);
    // JulIA pausa esos días y sigue después: el 26 dic corre normal (atrasada, no en pausa) y el 10 ene ya pasó su fin con trabajo sin hacer.
    expect(medir(julia, '2026-12-25').estado).toBe('pausado');
    expect(medir(julia, '2027-01-01').estado).toBe('pausado');
    expect(medir(julia, '2026-12-26').estado).not.toBe('pausado');
    expect(medir(julia, '2027-01-10').estado).toBe('vencido'); // pasó el fin y falta trabajo
    expect(sec.map((s) => s.hijos!.length)).toEqual([3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 1]);
  });

  it('capacidad: 42,5 h netas de la principal por semana de proyecto (31,5 en ventana); las 2 h del bloque de fondo van adentro y su revisión se anota aparte', () => {
    expect(CAPACIDAD_SEMANA).toBe(42.5);
    expect(CAPACIDAD_VENTANA).toBe(31.5);
    // La capacidad de la principal, día por día: 5,5 h × 5 + 7,5 h × 2 = 42,5 (semana del 14 dic). Alawys v0.1 va en el bloque de fondo, no le saca horas
    // a la principal (sin extras). La hora de JulIA ya está en el bloque de fondo.
    expect(horasEntre('2026-12-14', '2026-12-20')).toBe(42.5);
    expect(capacidadSemana('2026-12-14')).toMatchObject({ foco: 56.5, principal: 42.5, secundaria: 14, comercial: 0, extras: 0 });
    const log = [
      { id: '1', fecha: '2026-12-12', min: 60, item: 'julia', tipo: 'walkthrough' as const },
      { id: '2', fecha: '2026-12-14', min: 30, item: 'julia', tipo: 'diseño' as const },
      { id: '3', fecha: '2027-01-12', min: 45, item: 'com-1', tipo: 'comercial' as const },
    ];
    expect(revisionSemana(log, '2026-12-07')).toMatchObject({ min: 60, walkthrough: 60 });
    expect(revisionSemana(log, '2026-12-14')).toMatchObject({ min: 30, diseno: 30 });
    expect(revisionSemana(log, '2027-01-11')).toMatchObject({ min: 45, comercial: 45 });
    // La meta es el bloque de fondo de 2 h por día: 14 h con una sola pista; con las dos, 1 h cada una (7 h y 7 h).
    expect(metaRevisionSemana('2026-12-14')).toMatchObject({ walkthroughMin: 840, comercialMin: 0, apps: ['julia'] });
    expect(metaRevisionSemana('2027-03-08')).toMatchObject({ walkthroughMin: 420, comercialMin: 420 });
    // Semana del 28 dic: el 1 ene es libre, así que son 6 días de 2 h de la secundaria (JulIA hasta el 31 dic, Hangar desde el 2 ene) y sin comercial.
    expect(metaRevisionSemana('2026-12-28')).toMatchObject({ walkthroughMin: 720, comercialMin: 0, apps: ['julia', 'hangar'] });
    expect(metaRevisionSemana('2027-07-19')).toMatchObject({ walkthroughMin: 840, comercialMin: 0, apps: ['notion-v2'] });
    // Con la comercial pausada a mano, las 2 h del bloque son de la secundaria.
    expect(metaRevisionSemana('2027-03-08', ['comercial'])).toMatchObject({ walkthroughMin: 840, comercialMin: 0 });
  });

  it('el tiempo comercial en un bloque de foco avisa (de simulacros en una cert window); en el bloque de fondo, no', () => {
    // Martes 12 ene 2027 (semana de ventana, Cert V1): el bloque 1 de 05:00 a 08:30 (preset 5 am) es de simulacros.
    expect(avisoRevision({ fecha: '2027-01-12', inicio: '06:00', min: 30, tipo: 'comercial' }, 'cert')).toMatch(/de simulacros/);
    // Martes 15 dic (semana de proyecto): el bloque 2 va de 12:00 a 14:30 y el de fondo de 14:30 a 16:30.
    expect(avisoRevision({ fecha: '2026-12-15', inicio: '13:00', min: 30, tipo: 'comercial' })).toMatch(/bloque de estudio/);
    expect(avisoRevision({ fecha: '2026-12-15', inicio: '15:00', min: 30, tipo: 'comercial' })).toBeNull();
    expect(avisoRevision({ fecha: '2026-12-15', inicio: '06:00', min: 30, tipo: 'walkthrough' })).toBeNull();
  });

  it('uso de Claude sobre el umbral: sugiere pausar lo comercial primero y después lo secundario', () => {
    // El 12 ene corren Hangar v2.0 y el slot #1.
    expect(sugerenciaPausas(80, 85, fondoEn('2027-01-12'))).toEqual([]);
    expect(sugerenciaPausas(90, 85, fondoEn('2027-01-12')).map((x) => x.pista)).toEqual(['comercial', 'secundaria']);
    // Sin slot comercial (14 dic), solo queda la secundaria.
    expect(sugerenciaPausas(90, 85, fondoEn('2026-12-14')).map((x) => x.pista)).toEqual(['secundaria']);
    expect(sugerenciaPausas(86, 90, fondoEn('2027-01-12'))).toEqual([]);
  });

  describe('recordatorios (§5, §6 y §10 del doc)', () => {
    const DOC = readFileSync(join(__dirname, '../../docs/prompts/plan-v14.md'), 'utf8');
    const LINEAS = DOC.split('\n');
    const MES: Record<string, string> = { ene: '01', feb: '02', mar: '03', abr: '04', may: '05', jun: '06', jul: '07', ago: '08', sep: '09', oct: '10', nov: '11', dic: '12' };
    const mmdd = (d: string, m: string) => `${MES[m]}-${String(Number(d)).padStart(2, '0')}`;
    const ids = (hoy: string) => recordatoriosFondo({ hitos: {} }, hoy).map((r) => r.id);

    it('el 12 dic (día 1) arranca Alawys v0.1; el día anterior no hay ningún recordatorio de fondo', () => {
      expect(recordatoriosFondo({ hitos: {} }, '2026-12-12').map((r) => r.texto)).toContain('Alawys v0.1 starts today (12–18 Dec): presets web-next, mern and petria, built in the background block.');
      expect(ids('2026-12-11')).toEqual([]);
    });

    it('la marca 14 días antes y el brief 7 días antes de cada slot (también el #1), en las fechas del doc', () => {
      const fila = LINEAS.find((l) => l.startsWith('Brand-pick reminders'))!;
      // "#1 23 and 30 dic · #2 31 ene and 7 feb · …": la primera fecha puede no traer el mes (es el de la segunda).
      const pares = [...fila.matchAll(/#(\d+) (\d{1,2})(?: ([a-z]{3}))? and (\d{1,2}) ([a-z]{3})/g)];
      expect(pares).toHaveLength(8);
      for (const m of pares) {
        const c = V122.comerciales.find((x) => x.n === Number(m[1]))!;
        const marca = addDays(c.inicio, -14);
        const brief = addDays(c.inicio, -7);
        expect([marca.slice(5), brief.slice(5)], `#${c.n}`).toEqual([mmdd(m[2], m[3] ?? m[5]), mmdd(m[4], m[5])]);
        expect(ids(addDays(marca, -1)), `#${c.n} un día antes`).not.toContain(`marca-${c.id}`);
        expect(ids(marca), `#${c.n} marca`).toContain(`marca-${c.id}`);
        expect(ids(addDays(brief, -1)), `#${c.n} un día antes`).not.toContain(`brief-${c.id}`);
        expect(ids(brief), `#${c.n} brief`).toContain(`brief-${c.id}`);
      }
      // El texto nombra la marca; contestada (queda guardada) o marcada como hecha, deja de aparecer.
      const m = recordatoriosFondo({ hitos: {} }, '2027-02-02').find((r) => r.id === 'marca-com-2')!;
      expect(m.texto).toMatch(/Cinemacenter/);
      expect(m.texto).toMatch(/¿marca regional para clientes o marca grande para ruido\?/);
      expect(recordatoriosFondo({ hitos: {}, fondo: { 'com-2': { perfilMarca: 'grande' } } }, '2027-02-02').map((r) => r.id)).not.toContain('marca-com-2');
      expect(recordatoriosFondo({ hitos: { 'v12:recordatorio:marca-com-2': { hecho: true, fecha: '2027-02-02' } } as never }, '2027-02-02').map((r) => r.id)).not.toContain('marca-com-2');
    });

    it('el relevo de cada app secundaria sale el último día hábil de la anterior (31 dic, 22 ene, 12 feb … 1 oct): 12 relevos', () => {
      const fila = LINEAS.find((l) => l.startsWith('Handovers for reminders'))!;
      const fechas = [...fila.slice(fila.indexOf(':')).matchAll(/(\d{1,2}) ([a-z]{3})/g)].map((m) => mmdd(m[1], m[2]));
      expect(fechas).toHaveLength(12);
      fechas.forEach((f, i) => {
        const app = V122.secundarias[i];
        // El último día de JulIA es el 1 ene (libre): el relevo sale el 31 dic.
        const dia = esDiaLibre(app.fin) ? addDays(app.fin, -1) : app.fin;
        expect(dia.slice(5), app.nombre).toBe(f);
        expect(ids(dia), app.nombre).toContain(`v124-relevo-${app.id}`);
      });
      expect(ids('2026-12-30')).not.toContain('v124-relevo-julia');
      // Pilots no tiene relevo: es la última.
      expect(ids('2027-12-12').some((id) => id === 'v124-relevo-pilotos')).toBe(false);
    });
  });
});

describe('v12.2 · Imán y revisión en primer plano', () => {
  const completo: Iman = {
    hook: 'Mirá los mejores pozos de Vaca Muerta en 3 s', video: 'https://x.com/v', demo: 'https://petria.app', metrica: { valor: '4 min → 20 s por parte', como: '20 partes cronometrados' },
    noticia: { link: 'https://news', linea: 'récord de producción' }, readme: true, adrs: true, tests: true, empresas: ['YPF'],
    posts: { teaser: 'p1', build: 'p2', launch: 'p3' },
  };
  it('los 8 puntos: solo con teaser, build y launch (deep dive y result van después)', () => {
    expect(puntosIman(undefined).filter((p) => p.ok)).toEqual([]);
    expect(imanCompleto(completo)).toBe(true);
    expect(PASOS_ANTES).toEqual(['teaser', 'build', 'launch']);
    expect(imanCompleto({ ...completo, demo: 'petria.app' })).toBe(false); // tiene que ser un link
    expect(imanCompleto({ ...completo, posts: { teaser: 'p1', build: 'p2' } })).toBe(false);
  });

  it('el lanzamiento no se publica sin el Imán; las versiones de antes, sí; el comercial pide además la seguridad', () => {
    expect(puedePublicar({ version: '1.0', lanzamiento: '3.0' })).toEqual({ ok: true, faltan: [] });
    const r = puedePublicar({ version: '3.0', lanzamiento: '3.0', iman: { ...completo, empresas: [] } });
    expect(r).toEqual({ ok: false, faltan: ['Imán 7 · Empresas objetivo'] });
    expect(puedePublicar({ version: '3.0', lanzamiento: '3.0', iman: completo }).ok).toBe(true);
    expect(puedePublicar({ version: '1.0', lanzamiento: '1.0', iman: completo, comercial: true, seguridad: [true, true, true, true] }).faltan).toEqual(['Checklist de seguridad del showcase']);
    expect(puedePublicar({ version: '1.0', lanzamiento: '1.0', iman: completo, comercial: true, seguridad: [true, true, true, true, true] }).ok).toBe(true);
  });

  it('una versión que toca plata o smart contracts no se cierra sin la revisión en primer plano', () => {
    const handyx = V122.secundarias.find((a) => a.id === 'handyx')!;
    const v3 = handyx.versiones[2]; // HandyX v3.0: escrow interno, datos y contratos
    expect(v3.revisionForeground).toEqual(['dinero', 'seguridad', 'smart contracts']);
    expect(faltaForeground(v3.revisionForeground, undefined)).toBe(true);
    expect(faltaForeground(v3.revisionForeground, '2027-03-05')).toBe(false);
    // JulIA v3.0 solo toca contratos; su v1.0 no toca nada.
    expect(V122.secundarias[0].versiones[2].revisionForeground).toEqual(['smart contracts']);
    expect(faltaForeground(V122.secundarias[0].versiones[0].revisionForeground, undefined)).toBe(false);
    // Hangar (nuevo en v13, v14 lo corre del 2 al 22 ene): v2.0 [seguridad: ejecución aislada, sin secretos] y v3.0 [seguridad, datos personales].
    const hangar = V122.secundarias.find((a) => a.id === 'hangar')!;
    expect(hangar.versiones.map((v) => v.revisionForeground ?? [])).toEqual([[], ['seguridad'], ['seguridad', 'datos personales']]);
    expect(puedePublicar({ version: '1.0', lanzamiento: '3.0', faltaForeground: true }).ok).toBe(false);
  });
});
