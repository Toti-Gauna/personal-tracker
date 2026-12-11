import { describe, expect, it } from 'vitest';
import { HERRAMIENTAS, conArranque, fechasVersion, herramienta, herramientaNuevaDe, herramientasDe, presetsAlawys, puedePublicarHerramienta } from './herramientas';
import { arbolPlan } from './periodos-plan';
import { recorrer } from './periodos';
import { calendarioCompleto } from './plan-vistas';

const v = (id: string, ver: string) => herramienta(id)!.versiones.find((x) => x.id === ver)!;
const todo = (h: string, ver: string) => Object.fromEntries([1, 2, 3, 4, 5].map((i) => [`v12:tool:${h}:${ver}:${i}`, { hecho: '2027-01-01' }]));

describe('§14 · herramientas open source', () => {
  it('14 herramientas: 7 propias (rag-cite, sin confirmar), 6 extraídas y el escrow interno; como máximo UNA nueva (confirmada) por ítem', () => {
    expect(HERRAMIENTAS).toHaveLength(14);
    expect(HERRAMIENTAS.filter((h) => h.kind === 'standalone').map((h) => h.id)).toEqual(['alawys', 'mcp-ar', 'sgp4-wasm', 'ask-widget', 'chatbot-scan', 'bkt', 'rag-cite']);
    // v14: rag-cite es una propuesta sin confirmar (~18 ago): la única.
    expect(HERRAMIENTAS.filter((h) => h.aConfirmar).map((h) => h.id)).toEqual(['rag-cite']);
    expect(HERRAMIENTAS.filter((h) => h.kind === 'extracted').map((h) => h.id)).toEqual(['notify', 'showcase-kit', 'seat-picker', 'voice-agent', 'preview-sandbox', 'captions']);
    expect(HERRAMIENTAS.filter((h) => h.kind === 'interna').map((h) => h.id)).toEqual(['mp-escrow']);
    // llm-router, evals-action, usage-meter, tour3d y mcp-ar v2 pasaron al año 2.
    for (const id of ['llm-router', 'evals-action', 'usage-meter', 'tour3d']) expect(herramienta(id), id).toBeUndefined();
    const nuevas: Record<string, number> = {};
    // La propuesta sin confirmar (rag-cite, también de Constelación) no cuenta hasta que se confirme.
    for (const h of HERRAMIENTAS.filter((x) => !x.aConfirmar)) { const o = h.versiones.find((x) => x.origen)!.origen!; nuevas[o] = (nuevas[o] ?? 0) + 1; }
    expect(Math.max(...Object.values(nuevas))).toBe(1);
    // Antena saca sgp4-wasm y además suma satélites a mcp-ar (no cuenta como nueva).
    expect(herramientaNuevaDe('P4')!.id).toBe('sgp4-wasm');
    expect(herramientasDe('P4').map(({ h, v: x }) => `${h.id} ${x.id}`)).toEqual(['mcp-ar +satélites', 'sgp4-wasm 1.0']);
    expect(herramientaNuevaDe('P0B')!.id).toBe('ask-widget');
    expect(herramientasDe('P0B').map(({ h }) => h.id)).toEqual(['alawys', 'ask-widget', 'rag-cite']);
  });

  it('las fechas salen del origen: Alawys v0.1 el 12–18 dic, v1.0 el 13 feb (cierre de VitalIA) y v2.0 todo Constelación; bkt en JulIA v3.0; captions en Clip Studio v2.0', () => {
    expect(fechasVersion(v('alawys', '1.0'))).toEqual({ inicio: '2027-02-10', fin: '2027-02-13' }); // la 3.0 de VitalIA, 10–13 feb 2027 (Imán gate)
    expect(fechasVersion(v('alawys', '2.0'))).toEqual({ inicio: '2027-08-18', fin: '2027-08-26' }); // Constelación 2.0 + 2.1, 18–26 ago 2027
    expect(fechasVersion(v('mcp-ar', 'v1'))).toEqual({ inicio: '2027-06-09', fin: '2027-06-13' }); // la 3.0 de AgrIA (mcp-ar v2 pasó al año 2)
    expect(fechasVersion(v('bkt', '1.0'))).toEqual({ inicio: '2026-12-26', fin: '2027-01-01' }); // JulIA v3.0 (el 1 ene es día libre: se entrega el 31 dic)
    expect(fechasVersion(v('captions', '1.0'))).toEqual({ inicio: '2027-03-13', fin: '2027-03-19' }); // Clip Studio v2.0
    expect(fechasVersion(v('preview-sandbox', '1.0'))).toEqual({ inicio: '2027-02-06', fin: '2027-02-06' }); // un día: el 6 feb (la necesita Draftly v3.0)
    // rag-cite (propuesta sin confirmar): un día, ~18 ago, al empezar Constelación.
    expect(fechasVersion(v('rag-cite', '1.0'))).toEqual({ inicio: '2027-08-18', fin: '2027-08-18' });
    // Alawys v0.1 se arma del 12 al 18 dic en el bloque de fondo; v0.2 es el 28 ene (un solo día).
    expect(fechasVersion(v('alawys', '0.1'))).toEqual({ inicio: '2026-12-12', fin: '2026-12-18' });
    expect(fechasVersion(v('alawys', '0.2'))).toEqual({ inicio: '2027-01-28', fin: '2027-01-28' });
    // En un slot comercial la herramienta sale al terminar de construir: el build (7 días), no todo el slot. Seat-picker: el 15 mar (build del slot #3, 9–15 mar).
    expect(fechasVersion(v('seat-picker', '1.0'))).toEqual({ inicio: '2027-03-09', fin: '2027-03-15' });
    expect(fechasVersion(v('showcase-kit', '1.0'))).toEqual({ inicio: '2027-02-14', fin: '2027-02-20' });
    expect(fechasVersion(v('voice-agent', '1.0'))).toEqual({ inicio: '2027-04-24', fin: '2027-04-30' });
  });

  it('gates: la extraída no se publica sin "la necesita"; el único lanzamiento (Alawys v1.0) pide el Imán; la interna nunca', () => {
    const notify = herramienta('notify')!;
    expect(puedePublicarHerramienta(notify, notify.versiones[0], { hitos: todo('notify', '1.0') }).faltan).toEqual(['La necesita: el segundo ítem que la usa']);
    expect(puedePublicarHerramienta(notify, notify.versiones[0], { hitos: todo('notify', '1.0'), fondo: { notify: { necesitadoPor: 'P8' } } }).ok).toBe(true);
    const sgp4 = herramienta('sgp4-wasm')!;
    expect(puedePublicarHerramienta(sgp4, sgp4.versiones[0], { hitos: {} }).faltan).toEqual(['Tests', 'README', 'Ejemplo', 'Semver', 'Publicada con provenance']);
    expect(puedePublicarHerramienta(sgp4, sgp4.versiones[0], { hitos: todo('sgp4-wasm', '1.0') }).ok).toBe(true); // propia: sin "la necesita"
    const alawys = herramienta('alawys')!;
    expect(puedePublicarHerramienta(alawys, v('alawys', '1.0'), { hitos: todo('alawys', '1.0') }).faltan).toEqual(['El Imán (es un lanzamiento)']);
    expect(puedePublicarHerramienta(alawys, v('alawys', '0.1'), { hitos: todo('alawys', '0.1') }).ok).toBe(true);
    // mcp-ar v1 no es un lanzamiento (el v2 con el Imán pasó al año 2): con los 5 puntos alcanza.
    expect(puedePublicarHerramienta(herramienta('mcp-ar')!, v('mcp-ar', 'v1'), { hitos: todo('mcp-ar', 'v1') }).ok).toBe(true);
    expect(puedePublicarHerramienta(herramienta('mp-escrow')!, herramienta('mp-escrow')!.versiones[0], { hitos: todo('mp-escrow', '1.0') })).toEqual({ ok: false, faltan: ['Es interna: no se publica'] });
  });

  it('0.1 · Arranque con el preset de Alawys en la primera versión de cada proyecto desde VitalIA (no en PetrIA)', () => {
    expect(conArranque()[0].id).toBe('P2');
    expect(conArranque().some((b) => b.id === 'P1')).toBe(false);
    const arbol = arbolPlan(calendarioCompleto(), { plan: { hitos: { 'v12:P3:preset-alawys': { hecho: '2027-05-25' } }, versiones: {} } });
    const v10 = (id: string) => [...recorrer(arbol)].find((p) => p.id === `${id}:v1.0`)!;
    expect(v10('P2').checklist!.slice(0, 2).map((c) => c.texto)).toEqual(['Alawys v0.1 + scaffold VitalIA with it', 'Preset agregado a Alawys']);
    expect(v10('P3').checklist!.slice(0, 2).map((c) => [c.texto, c.hecho])).toEqual([['0.1 · Arranque', false], ['Preset agregado a Alawys', true]]);
    expect(v10('P1').checklist![0].texto).not.toBe('0.1 · Arranque');
    expect(presetsAlawys({ hitos: { 'v12:P3:preset-alawys': { hecho: '2027-05-25' } } })).toEqual({ total: conArranque().length, hechos: 1 });
  });
});
