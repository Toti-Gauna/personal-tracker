#!/usr/bin/env node
/**
 * Plan v14 (11 dic 2026) · arranque real: el año 1 va del sábado 12 dic 2026 al 12 dic 2027. Lee docs/prompts/plan-v14.md (la fuente de
 * verdad) y lleva los datos de v13 a v14, una sola vez (si el plan ya es v14, no hace nada). Solo cambian las fechas (y entra Draftly):
 *  - data/plan-extendido.json: los 20 ítems con sus fechas (las horas no cambian; PetrIA queda con 138,5 h), las fases, la etapa, los
 *    exámenes y el día por día de las certificaciones, los hitos de matemática, el examen de inglés y los avisos de reserva. Sin la hora
 *    extra de Alawys (la v0.1 corre en el bloque de fondo).
 *  - data/proyectos-v7.json y data/v12-2.json: las versiones de cada proyecto (los límites corren 13 días), las 12 apps secundarias
 *    (Draftly es la #3) y los pilotos desde el 2 oct, los 8 slots comerciales, las herramientas (más rag-cite) y los avisos.
 *  - data/v13.json: revisiones trimestrales, peso, ofertas y recordatorios corridos 13 días; los cortos con Clip Studio desde mediados de marzo.
 *  - data/plan.json: los hitos (T+0 el 12 dic, T+2 el 13 jun, T+12 el 13 sep, T+18 el 12 dic 2027).
 *
 * Uso: node scripts/plan-v14.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const leer = (p) => JSON.parse(readFileSync(join(RAIZ, p), 'utf8'));
const guardar = (p, o) => writeFileSync(join(RAIZ, p), `${JSON.stringify(o, null, 1)}\n`);
const MD = readFileSync(join(RAIZ, 'docs/prompts/plan-v14.md'), 'utf8');
const PE = leer('data/plan-extendido.json');
const PV7 = leer('data/proyectos-v7.json');
const V = leer('data/v12-2.json');
const V13 = leer('data/v13.json');
const PL = leer('data/plan.json');

if (PE.plan === 'v14') { console.log('Los datos ya son v14: no hay nada que migrar.'); process.exit(0); }

// ——— fechas ———
const MES = { ene: 1, feb: 2, mar: 3, abr: 4, may: 5, jun: 6, jul: 7, ago: 8, sep: 9, oct: 10, nov: 11, dic: 12 };
const iso = (y, m, d) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
const ms = (s) => Date.parse(`${s}T00:00:00Z`);
const suma = (s, n) => new Date(ms(s) + n * 864e5).toISOString().slice(0, 10);
const entre = (a, b) => Math.round((ms(b) - ms(a)) / 864e5);
const INICIO = '2026-12-12';
const DESPLAZO = 13; // días que corre todo respecto de v13 (29 nov → 12 dic)
const punto = (s) => {
  const x = s.trim().match(/^(\d{1,2})(?:\s+([a-z]{3}))?(?:\s+(\d{4}))?$/i);
  if (!x) throw new Error(`fecha ilegible: "${s}"`);
  const m = x[2] ? MES[x[2].toLowerCase()] : undefined;
  if (x[2] && !m) throw new Error(`mes desconocido en "${s}"`);
  return { d: Number(x[1]), m, y: x[3] ? Number(x[3]) : undefined };
};
/** "12 dic–5 ene", "6–15 ene", "6–12 dic 2027", "9–18": el año sale de `previo` (la primera fecha que no queda antes). */
function rango(s, previo) {
  const [a, b] = s.replace(/\(.*?\)/g, '').trim().split(/\s*–\s*/);
  const A = punto(a);
  const B = punto(b ?? a);
  const pm = Number(previo.slice(5, 7));
  const py = Number(previo.slice(0, 4));
  let mA; let yA; let mB; let yB;
  if (B.y != null) { yB = B.y; mB = B.m ?? A.m ?? pm; }
  else if (B.m != null) { mB = B.m; yB = py; if (iso(yB, mB, B.d) < previo) yB += 1; }
  else {
    mA = A.m ?? pm; yA = A.y ?? py;
    if (iso(yA, mA, A.d) < previo) { mA += 1; if (mA > 12) { mA = 1; yA += 1; } }
    mB = mA; yB = yA;
  }
  mA = A.m ?? (A.d <= B.d ? mB : (mB === 1 ? 12 : mB - 1));
  yA = A.y ?? (mA > mB ? yB - 1 : yB);
  const out = { inicio: iso(yA, mA, A.d), fin: iso(yB, mB, B.d) };
  if (out.fin < out.inicio) throw new Error(`rango al revés: "${s}" → ${out.inicio}–${out.fin}`);
  return out;
}
const seccion = (a, b) => MD.slice(MD.indexOf(a), b ? MD.indexOf(b) : undefined);

// ——— los días libres fijos (v13: 25 dic y 1 ene) ———
const FIJAS = PE.capacidad.fijas;
const libre = (d) => FIJAS.some((f) => d >= f.inicio && d <= f.fin);
const habiles = (a, b) => { const out = []; for (let d = a; d <= b; d = suma(d, 1)) if (!libre(d)) out.push(d); return out; };
const llevar = (d, viejo, nuevo) => {
  const w = habiles(nuevo.inicio, nuevo.fin);
  const n = Math.max(1, entre(viejo.inicio, viejo.fin));
  const i = Math.min(n, Math.max(0, entre(viejo.inicio, d)));
  return w[Math.round((i * (w.length - 1)) / n)];
};

// ——— §4: los 20 ítems ———
const ORDEN = ['P1', 'CW1', 'E1', 'P2', 'CW2', 'E2', 'W1', 'CW3', 'E3', 'P3', 'CW4', 'E4', 'P4', 'J5', 'P0B', 'P5', 'CW8', 'W2', 'P8', 'COL'];
const sec4 = seccion('## 4.', '## 5.');
const items = [];
let previo = INICIO;
for (const linea of sec4.split('\n')) {
  const m = linea.match(/^(\d+) (.+?) · (?:([\d,]+) h · )?(\d[^·]*?)(?: \((.*)\))?$/);
  if (!m) continue;
  const i = Number(m[1]) - 1;
  if (!ORDEN[i]) throw new Error(`§4 #${m[1]}: hay más de 20 ítems`);
  const r = rango(m[4], previo);
  previo = suma(r.fin, 1);
  const it = { id: ORDEN[i], nombre: m[2], horas: m[3] ? Number(m[3].replace(',', '.')) : null, ...r, versiones: [], hitos: [] };
  let pv = r.inicio;
  for (const p of (ORDEN[i] === 'COL' ? '' : m[5] ?? '').split(' · ').filter(Boolean)) {
    const v = p.match(/^(\d\.\d): (.+)$/);
    if (v) { const rv = rango(v[2], pv); it.versiones.push({ id: v[1], ...rv }); pv = suma(rv.fin, 1); continue; }
    const h = p.match(/^(.+?) (\d{1,2}[–\s].*)$/);
    if (h) { const rh = rango(h[2], pv); it.hitos.push({ nombre: h[1], ...rh }); pv = suma(rh.fin, 1); }
  }
  items.push(it);
}
if (items.length !== 20) throw new Error(`el §4 trae ${items.length} ítems (se esperan 20)`);
const nuevo = new Map(items.map((x) => [x.id, x]));
if (nuevo.get('P1').inicio !== INICIO) throw new Error('PetrIA tiene que arrancar el 12 dic');
if (nuevo.get('COL').fin !== '2027-12-12') throw new Error('la consolidación tiene que cerrar el 12 dic 2027');

// ——— plan-extendido.json ———
const viejas = new Map(PE.bloques.map((b) => [b.id, b.fechas ? { ...b.fechas } : null]));
const CONSERVAR = new Set(['P0', 'P1V0']);
for (const b of PE.bloques) {
  const x = nuevo.get(b.id);
  if (!x) { if (!CONSERVAR.has(b.id)) throw new Error(`bloque ${b.id} sin ítem en el §4`); continue; }
  const v = viejas.get(b.id);
  const n = { inicio: x.inicio, fin: x.fin };
  b.fechas = n;
  b.base = Math.max(1, Math.round((entre(x.inicio, x.fin) + 1) / 7));
  if (b.id === 'P1') {
    // PetrIA: quedan 138,5 h desde el 12 dic (las ~55 h de antes quedan en el historial).
    if (x.horas !== 138.5) throw new Error('PetrIA tiene que quedar en 138,5 h');
    b.horas = 138.5;
    b.restante = { horas: 138.5, desde: INICIO };
  } else if (x.horas != null && b.horas != null && x.horas !== b.horas) throw new Error(`${b.id}: ${x.horas} h en el doc y ${b.horas} h en los datos`);
  for (const c of b.certs ?? []) {
    c.examen = llevar(c.examen, v, n);
    c.plan = c.plan.map((p) => ({ ...p, fecha: llevar(p.fecha, v, n) }));
    if (c.miniProyecto) c.miniProyecto.fecha = llevar(c.miniProyecto.fecha, v, n);
  }
  if (b.ingles?.examen) b.ingles.examen.semana = [n.inicio, n.fin];
  if (b.hitos?.length) {
    if (b.hitos.length !== x.hitos.length) throw new Error(`${b.id}: ${b.hitos.length} hitos y el doc trae ${x.hitos.length}`);
    b.hitos.forEach((h, i) => { const d = x.hitos[i]; h.inicio = d.inicio; h.fin = d.fin; h.dias = [entre(n.inicio, d.inicio) + 1, entre(n.inicio, d.fin) + 1]; });
  }
}
// Los exámenes se reservan el día en que empieza el bloque anterior.
const ini = (id) => nuevo.get(id).inicio;
const previoDe = (id) => ORDEN[ORDEN.indexOf(id) - 1];
for (const b of PE.bloques) for (const c of b.certs ?? []) if (c.reserva) c.reserva = ini(previoDe(b.id));
if (PE.bloques.find((b) => b.id === 'E4').ingles?.examen) PE.bloques.find((b) => b.id === 'E4').ingles.examen.reserva = ini('E3');
const dm = (s) => { const [, m, d] = s.split('-').map(Number); return `${d} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m - 1]}`; };
const ventana = (id) => `${dm(nuevo.get(id).inicio)}–${dm(nuevo.get(id).fin)}`;
PE.recordatorios = [
  { id: 'reserva-claude-gh', texto: `Book Claude Architect + GitHub Foundations exams for ${ventana('CW1')} (keep any booking you already made)`, fecha: ini('P1'), certs: ['claude-architect', 'gh-foundations'], regla: 'previous block starts (PetrIA)' },
  { id: 'reserva-ai103', texto: `Book the Azure AI-103 exam for ${ventana('CW2')}`, fecha: ini('P2'), certs: ['ai-103'], regla: 'previous block starts (VitalIA)' },
  { id: 'reserva-cw3', texto: `Book AWS MLA + GitHub Actions exams for ${ventana('CW3')}`, fecha: ini('W1'), certs: ['aws-mla', 'gh-actions'], regla: 'previous block starts (Math W1)' },
  { id: 'reserva-cw4', texto: `Book AWS SAA + Prometheus exams for ${ventana('CW4')}`, fecha: ini('P3'), certs: ['aws-saa', 'prometheus'], regla: 'previous block starts (AgrIA)' },
  { id: 'reserva-cambridge', texto: `Book Cambridge C1 Advanced for the E#4 window (${ventana('E4')})`, fecha: ini('E3'), regla: 'the previous block starts (the slots fill up)' },
  { id: 'reserva-cw8', texto: `Book AWS GenAI Pro + Claude Developer exams for ${ventana('CW8')}`, fecha: ini('P5'), certs: ['aws-genai-pro', 'claude-dev'], regla: 'previous block starts (PetrIA Guard)' },
];
// Etapa y fases.
const fin1 = nuevo.get('COL').fin;
const sumaBase = PE.bloques.filter((b) => b.etapa === 1).reduce((s, b) => s + b.base, 0);
PE.etapas = [{ ...PE.etapas[0], inicio: INICIO, fin: fin1, semanasBase: sumaBase }];
const FASES = { F1: ['P1', 'E2'], F2: ['W1', 'E4'], F3: ['P4', 'P0B'], F4: ['P5', 'CW8'], F5: ['W2', 'P8'] };
for (const f of PE.fases) { const [a, b] = FASES[f.id]; f.inicio = nuevo.get(a).inicio; f.fin = nuevo.get(b).fin; }
PE.capacidad.extras = []; // la v0.1 de Alawys corre en el bloque de fondo: PetrIA no pierde la hora
PE.plan = 'v14';

// ——— proyectos-v7.json y v12-2.json: versiones y límites ———
const corre = (d) => suma(d, DESPLAZO);
const vistas = new Map();
for (const [id, x] of nuevo) {
  const pv = PV7.proyectos[id];
  if (!pv || !x.versiones.length) continue;
  for (const nv of x.versiones) {
    const v = pv.versiones.find((y) => y.id === nv.id);
    if (!v) throw new Error(`${id}: sin versión ${nv.id}`);
    vistas.set(`${id}:${nv.id}`, { antes: { inicio: v.inicio, fin: v.fin }, ahora: nv });
    v.inicio = nv.inicio; v.fin = nv.fin;
    if (v.deadline) v.deadline = corre(v.deadline);
  }
}
// PetrIA: los lotes de cada versión caen en proporción dentro de su ventana nueva; los límites corren igual.
const p1 = PE.bloques.find((b) => b.id === 'P1');
for (const l of p1.lotes ?? []) {
  const w = vistas.get(`P1:${l.version}`);
  if (!w) continue;
  const dias = habiles(w.ahora.inicio, w.ahora.fin);
  const n = Math.max(1, entre(w.antes.inicio, w.antes.fin));
  const i = Math.min(n, Math.max(0, entre(w.antes.inicio, l.estimado)));
  l.estimado = dias[Math.round((i * (dias.length - 1)) / n)];
  if (l.deadline) l.deadline = corre(l.deadline);
}
PV7.plan = 'v14';
for (const [id, d] of Object.entries(V.detalle)) {
  for (const v of d.versiones ?? []) {
    const o = PV7.proyectos[id]?.versiones?.find((y) => y.id === v.id);
    if (!nuevo.has(id) || !o) continue;
    v.inicio = o.inicio; v.fin = o.fin;
    if (o.deadline) v.deadline = o.deadline; else delete v.deadline;
  }
}
if (V.detalle.P1) V.detalle.P1.notaAlcance = 'v14: 138.5 h left from 12 Dec (the ~55 h done before stay in the history)';

// ——— §5: apps secundarias ———
const sec5 = seccion('## 5.', '## 6.');
const IDS = ['julia', 'hangar', 'draftly', 'handyx', 'clip-studio', 'roofy', 'amazon-v2', 'stripe-v2', 'uber-v2', 'notion-v2', 'spotify-v2', 'cursor-v2'];
const apps = [];
for (const linea of sec5.split('\n')) {
  const m = linea.match(/^(\d+) (.+)$/);
  if (!m) continue;
  const partes = m[2].replace(/ \([^)]*\)$/, '').split(' · ').map((x) => x.trim());
  const r = rango(partes[1], INICIO);
  let pv = r.inicio;
  const versiones = partes.slice(2).map((p) => {
    const v = p.match(/^v(\d\.\d) (.+)$/);
    if (!v) throw new Error(`app ${partes[0]}: versión ilegible "${p}"`);
    const rv = rango(v[2], pv); pv = suma(rv.fin, 1);
    return { id: v[1], ...rv };
  });
  if (versiones.length !== 3 || versiones[0].inicio !== r.inicio || versiones[2].fin !== r.fin) throw new Error(`app ${partes[0]}: las versiones no cubren ${r.inicio}–${r.fin}`);
  apps.push({ n: Number(m[1]), nombre: partes[0], ...r, versiones });
}
if (apps.length !== 12) throw new Error(`el §5 trae ${apps.length} apps (se esperan 12)`);
const DRAFTLY = {
  id: 'draftly', nombre: 'Draftly',
  descripcion: 'A hiring platform that Claude Code agents build and run in the background: CV parser, explainable candidate ranking, candidate RAG, job portals and a Kanban pipeline, as a monorepo generated with Alawys.',
  valor: 'A hiring team gets a ranked and explained shortlist, blind skill tests and an auditable decision trail, with a human approving every automated step.',
  diferencial: 'Explainable ranking, blind tests, a hash-chained audit trail and a bias report; v3.0 reuses the calls, the board and the sandbox of Hangar.',
  rol: 'Backend / Platform Engineer', peso: 'high',
  empresas: ['Greenhouse', 'Ashby', 'Lever', 'Workday', 'Deel'],
  stack: { dev: 'Go (gateway, realtime), Java (pipeline-core), Keycloak, .NET (bias report), LangGraph, Postgres, Alawys monorepo', staging: '', prod: '' },
  versiones: [
    { entregables: ['Monorepo with Alawys', 'Gateway in Go', 'Identity with Keycloak', 'pipeline-core in Java', 'CV parser', 'Explainable ranking', 'Candidate RAG', 'Portals', 'Kanban'], revisionForeground: ['seguridad', 'datos personales'] },
    { entregables: ['Blind tests', 'PWA', 'Micro frontends', 'Realtime in Go', 'Simple Team Builder'], revisionForeground: ['datos personales'] },
    { entregables: ["Reuses Hangar's calls, board and sandbox", 'Automatic notes with citations', 'Audit with chained hash', 'Bias report in .NET', 'LangGraph orchestrator with human approval'], revisionForeground: ['seguridad', 'datos personales'] },
  ],
};
const previas = new Map(V.secundarias.map((s) => [s.id, s]));
V.secundarias = apps.map((a, i) => {
  const id = IDS[i];
  const base = id === 'draftly' ? { ...DRAFTLY, conAlawys: true } : previas.get(id);
  if (!base) throw new Error(`sin la app previa de ${a.nombre}`);
  const versiones = a.versiones.map((v, k) => (id === 'draftly' ? { id: v.id, inicio: v.inicio, fin: v.fin, ...DRAFTLY.versiones[k] } : { ...base.versiones.find((y) => y.id === v.id), inicio: v.inicio, fin: v.fin }));
  const { versiones: _v, inicio: _i, fin: _f, ...ficha } = base;
  void _v; void _i; void _f;
  return { id, nombre: base.nombre, inicio: a.inicio, fin: a.fin, versiones, ...ficha };
});
// Los pilotos: desde el 2 oct la pista secundaria prueba afuera lo que ya se construyó.
const pil = previas.get('pilotos');
V.secundarias.push({ ...pil, inicio: '2027-10-02', fin: fin1, versiones: [{ ...pil.versiones[0], inicio: '2027-10-02', fin: fin1 }] });
if (V.secundarias.find((s) => s.id === 'cursor-v2').fin !== '2027-10-01') throw new Error('Cursor v2 tiene que cerrar el 1 oct');
V.backlog = [...(V.backlog ?? []), { nombre: 'Draftly 2 (own Rust, MCP servers, Control panel, Kotlin, Tauri desktop, campaigns, consultancy modules)', destacado: false }];

// ——— §6: slots comerciales ———
const sec6 = seccion('## 6.', '## 7.');
const previosC = new Map(V.comerciales.map((c) => [c.n, c]));
const comerciales = [];
for (const linea of sec6.split('\n')) {
  const m = linea.match(/^#(\d+) (.+)$/);
  if (!m) continue;
  const n = Number(m[1]);
  const t = m[2].split(' · ').map((x) => x.trim());
  const r = rango(t[1], INICIO);
  const finBuild = suma(r.inicio, 6);
  const corto = r.fin <= finBuild;
  const txtB = t.find((x) => /^build/.test(x)) ?? '';
  if (/^build only/.test(txtB) && !corto) throw new Error(`slot #${n}: dice "build only" pero dura más de 7 días`);
  const bd = txtB.match(/^build (\d[^,]*)/);
  if (bd) { const rb = rango(bd[1], r.inicio); if (rb.inicio !== r.inicio || rb.fin !== (corto ? r.fin : finBuild)) throw new Error(`slot #${n}: el build del doc (${rb.inicio}–${rb.fin}) no son los 7 primeros días`); }
  const sd = txtB.match(/sell from (\d{1,2} \w{3})/);
  if (sd) { const rs = rango(sd[1], finBuild); if (rs.fin !== suma(finBuild, 1)) throw new Error(`slot #${n}: la venta del doc arranca el ${rs.fin} y le toca el ${suma(finBuild, 1)}`); }
  const prev = previosC.get(n);
  if (!prev) throw new Error(`sin el slot #${n}`);
  comerciales.push({ ...prev, inicio: r.inicio, fin: r.fin });
}
if (comerciales.length !== 8) throw new Error(`el §6 trae ${comerciales.length} slots (se esperan 8)`);
V.comerciales = comerciales;

// ——— §7: herramientas ———
const sec7 = seccion('## 7.', '## 8.');
const lineas7 = sec7.split('\n').filter((l) => l.startsWith('- ')).map((l) => l.slice(2).split(' · '));
const fecha7 = (nombre) => { const l = lineas7.find((x) => x[0].startsWith(nombre)); if (!l) throw new Error(`el §7 no trae ${nombre}`); return rango(l[1].replace(/\(.*$/, '').replace(/^~/, ''), INICIO); };
const H = (id) => V.herramientas.find((h) => h.id === id);
const al = H('alawys');
const v01 = fecha7('Alawys v0.1');
Object.assign(al.versiones.find((v) => v.id === '0.1'), { fecha: v01.inicio, hasta: v01.fin });
al.versiones.find((v) => v.id === '0.2').fecha = fecha7('Alawys v0.2').inicio;
H('preview-sandbox').versiones[0].fecha = fecha7('preview-sandbox').inicio;
H('preview-sandbox').versiones[0].origen = 'draftly';
H('preview-sandbox').desde = 'Hangar';
// rag-cite: propuesta sin confirmar, sale de Constelación (RAG con citas).
const rag = fecha7('rag-cite');
V.herramientas.push({
  id: 'rag-cite', nombre: 'rag-cite', paquete: 'rag-cite', registro: 'npm', kind: 'standalone', licencia: 'MIT', desde: 'Constelación',
  aConfirmar: true,
  versiones: [{ id: '1.0', origen: 'P0B', donde: 'fecha', fecha: rag.inicio, linea: 'Proposal, unconfirmed: retrieval with citations, extracted from Constelación (RAG with citations and evals).' }],
});

// ——— la línea de fondo de cada bloque ———
const solapa = (a, b) => a.inicio <= b.fin && b.inicio <= a.fin;
V.fondo = {};
for (const b of PE.bloques.filter((x) => x.fechas && !CONSERVAR.has(x.id))) {
  const w = b.fechas;
  const secs = V.secundarias.flatMap((s) => {
    const vs = s.versiones.filter((v) => solapa(v, w));
    if (!vs.length) return [];
    return [{ app: s.piloto ? 'Pilots' : s.nombre, version: s.piloto ? '' : vs.length === 1 ? vs[0].id : `${vs[0].id}–${vs[vs.length - 1].id}` }];
  });
  const slot = V.comerciales.find((c) => solapa(c, w));
  const fondo = { secundaria: secs.length ? secs : 'libre', comercial: slot ? slot.n : null };
  if (slot) {
    const corto = slot.fin <= suma(slot.inicio, 6);
    const bu = solapa({ inicio: slot.inicio, fin: corto ? slot.fin : suma(slot.inicio, 6) }, w);
    const ve = corto ? false : solapa({ inicio: suma(slot.inicio, 7), fin: slot.fin }, w);
    fondo.faseComercial = bu && ve ? 'build + sell' : ve ? 'sell' : 'build';
  }
  V.fondo[b.id] = fondo;
}
V.recordatorios = [{ id: 'v14-alawys', fecha: INICIO, texto: 'Alawys v0.1 starts today (12–18 Dec): presets web-next, mern and petria, built in the background block.' }];
V.plan = 'v14';
V.fuente = 'docs/prompts/plan-v14.md';

// ——— §8: hitos, peso y recordatorios (data/v13.json) ———
const sec8 = seccion('## 8.', '## 9.');
const trim = sec8.match(/Quarterly reviews: (.+?)\./)[1].split(', ').map((x) => rango(x, INICIO).fin);
if (trim.length !== 4) throw new Error('el §8 trae que haber 4 revisiones trimestrales');
V13.vida.revisiones = V13.vida.revisiones.map((r, i) => ({ ...r, fecha: trim[i] }));
const pesos = [...sec8.matchAll(/(\d+) kg \((\d{1,2} \w{3})\)/g)].map((m) => ({ fecha: rango(m[2], INICIO).fin, kg: Number(m[1]) }));
if (pesos.length !== 3 || pesos.map((p) => p.kg).join() !== '97,84,80') throw new Error('el §8 trae el peso de 97, 84 y 80 kg');
V13.vida.peso.puntos = pesos;
const ofertas = sec8.match(/first offer before (\d{1,2} \w{3}) and a USD 3–5k contract before (\d{1,2} \w{3})/);
V13.vida.economico.primeraOferta = rango(ofertas[1], INICIO).fin;
V13.vida.economico.contratoFirmado = rango(ofertas[2], INICIO).fin;
V13.videos.shortsDesde = '2027-03-13';
const [q1, q2, q3] = V13.vida.peso.puntos.map((p) => p.fecha);
V13.recordatorios = [
  { id: 'v13-peso-q1', fecha: q1, texto: 'Weight checkpoint: 97 kg' },
  { id: 'v13-peso-q2', fecha: q2, texto: 'Weight checkpoint: 84 kg' },
  { id: 'v13-peso-q3', fecha: q3, texto: 'Weight checkpoint: 80 kg' },
  { id: 'v13-ventana-3s', fecha: suma(ini('CW1'), 21), texto: 'Three weeks of window template: how many net hours does each block really give? (decide 4.5 or 5 h/day)' },
  { id: 'v13-oferta-1', fecha: V13.vida.economico.primeraOferta, texto: `First-offer check: did you get an offer before ${dm(V13.vida.economico.primeraOferta)}?` },
  { id: 'v13-oferta-2', fecha: V13.vida.economico.contratoFirmado, texto: `Signed-offer check: signed contract of USD 3–5k before ${dm(V13.vida.economico.contratoFirmado)}?` },
];
V13.plan = 'v14';

// ——— plan.json: los hitos ———
const semanaDe = (f) => Math.floor(entre(PL.t0, f) / 7) + 1;
const hito = (id) => PL.hitos.find((h) => h.id === id);
Object.assign(hito('T+0'), { fecha: INICIO, titulo: 'Arranca el plan', texto: 'Día 1: sábado 12 dic 2026' });
Object.assign(hito('T+2'), { fecha: V13.vida.economico.primeraOferta, semana: semanaDe(V13.vida.economico.primeraOferta), titulo: 'Primera oferta', texto: `Revisión del ${dm(V13.vida.economico.primeraOferta)}: primera oferta antes de esta fecha` });
Object.assign(hito('T+12'), { fecha: V13.vida.economico.contratoFirmado, semana: semanaDe(V13.vida.economico.contratoFirmado), titulo: 'Contrato firmado', texto: `Revisión del ${dm(V13.vida.economico.contratoFirmado)}: contrato firmado de USD 3.000 a 5.000 antes de esta fecha` });
Object.assign(hito('T+18'), { fecha: fin1, semana: semanaDe(fin1), titulo: 'Fin del año 1', texto: 'Revisión del 12 dic 2027: cierra el año 1; lo que sigue es el año 2' });
PL.semanas = semanaDe(fin1);

guardar('data/plan-extendido.json', PE);
guardar('data/proyectos-v7.json', PV7);
guardar('data/v12-2.json', V);
guardar('data/v13.json', V13);
guardar('data/plan.json', PL);
console.log(`v14: ${items.length} ítems del 12 dic 2026 al 12 dic 2027, ${V.secundarias.length} apps (con los pilotos), ${V.comerciales.length} slots, ${V.herramientas.length} herramientas.`);
