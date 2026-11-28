/**
 * v13 · el reparto por horas: dado lo que falta de cada bloque (en horas) y la capacidad de cada día, en qué días cae cada uno.
 * Un bloque ocupa días enteros: termina el día en que lo acumulado alcanza sus horas, y lo que sobra de ese día no pasa al
 * que sigue (redondeo por día entero, por bloque). Los días libres fijos (25 dic, 1 ene) y los exámenes reservados no cuentan
 * como hábiles. Los absorbedores (la consolidación) no llevan horas: se achican en vez de correr lo que sigue y no bajan de 3 días;
 * si quedarían con menos, quedan en 3 y el atraso corre el fin del plan. Solo calcula: nada cambia hasta que lo confirmes. Puro.
 */
import { horasDelDia, plantillaDe, type CfgCapacidad, type Plantilla } from './capacidad';
import { MIN_ABSORBEDOR, type Corrimiento } from './periodos';
import { esDiaLibre } from './pistas-dia';
import { PLAN_EXT, type BloqueExt } from './plan-extendido';
import { addDays, daysBetween } from './time';
import { V13 } from './v13';

export interface BloqueHoras {
  id: string;
  nombre?: string;
  /** Lo que falta, en horas (de un bloque sin horas, como la consolidación, nada). */
  horas: number;
  plantilla: Plantilla;
  /** Absorbe atrasos: se achica y conserva su fin (`finFijo`) mientras le queden 3 días hábiles. */
  absorbe?: boolean;
  finFijo?: string;
}

export interface Repartido {
  id: string;
  nombre?: string;
  inicio: string;
  fin: string;
  /** Días hábiles que ocupa (enteros). */
  dias: number;
  horas: number;
  /** Las horas de capacidad que tuvo (puede pasar de `horas`: el último día cuenta entero). */
  capacidad: number;
  absorbe?: boolean;
  /** Un absorbedor que no alcanzó los 3 días antes de su fin y corre el fin del plan. */
  desborda?: boolean;
}

export interface OpcionesReparto {
  /** Horas netas de la principal que da un día a un bloque de esa plantilla. */
  capacidad: (fecha: string, plantilla: Plantilla) => number;
  /** ¿No se trabaja ese día? (días libres fijos y exámenes reservados). */
  libre: (fecha: string) => boolean;
}

const TOPE_DIAS = 4000;

/** El reparto de una secuencia de bloques desde `desde`, uno atrás del otro. */
export function repartirHoras(bloques: BloqueHoras[], desde: string, o: OpcionesReparto): Repartido[] {
  const siguienteHabil = (d: string) => { while (o.libre(d)) d = addDays(d, 1); return d; };
  const out: Repartido[] = [];
  let cur = siguienteHabil(desde);
  for (const b of bloques) {
    if (b.absorbe) {
      let quedan = 0;
      if (b.finFijo) for (let d = cur; d <= b.finFijo; d = addDays(d, 1)) if (!o.libre(d)) quedan++;
      let fin = cur;
      let n = 1;
      if (b.finFijo && quedan >= MIN_ABSORBEDOR) { fin = b.finFijo; n = quedan; }
      else while (n < MIN_ABSORBEDOR) { fin = siguienteHabil(addDays(fin, 1)); n++; }
      out.push({ id: b.id, nombre: b.nombre, inicio: cur, fin, dias: n, horas: 0, capacidad: 0, absorbe: true, ...(b.finFijo && fin > b.finFijo ? { desborda: true } : {}) });
      cur = siguienteHabil(addDays(fin, 1));
      continue;
    }
    if (b.horas <= 1e-9) { out.push({ id: b.id, nombre: b.nombre, inicio: cur, fin: addDays(cur, -1), dias: 0, horas: 0, capacidad: 0 }); continue; }
    let acc = 0;
    let n = 0;
    let fin = cur;
    for (let d = cur, i = 0; i < TOPE_DIAS; d = addDays(d, 1), i++) {
      if (o.libre(d)) continue;
      n++; acc += o.capacidad(d, b.plantilla); fin = d;
      if (acc + 1e-9 >= b.horas) break;
    }
    out.push({ id: b.id, nombre: b.nombre, inicio: cur, fin, dias: n, horas: b.horas, capacidad: Math.round(acc * 100) / 100 });
    cur = siguienteHabil(addDays(fin, 1));
  }
  return out;
}

/** La plantilla que le toca a un bloque: la de proyecto si es un proyecto; la de ventana en el resto. */
export const plantillaDeBloque = (b: Pick<BloqueExt, 'tipo'>): Plantilla => (b.tipo === 'proyecto' ? 'proyecto' : 'ventana');

/** Lo que le falta a un bloque: lo declarado en `restante` (PetrIA: 138,5 h desde el 29 nov) o sus horas, menos lo que ya hiciste. */
export const horasQueFaltan = (b: Pick<BloqueExt, 'horas' | 'restante'>, hechas = 0): number => Math.max(0, Math.round(((b.restante?.horas ?? b.horas ?? 0) - hechas) * 100) / 100);

/** Los bloques del año 1 como entrada del reparto (con lo que falta de cada uno). `hechas` son las horas ya hechas por id. */
export function bloquesDelAnio(hechas: Record<string, number> = {}, bloques: BloqueExt[] = PLAN_EXT.bloques): BloqueHoras[] {
  return bloques.filter((b) => b.fechas).map((b) => ({
    id: b.id,
    nombre: b.nombre,
    horas: horasQueFaltan(b, hechas[b.id] ?? 0),
    plantilla: plantillaDeBloque(b),
    ...(b.tipo === 'colchon' || b.tipo === 'cierre' ? { absorbe: true, finFijo: b.fechas!.fin } : {}),
  }));
}

/** La capacidad de cada día según el plan (plantilla del bloque, extras, pistas de fondo), para repartir. */
export function opcionesDelPlan(c: Partial<CfgCapacidad> = {}, libres: { inicio: string; fin: string }[] = []): OpcionesReparto {
  return {
    capacidad: (f, plantilla) => horasDelDia(f, { t0: PLAN_EXT.t0, inicioTrabajo: '2126-10-23', pausas: false, ...c, plantillaEn: () => plantilla }),
    libre: (f) => esDiaLibre(f) || libres.some((x) => x.inicio <= f && f <= x.fin),
  };
}

/** El plan del año 1 completo repartido desde `desde` (por defecto, el 29 nov 2026) con la capacidad de las plantillas. */
export function repartoDelAnio(desde = PLAN_EXT.etapas[0].inicio ?? '', hechas: Record<string, number> = {}, libres: { inicio: string; fin: string }[] = [], c: Partial<CfgCapacidad> = {}): Repartido[] {
  return repartirHoras(bloquesDelAnio(hechas), desde, opcionesDelPlan(c, libres));
}

// ——— Modo empleo ———

/** Capacidad del "Modo empleo": 3 h de lunes a viernes y 7 h el fin de semana (≈ 29 h por semana), igual en las dos plantillas, desde `desde`. */
export function opcionesEmpleo(desde: string, libres: { inicio: string; fin: string }[] = []): OpcionesReparto {
  const base = opcionesDelPlan({}, libres);
  return {
    libre: base.libre,
    capacidad: (f, p) => {
      if (f < desde) return base.capacidad(f, p);
      const d = new Date(`${f}T12:00:00Z`).getUTCDay();
      return d === 0 || d === 6 ? V13.empleo.finde : V13.empleo.lv;
    },
  };
}

export interface PropuestaEmpleo {
  /** El reparto de hoy (sin cambios). */
  actual: Repartido[];
  /** El reparto con la capacidad del Modo empleo desde `desde`, sin sacar nada. */
  conEmpleo: Repartido[];
  /** Lo que se cae primero para que entre en el año: en el orden (búsqueda de marca, certificaciones, Math W3). */
  caen: { id: string; nombre?: string; motivo: string }[];
  /** El reparto final, ya sin lo que cae. */
  nuevo: Repartido[];
  /** Los cambios de fechas, para mostrar la diferencia y esperar la confirmación. */
  diferencias: Corrimiento[];
  /** El fin del año (el cierre del plan): ¿entra con lo que queda? */
  finAnio: string;
  entra: boolean;
}

/**
 * Qué pasa cuando marcás "oferta firmada" con fecha de inicio: la capacidad baja a ~29 h por semana desde ese día, se reparte lo que
 * falta y, si no entra en el año, se sugiere qué cae primero. Devuelve la diferencia; no cambia nada hasta que la confirmes.
 */
export function proponerEmpleo(desde: string, hechas: Record<string, number> = {}, libres: { inicio: string; fin: string }[] = [], hoy: string = desde): PropuestaEmpleo {
  const bloques = bloquesDelAnio(hechas, PLAN_EXT.bloques).filter((b) => b.absorbe || b.horas > 0);
  const act = repartirHoras(bloques, hoy, opcionesDelPlan({}, libres));
  const op = opcionesEmpleo(desde, libres);
  const finAnio = PLAN_EXT.etapas[0].fin ?? '';
  const entra = (r: Repartido[]) => { const u = r[r.length - 1]; return !!u && !u.desborda && u.fin <= finAnio; };
  const conEmpleo = repartirHoras(bloques, hoy, op);
  // Lo que cae, en el orden pedido: la búsqueda de marca, las certificaciones y Math W3 (los de después del último primero).
  const orden: { id: string; nombre?: string; motivo: string }[] = [];
  for (const regla of V13.empleo.caeraPrimero) {
    const candidatos = PLAN_EXT.bloques.filter((b) => (regla.id ? b.id === regla.id : b.tipo === regla.tipo) && bloques.some((x) => x.id === b.id));
    for (const b of [...candidatos].reverse()) orden.push({ id: b.id, nombre: b.nombre, motivo: regla.etiqueta });
  }
  const caen: PropuestaEmpleo['caen'] = [];
  let nuevo = conEmpleo;
  for (const c of orden) {
    if (entra(nuevo)) break;
    caen.push(c);
    const sin = bloques.filter((b) => !caen.some((x) => x.id === b.id));
    nuevo = repartirHoras(sin, hoy, op);
  }
  const diferencias = diferenciaDeReparto(act, nuevo);
  return { actual: act, conEmpleo, caen, nuevo, diferencias, finAnio, entra: entra(nuevo) };
}

/** La diferencia entre dos repartos, con la forma de los corrimientos que ya muestra la app. Lo que cae no aparece: va aparte. */
export function diferenciaDeReparto(antes: Repartido[], despues: Repartido[]): Corrimiento[] {
  const out: Corrimiento[] = [];
  for (const d of despues) {
    const a = antes.find((x) => x.id === d.id);
    if (!a || (a.inicio === d.inicio && a.fin === d.fin)) continue;
    out.push({ id: d.id, nombre: d.nombre, inicio: a.inicio, fin: a.fin, nuevoInicio: d.inicio, nuevoFin: d.fin, dias: daysBetween(a.inicio, d.inicio), ...(d.absorbe ? { absorbe: true } : {}) });
  }
  return out;
}

/** Re-exportada para quien pide la plantilla de un día sin importar capacidad. */
export { plantillaDe };
