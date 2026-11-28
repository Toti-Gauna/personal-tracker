/**
 * Trazo 2.0 · v13 · lo nuevo del Plan, en filas con su hoja: el Modo empleo (la capacidad baja a ~29 h por semana y se ve qué cae
 * primero antes de confirmar), "Interview invite" (la lista de 48 h "Mejora 48h" con sus reglas), la revisión única de las horas de
 * PetrIA (para no contarlas dos veces) y la ventana a 4,5 o 5 h por día. Todo es una sugerencia: nada cambia sin tu confirmación.
 */
import { useMemo, useState } from 'react';
import { propuestaDelEmpleo } from '../../data/empleo';
import { PASOS_MEJORA, REGLAS_MEJORA, ROTULO_MEJORA, invitacionCompleta, limiteMejora, pasosHechos } from '../../data/invitacion';
import { chequeoPetria, PETRIA_DESDE, PETRIA_HASTA } from '../../data/petria-horas';
import { repartoDelAnio } from '../../data/reparto';
import { examenesFueraDeVentana } from '../../data/reservas-v13';
import { V13, TABLA_VENTANA_5H } from '../../data/v13';
import { addDays } from '../../data/time';
import { confirmarEmpleo, crearInvitacion, deshacerEmpleo, elegirVentana, enlaceInvitacion, resolverPetria, tildarPasoInvitacion } from '../../state/v13';
import { useStore } from '../../state/store';
import { aviso } from '../kit/capas';
import { Boton, CampoFecha, CampoTexto, Segmentado } from '../kit/controles';
import { Hoja } from '../kit/hoja';
import { Fila } from '../kit/superficies';
import { CampoAlSalir, Lista } from '../proyecto/piezas';
import { fecha } from './datos';
import '../proyecto/proyecto.css';

// ——— Modo empleo ———

export function ModoEmpleo({ hoy }: { hoy: string }) {
  const empleo = useStore((s) => s.plan.empleo);
  const plan = useStore((s) => s.plan);
  const days = useStore((s) => s.days);
  const [abierta, setAbierta] = useState(false);
  const [inicio, setInicio] = useState(addDays(hoy, 14));
  const p = useMemo(() => (abierta ? propuestaDelEmpleo(days, plan, hoy, inicio) : null), [abierta, days, plan, hoy, inicio]);
  const confirmar = () => {
    if (!p) return;
    confirmarEmpleo(inicio, p, hoy);
    setAbierta(false);
    aviso({ titulo: 'Modo empleo confirmado', sub: `Desde el ${fecha(inicio, hoy)}, ~${V13.empleo.horasSemana} h por semana`, tono: 'hecho', deshacer: deshacerEmpleo });
  };
  const volver = () => { deshacerEmpleo(); setAbierta(false); aviso({ titulo: 'Volviste al plan base', tono: 'hecho' }); };
  const cambios = p?.diferencias ?? [];
  return (
    <>
      <Fila icono="trabajo" titulo="Modo empleo" nota={empleo ? `Activo desde el ${fecha(empleo.inicio, hoy)}` : 'Si firmás una oferta: ~29 h por semana'} onClick={() => setAbierta(true)} />
      <Hoja abierta={abierta} onCerrar={() => setAbierta(false)} titulo="Modo empleo"
        pie={empleo
          ? <Boton variante="secundario" icono="deshacer" onClick={volver}>Volver al plan base</Boton>
          : <Boton variante="primario" icono="tilde" deshabilitado={p && (p.diferencias.length || p.caen.length) ? false : 'No cambia nada con esa fecha.'} onClick={confirmar}>Confirmar el modo empleo</Boton>}>
        <p className="t-cuerpo-l">Con una oferta firmada, la capacidad baja a {V13.empleo.horasSemana} h por semana: {V13.empleo.lv} h de lunes a viernes y {V13.empleo.finde} h el fin de semana.</p>
        {!empleo && (
          <div className="pt-campo-hoja">
            <CampoFecha etiqueta="Empieza el trabajo" valor={inicio} hoy={hoy} min={hoy} onCambio={(f) => f && setInicio(f)} />
            {p && (
              <>
                <p className="t-cuerpo">{p.entra ? `Con esto el año 1 sigue entrando: cierra el ${fecha(p.finAnio, hoy)}.` : `Aun sacando lo de abajo, el año 1 se pasa del ${fecha(p.finAnio, hoy)}.`}</p>
                {p.caen.length > 0 && (
                  <>
                    <h3 className="t-titulo-s">Cae primero</h3>
                    <div className="capa-1 s-lista">{p.caen.map((c) => <Fila key={c.id} icono="alerta" titulo={c.nombre ?? c.id} nota={c.motivo} />)}</div>
                  </>
                )}
                {cambios.length > 0 && (
                  <>
                    <h3 className="t-titulo-s">Fechas que cambian</h3>
                    <div className="capa-1 s-lista">
                      {cambios.slice(0, 6).map((c) => <Fila key={c.id} titulo={c.nombre ?? c.id} nota={`${fecha(c.inicio, hoy)} – ${fecha(c.fin, hoy)}`} valor={`${fecha(c.nuevoInicio, hoy)} – ${fecha(c.nuevoFin, hoy)}`} />)}
                      {cambios.length > 6 && <Fila titulo={`Y ${cambios.length - 6} más`} />}
                    </div>
                  </>
                )}
              </>
            )}
          </div>
        )}
        {empleo && <p className="t-cuerpo pt-pie">Desde el {fecha(empleo.inicio, hoy)}. {empleo.caen.length ? `Cayeron: ${empleo.caen.join(', ')}. ` : ''}Volver al plan base restaura las fechas de antes.</p>}
      </Hoja>
    </>
  );
}

// ——— Interview invite (Mejora 48h) ———

export function InvitacionEntrevista({ hoy }: { hoy: string }) {
  const invitaciones = useStore((s) => s.plan.invitaciones) ?? [];
  const [abierta, setAbierta] = useState(false);
  const [empresa, setEmpresa] = useState('');
  const [rol, setRol] = useState('');
  const [cuando, setCuando] = useState<string | null>(null);
  const [verId, setVerId] = useState<string | null>(null);
  const inv = invitaciones.find((i) => i.id === verId) ?? null;
  const crear = () => {
    if (!empresa.trim() || !rol.trim()) return;
    const id = crearInvitacion({ empresa, rol, ...(cuando ? { entrevista: cuando } : {}) }, hoy);
    setEmpresa(''); setRol(''); setCuando(null); setAbierta(false); setVerId(id);
  };
  return (
    <>
      <Fila icono="enlace" titulo="Interview invite" nota="Las 48 h de Mejora 48h" onClick={() => setAbierta(true)} />
      {invitaciones.map((i) => (
        <Fila key={i.id} icono={invitacionCompleta(i) ? 'tilde' : 'reloj'} titulo={`${i.empresa} · ${i.rol}`} nota={`${pasosHechos(i)} de ${PASOS_MEJORA.length} pasos · hasta el ${fecha(limiteMejora(i), hoy)}`} onClick={() => setVerId(i.id)} />
      ))}
      <Hoja abierta={abierta} onCerrar={() => setAbierta(false)} titulo="Interview invite"
        pie={<Boton variante="primario" icono="mas" deshabilitado={empresa.trim() && rol.trim() ? false : 'Falta la empresa y el rol.'} onClick={crear}>Crear la lista de 48 h</Boton>}>
        <p className="t-cuerpo-l">Te invitaron a una entrevista: tenés 48 h para armar una mejora de lo que hace esa empresa.</p>
        <div className="pt-campo-hoja">
          <CampoTexto etiqueta="Empresa" valor={empresa} onCambio={setEmpresa} />
          <CampoTexto etiqueta="Rol" valor={rol} onCambio={setRol} />
          <CampoFecha etiqueta="Fecha de la entrevista (si la sabés)" valor={cuando} hoy={hoy} min={hoy} onCambio={setCuando} />
        </div>
      </Hoja>
      <Hoja abierta={!!inv} onCerrar={() => setVerId(null)} titulo={inv ? `${inv.empresa} · ${inv.rol}` : 'Mejora 48h'}>
        {inv && (
          <>
            <p className="t-cuerpo">Vence el {fecha(limiteMejora(inv), hoy)}. Se arma en el bloque de fondo.</p>
            <Lista items={PASOS_MEJORA.map((p) => ({ clave: p.id, etiqueta: p.texto, marcada: !!inv.hechos[p.id] }))} onCambio={(k) => tildarPasoInvitacion(inv.id, k)} />
            <div className="pt-campo-hoja"><CampoAlSalir etiqueta="Enlace privado" valor={inv.enlace} modo="url" placeholder="https://" guardar={(e) => enlaceInvitacion(inv.id, e)} /></div>
            <h3 className="t-titulo-s">Reglas</h3>
            <ul className="t-cuerpo">{REGLAS_MEJORA.map((r) => <li key={r}>{r}</li>)}</ul>
            <p className="t-cuerpo pt-pie">Rótulo: «{ROTULO_MEJORA}».</p>
          </>
        )}
      </Hoja>
    </>
  );
}

// ——— las horas de PetrIA (una sola vez) ———

export function ChequeoPetria({ hoy }: { hoy: string }) {
  const hecho = useStore((s) => s.plan.petria);
  const days = useStore((s) => s.days);
  const manual = useStore((s) => s.plan.horasManuales);
  const [abierta, setAbierta] = useState(false);
  const c = useMemo(() => chequeoPetria(days, manual), [days, manual]);
  if (hecho) return null;
  return (
    <>
      <Fila icono="alerta" titulo="Horas de PetrIA del 21 al 28 nov" nota="Revisá que no estén contadas dos veces" onClick={() => setAbierta(true)} />
      <Hoja abierta={abierta} onCerrar={() => setAbierta(false)} titulo="Horas de PetrIA"
        pie={(
          <div className="pt-acciones">
            {c.falta > 0 && <Boton variante="primario" icono="mas" onClick={() => { resolverPetria(true, hoy); setAbierta(false); aviso({ titulo: `Se sumaron ${c.falta} h`, sub: 'Quedaron como horas a mano del 21 al 28 nov', tono: 'hecho' }); }}>Sumar {c.falta} h</Boton>}
            <Boton variante="secundario" onClick={() => { resolverPetria(false, hoy); setAbierta(false); }}>Dejar como está</Boton>
          </div>
        )}>
        <p className="t-cuerpo-l">El plan cuenta ~{c.esperadas} h hechas de PetrIA del {fecha(PETRIA_DESDE, hoy)} al {fecha(PETRIA_HASTA, hoy)}, y desde hoy faltan 138,5 h.</p>
        <p className="t-cuerpo">En Trazo hay {c.registradas} h de programación en esos días (foco y horas a mano). {c.falta > 0 ? `Faltan ${c.falta} h para llegar a ${c.esperadas}. Si sumás la diferencia, se reparte en partes iguales como horas a mano.` : 'Ya llegás a lo que dice el plan: no hace falta sumar nada.'}</p>
      </Hoja>
    </>
  );
}

// ——— la ventana: 4,5 o 5 h por día ———

export function VentanaHoras({ hoy }: { hoy: string }) {
  const elegida = useStore((s) => s.plan.ventanaNeta?.elegida) ?? 4.5;
  const [abierta, setAbierta] = useState(false);
  const efecto = useMemo(() => {
    const dias = (r: ReturnType<typeof repartoDelAnio>) => r[r.length - 1]?.dias ?? 0;
    return dias(repartoDelAnio(undefined, {}, [], { plantillas: TABLA_VENTANA_5H })) - dias(repartoDelAnio());
  }, []);
  return (
    <>
      <Fila icono="reloj" titulo="Ventana por día" nota="¿Cuántas horas netas rinden las 12:00 a 14:00?" valor={`${String(elegida).replace('.', ',')} h`} onClick={() => setAbierta(true)} />
      <Hoja abierta={abierta} onCerrar={() => setAbierta(false)} titulo="Ventana por día">
        <p className="t-cuerpo-l">Después de tres semanas de ventana, anotá cuántas horas netas rinde cada bloque. Si las 12:00 a 14:00 dan 5 h netas, la ventana pasa a 5 h por día.</p>
        <div className="pt-campo-hoja">
          <Segmentado<'4.5' | '5'> etiqueta="Horas netas por día" valor={String(elegida) as '4.5' | '5'} opciones={[['4.5', '4,5 h'], ['5', '5 h']]} onCambio={(v) => elegirVentana(v === '5' ? 5 : 4.5, hoy)} />
        </div>
        <p className="t-cuerpo pt-pie">Con 5 h por día la consolidación crece {efecto} días de colchón al final del año.</p>
      </Hoja>
    </>
  );
}

// ——— un examen reservado fuera de su ventana ———

export function ExamenesFuera({ hoy }: { hoy: string }) {
  const plan = useStore((s) => s.plan);
  const fuera = examenesFueraDeVentana(plan);
  if (!fuera.length) return null;
  return (
    <>
      {fuera.map((x) => <Fila key={x.cert} icono="alerta" titulo={`${x.nombre}: examen del ${fecha(x.examen, hoy)}`} nota={`Fuera de su ventana (${fecha(x.ventana.inicio, hoy)} – ${fecha(x.ventana.fin, hoy)}). No se mueve.`} href={`#/metas/cert/${x.cert}`} />)}
    </>
  );
}
