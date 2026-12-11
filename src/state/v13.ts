/** v13 · acciones del plan de un año: videos, revisiones trimestrales, Modo empleo, invitaciones a entrevista (Mejora 48h) y las horas de PetrIA. */
import { nuevaInvitacion } from '../data/invitacion';
import type { Invitacion, PlanState } from '../data/plan-state';
import { newId } from '../data/schedule';
import { chequeoPetria, sumarDiferencia, type ChequeoPetria } from '../data/petria-horas';
import { siguienteEstado, videoNuevo, type EstadoVideo, type Video } from '../data/videos';
import type { PresetRutina } from '../data/routines';
import type { PropuestaEmpleo } from '../data/reparto';
import { guardarEntrevista } from './plan';
import { getState, setState } from './store';

function update(fn: (p: PlanState) => PlanState) {
  setState((s) => ({ ...s, plan: fn(s.plan) }));
}

// ——— videos ———

export function agregarVideo(titulo: string, hoy: string, extra: Partial<Video> = {}): string {
  const id = `v${newId()}`;
  update((p) => ({ ...p, videos: [...(p.videos ?? []), videoNuevo(id, titulo, hoy, extra)] }));
  return id;
}
export function editarVideo(id: string, patch: Partial<Omit<Video, 'id'>>) {
  update((p) => ({ ...p, videos: (p.videos ?? []).map((v) => (v.id === id ? { ...v, ...patch } : v)) }));
}
/** Pasa un video al estado siguiente; al llegar a "subido" sin fecha, queda con la de hoy. */
export function avanzarVideo(id: string, hoy: string) {
  update((p) => ({
    ...p,
    videos: (p.videos ?? []).map((v) => {
      const sig = siguienteEstado(v.estado);
      if (v.id !== id || !sig) return v;
      return { ...v, estado: sig, ...(sig === 'subido' && !v.fecha ? { fecha: hoy } : {}) };
    }),
  }));
}
export function ponerEstadoVideo(id: string, estado: EstadoVideo, hoy: string) {
  update((p) => ({ ...p, videos: (p.videos ?? []).map((v) => (v.id === id ? { ...v, estado, ...((estado === 'subido' || estado === 'corregido') && !v.fecha ? { fecha: hoy } : {}) } : v)) }));
}

// ——— revisiones trimestrales ———

export function guardarNotaRevision(fecha: string, nota: string) {
  update((p) => ({ ...p, revisiones: { ...(p.revisiones ?? {}), [fecha]: { ...(p.revisiones?.[fecha] ?? {}), nota } } }));
}
export function cerrarRevision(fecha: string, hoy: string) {
  update((p) => ({ ...p, revisiones: { ...(p.revisiones ?? {}), [fecha]: { ...(p.revisiones?.[fecha] ?? {}), hecha: hoy } } }));
}

// ——— Modo empleo ———

/**
 * Confirma el Modo empleo: guarda la fecha de inicio y lo que cae primero, y corre las fechas de lo que sigue con el mecanismo de los
 * corrimientos (los de antes quedan guardados para deshacerlo). Solo cambian fechas: lo hecho no se toca.
 */
export function confirmarEmpleo(inicio: string, prop: PropuestaEmpleo, hoy: string) {
  update((p) => ({
    ...p,
    corrimientos: { ...(p.corrimientos ?? {}), ...Object.fromEntries(prop.diferencias.map((c) => [c.id, { inicio: c.nuevoInicio, fin: c.nuevoFin, confirmado: hoy }])) },
    empleo: { inicio, confirmado: hoy, caen: prop.caen.map((c) => c.id), antes: p.corrimientos ?? null },
  }));
}
/** Vuelve al plan sin empleo: restaura los corrimientos que había antes de confirmarlo. */
export function deshacerEmpleo() {
  update((p) => {
    if (!p.empleo) return p;
    const { empleo, ...resto } = p;
    return { ...resto, corrimientos: empleo.antes ?? {} } as PlanState;
  });
}

// ——— "Interview invite" (Mejora 48h) ———

/** Crea la invitación con su lista de 48 h; si trae fecha, también se carga la entrevista (la rutina del día anterior suma la práctica). */
export function crearInvitacion(datos: { empresa: string; rol: string; entrevista?: string }, hoy: string): string {
  const id = `inv${newId()}`;
  update((p) => ({ ...p, invitaciones: [...(p.invitaciones ?? []), nuevaInvitacion(id, datos, hoy)] }));
  if (datos.entrevista) guardarEntrevista({ fecha: datos.entrevista, rol: datos.rol.trim(), ...(datos.empresa.trim() ? { empresa: datos.empresa.trim() } : {}) });
  return id;
}
export function tildarPasoInvitacion(id: string, paso: string) {
  update((p) => ({ ...p, invitaciones: (p.invitaciones ?? []).map((i) => (i.id === id ? { ...i, hechos: { ...i.hechos, [paso]: !i.hechos[paso] } } : i)) }));
}
export function enlaceInvitacion(id: string, enlace: string) {
  update((p) => ({ ...p, invitaciones: (p.invitaciones ?? []).map((i) => (i.id === id ? ({ ...i, enlace: enlace.trim() } as Invitacion) : i)) }));
}

// ——— las horas de PetrIA (una sola vez) ———

/** Lo que dice el chequeo hoy, si todavía no se revisó. */
export function pendienteDePetria(): ChequeoPetria | null {
  const s = getState();
  if (s.plan.petria?.chequeado) return null;
  const c = chequeoPetria(s.days, s.plan.horasManuales);
  return c;
}
/** Suma la diferencia como horas a mano (con los números a la vista) o deja todo como estaba. */
export function resolverPetria(sumar: boolean, hoy: string) {
  const s = getState();
  const c = chequeoPetria(s.days, s.plan.horasManuales);
  update((p) => ({
    ...p,
    ...(sumar && c.falta > 0 ? { horasManuales: sumarDiferencia(s.days, p.horasManuales, c.falta) } : {}),
    petria: { chequeado: hoy, ...(sumar && c.falta > 0 ? { sumadas: c.falta } : {}) },
  }));
}

// ——— la ventana a 4,5 o 5 h por día ———

export function elegirVentana(horas: 4.5 | 5, hoy: string) {
  update((p) => ({ ...p, ventanaNeta: { ...(p.ventanaNeta ?? {}), elegida: horas, preguntado: hoy } }));
}
export function horasNetasDeVentana(bloque: string, horas: number) {
  update((p) => ({ ...p, ventanaNeta: { ...(p.ventanaNeta ?? {}), horas: { ...(p.ventanaNeta?.horas ?? {}), [bloque]: horas } } }));
}

// ——— la rutina por defecto del día (5, 6, 7 u 8 am) ———

/** Elige la rutina de un día (cada noche, en el cierre: "¿A qué hora arrancás mañana?") y queda como la última usada. */
export function elegirPreset(fecha: string, preset: PresetRutina) {
  update((p) => ({ ...p, rutinaPreset: { ultimo: preset, porFecha: { ...(p.rutinaPreset?.porFecha ?? {}), [fecha]: preset } } }));
}
