/**
 * v13 · un examen reservado nunca se mueve, pero puede quedar fuera de su ventana (por ejemplo, uno del 16 al 18 dic contra la Cert V1,
 * del 23 dic al 3 ene). Se avisa; no se cambia nada. Los exámenes sin reservar se ubican adentro de su ventana. Puro.
 */
import { CERTS_V12 } from './certs-v12';
import { llevarDeBloque } from './periodos-plan';
import { PLAN_EXT } from './plan-extendido';
import type { PlanState } from './plan-state';

export interface ExamenFuera { cert: string; nombre: string; examen: string; bloque: string; ventana: { inicio: string; fin: string }; antes: boolean }

/** Los exámenes reservados que caen fuera de la ventana de su bloque (con los corrimientos confirmados). */
export function examenesFueraDeVentana(plan: Pick<PlanState, 'reservas' | 'corrimientos'>): ExamenFuera[] {
  const out: ExamenFuera[] = [];
  for (const [id, r] of Object.entries(plan.reservas ?? {})) {
    const c = CERTS_V12.find((x) => x.id === id);
    const b = c && PLAN_EXT.bloques.find((x) => x.id === c.bloque);
    if (!c || !b?.fechas) continue;
    const ll = llevarDeBloque(plan.corrimientos, b.id);
    const ventana = { inicio: ll(b.fechas.inicio), fin: ll(b.fechas.fin) };
    if (r.examen < ventana.inicio || r.examen > ventana.fin) out.push({ cert: id, nombre: c.nombre, examen: r.examen, bloque: b.id, ventana, antes: r.examen < ventana.inicio });
  }
  return out;
}
