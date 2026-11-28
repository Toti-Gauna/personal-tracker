#!/usr/bin/env node
/**
 * Plan v13 (28 Nov 2026) · el plan de un año (29 nov 2026 → 29 nov 2027). Lee docs/prompts/plan-v13.md (la fuente de verdad) y lleva los
 * datos de v12.4 a v13, una sola vez (si el plan ya es v13, no hace nada):
 *  - data/plan-extendido.json: los 20 ítems del §7 con sus fechas y horas (19 bloques + la consolidación de 7 días); lo demás pasa al
 *    "backlog del año 2" (`anio2`: mismo orden, sin fechas); las 5 fases; las capacidades por plantilla; los días libres; los recordatorios
 *    de reserva de exámenes; la matemática (hitos con sus fechas y horas) y el inglés (4,5 h por día).
 *  - data/proyectos-v7.json: las versiones de cada proyecto con sus fechas nuevas (los del año 2, sin fechas).
 *  - data/v12-2.json: las 11 apps secundarias (Hangar entra segunda) y los pilotos, los 8 slots comerciales, las herramientas con sus
 *    fechas, la línea BACKGROUND de cada bloque y los recordatorios.
 *  - data/v13.json (nuevo): plantillas de capacidad, videos, peso, revisiones trimestrales, "Modo empleo" y "Mejora 48h".
 *  - data/plan.json: los hitos pasan a ser fechas de revisión (T+2: primera oferta, T+12: contrato firmado, T+18: fin del año 1).
 *
 * Uso: node scripts/plan-v13.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const leer = (p) => JSON.parse(readFileSync(join(RAIZ, p), 'utf8'));
const guardar = (p, o) => writeFileSync(join(RAIZ, p), `${JSON.stringify(o, null, 1)}\n`);
const MD = readFileSync(join(RAIZ, 'docs/prompts/plan-v13.md'), 'utf8');
const PE = leer('data/plan-extendido.json');
const PV7 = leer('data/proyectos-v7.json');
const V = leer('data/v12-2.json');
const PL = leer('data/plan.json');

if (PE.plan === 'v13') { console.log('Los datos ya son v13: no hay nada que migrar.'); process.exit(0); }

// ——— fechas ———
const MES = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
const iso = (y, m, d) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
const ms = (s) => Date.parse(`${s}T00:00:00Z`);
const suma = (s, n) => new Date(ms(s) + n * 864e5).toISOString().slice(0, 10);
const entre = (a, b) => Math.round((ms(b) - ms(a)) / 864e5);
const punto = (s) => {
  const x = s.trim().match(/^(\d{1,2})(?:\s+([A-Za-z]{3}))?(?:\s+(\d{4}))?$/);
  if (!x) throw new Error(`fecha ilegible: "${s}"`);
  return { d: Number(x[1]), m: x[2] ? MES[x[2].toLowerCase()] : undefined, y: x[3] ? Number(x[3]) : undefined };
};
/**
 * "29 Nov–22 Dec 2026", "23 Dec–3 Jan 2027", "4–15 Jan", "→5 Dec": el año del final manda; sin año, el primer día que no queda antes de
 * `previo`; sin mes, el del contexto (el de `previo`, o el siguiente si el día ya pasó).
 */
function rango(s, previo) {
  const [a, b] = s.replace(/\(.*?\)|\[.*?\]/g, '').replace('→', '').trim().split(/\s*–\s*/);
  const A = a ? punto(a) : null;
  const B = punto(b ?? a);
  const pm = previo ? Number(previo.slice(5, 7)) : 1;
  const py = previo ? Number(previo.slice(0, 4)) : 2026;
  let mA; let yA; let mB; let yB;
  if (B.y != null) { yB = B.y; mB = B.m ?? A?.m ?? pm; }
  else if (B.m != null) { mB = B.m; yB = py; if (previo && iso(yB, mB, B.d) < previo) yB += 1; }
  else { // sin mes en el final: el del contexto (el del principio, o el siguiente si el día ya pasó)
    mA = A?.m ?? pm; yA = A?.y ?? py;
    if (previo && A && iso(yA, mA, A.d) < previo) { mA += 1; if (mA > 12) { mA = 1; yA += 1; } }
    mB = mA; yB = yA;
  }
  if (A) {
    mA = A.m ?? (A.d <= B.d ? mB : (mB === 1 ? 12 : mB - 1));
    yA = A.y ?? (mA > mB ? yB - 1 : yB);
  }
  const out = { inicio: A ? iso(yA, mA, A.d) : null, fin: iso(yB, mB, B.d) };
  if (out.inicio && out.fin < out.inicio) throw new Error(`rango al revés: "${s}" → ${out.inicio}–${out.fin}`);
  return out;
}

// ——— los días libres fijos de v13 y los días de cada ventana ———
const FIJAS = [
  { inicio: '2026-12-25', fin: '2026-12-25', nombre: 'Christmas' },
  { inicio: '2027-01-01', fin: '2027-01-01', nombre: 'New Year' },
];
const libre = (d) => FIJAS.some((f) => d >= f.inicio && d <= f.fin);
const habiles = (a, b) => { const out = []; for (let d = a; d <= b; d = suma(d, 1)) if (!libre(d)) out.push(d); return out; };
/** Una fecha de la ventana vieja llevada, en proporción, a los días hábiles de la nueva. */
const llevar = (d, viejo, nuevoR) => {
  const w = habiles(nuevoR.inicio, nuevoR.fin);
  const n = Math.max(1, entre(viejo.inicio, viejo.fin));
  const i = Math.min(n, Math.max(0, entre(viejo.inicio, d)));
  return w[Math.round((i * (w.length - 1)) / n)];
};

// ——— §7: los 20 ítems ———
const sec7 = MD.slice(MD.indexOf('## 7.'), MD.indexOf('## 8.'));
const ORDEN = [
  ['P1', /^PetrIA$/], ['CW1', /^Cert V1$/], ['E1', /^English E#1$/], ['P2', /^VitalIA$/], ['CW2', /^Cert V2$/], ['E2', /^English E#2$/],
  ['W1', /^Math W1$/], ['CW3', /^Cert V3$/], ['E3', /^English E#3$/], ['P3', /^AgrIA$/], ['CW4', /^Cert V4$/], ['E4', /^English E#4 \+ Cambridge C1$/],
  ['P4', /^Antena$/], ['J5', /^Brand\/job search E#5 \+ interviews$/], ['P0B', /^Constelación$/], ['P5', /^PetrIA Guard$/], ['CW8', /^Cert V8$/],
  ['W2', /^Math W2$/], ['P8', /^AdversarIA$/], ['COL', /^Consolidation \+ external test$/],
];
const items = [];
let previo = null;
for (const linea of sec7.split('\n')) {
  const m = linea.match(/^(\d+)\. (.+)$/);
  if (!m) continue;
  const partes = m[2].split(' · ').map((x) => x.trim());
  const nombre = partes[0];
  const i = Number(m[1]) - 1;
  if (!ORDEN[i] || !ORDEN[i][1].test(nombre)) throw new Error(`§7 #${m[1]}: "${nombre}" no es lo que espera el script`);
  const iR = partes.findIndex((p, k) => k > 0 && /(\d{1,2}(?:\s+[A-Za-z]{3})?)\s*–\s*\d{1,2}\s+[A-Za-z]{3}/.test(p) && !/^(\d\.\d|[A-Za-zÁ-ú+ ]+ \d)/.test(p.replace(/^\d+ h.*/, '')) || /^\d{1,2}\s+[A-Za-z]{3}(\s+\d{4})?\s*–/.test(p) || /^\d{1,2}\s*–\s*\d{1,2}\s+[A-Za-z]{3}/.test(p));
  const horasP = partes.find((p) => /^[\d.]+ h\b/.test(p));
  const r = rango(partes[iR], previo);
  previo = r.fin;
  const it = { id: ORDEN[i][0], nombre, tipo: partes[1]?.length === 1 ? partes[1] : null, horas: horasP ? Number(horasP.match(/^[\d.]+/)[0]) : null, ...r, versiones: [], hitos: [] };
  let pv = r.inicio;
  for (const p of partes.slice(iR + 1)) {
    const v = p.match(/^(\d\.\d)\s+(.+)$/);
    if (v) { const rv = rango(v[2], pv); const inicio = rv.inicio ?? pv; /* "→5 Dec": solo el fin cambia, el inicio queda como estaba */ it.versiones.push({ id: v[1], inicio, fin: rv.fin, soloFin: !rv.inicio || /^→/.test(v[2].trim()) }); pv = suma(rv.fin, 1); continue; }
    const h = p.match(/^(.+?)\s+(\d{1,2}.*?)\s*\((\d+) h\)$/);
    if (h) { const rh = rango(h[2], pv); it.hitos.push({ nombre: h[1], inicio: rh.inicio, fin: rh.fin, horas: Number(h[3]) }); pv = suma(rh.fin, 1); }
  }
  items.push(it);
}
if (items.length !== 20) throw new Error(`el §7 trae ${items.length} ítems (se esperan 20)`);
const nuevo = new Map(items.map((x) => [x.id, x]));
// El primer ítem arranca el 29 nov, pero el bloque de PetrIA conserva su inicio (21 nov): las ~55 h hechas quedan en su historial.
const PETRIA_RESTA = { horas: nuevo.get('P1').horas, desde: nuevo.get('P1').inicio };
nuevo.get('P1').inicio = '2026-11-21';
nuevo.get('P1').horas = 193.5;

// ——— plan-extendido.json: lo que queda en el año 1 y lo que pasa al año 2 ———
const viejos = new Map(PE.bloques.map((b) => [b.id, b]));
const fechasViejas = new Map(PE.bloques.map((b) => [b.id, b.fechas ? { ...b.fechas } : null]));
// P0 (Constelación v1, con tus metas de siempre) y PetrIA v0 (archivado) se quedan donde estaban: no se tocan ni se estacionan.
const CONSERVAR = new Set(['P0', 'P1V0']);
const parkeados = PE.bloques.filter((b) => !nuevo.has(b.id) && !CONSERVAR.has(b.id));
const FASE_DE = { P1: 'F1', CW1: 'F1', E1: 'F1', P2: 'F1', CW2: 'F1', E2: 'F1', W1: 'F2', CW3: 'F2', E3: 'F2', P3: 'F2', CW4: 'F2', E4: 'F2', P4: 'F3', J5: 'F3', P0B: 'F3', P5: 'F4', CW8: 'F4', W2: 'F5', P8: 'F5', COL: 'F5' };
const dias2 = (inicioVentana, inicio, fin) => [entre(inicioVentana, inicio) + 1, entre(inicioVentana, fin) + 1];

const anio2Bloques = [];
for (const b of parkeados) {
  const { fechas: _f, roadmap: _r, ...resto } = b;
  void _f; void _r;
  anio2Bloques.push({ ...resto, ...(resto.fase ? { fase: `A2-${resto.fase}` } : {}) });
}
const activos = [];
for (const b of PE.bloques) {
  const x = nuevo.get(b.id);
  if (!x) { if (CONSERVAR.has(b.id)) activos.push(b); continue; }
  const v = fechasViejas.get(b.id);
  const n = { inicio: x.inicio, fin: x.fin };
  b.fechas = n;
  delete b.roadmap;
  if (x.horas != null) b.horas = x.horas;
  b.fase = FASE_DE[b.id];
  // `base` son las semanas nominales del bloque (las usa el motor viejo para repartir el atraso): ahora salen de sus fechas.
  b.base = Math.max(1, Math.round((entre(x.inicio, x.fin) + 1) / 7));
  b.extra = 0; b.extraPlataforma = 0; b.extraArquitectura = 0;
  if (b.id === 'P1') b.restante = { ...PETRIA_RESTA };
  // Certificaciones: el examen y el día por día, en proporción.
  for (const c of b.certs ?? []) {
    c.examen = llevar(c.examen, v, n);
    c.plan = c.plan.map((p) => ({ ...p, fecha: llevar(p.fecha, v, n) }));
    if (c.miniProyecto) c.miniProyecto.fecha = llevar(c.miniProyecto.fecha, v, n);
  }
  // La V2 ya no lleva Databricks (opcional, año 2): queda solo AI-103.
  if (b.id === 'CW2') {
    const dbx = b.certs.find((c) => c.id === 'databricks-genai');
    b.certs = b.certs.filter((c) => c.id !== 'databricks-genai');
    if (dbx) anio2Bloques.push({ id: 'CWDBX', etapa: 1, tipo: 'cert', nombre: 'Databricks GenAI (optional)', base: 1, extra: 0, extraPlataforma: 0, extraArquitectura: 0, fase: 'A2-F2', horas: dbx.horas, certs: [dbx], nota: 'Optional; parked from Cert V2 (v13)' });
  }
  // Inglés: 4,5 h de inglés por día (la plantilla de ventana); el Cambridge C1 va en la ventana de E#4.
  if (b.ingles) {
    b.ingles.reparto = { lv: { ingles: 4.5 }, finde: { ingles: 4.5 } };
    if (b.ingles.examen?.semana) { b.ingles.examen.semana = [n.inicio, n.fin]; b.ingles.examen.reserva = '2027-05-01'; }
  }
  // Matemática: los hitos con las fechas y las horas del doc.
  if (b.hitos?.length) {
    if (b.hitos.length !== x.hitos.length) throw new Error(`${b.id}: ${b.hitos.length} hitos y el doc trae ${x.hitos.length}`);
    b.hitos.forEach((h, i) => {
      const d = x.hitos[i];
      h.inicio = d.inicio; h.fin = d.fin; h.horas = d.horas; h.dias = dias2(n.inicio, d.inicio, d.fin);
    });
  }
  activos.push(b);
}
// Quién habilita a quién (las ventanas van antes del proyecto que las pide); W3 pasó al año 2.
const act = new Map(activos.map((b) => [b.id, b]));
act.get('W1').mate.habilita = ['P3'];
act.get('W2').mate.habilita = ['P8'];
act.get('P8').dependeDe = ['W2'];
for (const b of activos) if (b.dependeDe) b.dependeDe = b.dependeDe.filter((d) => act.has(d));
act.get('J5').nombre = 'Brand/job search E#5';
act.get('COL').nombre = 'Consolidation + external test';
act.get('COL').que = 'Seven days to absorb delays and run the external test of what was built (minimum 3 days).';
PE.bloques = activos;

// ——— etapas y fases ———
const etapa1 = PE.etapas.find((e) => e.n === 1);
const etapasViejas = PE.etapas.filter((e) => e.n !== 1);
const fasesViejas = PE.fases;
const suma1 = (k) => activos.reduce((s, b) => s + (b[k] ?? 0), 0);
PE.etapas = [{ ...etapa1, nombre: 'Year 1', inicio: '2026-11-21', fin: '2027-11-29', semanasBase: suma1('base'), semanasExtra: 0, semanasPlataforma: 0, semanasArquitectura: 0 }];
const faseDe = (id) => fasesViejas.find((f) => f.id === id);
const mk = (id, base, nombre, inicio, fin) => ({ ...base, id, etapa: 1, nombre, inicio, fin });
PE.fases = [
  mk('F1', faseDe('F1'), 'AI Full-stack Engineer', '2026-11-21', '2027-02-24'),
  mk('F2', faseDe('F2'), 'ML Engineer', '2027-02-25', '2027-07-01'),
  mk('F3', faseDe('F3'), 'Systems / Realtime', '2027-07-02', '2027-08-13'),
  mk('F4', faseDe('F4'), 'DevSecOps / Platform', '2027-08-14', '2027-09-23'),
  mk('F5', faseDe('F6'), 'Math for ML + AI Security', '2027-09-24', '2027-11-22'),
];
const fasesAnio2 = fasesViejas.filter((f) => !['F1', 'F2', 'F3', 'F4'].includes(f.id)).map((f) => ({ ...f, id: `A2-${f.id}` }));
// Las fases viejas F1–F4 que quedaron con bloques del año 2 se repiten ahí con su nombre viejo para no perder su salida y su mercado.
const fasesParcial = ['F2', 'F3', 'F4'].map((id) => ({ ...faseDe(id), id: `A2-${id}`, inicio: undefined, fin: undefined })).map((f) => { delete f.inicio; delete f.fin; return f; });
const perfiles = PE.perfilesHito;
PE.perfilesHito = perfiles.filter((p) => act.has(p.despues));

PE.anio2 = {
  nota: 'Backlog del año 2 (v13): lo que quedó fuera del año 1, con su orden de v12.4 y sin fechas. Nada se borró: sus fichas, versiones y tildes siguen guardados.',
  etapas: etapasViejas,
  fases: [...fasesParcial, ...fasesAnio2],
  bloques: anio2Bloques,
  perfilesHito: perfiles.filter((p) => !act.has(p.despues)),
};

// ——— capacidad ———
PE.capacidad = {
  plantillas: { proyecto: { lv: 5.5, finde: 7.5 }, ventana: { lv: 4.5, finde: 4.5 } },
  pausasDiciembre: [],
  inicioTrabajoDias: null,
  fijas: FIJAS,
  extras: [{ inicio: '2026-12-05', fin: '2026-12-11', horas: 1, bloque: 'P1', nombre: 'Alawys v0.1' }],
};

// ——— recordatorios de reserva de exámenes (el día que arranca el bloque anterior) ———
const ini = (id) => nuevo.get(id).inicio;
PE.recordatorios = [
  { id: 'reserva-claude-gh', texto: 'Book Claude Architect + GitHub Foundations exams for 23 Dec–3 Jan (keep any booking you already made)', fecha: '2026-11-29', certs: ['claude-architect', 'gh-foundations'], regla: 'previous block starts (PetrIA)' },
  { id: 'reserva-ai103', texto: 'Book the Azure AI-103 exam for 2–12 Feb', fecha: ini('P2'), certs: ['ai-103'], regla: 'previous block starts (VitalIA)' },
  { id: 'reserva-cw3', texto: 'Book AWS MLA + GitHub Actions exams for 12–30 Apr', fecha: ini('W1'), certs: ['aws-mla', 'gh-actions'], regla: 'previous block starts (Math W1)' },
  { id: 'reserva-cw4', texto: 'Book AWS SAA + Prometheus exams for 1–19 Jun', fecha: ini('P3'), certs: ['aws-saa', 'prometheus'], regla: 'previous block starts (AgrIA)' },
  { id: 'reserva-cambridge', texto: 'Book Cambridge C1 Advanced for the E#4 window (20 Jun–1 Jul)', fecha: ini('E3'), regla: 'seven weeks ahead (the slots fill up)' },
  { id: 'reserva-cw8', texto: 'Book AWS GenAI Pro + Claude Developer exams for 5–23 Sep', fecha: ini('P5'), certs: ['aws-genai-pro', 'claude-dev'], regla: 'previous block starts (PetrIA Guard)' },
];

// ——— proyectos-v7.json: las versiones con sus fechas (las del año 2, sin fechas) ———
const lotesViejos = new Map();
for (const [id, x] of nuevo) {
  const pv = PV7.proyectos[id];
  if (!pv || !x.versiones.length) continue;
  for (const nv of x.versiones) {
    const v = pv.versiones.find((y) => y.id === nv.id);
    if (!v) throw new Error(`${id}: sin versión ${nv.id}`);
    lotesViejos.set(`${id}:${nv.id}`, { inicio: v.inicio, fin: v.fin });
    v.inicio = nv.soloFin ? v.inicio : nv.inicio;
    v.fin = nv.fin;
  }
  // PetrIA: la 1.0 ya pasó (21–25 nov); la 1.1 arrancó el 26 nov y termina el 5 dic.
}
const sinFechas = (v) => { delete v.inicio; delete v.fin; delete v.deadline; };
for (const [id, pv] of Object.entries(PV7.proyectos)) if (!nuevo.has(id) && id !== 'P0') for (const v of pv.versiones ?? []) sinFechas(v);
PV7.plan = 'v13';
// Los lotes de PetrIA: el día estimado va en proporción dentro de la ventana nueva de su versión (los límites no cambian).
{
  const b = act.get('P1');
  for (const l of b.lotes ?? []) {
    const o = lotesViejos.get(`P1:${l.version}`);
    const nv = PV7.proyectos.P1.versiones.find((y) => y.id === l.version);
    if (!o || !nv || (o.inicio === nv.inicio && o.fin === nv.fin)) continue;
    const w = habiles(nv.inicio, nv.fin);
    const n = Math.max(1, entre(o.inicio, o.fin));
    const i = Math.min(n, Math.max(0, entre(o.inicio, l.estimado)));
    l.estimado = w[Math.round((i * (w.length - 1)) / n)];
  }
}

// ——— v12-2.json: detalle por proyecto ———
for (const [id, d] of Object.entries(V.detalle)) {
  const pv = PV7.proyectos[id];
  for (const v of d.versiones ?? []) {
    const o = pv?.versiones?.find((y) => y.id === v.id);
    if (!nuevo.has(id)) { sinFechas(v); continue; }
    if (o) { v.inicio = o.inicio; v.fin = o.fin; if (o.deadline) v.deadline = o.deadline; else delete v.deadline; }
  }
}
if (V.detalle.P1) V.detalle.P1.notaAlcance = 'v13: ~55 h done up to 28 Nov; 138.5 h left (29 Nov–22 Dec)';

// ——— §8.1: apps secundarias ———
const sec81 = MD.slice(MD.indexOf('### 8.1'), MD.indexOf('### 8.2'));
const apps = [];
{
  let pv = '2026-11-26';
  for (const linea of sec81.split('\n')) {
    const m = linea.match(/^(\d+)\. (.+)$/);
    if (!m) continue;
    const partes = m[2].split(' · ').map((x) => x.trim());
    const nombre = partes[0].replace(/^HANGAR.*/, 'Hangar');
    const r = rango(partes[1], pv);
    pv = r.inicio;
    const vs = [];
    let prev = r.inicio;
    for (const x of linea.matchAll(/(?:^|[·.] )v(\d\.\d) (\d{1,2}(?: [A-Za-z]{3})?(?:–\d{1,2})?(?: [A-Za-z]{3})?(?: \d{4})?)/g)) {
      const rv = rango(x[2].replace(/–(\d{1,2})$/, '–$1'), prev);
      vs.push({ id: x[1], inicio: rv.inicio, fin: rv.fin });
      prev = suma(rv.fin, 1);
    }
    apps.push({ n: Number(m[1]), nombre, inicio: r.inicio, fin: r.fin, versiones: vs });
    pv = r.fin;
  }
}
if (apps.length !== 11 || apps.some((a) => a.versiones.length !== 3)) throw new Error(`el §8.1 trae ${apps.length} apps (se esperan 11 con 3 versiones)`);
for (const a of apps) { const d = a.versiones; if (d[0].inicio !== a.inicio || d[2].fin !== a.fin) throw new Error(`${a.nombre}: las versiones no cubren la app (${d[0].inicio}–${d[2].fin} contra ${a.inicio}–${a.fin})`); }
const previas = new Map(V.secundarias.map((s) => [s.nombre.toLowerCase(), s]));
const rev = (...x) => x;
const HANGAR = {
  id: 'hangar', nombre: 'Hangar',
  descripcion: 'A platform for programmers like Teams or Discord with Claude Code built in: channels and threads become tickets, tickets become Claude Code sessions (your own API key) in isolated containers, with a live compiled preview (shared hot reload) and a PR at the end; calls with LiveKit; a Jira-like board synced with GitHub.',
  valor: 'A team talks, ships and reviews in one place, and Claude Code works inside the thread where the work is decided.',
  diferencial: 'Chat → ticket → Claude Code session → live preview → PR, in one flow, with isolated execution and no secrets in the sandbox.',
  rol: 'AI Platform / Full-stack Engineer', peso: 'high',
  empresas: ['GitHub', 'Atlassian', 'Vercel', 'Replit', 'Cursor'],
  stack: { dev: 'Next.js/TS, Node WebSockets, Claude Agent SDK, Postgres + Redis, gVisor containers, LiveKit', staging: '', prod: '' },
  versionesTxt: [
    ['1.0', 'workspaces, channels, threads, WebSocket chat', []],
    ['2.0', 'Claude Code sessions per thread, live preview sandbox', ['seguridad']],
    ['3.0', 'calls (LiveKit), board + GitHub sync, hardening', ['seguridad', 'datos personales']],
  ],
};
const IDS = ['julia', 'hangar', 'handyx', 'clip-studio', 'roofy', 'amazon-v2', 'stripe-v2', 'uber-v2', 'notion-v2', 'spotify-v2', 'cursor-v2'];
V.secundarias = apps.map((a, i) => {
  const id = IDS[i];
  const p = id === 'hangar' ? null : previas.get(a.nombre.toLowerCase()) ?? V.secundarias.find((s) => s.id === id);
  if (id !== 'hangar' && !p) throw new Error(`sin la app previa de ${a.nombre}`);
  const versiones = a.versiones.map((v, k) => {
    if (id === 'hangar') { const [vid, linea, flags] = HANGAR.versionesTxt[k]; return { id: vid, inicio: v.inicio, fin: v.fin, entregables: linea.split(/,\s*/), ...(flags.length ? { revisionForeground: flags } : {}) }; }
    const o = p.versiones.find((y) => y.id === v.id);
    return { ...o, inicio: v.inicio, fin: v.fin };
  });
  const base = id === 'hangar' ? HANGAR : p;
  const { versionesTxt: _t, versiones: _v, inicio: _i, fin: _f, ...ficha } = base;
  void _t; void _v; void _i; void _f;
  return { id, nombre: a.nombre, inicio: a.inicio, fin: a.fin, versiones, ...ficha, ...(id === 'julia' ? {} : { conAlawys: true }) };
});
// Los pilotos: desde el 26 ago la pista secundaria prueba afuera lo que ya se construyó.
V.secundarias.push({
  id: 'pilotos', nombre: 'Pilots', inicio: '2027-08-26', fin: '2027-11-29', piloto: true,
  versiones: [{ id: 'pilot', inicio: '2027-08-26', fin: '2027-11-29', entregables: ['Put what was built in front of real users', 'Collect their feedback', 'Fix what they find'] }],
  descripcion: 'From 26 Aug 2027 the secondary track becomes pilots: an external test of what has been built.', valor: '', diferencial: '', rol: '', peso: '', empresas: [], stack: { dev: '', staging: '', prod: '' },
});

// ——— §8.2: los 8 slots del año 1 (el build y la venta los arma la app: días 1 a 7 y del 8 en adelante) ———
const sec82 = MD.slice(MD.indexOf('### 8.2'), MD.indexOf('## 9.'));
const previosC = new Map(V.comerciales.map((c) => [c.n, c]));
const comerciales = [];
{
  let pv = '2026-12-23';
  for (const linea of sec82.split('\n')) {
    const m = linea.match(/^#(\d+) (.+)$/);
    if (!m) continue;
    const t = m[2].split(' · ').map((x) => x.trim());
    const n = Number(m[1]);
    const r = rango(t[0], pv);
    pv = r.fin;
    const host = t.find((x) => x.startsWith('host '))?.slice(5).replace(/E#/g, 'English E#') ?? '';
    const finBuild = suma(r.inicio, 6);
    const corto = r.fin <= finBuild;
    const build = corto ? { inicio: r.inicio, fin: r.fin } : { inicio: r.inicio, fin: finBuild };
    const venta = corto ? null : { inicio: suma(r.inicio, 7), fin: r.fin };
    const txtB = t.find((x) => /^build/.test(x));
    if (/^build only/.test(txtB) && !corto) throw new Error(`slot #${n}: dice "build only" pero dura más de 7 días`);
    const buildDoc = txtB.match(/^build (\d.+?)(?:,|$)/);
    if (buildDoc) { const rb = rango(buildDoc[1], r.inicio); if (rb.inicio !== build.inicio || rb.fin !== build.fin) throw new Error(`slot #${n}: el build del doc (${rb.inicio}–${rb.fin}) no son los 7 primeros días`); }
    const sellDoc = txtB.match(/sell (\d.+)$/);
    if (sellDoc) { const rs = rango(sellDoc[1], build.fin); if (!venta || rs.inicio !== venta.inicio || rs.fin !== venta.fin) throw new Error(`slot #${n}: la venta del doc (${rs.inicio}–${rs.fin}) no es el resto del slot`); }
    const prev = previosC.get(n);
    if (!prev) throw new Error(`sin el slot #${n} de v12.4`);
    const { build: _b, venta: _v, inicio: _i, fin: _f, ventana: _w, ...resto } = prev;
    void _b; void _v; void _i; void _f; void _w;
    comerciales.push({ n, id: `com-${n}`, inicio: r.inicio, fin: r.fin, ventana: host, ...resto, n2: undefined });
  }
}
if (comerciales.length !== 8) throw new Error(`el §8.2 trae ${comerciales.length} slots (se esperan 8)`);
for (const c of comerciales) delete c.n2;
const slotsAnio2 = V.comerciales.filter((c) => c.n > 8).map((c) => { const { inicio: _i, fin: _f, build: _b, venta: _v, ...resto } = c; void _i; void _f; void _b; void _v; return resto; });
V.comerciales = comerciales;

// ——— herramientas (§6) ———
const H = (id) => V.herramientas.find((h) => h.id === id);
const al = H('alawys');
const alv = (id) => al.versiones.find((v) => v.id === id);
alv('0.2').fecha = '2027-01-16';
const alvAnt = { ...alv('2.0') };
alv('2.0').linea = alvAnt.linea;
H('bkt').versiones[0].fecha = undefined;
// Las que salen en una fecha del §6 sin origen que la derive.
const nuevaPreview = { id: 'preview-sandbox', nombre: '@alawys/preview-sandbox', paquete: '@alawys/preview-sandbox', registro: 'npm', kind: 'extracted', licencia: 'MIT', desde: 'Hangar', versiones: [{ id: '1.0', origen: 'hangar', donde: 'fecha', fecha: '2027-08-11', linea: 'Isolated execution + shared hot-reload preview, extracted from Hangar when Cursor v2 needs it.' }] };
const parked = ['llm-router', 'evals-action', 'usage-meter', 'tour3d'];
const herramientasAnio2 = V.herramientas.filter((h) => parked.includes(h.id));
V.herramientas = V.herramientas.filter((h) => !parked.includes(h.id));
// mcp-ar: v1 y +satélites quedan; v2 y +conjunciones pasan al año 2.
const mcp = H('mcp-ar');
const mcpAnio2 = mcp.versiones.filter((v) => ['v2', '+conjunciones'].includes(v.id));
mcp.versiones = mcp.versiones.filter((v) => !['v2', '+conjunciones'].includes(v.id));
// Las herramientas de proyectos que pasan al año 2 (los orígenes ya no existen en el año 1).
const origenesY1 = new Set([...act.keys(), ...V.secundarias.map((s) => s.id), ...V.comerciales.map((c) => c.id)]);
const herramientasOrigenAnio2 = V.herramientas.filter((h) => h.versiones.some((v) => v.origen && !origenesY1.has(v.origen)));
V.herramientas = V.herramientas.filter((h) => !herramientasOrigenAnio2.includes(h));
for (const h of H('bkt') ? [] : []) void h;
V.herramientas.splice(V.herramientas.findIndex((h) => h.id === 'bkt') + 1, 0, nuevaPreview);
for (const h of V.herramientas) for (const v of h.versiones) if (v.fecha === undefined) delete v.fecha;
delete H('bkt').versiones[0].fecha;
H('bkt').versiones[0].version = '3.0';

// ——— la línea BACKGROUND de cada bloque ———
const solapa = (a, b) => a.inicio <= b.fin && b.inicio <= a.fin;
V.fondo = {};
for (const b of activos) {
  const w = b.fechas;
  const secs = V.secundarias.flatMap((s) => {
    const vs = s.versiones.filter((v) => solapa(v, w));
    if (!vs.length) return [];
    const nombre = s.piloto ? 'Pilots' : s.nombre;
    const version = s.piloto ? '' : vs.length === 1 ? vs[0].id : `${vs[0].id}–${vs[vs.length - 1].id}`;
    return [{ app: nombre, version }];
  });
  const slot = V.comerciales.find((c) => solapa(c, w));
  const fondo = { secundaria: secs.length ? secs : 'libre', comercial: slot ? slot.n : null };
  if (slot) {
    const bu = solapa(slot.venta ? { inicio: slot.inicio, fin: suma(slot.inicio, 6) } : { inicio: slot.inicio, fin: slot.fin }, w);
    const ve = slot.venta ? solapa(slot.venta, w) : false;
    fondo.faseComercial = bu && ve ? 'build + sell' : ve ? 'sell' : 'build';
  }
  V.fondo[b.id] = fondo;
}

// ——— recordatorios de fondo (los de cada slot, 7 y 14 días antes, y los relevos los arma la app) ———
V.recordatorios = [
  { id: 'v13-2026-12-05', fecha: '2026-12-05', texto: 'The PC arrives: start Alawys v0.1 (1 h/day from PetrIA until 11 Dec).' },
  { id: 'v13-2026-12-06', fecha: '2026-12-06', texto: 'Is the background review block enough? Tell me how it feels.' },
];
V.backlog = V.backlog ?? [];
V.anio2 = { comerciales: slotsAnio2, herramientas: [...herramientasAnio2, ...herramientasOrigenAnio2], versionesHerramientas: [{ id: 'mcp-ar', versiones: mcpAnio2 }] };
V.plan = 'v13';
V.fuente = 'docs/prompts/plan-v13.md';

// ——— plan.json: los hitos como fechas de revisión ———
const hito = (id) => PL.hitos.find((h) => h.id === id);
const semanaDe = (f) => Math.floor(entre(PL.t0, f) / 7) + 1;
hito('T+0').titulo = 'Arranca el plan';
Object.assign(hito('T+2'), { fecha: '2027-05-31', semana: semanaDe('2027-05-31'), titulo: 'Primera oferta', texto: 'Revisión del 31 may: primera oferta antes de esta fecha' });
Object.assign(hito('T+12'), { fecha: '2027-08-31', semana: semanaDe('2027-08-31'), titulo: 'Contrato firmado', texto: 'Revisión del 31 ago: contrato firmado de USD 3.000 a 5.000 antes de esta fecha' });
Object.assign(hito('T+18'), { fecha: '2027-11-29', semana: semanaDe('2027-11-29'), titulo: 'Fin del año 1', texto: 'Revisión del 29 nov 2027: cierra el año 1; lo que sigue es el año 2' });
PL.semanas = semanaDe('2027-11-29');

// ——— data/v13.json: lo que es nuevo del v13 ———
const V13 = {
  version: 1, plan: 'v13', fuente: 'docs/prompts/plan-v13.md',
  plantillas: {
    proyecto: { nombre: 'Project week', lv: 5.5, finde: 7.5, fondo: { lv: ['15:00', '17:00'], finde: ['15:00', '17:00'] } },
    ventana: { nombre: 'Window week', lv: 4.5, finde: 4.5, fondo: { lv: ['14:00', '16:00'], finde: ['15:00', '17:00'] }, videosSemana: 11 },
    /** Si el bloque de las 12:00 a las 14:00 rinde 5 h netas (la limpieza se muda), la capacidad de ventana pasa a 5 h por día. */
    ventanaAlternativa: { lv: 5, finde: 5, colchonDias: 21 },
    revisarVentanaTrasSemanas: 3,
  },
  videos: {
    objetivoSemana: 2, plataformas: ['LinkedIn', 'YouTube'], publican: ['martes', 'jueves'], shortsDesde: '2027-02-01',
    series: ['Build in public (JulIA, Hangar, HandyX)', 'Dev técnico → dev para clientes', 'The Lean Startup', 'Blue Ocean Strategy', 'Project demos'],
    estados: ['idea', 'grabado', 'editado', 'subido', 'corregido'],
  },
  vida: {
    peso: { inicio: 110, puntos: [{ fecha: '2027-02-28', kg: 97 }, { fecha: '2027-05-31', kg: 84 }, { fecha: '2027-06-30', kg: 80 }], kgPorSemana: 1 },
    economico: { primeraOferta: '2027-05-31', contratoFirmado: '2027-08-31', fondoDeEmergencia: '3 meses de gastos' },
    personal: ['Abi cada mañana de 08:30 a 10:00', 'Amigos y familia el fin de semana de 17:00 a 21:00'],
    revisiones: [
      { fecha: '2027-02-28', nombre: 'Q1' }, { fecha: '2027-05-31', nombre: 'Q2 · primera oferta' }, { fecha: '2027-08-31', nombre: 'Q3 · contrato firmado' }, { fecha: '2027-11-29', nombre: 'Q4 · fin del año 1' },
    ],
  },
  empleo: {
    horasSemana: 29, lv: 3, finde: 7,
    /** Lo que se cae primero al achicarse la capacidad: búsqueda de marca, certificaciones y Math W3 (año 2). */
    caeraPrimero: [{ tipo: 'busqueda', etiqueta: 'Brand/job search windows' }, { tipo: 'cert', etiqueta: 'Certifications' }, { id: 'W3', etiqueta: 'Math W3' }],
  },
  mejora48h: {
    pasos: [
      { id: 'recon', texto: 'Recon (30 min): public information only', min: 30 },
      { id: 'flujo', texto: 'Build one improved flow with Alawys or agents (in the secondary or commercial block)' },
      { id: 'enlace', texto: 'Private link + 90 s video + 1 page' },
      { id: 'mostrar', texto: 'Show it at the end of the interview' },
    ],
    reglas: ['Public information only', 'No scraping or probing', 'No their code or logos', 'Label "concepto no oficial"', 'Never publish with their brand without permission'],
  },
  recordatorios: [
    { id: 'v13-peso-q1', fecha: '2027-02-28', texto: 'Weight checkpoint: 97 kg' },
    { id: 'v13-peso-q2', fecha: '2027-05-31', texto: 'Weight checkpoint: 84 kg' },
    { id: 'v13-peso-q3', fecha: '2027-06-30', texto: 'Weight checkpoint: 80 kg' },
    { id: 'v13-ventana-3s', fecha: '2027-01-13', texto: 'Three weeks of window template: how many net hours does each block really give? (decide 4.5 or 5 h/day)' },
    { id: 'v13-oferta-1', fecha: '2027-05-31', texto: 'First-offer check: did you get an offer before 31 May?' },
    { id: 'v13-oferta-2', fecha: '2027-08-31', texto: 'Signed-offer check: signed contract of USD 3–5k before 31 Aug?' },
  ],
};

PE.plan = 'v13';
// El backlog del año 2 va en su propio archivo (se carga solo al abrir la página Año 2): así no pesa en la carga inicial.
guardar('data/anio2.json', { nota: 'Backlog del año 2 (v13): lo que quedó fuera del año 1, con su orden de v12.4 y sin fechas. Nada se borró. Se carga recién cuando abrís la página Año 2.', plan: PE.anio2, fondo: V.anio2 });
delete PE.anio2;
delete V.anio2;
guardar('data/plan-extendido.json', PE);
guardar('data/proyectos-v7.json', PV7);
guardar('data/v12-2.json', V);
guardar('data/v13.json', V13);
guardar('data/plan.json', PL);
console.log(`v13: ${PE.bloques.length} bloques en el año 1, ${anio2Bloques.length} en el backlog del año 2, ${V.secundarias.length} apps (con los pilotos), ${V.comerciales.length} slots (+${slotsAnio2.length} en el año 2).`);
