/**
 * Trazo 2.0 · todo lo que acompaña a cualquier pantalla: la navegación, el mini reproductor del foco, los avisos y la
 * confirmación, las transiciones, el tema que sigue al teléfono, el pesaje como aviso (no como hoja que te persigue), la hoja de
 * la corrida y la de "¿En qué estado estás?". Es un pedazo aparte que App carga una vez que hay ajustes.
 */
import { useEffect } from 'react';
import { avisarVersionNueva } from '../../lib/actualizacion';
import type { Seccion } from '../../lib/routes';
import { dateKey } from '../../data/time';
import { avisoRespaldoV124Visto, avisoRespaldoV13Visto, avisoRespaldoV14Visto, restaurarRespaldoV124, restaurarRespaldoV13, restaurarRespaldoV14 } from '../../state/plan';
import { useStore } from '../../state/store';
import { marcarPesoPreguntado } from '../../state/train';
import { cerrarHojas, useHojaAbierta } from '../../ui/checkins';
import { HojaCorridaV2 } from '../entreno/HojaCorridaV2';
import EstadoEstudioV2 from '../estudio/EstadoEstudioV2';
import CapasV2, { aviso } from '../kit/capas';
import { navegar } from '../movimiento/movimiento';
import { BarraV2 } from './BarraV2';
import { MiniFoco } from './MiniFoco';
import { useTemaV2 } from './tema';
import '../tokens.css';
import '../base.css';
import './marco.css';

/** El pesaje, sin perseguirte: un aviso con "Cargar", una vez. La corrida sí tiene su hoja. */
function Checkins() {
  const a = useHojaAbierta();
  useEffect(() => {
    if (a?.tipo !== 'peso') return;
    const fecha = a.date;
    cerrarHojas();
    marcarPesoPreguntado(fecha);
    aviso({ titulo: '¿Te pesaste hoy?', sub: 'En ayunas es lo más comparable.', accion: { etiqueta: 'Cargar', run: () => { void navegar('#/entreno-peso'); } }, duracion: 9000 });
  }, [a]);
  return <HojaCorridaV2 abierta={a?.tipo === 'corrida'} date={a?.tipo === 'corrida' ? a.date : null} />;
}

/** v12.4: el plan nuevo limpió los corrimientos confirmados con el anterior: se avisa una vez, con "Deshacer" (el respaldo queda guardado). */
function AvisoPlanNuevo() {
  const respaldo = useStore((s) => s.plan.respaldoV124);
  useEffect(() => {
    if (!respaldo || respaldo.aviso) return;
    avisoRespaldoV124Visto(dateKey());
    aviso({
      titulo: 'Plan v12.4: fechas nuevas', sub: `Se limpiaron ${Object.keys(respaldo.corrimientos).length} corrimientos que habías confirmado; lo hecho no se tocó.`, tono: 'info',
      deshacer: () => { restaurarRespaldoV124(); aviso({ titulo: 'Corrimientos de antes devueltos', tono: 'hecho' }); }, duracion: 20_000,
    });
  }, [respaldo]);
  return null;
}

/** v13: el plan de un año limpió los corrimientos de antes, pasó la meta de peso a 80 kg y cambió los días de entreno: se avisa una vez, con "Deshacer". */
function AvisoPlanDeUnAnio() {
  const respaldo = useStore((s) => s.plan.respaldoV13);
  useEffect(() => {
    if (!respaldo || respaldo.aviso) return;
    avisoRespaldoV13Visto(dateKey());
    const cambios = [
      respaldo.corrimientos ? (Object.keys(respaldo.corrimientos).length === 1 ? '1 corrimiento limpio' : `${Object.keys(respaldo.corrimientos).length} corrimientos limpios`) : null,
      respaldo.goalKg ? 'meta de peso en 80 kg' : null,
      respaldo.diasEntreno ? 'lunes Push, martes Pull, miércoles Legs' : null,
    ].filter(Boolean).join(' · ');
    aviso({
      titulo: 'Plan v13: un año, fechas nuevas', sub: `${cambios}. Lo hecho no se tocó.`, tono: 'info',
      deshacer: () => { restaurarRespaldoV13(); aviso({ titulo: 'Lo de antes volvió', tono: 'hecho' }); }, duracion: 20_000,
    });
  }, [respaldo]);
  return null;
}

/** v14: el plan arranca de verdad el 12 dic 2026: lo anterior sale del avance (menos PetrIA); se avisa una vez, con "Deshacer". */
function AvisoPlanV14() {
  const respaldo = useStore((s) => s.plan.respaldoV14);
  useEffect(() => {
    if (!respaldo || respaldo.aviso) return;
    avisoRespaldoV14Visto(dateKey());
    const n = (x?: object) => Object.keys(x ?? {}).length;
    const cosas = [
      n(respaldo.hitos) ? `${n(respaldo.hitos)} ${n(respaldo.hitos) === 1 ? 'tilde' : 'tildes'}` : null,
      n(respaldo.versiones) + n(respaldo.fondo) ? 'versiones publicadas' : null,
      n(respaldo.corrimientos) ? `${n(respaldo.corrimientos)} ${n(respaldo.corrimientos) === 1 ? 'corrimiento' : 'corrimientos'}` : null,
      respaldo.empleo ? 'el Modo empleo' : null,
    ].filter(Boolean).join(' · ');
    aviso({
      titulo: 'Plan v14: arranca el 12 dic', sub: `${cosas || 'Fechas nuevas'} quedaron fuera del avance. PetrIA: 138,5 h. Lo hecho se guardó.`, tono: 'info',
      deshacer: () => { restaurarRespaldoV14(); aviso({ titulo: 'Lo de antes volvió', tono: 'hecho' }); }, duracion: 20_000,
    });
  }, [respaldo]);
  return null;
}

interface Props {
  activa: Seccion | 'avance';
  pendientes: number;
  /** La barra de navegación (no en el Buen día ni en la presentación). */
  conBarra: boolean;
  /** El mini reproductor del foco (no adentro del foco mismo, que ya lo muestra grande). */
  conMini: boolean;
}

export default function GlobalV2({ activa, pendientes, conBarra, conMini }: Props) {
  useTemaV2();
  // Después de un deploy, el service worker nuevo toma el control pero la pantalla sigue vieja: se avisa y se actualiza con un toque.
  useEffect(() => avisarVersionNueva(), []);
  return (
    <>
      {conBarra && <BarraV2 activa={activa} pendientes={pendientes} />}
      {conMini && <MiniFoco />}
      <CapasV2 />
      <Checkins />
      <AvisoPlanNuevo />
      <AvisoPlanDeUnAnio />
      <AvisoPlanV14 />
      <EstadoEstudioV2 />
    </>
  );
}
