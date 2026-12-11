/**
 * Trazo 2.0 · v14 · "¿A qué hora arrancás mañana?": cada noche, en el cierre, se elige la rutina del día siguiente (5, 6, 7 u 8 am). Si
 * no contestás, rige la última que usaste. Cambiar de rutina no cambia ninguna fecha del plan: la capacidad es la misma. Muestra a qué
 * hora conviene dormir y las horas netas de mañana (según su semana: de proyecto o de ventana).
 */
import { horasDelDia, plantillaDeTipo } from '../../data/capacidad';
import { tramoActivo } from '../../data/plan';
import { PLAN_EXT } from '../../data/plan-extendido';
import { PRESETS_RUTINA, presetDe, presetInfo, type PresetRutina } from '../../data/routines';
import { addDays } from '../../data/time';
import { elegirPreset } from '../../state/v13';
import { useStore } from '../../state/store';
import { Segmentado } from '../kit/controles';
import { Grupo } from '../marco/Marco';

const coma = (n: number) => String(Math.round(n * 10) / 10).replace('.', ',');

export function ProximaRutina({ hoy, visible }: { hoy: string; visible: boolean }) {
  const plan = useStore((s) => s.plan);
  const t0 = useStore((s) => s.settings?.startDate);
  if (!visible) return null;
  const manana = addDays(hoy, 1);
  const elegida = presetDe(plan, manana);
  const info = presetInfo(elegida);
  const plantilla = plantillaDeTipo(tramoActivo(manana, t0).tipo);
  const netas = horasDelDia(manana, { t0: PLAN_EXT.t0, inicioTrabajo: '2126-10-23', plantillaEn: () => plantilla });
  return (
    <Grupo titulo="Mañana">
      <Segmentado<PresetRutina> etiqueta="¿A qué hora arrancás mañana?" valor={elegida} opciones={PRESETS_RUTINA.map((p) => [p, `${p} am`] as [PresetRutina, string])} onCambio={(p) => elegirPreset(manana, p)} />
      <p className="t-nota">
        {info.nombre}: dormís a las {info.dormir}, semana de {plantilla}, {coma(netas)} h netas.{info.recuperacion ? ' Para días de recuperación.' : ''}
      </p>
    </Grupo>
  );
}
