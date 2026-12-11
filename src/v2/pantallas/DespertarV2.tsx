/**
 * Trazo 2.0 · Buen día: la primera apertura de cada día pregunta con qué rutina arrancás. v14: las cuatro rutinas por defecto (5, 6,
 * 7 y 8 am), con la de ayer o la que elegiste anoche ya marcada, la hora de dormir y las horas netas del día. Cómo queda el día se
 * abre en una hoja. Cambiar de rutina no cambia ninguna fecha del plan: la capacidad es la misma.
 */
import { useState } from 'react';
import { horasDelDia, plantillaDeTipo } from '../../data/capacidad';
import { rotuloDelDia } from '../../data/derive';
import { tituloDeBloque } from '../../data/etiquetas';
import { tramoActivo } from '../../data/plan';
import { PLAN_EXT } from '../../data/plan-extendido';
import { fondoParaRutina } from '../../data/pistas-dia';
import { PRESETS_RUTINA, ajustarDia, isMeta, planRoutine, presetDe, presetInfo, routineFor, type PresetRutina } from '../../data/routines';
import { fmtDur, fmtFecha, nowMin, toHHMM } from '../../data/time';
import { inicioTrabajo, planSettings, startDay, useStore } from '../../state/store';
import { elegirPreset } from '../../state/v13';
import { Icono } from '../iconos';
import { Boton } from '../kit/controles';
import { Hoja } from '../kit/hoja';
import { Fila } from '../kit/superficies';
import '../tokens.css';
import '../base.css';
import '../kit/kit.css';
import '../kit/superficies.css';
import '../marco/marco.css';
import { cuantos } from '../reglas';

const coma = (n: number) => String(Math.round(n * 10) / 10).replace('.', ',');

export default function DespertarV2({ date }: { date: string }) {
  const settings = useStore((s) => s.settings)!;
  const plan = useStore((s) => s.plan);
  const ahora = nowMin();
  const [preset, setPreset] = useState<PresetRutina>(() => presetDe(plan, date));
  const plantilla = plantillaDeTipo(tramoActivo(date, settings.startDate).tipo);
  const tipo = routineFor(date, { ...planSettings(settings), inicioTrabajo: inicioTrabajo(settings), plantilla, preset });
  const [verDia, setVerDia] = useState(false);
  const info = presetInfo(preset);
  // El día como queda en la práctica: lo de fondo se reparte entre las pistas que corren ese día (JulIA sola, las dos de a 1 h…).
  const bloques = ajustarDia(planRoutine(tipo, 'completo'), { fondo: fondoParaRutina(date) });
  const metas = bloques.filter((p) => isMeta(p.block)).length;
  const netas = horasDelDia(date, { t0: PLAN_EXT.t0, inicioTrabajo: '2126-10-23', plantillaEn: () => plantilla });
  const resumen = (p: PresetRutina) => {
    const i = presetInfo(p);
    return i.recuperacion ? `Para días de recuperación · dormís a las ${i.dormir}` : `Dormís a las ${i.dormir}`;
  };

  return (
    <main className="v2 v2-pantalla bd" aria-labelledby="bd-t">
      <header className="bd-cabeza">
        <p className="t-rotulo">{fmtFecha(date)} · {rotuloDelDia(date)} · {toHHMM(ahora)}</p>
        <h1 id="bd-t" className="t-titulo">Buen día, {settings.names.me}</h1>
        <p className="t-cuerpo-l m-intro">¿Con qué rutina arrancás?</p>
      </header>

      <div className="bd-opciones" role="radiogroup" aria-label="Rutina del día">
        {PRESETS_RUTINA.map((p) => {
          const i = presetInfo(p);
          return (
            <button key={p} type="button" role="radio" aria-checked={preset === p} className="bd-opcion" onClick={() => setPreset(p)}>
              <span className="bd-hora">{i.wake}</span>
              <span className="bd-opcion-texto"><b>{i.nombre}</b><small>{resumen(p)}</small></span>
              <Icono nombre="tilde" lado={20} />
            </button>
          );
        })}
      </div>

      <div className="capa-1 s-lista bd-resumen">
        <Fila icono="calendario" titulo="Así queda tu día" nota={`Semana de ${plantilla} · ${coma(netas)} h netas · ${cuantos(metas, 'meta', 'metas')}`} onClick={() => setVerDia(true)} />
      </div>

      <div className="bd-pie">
        <Boton variante="primario" ancho icono="hoy" onClick={() => { elegirPreset(date, preset); startDay('completo', info.wake, date); }}>Empezar · {info.wake}</Boton>
      </div>

      <Hoja abierta={verDia} onCerrar={() => setVerDia(false)} titulo={`${info.nombre} · tu día`}>
        <ul className="bd-manana">
          {bloques.filter((p) => p.block.id !== 'sueno').map((p) => (
            <li key={p.block.id}>
              <span className="t-dato">{p.start}</span>
              <span className="t-cuerpo">{tituloDeBloque({ rama: p.block.rama, key: p.block.id, title: p.block.label }, date, settings.startDate)}</span>
              <span className="t-dato">{fmtDur(p.min)}</span>
            </li>
          ))}
        </ul>
        <p className="t-nota">Dormís a las {info.dormir}. Cambiar de rutina no cambia ninguna fecha del plan. Te lo pregunta una vez por día, la primera vez que abrís Trazo.</p>
      </Hoja>
    </main>
  );
}
