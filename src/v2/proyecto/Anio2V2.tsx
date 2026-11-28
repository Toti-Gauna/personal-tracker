/**
 * Trazo 2.0 · v13 · Backlog del año 2 (#/metas/anio-2): lo que quedó fuera del año 1, en el orden de siempre y sin fechas. Nada se
 * borró: las fichas, las versiones y lo tildado siguen guardados. Si activás el Modo empleo, acá también se ve lo que cayó primero.
 */
import { useEffect, useState } from 'react';
import { cargarAnio2, type Anio2Datos } from '../../data/anio2';
import { PLAN_EXT } from '../../data/plan-extendido';
import { useStore } from '../../state/store';
import { EsqueletoLista, Fila, Vacio } from '../kit/superficies';
import { Grupo, Marco } from '../marco/Marco';
import { FilaHoja } from '../proyecto/piezas';
import './proyecto.css';

const INFO = (
  <>
    <p className="t-cuerpo-l">Lo que no entra en el año 1 espera acá, sin fechas.</p>
    <p className="t-cuerpo">Conserva el orden del plan anterior. Cuando termine el año 1 se le ponen fechas desde la consolidación.</p>
  </>
);

const TIPO: Record<string, string> = { proyecto: 'Proyecto', cert: 'Certificación', ventana: 'Matemática', ingles: 'Inglés', busqueda: 'Marca y búsqueda', colchon: 'Colchón', cierre: 'Cierre', sumas: 'Sumas', descanso: 'Descanso' };

export function Anio2V2({ hoy }: { hoy: string }) {
  void hoy;
  const empleo = useStore((s) => s.plan.empleo);
  const [datos, setDatos] = useState<Anio2Datos | null>(null);
  useEffect(() => { void cargarAnio2().then(setDatos); }, []);
  if (!datos) return <Marco className="pt" titulo="Año 2" info={INFO} volver={{ href: '#/metas', nombre: 'Plan' }}><EsqueletoLista filas={5} /></Marco>;
  const a2 = datos.plan;
  if (!a2.bloques.length) return <Marco className="pt" titulo="Año 2" info={INFO} volver={{ href: '#/metas', nombre: 'Plan' }}><Vacio ilustracion="plan" titulo="No hay nada en el año 2" /></Marco>;
  const caen = (empleo?.caen ?? []).map((id) => PLAN_EXT.bloques.find((b) => b.id === id)).filter((b) => !!b);
  // El orden de siempre, agrupado por fase (las fases del año 2 llevan el prefijo A2-).
  const grupos = a2.bloques.reduce<Map<string, typeof a2.bloques>>((m, b) => m.set(b.fase ?? 'sin-fase', [...(m.get(b.fase ?? 'sin-fase') ?? []), b]), new Map());
  const nombreFase = (id: string) => a2.fases.find((f) => f.id === id)?.nombre ?? 'Otros';
  return (
    <Marco className="pt" titulo="Año 2" info={INFO} volver={{ href: '#/metas', nombre: 'Plan' }}>
      <p className="t-cuerpo-l">{a2.bloques.length} bloques en espera, sin fechas.</p>
      {caen.length > 0 && (
        <Grupo titulo="Cayeron por el Modo empleo">
          <div className="capa-1 s-lista">{caen.map((b) => <Fila key={b!.id} icono="alerta" titulo={b!.nombre} nota="Vuelven si desactivás el Modo empleo" />)}</div>
        </Grupo>
      )}
      <Grupo titulo="Por fase">
        <div className="capa-1 s-lista">
          {[...grupos.entries()].map(([fase, bs]) => (
            <FilaHoja key={fase} icono="calendario" titulo={nombreFase(fase)} valor={String(bs.length)} tituloHoja={nombreFase(fase)}>
              <div className="capa-1 s-lista">{bs.map((b) => <Fila key={b.id} titulo={b.nombre} nota={TIPO[b.tipo] ?? b.tipo} valor={b.horas ? `${b.horas} h` : undefined} />)}</div>
            </FilaHoja>
          ))}
        </div>
      </Grupo>
    </Marco>
  );
}
