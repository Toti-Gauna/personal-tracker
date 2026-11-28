/**
 * v13 · los videos (sección 4 del plan): construir en público y pasar de "dev técnico" a "dev para clientes". Meta: 2 videos por semana,
 * que salen el martes y el jueves. Cada uno pasa por idea → grabado → editado → subido → corregido, con plataforma, fecha, enlace y
 * vistas (las escribís vos). Puro.
 */
import { addDays } from './time';
import { V13 } from './v13';

export type EstadoVideo = 'idea' | 'grabado' | 'editado' | 'subido' | 'corregido';
export const ESTADOS_VIDEO = V13.videos.estados as EstadoVideo[];
export const NOMBRE_ESTADO: Record<EstadoVideo, string> = { idea: 'Idea', grabado: 'Grabado', editado: 'Editado', subido: 'Subido', corregido: 'Corregido' };
export type PlataformaVideo = 'LinkedIn' | 'YouTube';
export const PLATAFORMAS_VIDEO = V13.videos.plataformas as PlataformaVideo[];
export const SERIES_VIDEO = V13.videos.series;

export interface Video {
  id: string;
  titulo: string;
  serie?: string;
  estado: EstadoVideo;
  plataforma?: PlataformaVideo;
  /** Cuándo sale (o salió). */
  fecha?: string;
  enlace?: string;
  vistas?: number;
  /** Desde febrero de 2027 los videos cortos salen de Clip Studio. */
  corto?: boolean;
  creado: string;
}

/** La meta de videos por semana. */
export const META_VIDEOS_SEMANA = V13.videos.objetivoSemana;
/** Los días ISO en que se publica (martes y jueves). */
export const DIAS_PUBLICACION: number[] = V13.videos.publican.map((d) => (d === 'martes' ? 2 : d === 'jueves' ? 4 : 0)).filter(Boolean);
export const CORTOS_DESDE = V13.videos.shortsDesde;

const lunesDe = (f: string) => addDays(f, -((new Date(`${f}T12:00:00Z`).getUTCDay() + 6) % 7));
const isoDe = (f: string) => ((new Date(`${f}T12:00:00Z`).getUTCDay() + 6) % 7) + 1;

export const estaPublicado = (v: Pick<Video, 'estado'>) => v.estado === 'subido' || v.estado === 'corregido';
export const siguienteEstado = (e: EstadoVideo): EstadoVideo | null => ESTADOS_VIDEO[ESTADOS_VIDEO.indexOf(e) + 1] ?? null;
export const anteriorEstado = (e: EstadoVideo): EstadoVideo | null => ESTADOS_VIDEO[ESTADOS_VIDEO.indexOf(e) - 1] ?? null;

/** Los videos publicados en la semana de esa fecha (por su fecha de salida). */
export function publicadosEnSemana(videos: Video[] | undefined, fecha: string): Video[] {
  const l = lunesDe(fecha);
  const d = addDays(l, 6);
  return (videos ?? []).filter((v) => estaPublicado(v) && v.fecha && v.fecha >= l && v.fecha <= d);
}

export interface ResumenVideos {
  /** Publicados esta semana y la meta. */
  publicados: number;
  meta: number;
  /** Los que se pueden subir hoy (grabados o editados) y las ideas en cola. */
  listos: number;
  ideas: number;
  /** Las vistas de lo publicado esta semana. */
  vistas: number;
}

export function resumenVideos(videos: Video[] | undefined, fecha: string): ResumenVideos {
  const pub = publicadosEnSemana(videos, fecha);
  const vs = videos ?? [];
  return { publicados: pub.length, meta: META_VIDEOS_SEMANA, listos: vs.filter((v) => v.estado === 'editado').length, ideas: vs.filter((v) => v.estado === 'idea').length, vistas: pub.reduce((s, v) => s + (v.vistas ?? 0), 0) };
}

/**
 * La tarea de video del día: el martes y el jueves, subir el que esté editado (o avisar que no hay uno listo); en una semana de
 * ventana, grabar (1 h de lunes a viernes, 3 h el fin de semana); en una semana de proyecto, nada.
 */
export function tareaDeVideo(fecha: string, ventana: boolean, videos: Video[] | undefined): { texto: string; tono: 'subir' | 'grabar' | 'falta' } | null {
  const iso = isoDe(fecha);
  const listo = (videos ?? []).find((v) => v.estado === 'editado' && (!v.fecha || v.fecha <= fecha));
  if (DIAS_PUBLICACION.includes(iso)) {
    return listo ? { texto: `Subir hoy: ${listo.titulo}`, tono: 'subir' } : { texto: 'Hoy toca un video y no hay ninguno editado', tono: 'falta' };
  }
  if (ventana) return { texto: iso >= 6 ? 'Grabar, editar, subir y corregir (3 h)' : 'Grabar el video del día (1 h)', tono: 'grabar' };
  return null;
}

/** Un video nuevo (idea). */
export function videoNuevo(id: string, titulo: string, hoy: string, extra: Partial<Video> = {}): Video {
  return { id, titulo: titulo.trim(), estado: 'idea', creado: hoy, ...extra };
}
