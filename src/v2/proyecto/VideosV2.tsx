/**
 * Trazo 2.0 · v13 · Videos (#/metas/videos): construir en público y pasar de "dev técnico" a "dev para clientes". Meta: 2 por
 * semana, que salen el martes y el jueves. Cada video pasa por idea → grabado → editado → subido → corregido, con plataforma,
 * fecha, enlace y vistas (las escribís vos). Desde febrero de 2027 los cortos salen de Clip Studio.
 */
import { useState } from 'react';
import { CORTOS_DESDE, ESTADOS_VIDEO, NOMBRE_ESTADO, PLATAFORMAS_VIDEO, SERIES_VIDEO, estaPublicado, resumenVideos, siguienteEstado, type EstadoVideo, type PlataformaVideo, type Video } from '../../data/videos';
import { agregarVideo, avanzarVideo, editarVideo, ponerEstadoVideo } from '../../state/v13';
import { useStore } from '../../state/store';
import { Boton, CampoFecha, CampoTexto, Selector, Segmentado } from '../kit/controles';
import { Hoja } from '../kit/hoja';
import { Dato, Fila, Vacio } from '../kit/superficies';
import { Grupo, Marco } from '../marco/Marco';
import { CampoAlSalir } from './piezas';
import './proyecto.css';

const INFO = (
  <>
    <p className="t-cuerpo-l">Dos videos por semana: martes y jueves.</p>
    <p className="t-cuerpo">Cada uno pasa por idea, grabado, editado, subido y corregido. En las semanas de ventana se graba una hora de lunes a viernes y tres horas el fin de semana.</p>
    <p className="t-cuerpo">Las series: {SERIES_VIDEO.join(', ')}. Las vistas las escribís vos.</p>
  </>
);

const fechaCorta = (f: string) => `${Number(f.slice(8))}/${Number(f.slice(5, 7))}`;

function notaDe(v: Video) {
  return [v.serie, v.plataforma, v.fecha ? fechaCorta(v.fecha) : null, v.vistas != null ? `${v.vistas} vistas` : null, v.corto ? 'corto' : null].filter(Boolean).join(' · ');
}

export function VideosV2({ hoy }: { hoy: string }) {
  const videos = useStore((s) => s.plan.videos) ?? [];
  const [titulo, setTitulo] = useState('');
  const [serie, setSerie] = useState<string | null>(null);
  const [abierto, setAbierto] = useState<string | null>(null);
  const r = resumenVideos(videos, hoy);
  const v = videos.find((x) => x.id === abierto) ?? null;
  const corto = hoy >= CORTOS_DESDE;

  const agregar = () => {
    if (!titulo.trim()) return;
    agregarVideo(titulo, hoy, { ...(serie ? { serie } : {}), ...(corto ? { corto: true } : {}) });
    setTitulo('');
  };

  return (
    <Marco className="pt" titulo="Videos" info={INFO} volver={{ href: '#/metas', nombre: 'Plan' }}>
      <div className="pt-datos">
        <Dato valor={r.publicados} unidad={`de ${r.meta}`} etiqueta="Esta semana" />
        <Dato valor={r.listos} etiqueta="Editados" />
        <Dato valor={r.ideas} etiqueta="Ideas" />
      </div>

      <Grupo titulo="Una idea nueva">
        <div className="pt-campo-hoja">
          <CampoTexto etiqueta="Título" valor={titulo} onCambio={setTitulo} placeholder="Cómo armé JulIA en una semana" />
          <Selector etiqueta="Serie" valor={serie} opciones={SERIES_VIDEO.map((s) => ({ valor: s, etiqueta: s }))} onCambio={setSerie} placeholder="Sin serie" />
          <div className="pt-acciones"><Boton variante="primario" icono="mas" deshabilitado={titulo.trim() ? false : 'Escribí un título.'} onClick={agregar}>Agregar idea</Boton></div>
        </div>
      </Grupo>

      {videos.length === 0
        ? <Vacio ilustracion="plan" titulo="Todavía no hay videos" texto="Empezá con una idea: la meta es 2 por semana." compacto />
        : ESTADOS_VIDEO.slice().reverse().map((estado) => {
          const xs = videos.filter((x) => x.estado === estado);
          if (!xs.length) return null;
          return (
            <Grupo key={estado} titulo={NOMBRE_ESTADO[estado]} extremo={<span className="t-rotulo">{xs.length}</span>}>
              <div className="capa-1 s-lista">
                {xs.map((x) => {
                  const sig = siguienteEstado(x.estado);
                  return <Fila key={x.id} icono={estaPublicado(x) ? 'tilde' : 'play'} titulo={x.titulo} nota={notaDe(x) || undefined} onClick={() => setAbierto(x.id)}
                    extremo={sig ? <Boton tamano="s" variante="secundario" onClick={() => avanzarVideo(x.id, hoy)}>{NOMBRE_ESTADO[sig]}</Boton> : undefined} />;
                })}
              </div>
            </Grupo>
          );
        })}

      <Hoja abierta={!!v} onCerrar={() => setAbierto(null)} titulo={v?.titulo ?? 'Video'}>
        {v && (
          <div className="pt-campo-hoja">
            <Segmentado<EstadoVideo> etiqueta="Estado" valor={v.estado} opciones={ESTADOS_VIDEO.map((e) => [e, NOMBRE_ESTADO[e]] as [EstadoVideo, string])} onCambio={(e) => ponerEstadoVideo(v.id, e, hoy)} />
            <Selector<PlataformaVideo> etiqueta="Plataforma" valor={v.plataforma ?? null} opciones={PLATAFORMAS_VIDEO.map((p) => ({ valor: p, etiqueta: p }))} onCambio={(p) => editarVideo(v.id, { plataforma: p })} placeholder="Sin plataforma" />
            <CampoFecha etiqueta="Fecha de salida" valor={v.fecha ?? null} hoy={hoy} onCambio={(f) => editarVideo(v.id, { fecha: f ?? undefined })} />
            <CampoAlSalir etiqueta="Enlace" valor={v.enlace} modo="url" placeholder="https://" guardar={(e) => editarVideo(v.id, { enlace: e || undefined })} />
            <CampoAlSalir etiqueta="Vistas" valor={v.vistas != null ? String(v.vistas) : ''} modo="numeric" guardar={(n) => editarVideo(v.id, { vistas: n === '' ? undefined : Math.max(0, Math.round(Number(n)) || 0) })} />
          </div>
        )}
      </Hoja>
    </Marco>
  );
}
