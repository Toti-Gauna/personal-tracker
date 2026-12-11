#!/usr/bin/env node
/**
 * Plan v14 · las cuatro rutinas por defecto ("Rutina 5 am", "6 am", "7 am" y "8 am"). Lee el §3 de docs/prompts/plan-v14.md y suma a
 * data/routines.json 24 rutinas del día: cada preset × semana de proyecto o de ventana × lunes a viernes, sábado y domingo. Los bloques
 * y las tareas salen de las rutinas de v13 (semana-proyecto y semana-ventana); acá solo cambian los horarios. Una sola vez.
 * Uso: node scripts/rutinas-v14.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const RUT = JSON.parse(readFileSync(join(RAIZ, 'data/routines.json'), 'utf8'));
const MD = readFileSync(join(RAIZ, 'docs/prompts/plan-v14.md'), 'utf8');
if (RUT.dayRoutines['r5-proyecto']) { console.log('Las rutinas de v14 ya están: no hay nada que hacer.'); process.exit(0); }

const sec3 = MD.slice(MD.indexOf('## 3.'), MD.indexOf('## 4.'));
const min = (h) => { const [a, b] = h.split(':').map(Number); return a * 60 + b; };
const hh = (m) => { const x = ((m % 1440) + 1440) % 1440; return `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`; };
const clon = (o) => JSON.parse(JSON.stringify(o));
const B = (dia, id) => { const b = RUT.dayRoutines[dia].blocks.find((x) => x.id === id); if (!b) throw new Error(`${dia} no tiene ${id}`); return clon(b); };
// Los bloques de v13, de donde salen las tareas.
const FUENTE = { proyecto: 'semana-proyecto', ventana: 'semana-ventana' };
const FINDE = { proyecto: 'semana-proyecto-finde', ventana: 'semana-ventana-finde' };

const presets = [];
let actual = null;
for (const linea of sec3.split('\n')) {
  const h = linea.match(/^--- RUTINA (\d) AM/);
  if (h) { actual = { id: h[1], dias: {} }; presets.push(actual); continue; }
  const d = linea.match(/^(PROYECTO|VENTANA) (lun-vie|sáb-dom): (.+)$/);
  if (d && actual) actual.dias[`${d[1].toLowerCase()}:${d[2]}`] = d[3].split(' · ').map((x) => { const m = x.match(/^(\d\d:\d\d)-(\d\d:\d\d) (.+)$/); if (!m) throw new Error(`bloque ilegible: "${x}"`); return { start: m[1], end: m[2], texto: m[3] }; });
}
if (presets.length !== 4 || presets.some((p) => Object.keys(p.dias).length !== 4)) throw new Error('el §3 tiene que traer 4 rutinas con 4 días cada una');

/** El cierre (una hora, o media en la de las 8 am entre semana): los hábitos de siempre; el domingo, la revisión semanal. */
function cierre(ini, dur, domingo, tipo) {
  const hab = (id, d) => B(FUENTE[tipo], id);
  const partes = domingo ? [['revision', 30], ['recall', 15], ['ingles', 15]] : dur >= 60 ? [['recall', 20], ['anki', 15], ['ingles', 15], ['leer', 10]] : [['recall', 10], ['ingles', 10], ['leer', 10]];
  if (partes.reduce((s, [, m]) => s + m, 0) !== dur) throw new Error(`el cierre de ${dur} min no cuadra`);
  let t = min(ini);
  const out = partes.map(([id, m]) => {
    const b = id === 'revision' ? B('semana-proyecto-domingo', 'revision') : hab(id);
    b.start = hh(t); b.end = hh(t + m); t += m;
    return b;
  });
  const ultimo = out[out.length - 1];
  ultimo.tasks = [...(ultimo.tasks ?? []), 'Elegir la hora de mañana: 5, 6, 7 u 8 am'];
  if (domingo) out[0].tasks = ['Horas por pista y tiempo de revisión contra la meta', 'Videos de la semana (meta: 2)', 'Peso del domingo', 'Uso de Claude (%)', 'Comprehension debt', 'english.md', 'Reservas de exámenes'];
  return out;
}

function dia(preset, tipo, semana, domingo) {
  const lista = preset.dias[`${tipo}:${semana}`];
  const finde = semana === 'sáb-dom';
  const fuente = finde ? FINDE[tipo] : FUENTE[tipo];
  const out = [];
  let principales = 0;
  let cierreHecho = false;
  for (const x of lista) {
    const t = x.texto.toLowerCase();
    const dur = (min(x.end) - min(x.start) + 1440) % 1440;
    const pon = (b) => { b.start = hh(min(x.start)); b.end = hh(min(x.end)); out.push(b); return b; };
    if (t === 'principal' || t === 'tema') {
      principales += 1;
      const id = finde ? (principales === 1 ? 'prog' : 'prog-2') : (min(x.start) < min('10:00') ? 'prog' : 'prog-tarde');
      const b = B(fuente, id === 'prog-2' ? 'prog-2' : id);
      b.id = id;
      if (id !== 'prog') b.tasks = tipo === 'ventana' ? ['El bloque de hoy: lo del plan de estudio', 'Limpiar la casa (~30 min)'] : ['Construir: el lote o el capítulo del día', 'PR review', 'Limpiar la casa (~30 min)'];
      pon(b);
    } else if (t.startsWith('abi')) { pon(B(fuente, 'abi')); }
    else if (t === 'trabajo') { pon(B(fuente, 'trabajo')); }
    else if (t.startsWith('fondo')) {
      if (dur !== 120) throw new Error(`el fondo tiene que ser de 2 h (${x.start}-${x.end})`);
      const s = B(fuente, 'fondo-sec'); s.start = hh(min(x.start)); s.end = hh(min(x.start) + 60); out.push(s);
      const c = B(fuente, 'fondo-com'); c.start = hh(min(x.start) + 60); c.end = hh(min(x.end)); out.push(c);
      if (t.includes('liviana')) { s.tasks = ['Revisión liviana de lo que construyó Claude Code en la app secundaria']; c.tasks = ['Revisar los agentes del slot comercial y dejarlos andando']; }
    } else if (t.startsWith('búsqueda')) { pon(B(fuente, 'busqueda')); }
    else if (t === 'entreno') { pon(B(fuente, 'entreno')); }
    else if (t === 'videos') { pon(B(fuente, 'videos')); }
    else if (t === 'amigos y familia') { pon(B(FINDE[tipo], 'cierre')); }
    else if (t === 'transición') { out.push({ id: 'transicion', label: 'Transición', short: 'la transición', start: hh(min(x.start)), end: hh(min(x.end)), area: 'rutina', kind: 'fixed', focus: false, meta: false, rama: 'main' }); }
    else if (t.startsWith('cierre')) { out.push(...cierre(x.start, dur, domingo, tipo)); cierreHecho = true; }
    else throw new Error(`bloque desconocido: "${x.texto}"`);
  }
  if (!cierreHecho) throw new Error('el día no trae el cierre');
  const dorm = out[out.length - 1].end;
  const wake = lista[0].start;
  const sueno = B(fuente, 'sueno');
  Object.assign(sueno, { label: `Dormir a las ${dorm}`, start: dorm, end: wake, tasks: [`En la cama a las ${dorm}`] });
  out.push(sueno);
  // El primer bloque de la mañana se corre si te levantás más tarde ("otra hora"); lo demás es fijo.
  out.forEach((b, i) => { b.kind = i === 0 && b.id === 'prog' ? 'flex' : 'fixed'; });
  // Un bloque que pasa la medianoche (la rutina de las 8 am) lo dice.
  out.forEach((b, i) => { if (i < out.length - 1 && min(b.end) <= min(b.start)) b.cruza = true; });
  return { blocks: out, wake };
}

const NOM = { proyecto: 'semana de proyecto', ventana: 'semana de ventana' };
const nuevas = {};
for (const p of presets) {
  for (const tipo of ['proyecto', 'ventana']) {
    for (const [sufijo, semana, domingo, etiqueta, reemplaza, soloDias] of [['', 'lun-vie', false, 'lunes a viernes', 'weekday', null], ['-finde', 'sáb-dom', false, 'sábado', 'weekend', null], ['-domingo', 'sáb-dom', true, 'domingo', 'weekend', [7]]]) {
      const { blocks, wake } = dia(p, tipo, semana, domingo);
      nuevas[`r${p.id}-${tipo}${sufijo}`] = {
        label: `Rutina ${p.id} am · ${etiqueta} · ${NOM[tipo]}`,
        reemplaza, plantilla: tipo, preset: p.id, ...(soloDias ? { soloDias } : {}), wake: { completo: wake, corto: wake }, blocks,
      };
    }
  }
}
// Cada día cubre las 24 h sin huecos ni superposiciones.
for (const [k, r] of Object.entries(nuevas)) {
  let total = 0; let previo = null;
  for (const b of r.blocks) {
    if (previo != null && min(b.start) % 1440 !== previo % 1440) throw new Error(`${k}: hueco o superposición en ${b.id} (${b.start}, venía de ${hh(previo)})`);
    total += (min(b.end) - min(b.start) + 1440) % 1440 || 1440;
    previo = min(b.end);
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(b.start) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(b.end)) throw new Error(`${k}.${b.id}: hora fuera de HH:MM`);
  }
  if (total !== 1440) throw new Error(`${k}: suma ${total} min`);
}
RUT.dayRoutines = { ...RUT.dayRoutines, ...nuevas };
writeFileSync(join(RAIZ, 'data/routines.json'), `${JSON.stringify(RUT, null, 1)}\n`);
console.log(`rutinas v14: ${Object.keys(nuevas).length} rutinas del día (4 presets × 2 semanas × 3 días).`);
