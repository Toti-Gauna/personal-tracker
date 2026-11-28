/**
 * Trazo 2.0 · v13 · Revisión trimestral (#/metas/trimestral): 28 feb, 31 may, 31 ago y 29 nov de 2027. Muestra el peso contra el que
 * toca, las postulaciones, las entrevistas, las ofertas, los videos publicados y las horas por pista del período, y deja una nota.
 * El 31 may se mira la primera oferta y el 31 ago el contrato firmado: son fechas de revisión, no predicciones.
 */
import { useMemo } from 'react';
import { horasDeRama } from '../../data/metas-plan';
import { FECHA_CONTRATO, FECHA_PRIMERA_OFERTA, REVISIONES, estadoPeso, periodoDeRevision, proximaRevision, type Revision } from '../../data/vida';
import { estaPublicado } from '../../data/videos';
import { cerrarRevision, guardarNotaRevision } from '../../state/v13';
import { useStore } from '../../state/store';
import { Boton } from '../kit/controles';
import { Dato, Fila } from '../kit/superficies';
import { Grupo, Marco } from '../marco/Marco';
import { CampoAlSalir } from './piezas';
import './proyecto.css';

const INFO = (
  <>
    <p className="t-cuerpo-l">Cuatro revisiones en el año: una por trimestre.</p>
    <p className="t-cuerpo">El 31 de mayo se mira si hubo una primera oferta y el 31 de agosto, si hay un contrato firmado de USD 3 a 5 mil. Son fechas de revisión: no se corre nada solo.</p>
  </>
);

const fechaLarga = (f: string) => `${Number(f.slice(8))}/${Number(f.slice(5, 7))}/${f.slice(0, 4)}`;

function Cifras({ r, hoy }: { r: Revision; hoy: string }) {
  const days = useStore((s) => s.days);
  const plan = useStore((s) => s.plan);
  const train = useStore((s) => s.train);
  const { desde, hasta } = periodoDeRevision(r);
  const corte = hasta < hoy ? hasta : hoy;
  const c = useMemo(() => {
    const ult = [...train.weights].filter((w) => w.date <= corte).sort((a, b) => (a.date < b.date ? 1 : -1))[0];
    const prog = horasDeRama(days, 'programacion', desde, corte, plan.horasManuales);
    const mate = horasDeRama(days, 'matematica', desde, corte, plan.horasManuales);
    const ing = horasDeRama(days, 'ingles', desde, corte, plan.horasManuales);
    const rev = (plan.revisionFondo ?? []).filter((x) => x.fecha >= desde && x.fecha <= corte);
    const min = (t: string) => rev.filter((x) => x.tipo === t).reduce((s, x) => s + x.min, 0);
    return {
      peso: ult ? { kg: ult.kg, ...estadoPeso(ult.kg, hasta) } : null,
      postulaciones: plan.postulaciones.filter((p) => p.fecha >= desde && p.fecha <= corte).length,
      entrevistas: plan.entrevistas.filter((e) => e.fecha >= desde && e.fecha <= corte).length,
      ofertas: plan.mercado?.ofertas ?? 0,
      videos: (plan.videos ?? []).filter((v) => estaPublicado(v) && v.fecha && v.fecha >= desde && v.fecha <= corte).length,
      principal: Math.round((prog + mate + ing) * 10) / 10,
      secundaria: Math.round((min('walkthrough') + min('diseño')) / 6) / 10,
      comercial: Math.round(min('comercial') / 6) / 10,
    };
  }, [days, plan, train, desde, hasta, corte]);
  return (
    <>
      <div className="pt-datos">
        <Dato valor={c.peso ? c.peso.kg : '—'} unidad="kg" etiqueta={c.peso ? `Toca ${c.peso.objetivo}` : 'Sin pesadas'} />
        <Dato valor={c.postulaciones} etiqueta="Postulaciones" />
        <Dato valor={c.entrevistas} etiqueta="Entrevistas" />
      </div>
      <div className="pt-datos">
        <Dato valor={c.ofertas} etiqueta="Ofertas" />
        <Dato valor={c.videos} etiqueta="Videos" />
      </div>
      <Grupo titulo="Horas por pista">
        <div className="pt-datos">
          <Dato valor={c.principal} unidad="h" etiqueta="Principal" />
          <Dato valor={c.secundaria} unidad="h" etiqueta="Secundaria" />
          <Dato valor={c.comercial} unidad="h" etiqueta="Comercial" />
        </div>
      </Grupo>
    </>
  );
}

export function RevisionV2({ hoy }: { hoy: string }) {
  const revisiones = useStore((s) => s.plan.revisiones) ?? {};
  const prox = proximaRevision(hoy) ?? REVISIONES[REVISIONES.length - 1];
  const hecha = revisiones[prox.fecha]?.hecha;
  const toca = prox.fecha === FECHA_PRIMERA_OFERTA ? 'Primera oferta: ¿llegó antes de hoy?' : prox.fecha === FECHA_CONTRATO ? 'Contrato firmado de USD 3 a 5 mil: ¿está firmado?' : null;
  return (
    <Marco className="pt" titulo="Revisión trimestral" info={INFO} volver={{ href: '#/metas', nombre: 'Plan' }}>
      <Grupo titulo={prox.nombre} extremo={<span className="t-rotulo">{fechaLarga(prox.fecha)}</span>}>
        <Cifras r={prox} hoy={hoy} />
        {toca && <p className="t-cuerpo pt-pie">{toca}</p>}
        <div className="pt-campo-hoja">
          <CampoAlSalir etiqueta="Nota de la revisión" multilinea valor={revisiones[prox.fecha]?.nota} guardar={(n) => guardarNotaRevision(prox.fecha, n)} placeholder="Qué funcionó, qué cambio" />
          <div className="pt-acciones">
            <Boton variante="primario" icono="tilde" deshabilitado={hecha ? `Cerrada el ${fechaLarga(hecha)}.` : false} onClick={() => cerrarRevision(prox.fecha, hoy)}>{hecha ? 'Revisión cerrada' : 'Cerrar la revisión'}</Boton>
          </div>
        </div>
      </Grupo>
      <Grupo titulo="Las cuatro">
        <div className="capa-1 s-lista">
          {REVISIONES.map((r) => <Fila key={r.fecha} icono={revisiones[r.fecha]?.hecha ? 'tilde' : 'calendario'} titulo={r.nombre} nota={fechaLarga(r.fecha)} valor={revisiones[r.fecha]?.hecha ? 'Cerrada' : r.fecha < hoy ? 'Pasó' : undefined} />)}
        </div>
      </Grupo>
    </Marco>
  );
}
