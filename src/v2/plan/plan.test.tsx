import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { PeriodoMedido } from '../../data/periodos';
import { leerRuta } from '../../lib/routes';
import { getState, register, resetState, startDay } from '../../state/store';
import { limpiarCapas } from '../kit/capas';
import GlobalV2 from '../marco/Global';
import { PantallaV2 } from '../Resolutor';
import { PANTALLAS_V2 } from '../registro';
import { camino, datosDe, enHorizonte, frase, heroeDe, partesNombre, rango, semana } from './datos';
import PlanV2 from './PlanV2';
import { renderHook } from '@testing-library/react';
import { usePeriodos } from '../../ui/usePeriodos';
import { activoAhora } from '../../data/periodos';

const HOY = '2026-11-30'; // lunes, día 2 del plan v13; PetrIA (P1) corre del 21 nov (el inicio se mantiene) al 22 dic, límite 5 ene
// Martes 1 dic: con el trabajo en 0, PetrIA (32 días) ya va atrasado desde el primer día del plan (el 29 nov lleva 25 % del tiempo, más que el 10 % de tolerancia).
const ATRASADO = '2026-12-01';
const plan = () => getState().plan;
const Pantalla = ({ hash, hoy = HOY }: { hash: string; hoy?: string }) => (
  <><PlanV2 ruta={leerRuta(hash)} day={getState().days[HOY]} today={hoy} /><GlobalV2 activa="metas" pendientes={0} conBarra={false} conMini={false} /></>
);
function abrir(hash: string, hoy?: string) {
  const r = render(<Pantalla hash={hash} hoy={hoy} />);
  return { ...r, otra: () => r.rerender(<Pantalla hash={hash} hoy={hoy} />) };
}
const arbol = () => renderHook(() => usePeriodos(HOY)).result.current.arbol;

/** Un período de prueba con lo mínimo. */
const per = (x: Partial<PeriodoMedido>): PeriodoMedido => ({ id: 'X', nombre: 'X', nivel: 'bloque', inicio: '2026-11-21', fin: '2026-12-22', tiempo: 0.28, trabajo: 0, estado: 'en-plan', marcas: { hoy: 0.28 }, ...x });

beforeEach(() => { localStorage.clear(); resetState(); register('Toti', 'Abi', HOY); startDay('completo', '04:00', HOY); location.hash = ''; });
afterEach(() => { act(() => limpiarCapas()); });

describe('Plan 2.0 · las frases y los datos', () => {
  it('cada estado se dice en una frase calma, con la fecha que importa', () => {
    expect(frase(per({ estado: 'hecho', trabajo: 1 }), HOY)).toBe('Hecho.');
    expect(frase(per({ estado: 'proximo', inicio: '2026-12-10' }), HOY)).toBe('Empieza el 10 dic (en 10 días).');
    expect(frase(per({ estado: 'proximo', inicio: '2026-12-01' }), HOY)).toBe('Empieza el 1 dic (mañana).');
    expect(frase(per({ estado: 'en-plan' }), HOY)).toBe('Vas en plan: termina el 22 dic.');
    expect(frase(per({ estado: 'adelantado' }), HOY)).toBe('Vas adelantado: termina el 22 dic o antes.');
    // Atrasado: al ritmo del plan, lo que falta (todo) por los 32 días, desde hoy.
    expect(frase(per({ estado: 'atrasado', tiempo: 0.28, trabajo: 0 }), HOY)).toBe('Vas 9 días atrás: termina el 31 dic.');
    expect(frase(per({ estado: 'atrasado', fin: '2026-11-20', deadline: '2027-01-05' }), HOY)).toBe('Pasó el estimado (20 nov). El límite es el 5 ene 2027.');
    expect(frase(per({ estado: 'vencido', fin: '2026-11-20' }), HOY)).toBe('Venció el 20 nov.');
    expect(frase(per({ estado: 'pausado', pausas: [{ inicio: '2026-11-29', fin: '2026-12-04' }] }), HOY)).toBe('En pausa hasta el 4 dic.');
  });

  it('los datos llevan su rótulo: estimado y límite si difieren, horas con unidad', () => {
    // El fin ya está en el rótulo de arriba: acá van el límite, las horas o lo que queda.
    expect(datosDe(per({ deadline: '2027-01-05', horasPlan: 193.5, horasReal: 12.25 }), HOY)).toEqual([
      { etiqueta: 'Límite', valor: '5 ene 2027' }, { etiqueta: 'Horas', valor: '12,3 de 193,5 h' },
    ]);
    expect(datosDe(per({ fin: '2026-12-02' }), HOY)).toEqual([{ etiqueta: 'Quedan', valor: '3 días' }]);
    expect([rango('2026-11-21', '2026-11-25', HOY), rango('2026-11-21', '2026-12-22', HOY), rango('2026-12-31', '2027-01-07', HOY)]).toEqual(['21 – 25 nov', '21 nov – 22 dic', '31 dic – 7 ene 2027']);
    expect(partesNombre({ nombre: 'Fase 1 · AI Full-stack Engineer', nivel: 'fase' })).toEqual({ titulo: 'AI Full-stack Engineer', prefijo: 'Fase 1' });
    expect(partesNombre({ nombre: 'Lote 1.3 · Features & baseline', nivel: 'lote' })).toEqual({ titulo: 'Features & baseline', prefijo: 'Lote 1.3' });
    expect(partesNombre({ nombre: 'Programación · PetrIA', nivel: 'bloque' })).toEqual({ titulo: 'Programación · PetrIA', prefijo: 'Bloque' });
  });

  it('el héroe es el bloque activo; el camino va de la etapa al período', () => {
    const a = arbol();
    const cadena = activoAhora(a, HOY).filter((p) => p.nivel !== 'etapa');
    expect(heroeDe(cadena)?.id).toBe('P1');
    expect(camino(a, 'P1:v1.0').map((p) => p.id)).toEqual(['etapa-1', 'F1', 'P1', 'P1:v1.0']);
    expect(camino(a, 'nada')).toEqual([]);
  });

  it('el zoom por horizonte: el mes trae versiones y exámenes, el bimestre bloques, el año fases', () => {
    const a = arbol();
    const mes = enHorizonte(a, HOY, 'mes');
    expect(new Set(mes.map((p) => p.nivel))).toEqual(new Set(['version', 'cert']));
    expect(mes[0].id).toBe('P1:v1.0');
    expect(mes.map((p) => p.fin)).toEqual([...mes.map((p) => p.fin)].sort());
    expect(enHorizonte(a, HOY, 'bimestre').map((p) => p.id).slice(0, 4)).toEqual(['P1', 'CW1', 'E1', 'P2']);
    expect(enHorizonte(a, HOY, 'anio').every((p) => p.nivel === 'fase')).toBe(true);
  });

  it('la semana: siete días, con el bloque de cada uno y lo que vence', () => {
    const s = semana(arbol(), HOY);
    expect(s.map((d) => d.fecha)).toEqual(['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06']);
    expect(s[0].bloque?.id).toBe('P1');
    expect(s[1].vence.map((p) => p.id)).toContain('P1:v1.0'); // el límite de la v1.0 es el 1 dic
  });
});

describe('Plan 2.0 · qué cubre', () => {
  it('el centro, los períodos, el análisis, la línea y el mapa son de la entrada principal; lo demás lo reparten las familias de la 3.3', async () => {
    const cubre = PANTALLAS_V2.metas!.cubre!;
    for (const h of ['#/metas', '#/metas/periodos', '#/metas/periodos/P1', '#/metas/analisis', '#/metas/linea', '#/metas/constelacion']) expect(cubre(leerRuta(h)), h).toBe(true);
    for (const h of ['#/metas/semana', '#/metas/mapa', '#/metas/clipping', '#/metas/proyecto/P0', '#/metas/proyecto', '#/metas/ruta', '#/metas/roadmap']) expect(cubre(leerRuta(h)), h).toBe(false);
    // La semana la cubre la familia «metas» (3.3, `metas/entradas.ts`).
    const { unmount } = render(<PantallaV2 ruta={leerRuta('#/metas/semana')} day={getState().days[HOY]} today={HOY} />);
    expect(await screen.findByRole('heading', { level: 1, name: 'Metas' })).toBeInTheDocument();
    unmount();
    // Una ruta que ninguna entrada cubre dice que no la encontró.
    render(<PantallaV2 ruta={leerRuta('#/metas/nada-que-cubra')} day={getState().days[HOY]} today={HOY} />);
    expect(screen.getByText('No encontré esa pantalla')).toBeInTheDocument();
  });
});

describe('Plan 2.0 · el centro', () => {
  it('arriba el bloque que corre, y por dónde vas adentro', () => {
    abrir('#/metas');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Plan');
    // 53 semanas: del lunes 30 nov 2026 (el día que arranca Toti) al cierre del año 1 (29 nov 2027 = T+18).
    expect(screen.getByText('Semana 1 de 53')).toBeInTheDocument();
    // El héroe es el primero; "PetrIA" también aparece en la semana, día por día.
    // El link se llama como el bloque y se estira sobre la tarjeta; lo demás se lee aparte.
    const heroe = screen.getAllByRole('link', { name: 'PetrIA' })[0];
    expect(heroe).toHaveClass('s-tarjeta-enlace');
    expect(heroe).toHaveAttribute('href', '#/metas/periodos/P1');
    const tarjeta = heroe.closest('.tp-heroe-tarjeta') as HTMLElement;
    expect(within(tarjeta).getByRole('img', { name: 'PetrIA: trabajo hecho: 0 %' })).toBeInTheDocument();
    const adentro = within(screen.getByRole('region', { name: 'Adentro de PetrIA' }));
    expect(adentro.getByRole('link', { name: /v1\.1 Producto/ })).toHaveAttribute('href', '#/metas/periodos/P1%3Av1.1');
    expect(adentro.getByRole('link', { name: /Lote 2\.1/ })).toBeInTheDocument(); // el lote que corre el 30 nov (v1.1 26 nov–5 dic, sin cargar)
  });

  it('el zoom: la semana día por día; después mes, bimestre y año', () => {
    abrir('#/metas');
    const viene = () => within(screen.getByRole('region', { name: 'Lo que viene' }));
    expect(viene().getAllByRole('listitem')).toHaveLength(7);
    fireEvent.click(viene().getByRole('radio', { name: 'Año' }));
    expect(viene().getAllByRole('link').map((a) => a.textContent)).toEqual(expect.arrayContaining([expect.stringContaining('Fase 1')]));
    // De hoy al 22 nov 2027 corren las 5 fases del año (F1 a F5): entran en el tope de la lista (6), sin "Ver más".
    expect(viene().getAllByRole('link')).toHaveLength(5);
    expect(viene().queryByRole('button', { name: /^Ver \d+ más$/ })).toBeNull();
    fireEvent.click(viene().getByRole('radio', { name: 'Bimestre' }));
    expect(viene().getByRole('link', { name: /^Cert window 1/ })).toBeInTheDocument();
    fireEvent.click(viene().getByRole('radio', { name: 'Mes' }));
    // El mes trae las 4 versiones de PetrIA (hasta el 22 dic) y los 2 exámenes de la Cert window 1 (23 dic–3 ene): justo el tope, sin "Ver más".
    expect(viene().getAllByRole('link')).toHaveLength(6);
    expect(viene().getByRole('link', { name: /^GitHub Foundations/ })).toBeInTheDocument();
    expect(viene().queryByRole('button', { name: /^Ver \d+ más$/ })).toBeNull();
  });

  it('si el horizonte pasa del tope de la lista, el resto se abre con "Ver N más"', () => {
    // El lunes 28 dic el bimestre (28 dic–25 feb) trae 7 bloques: el tope son 6.
    abrir('#/metas', '2026-12-28');
    const viene = () => within(screen.getByRole('region', { name: 'Lo que viene' }));
    fireEvent.click(viene().getByRole('radio', { name: 'Bimestre' }));
    expect(viene().getAllByRole('link')).toHaveLength(6);
    fireEvent.click(viene().getByRole('button', { name: 'Ver 1 más' }));
    expect(viene().getAllByRole('link')).toHaveLength(7);
  });

  it('la etapa del año, lo de fondo, el año, tus metas y lo demás del plan, a un toque', () => {
    abrir('#/metas');
    // v13: una sola etapa (el año 1), y el grupo se llama "La etapa".
    expect(within(screen.getByRole('region', { name: 'La etapa' })).getAllByRole('link')).toHaveLength(1);
    expect(within(screen.getByRole('region', { name: 'El año' })).getByRole('link', { name: /Videos/ })).toHaveAttribute('href', '#/metas/videos');
    expect(within(screen.getByRole('region', { name: 'Tus metas' })).getByRole('link', { name: /P0 · Constelación v1/ })).toHaveAttribute('href', '#/metas/proyecto/P0');
    expect(within(screen.getByRole('region', { name: 'Más del plan' })).getByRole('link', { name: /Análisis/ })).toHaveAttribute('href', '#/metas/analisis');
    expect(screen.getByRole('navigation', { name: 'Cómo ver el plan' })).toHaveTextContent('AhoraLíneaMapa');
  });
});

describe('Plan 2.0 · un período', () => {
  it('PetrIA: volver a su fase, el camino arriba, sus 4 versiones y lo del bloque', () => {
    abrir('#/metas/periodos/P1');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('PetrIA');
    expect(screen.getByRole('link', { name: 'Fase 1' })).toHaveAttribute('data-transicion', 'zoom-out');
    expect(within(screen.getByRole('navigation', { name: 'Camino' })).getByRole('link', { name: 'Etapa 1' })).toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: '4 versiones' })).getAllByRole('link')).toHaveLength(4);
    expect(within(screen.getByRole('region', { name: 'Más de PetrIA' })).getByRole('link', { name: /La ficha/ })).toHaveAttribute('href', '#/metas/proyecto/P1');
  });

  it('atrasado: sugiere correr lo que sigue; confirmar guarda las fechas y "Deshacer" las vuelve', () => {
    // Sin nada cargado, PetrIA va atrasado desde el primer día del plan (martes 1 dic: 31 % del tiempo, 0 % del trabajo).
    const { otra } = abrir('#/metas/periodos/P1', ATRASADO);
    fireEvent.click(screen.getByRole('button', { name: /^Correr lo que sigue \d+ cambios$/ }));
    const sug = within(screen.getByRole('dialog', { name: 'Correr lo que sigue' }));
    expect(sug.getByText(/A este ritmo, PetrIA termina el 3 ene 2027 \(12 días más\)\./)).toBeInTheDocument();
    const cambios = sug.getAllByRole('checkbox');
    expect(cambios.length).toBeGreaterThan(1);
    fireEvent.click(cambios[1]); // dejar uno afuera
    const boton = sug.getByRole('button', { name: /^Confirmar \d+ cambios?$/ });
    fireEvent.click(boton);
    otra();
    expect(plan().corrimientos?.P1).toMatchObject({ fin: '2027-01-03', confirmado: ATRASADO });
    fireEvent.click(screen.getByRole('button', { name: 'Deshacer' }));
    expect(plan().corrimientos?.P1).toBeUndefined();
  });

  it('una versión: sus entregables se tildan, se publica desde el héroe y sus lotes se marcan desde la fila', () => {
    const { otra } = abrir(`#/metas/periodos/${encodeURIComponent('P1:v1.0')}`);
    const entregables = within(screen.getByRole('region', { name: 'Entregables' }));
    expect(entregables.getAllByRole('checkbox')).toHaveLength(7);
    fireEvent.click(entregables.getAllByRole('checkbox')[0]);
    otra();
    expect(Object.entries(plan().hitos).filter(([k, v]) => k.startsWith('v12:P1:v1.0:e') && v.hecho)).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Marcar publicada' }));
    otra();
    expect(plan().versiones?.P1?.['1.0']?.publicada).toBe(HOY);
    const lotes = within(screen.getByRole('region', { name: '11 lotes' }));
    fireEvent.click(lotes.getByRole('checkbox', { name: /^Lote 1\.3 · Features & baseline: marcar hecho$/ }));
    expect(plan().hitos['v12:P1:lote:1.3']?.hecho).toBe(HOY);
  });

  it('el lanzamiento no se publica sin el Imán: el héroe lleva a completarlo', () => {
    abrir(`#/metas/periodos/${encodeURIComponent('P1:v3.0')}`);
    expect(screen.getByText(/Es el lanzamiento: se publica con el Imán completo\. Faltan 8 puntos\./)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Completar el Imán' })).toHaveAttribute('href', '#/metas/iman/P1');
    expect(screen.queryByRole('button', { name: 'Marcar publicada' })).toBeNull();
  });

  it('una fase: lo que la cierra se tilda, y muestra con qué salís al mercado', () => {
    const { otra } = abrir('#/metas/periodos/F1');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('AI Full-stack Engineer');
    expect(screen.getByText(/^Fase 1 · 21 nov – 24 feb 2027$/)).toBeInTheDocument();
    const cierre = within(screen.getByRole('region', { name: 'Para cerrarla' }));
    expect(cierre.getAllByRole('checkbox')).toHaveLength(5);
    fireEvent.click(cierre.getAllByRole('checkbox')[2]);
    otra();
    expect(plan().hitos['v12:F1:salida:3']?.hecho).toBe(HOY);
    expect(screen.getByRole('region', { name: /^Salís al mercado con/ })).toHaveTextContent('Claude Architect');
  });

  it('una fase y una etapa muestran lo que corre de fondo en sus fechas: las apps secundarias y los slots comerciales', () => {
    const { unmount } = abrir('#/metas/periodos/F1');
    const sec = within(screen.getByRole('region', { name: /^Apps secundarias/ }));
    expect(sec.getByRole('link', { name: /^handyx|^HandyX/i })).toHaveAttribute('href', '#/metas/fondo/handyx');
    // Solo lo que se pisa con la fase (29 nov 2026 – 24 feb 2027): JulIA (26 nov – 16 dic), Hangar, HandyX, Clip Studio y Roofy (arranca el 18 feb); Amazon v2 arranca el 11 de marzo.
    expect(sec.getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual(['#/metas/fondo/julia', '#/metas/fondo/hangar', '#/metas/fondo/handyx', '#/metas/fondo/clip-studio', '#/metas/fondo/roofy']);
    expect(sec.queryByText(/Amazon/)).toBeNull();
    const com = within(screen.getByRole('region', { name: /^Slots comerciales/ }));
    expect(com.getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual(['#/metas/fondo/com-1', '#/metas/fondo/com-2']);
    expect(com.getByText(/#1 · Aquasol and water parks/)).toBeInTheDocument();
    // La etapa 1 lo junta todo (29 nov 2026 – 29 nov 2027): las once apps secundarias (la última, Cursor v2, termina el 25 ago 2027) más los pilotos, y los 8 slots del año.
    unmount();
    abrir('#/metas/periodos/etapa-1');
    expect(within(screen.getByRole('region', { name: /^Apps secundarias/ })).getAllByRole('link')).toHaveLength(12);
    expect(within(screen.getByRole('region', { name: /^Slots comerciales/ })).getAllByRole('link')).toHaveLength(8);
  });

  it('lo de fondo se muestra en las fases y la etapa, no en un bloque', () => {
    // v13: ninguna de las 5 fases queda sin app secundaria ni slot (los pilotos siguen a la última app), así que se mira un bloque.
    abrir('#/metas/periodos/P1');
    expect(screen.queryByRole('region', { name: /^Apps secundarias/ })).toBeNull();
    expect(screen.queryByRole('region', { name: /^Slots comerciales/ })).toBeNull();
  });

  it('empezar el plan de nuevo: la hoja muestra qué cambia, confirma desde el día elegido y se deshace', () => {
    abrir('#/metas');
    expect(plan().corrimientos).toBeUndefined();
    fireEvent.click(screen.getByRole('button', { name: /^Empezar el plan de nuevo/ }));
    const hoja = within(screen.getByRole('dialog', { name: 'Empezar de nuevo' }));
    expect(hoja.getByText(/PetrIA/, { selector: 'b' })).toBeInTheDocument();
    expect(hoja.getByText(/pasa a/)).toBeInTheDocument();
    expect(hoja.queryByRole('button', { name: /Volver todo a las fechas del plan/ })).toBeNull(); // todavía no hay corrimientos
    fireEvent.click(hoja.getByRole('button', { name: 'Empezar el 30 nov' }));
    expect(plan().corrimientos?.P1).toMatchObject({ inicio: HOY, fin: '2027-01-02' }); // sus 32 días, desde hoy (con el 25 dic y el 1 ene libres)
    expect(screen.getByText('Plan empezado de nuevo')).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', { name: 'Deshacer' }).pop()!);
    expect(plan().corrimientos?.P1).toBeUndefined();
  });

  it('con el plan ya empezado desde ese día no hay nada que cambiar, y se puede volver a las fechas del plan', () => {
    abrir('#/metas');
    fireEvent.click(screen.getByRole('button', { name: /^Empezar el plan de nuevo/ }));
    fireEvent.click(within(screen.getByRole('dialog', { name: 'Empezar de nuevo' })).getByRole('button', { name: 'Empezar el 30 nov' }));
    fireEvent.click(screen.getByRole('button', { name: /^Empezar el plan de nuevo/ }));
    const hoja = within(screen.getByRole('dialog', { name: 'Empezar de nuevo' }));
    expect(hoja.getByRole('button', { name: 'Empezar el 30 nov' })).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(hoja.getByRole('button', { name: 'Volver todo a las fechas del plan' }));
    expect(plan().corrimientos).toEqual({});
  });

  it('un período que no existe dice qué pasó y lleva al plan', () => {
    abrir('#/metas/periodos/NADA');
    expect(screen.getByText('No hay un período con ese nombre')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ir al plan' })).toHaveAttribute('href', '#/metas');
  });

  it('el análisis junta las pantallas que miran el plan desde afuera', () => {
    abrir('#/metas/analisis');
    expect(screen.getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual(expect.arrayContaining(['#/metas/calibracion', '#/metas/diferencia', '#/metas/impacto', '#/metas/evolucion', '#/metas/revision', '#/metas/compras']));
  });
});
