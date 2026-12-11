import { act, fireEvent, render, renderHook, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { medir } from '../../data/periodos';
import { periodosComerciales, periodosSecundarias } from '../../data/fondo';
import { leerRuta } from '../../lib/routes';
import { marcarHito } from '../../state/plan';
import { getState, register, resetState, startDay } from '../../state/store';
import { usePeriodos } from '../../ui/usePeriodos';
import { limpiarCapas } from '../kit/capas';
import GlobalV2 from '../marco/Global';
import { PANTALLAS_V2 } from '../registro';
import { destinoDe } from './Compartido';
import { RADIO_0, caminoPlano, constelacion, puntoEn, reparto, tramo } from './constelacion-datos';
import { acotar, anchoDe, carriles, diaEn, empezados, escalaDe, limitesPpd, marcasEje, ppdDe, scrollAlEscalar, tipoDe, xDe, zoomCercano } from './linea-datos';
import PlanV2 from './PlanV2';

const HOY = '2026-12-15'; // martes, día 4 del plan v14; PetrIA (P1) corre del 12 dic al 5 ene (con 0 h cargadas ya va atrasada)
const Pantalla = ({ hash, hoy = HOY }: { hash: string; hoy?: string }) => (
  <><PlanV2 ruta={leerRuta(hash)} day={getState().days[HOY]} today={hoy} /><GlobalV2 activa="metas" pendientes={0} conBarra={false} conMini={false} /></>
);
const abrir = (hash: string, hoy?: string) => render(<Pantalla hash={hash} hoy={hoy} />);
const arbol = (hoy = HOY) => renderHook(() => usePeriodos(hoy)).result.current.arbol;
const fondo = () => { const p = getState().plan; return { sec: periodosSecundarias(p).map((x) => medir(x, HOY)), com: periodosComerciales(p).map((x) => medir(x, HOY)) }; };

beforeEach(() => { localStorage.clear(); resetState(); register('Toti', 'Abi', HOY); startDay('completo', '05:00', HOY); location.hash = ''; });
afterEach(() => { act(() => limpiarCapas()); });

describe('Plan 2.0 · las tres vistas', () => {
  it('el registro cubre la línea y el mapa nuevo; el mapa por ramas sigue en la 1.0', () => {
    const cubre = PANTALLAS_V2.metas!.cubre!;
    expect(cubre(leerRuta('#/metas/linea'))).toBe(true);
    expect(cubre(leerRuta('#/metas/constelacion'))).toBe(true);
    expect(cubre(leerRuta('#/metas/mapa'))).toBe(false);
  });

  it('Ahora, Línea y Mapa se pasan con las mismas pestañas, y marcan dónde estás', () => {
    for (const [hash, nombre] of [['#/metas', 'Ahora'], ['#/metas/linea', 'Línea'], ['#/metas/constelacion', 'Mapa']] as const) {
      const r = abrir(hash);
      const nav = screen.getByRole('navigation', { name: 'Cómo ver el plan' });
      expect(within(nav).getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual(['#/metas', '#/metas/linea', '#/metas/constelacion']);
      expect(within(nav).getByRole('link', { current: 'page' }).textContent).toBe(nombre);
      r.unmount();
    }
  });

  it('el centro del plan deja a mano el mapa por ramas de la 1.0', () => {
    abrir('#/metas');
    expect(screen.getByRole('link', { name: /El mapa por ramas/ }).getAttribute('href')).toBe('#/metas/mapa');
  });

  it('un período de fondo abre su página de fondo; el resto, su período', () => {
    expect(destinoDe({ id: 'P1', track: undefined })).toBe('#/metas/periodos/P1');
    expect(destinoDe({ id: 'handyx:v1', track: 'secundaria' })).toBe('#/metas/fondo/handyx');
  });
});

describe('Línea 2.0 · los datos', () => {
  it('un carril por tipo de bloque, en orden, y los dos de fondo al final', () => {
    const c = carriles(arbol(), fondo());
    expect(c.map((x) => x.id)).toEqual(['proyectos', 'certs', 'mate', 'idioma', 'cierres', 'secundaria', 'comercial']);
    expect(c.slice(0, 5).reduce((n, x) => n + x.barras.length, 0)).toBe(20); // cada bloque, en un solo carril (v14: los 20 ítems del año 1)
    expect(c[0].barras[0].id).toBe('P1');
    expect(c[2].barras.every((b) => tipoDe(b.id) === 'ventana')).toBe(true);
    expect(c.filter((x) => x.fondo).map((x) => x.id)).toEqual(['secundaria', 'comercial']);
    for (const x of c) expect(x.barras.map((b) => b.inicio)).toEqual([...x.barras.map((b) => b.inicio)].sort());
  });

  it('la escala lleva de fechas a píxeles y vuelve', () => {
    const e = escalaDe('2026-12-12', '2027-12-12', 4); // del primer día del plan al último (12 dic 2027)
    expect(e.dias).toBe(366);
    expect(xDe(e, '2026-12-12')).toBe(0);
    expect(xDe(e, '2026-12-14')).toBe(8);
    expect(anchoDe(e, '2026-12-12', '2027-01-05')).toBe(25 * 4);
    expect(diaEn(e, 9)).toBe('2026-12-14');
    expect(diaEn(e, -50)).toBe('2026-12-12');
    expect(diaEn(e, 1e9)).toBe('2027-12-12');
  });

  it('los zooms con nombre, sus límites y el más cercano a una escala', () => {
    expect(ppdDe('todo', 350, 366)).toBeCloseTo(350 / 366);
    expect(ppdDe('anio', 365, 366)).toBe(1);
    expect(ppdDe('mes', 300, 366)).toBe(10);
    const l = limitesPpd(350, 366);
    expect(acotar(0.01, l)).toBe(l.min);
    expect(acotar(999, l)).toBe(25); // dos semanas, como mucho
    expect(zoomCercano(ppdDe('trimestre', 350, 366), 350, 366)).toBe('trimestre');
    expect(zoomCercano(ppdDe('mes', 350, 366) * 1.2, 350, 366)).toBe('mes');
    expect(zoomCercano(l.min, 350, 366)).toBe('todo');
  });

  it('al acercar, el día bajo el dedo no se mueve', () => {
    // A 4 px por día, el dedo a 100 px con 300 de scroll está en el día 100; a 8 px por día, ese día va en 800.
    expect(scrollAlEscalar(300, 100, 4, 8)).toBe(700);
    expect(scrollAlEscalar(0, 0, 4, 8)).toBe(0);
    expect(scrollAlEscalar(10, 200, 8, 1)).toBe(0); // nunca negativo
  });

  it('el eje marca todos los meses si entran, y si no, cada tres (enero siempre, con el año)', () => {
    const cerca = marcasEje(escalaDe('2026-12-12', '2027-03-10', 4)); // el 1 de dic ya pasó: la primera marca es enero
    expect(cerca.map((m) => m.texto)).toEqual(['ene 27', 'feb', 'mar']);
    expect(cerca.filter((m) => m.fuerte).map((m) => m.fecha)).toEqual(['2027-01-01']);
    const lejos = marcasEje(escalaDe('2026-12-12', '2027-12-12', 0.5));
    expect(lejos.map((m) => m.texto)).toEqual(['ene 27', 'abr', 'jul', 'oct']);
  });

  it('las horas: los bloques que ya empezaron, el más nuevo primero', () => {
    expect(empezados(arbol(), HOY).map((p) => p.id)).toEqual(['P1']);
    // El 17 ene ya corren las horas de inglés (E1, 16–27 ene), después de la Cert window 1 (6–15 ene) y de PetrIA (hasta el 5 ene).
    expect(empezados(arbol('2027-01-17'), '2027-01-17').map((p) => p.id)).toEqual(['E1', 'CW1', 'P1']);
  });
});

describe('Línea 2.0 · la pantalla', () => {
  it('muestra etapas, fases, un carril por tipo y hoy', () => {
    const { container } = abrir('#/metas/linea');
    expect(within(screen.getByRole('group', { name: 'Etapas' })).getAllByRole('button')).toHaveLength(1); // v14: una sola etapa, el año 1
    expect(within(screen.getByRole('group', { name: 'Fases' })).getAllByRole('button')).toHaveLength(5);
    for (const n of ['Proyectos', 'Certificaciones', 'Matemática']) expect(screen.getByRole('group', { name: n })).toBeTruthy();
    expect(container.querySelector('.ln-hoy')).toBeTruthy();
    // Corre un solo bloque del plan principal (PetrIA); la app secundaria en curso (JulIA) también se marca "ahora" en su carril de fondo.
    expect(container.querySelectorAll('.ln-barra.ahora')).toHaveLength(2);
    expect(within(screen.getByRole('group', { name: 'Proyectos' })).getAllByRole('button').filter((b) => b.className.includes('ahora'))).toHaveLength(1);
    expect(screen.getByRole('button', { name: /^PetrIA, 12 dic – 5 ene 2027/ }).className).toContain('ahora');
  });

  it('v14: los 2 días libres fijos van rayados y las herramientas open source son marcas en el carril de proyectos', () => {
    const { container } = abrir('#/metas/linea');
    // Los dos días libres fijos (25 dic 2026 y 1 ene 2027), sobre el fondo de la línea. Ya no hay semana de pausa de diciembre.
    expect(container.querySelectorAll('.ln-fondo .ln-pausa')).toHaveLength(2);
    const herramientas = within(screen.getByRole('group', { name: 'Herramientas open source' })).getAllByRole('link');
    expect(herramientas.length).toBeGreaterThanOrEqual(15); // v14: 18 marcas (Alawys v0.1, v0.2, v1.0, v2.0, rag-cite y las herramientas del año 1)
    expect(herramientas.every((a) => a.getAttribute('href') === '#/metas/open-source')).toBe(true);
    expect(within(screen.getByRole('group', { name: 'Herramientas open source' })).getByRole('link', { name: /^Alawys v0\.1, 18 dic/ })).toBeTruthy();
    expect(within(screen.getByRole('group', { name: 'Herramientas open source' })).getByRole('link', { name: /^Alawys v1\.0, 13 feb/ })).toBeTruthy();
    // Las dos pistas de fondo tienen su carril.
    expect(screen.getByRole('group', { name: 'Secundaria · de fondo' })).toBeTruthy();
    expect(screen.getByRole('group', { name: 'Comercial · de fondo' })).toBeTruthy();
  });

  it('los botones de zoom cambian el ancho del lienzo y marcan cuál está puesto', () => {
    const { container } = abrir('#/metas/linea');
    const lienzo = () => parseFloat((container.querySelector('.ln-lienzo') as HTMLElement).style.width);
    expect(screen.getByRole('radio', { name: 'Trimestre' }).getAttribute('aria-checked')).toBe('true');
    const trimestre = lienzo();
    fireEvent.click(screen.getByRole('radio', { name: 'Mes' }));
    expect(lienzo()).toBeGreaterThan(trimestre * 2.5);
    expect(screen.getByRole('radio', { name: 'Mes' }).getAttribute('aria-checked')).toBe('true');
    fireEvent.click(screen.getByRole('radio', { name: 'Todo' }));
    expect(lienzo()).toBeLessThan(trimestre / 3); // el plan de un año es más corto que el de v12.4: 'Todo' pesa menos que un cuarto, pero sigue siendo mucho menor
  });

  it('tocar un bloque abre su hoja, con cómo va y "Abrir"', () => {
    abrir('#/metas/linea');
    fireEvent.click(screen.getByRole('button', { name: /^PetrIA, / }));
    const hoja = screen.getByRole('dialog', { name: 'PetrIA' });
    // Nada cargado el día 4 de 25 (12 % del tiempo y 0 de 138,5 h, con el límite el 18 ene): atrasado, y estima terminar el 8 ene.
    expect(within(hoja).getByText(/^Vas 3 días atrás: termina el 8 ene 2027\.$/)).toBeTruthy();
    expect(within(hoja).getByRole('link', { name: 'Abrir' }).getAttribute('href')).toBe('#/metas/periodos/P1');
  });

  it('lo de fondo abre su página de fondo', () => {
    abrir('#/metas/linea');
    const sec = within(screen.getByRole('group', { name: /Handyx|secundaria/i })).getAllByRole('button')[0];
    fireEvent.click(sec);
    expect(within(screen.getByRole('dialog')).getByRole('link', { name: 'Abrir' }).getAttribute('href')).toMatch(/^#\/metas\/fondo\//);
  });

  it('fuera del plan no hay raya de hoy ni botón "Hoy"', () => {
    const { container } = abrir('#/metas/linea', '2028-01-10');
    expect(container.querySelector('.ln-hoy')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Hoy' })).toBeNull();
  });
});

describe('Mapa 2.0 · la espiral', () => {
  it('una vuelta por fase y una estrella por bloque, en orden', () => {
    const c = constelacion(arbol(), HOY);
    expect(c.total).toBe(5);
    expect(c.vueltas.map((v) => v.corto)).toEqual(['F1', 'F2', 'F3', 'F4', 'F5']);
    expect(c.vueltas.map((v) => v.etapa)).toEqual([0, 0, 0, 0, 0]); // v14: una sola etapa (el año 1)
    expect(c.estrellas).toHaveLength(20); // los 20 ítems del plan v14
    // Cada estrella cae dentro de la vuelta de su fase, y nunca antes que la anterior.
    for (const e of c.estrellas) { expect(e.t).toBeGreaterThan(e.fase); expect(e.t).toBeLessThan(e.fase + 1); }
    // COL (la consolidación, 6–12 dic 2027) cuelga de F5 pero sus fechas caen después del fin de la fase (5 dic): su tramo queda sin largo.
    for (const e of c.estrellas.filter((x) => x.id !== 'COL')) { expect(e.desde).toBeLessThan(e.t); expect(e.hasta).toBeGreaterThan(e.t); }
    c.estrellas.slice(1).forEach((e, i) => { expect(e.t).toBeGreaterThan(c.estrellas[i].t); if (e.id !== 'COL') expect(e.desde).toBeCloseTo(c.estrellas[i].hasta, 3); });
    expect(c.radioMax).toBeCloseTo(RADIO_0 + 0.62 * 5);
  });

  it('hoy cae sobre el tramo del bloque que corre; antes del plan está en el centro y después, al final', () => {
    const c = constelacion(arbol(), HOY);
    expect(c.enCurso).toBe(true);
    expect(c.ahora?.id).toBe('P1');
    expect(c.hoy).toBeGreaterThan(c.ahora!.desde);
    expect(c.hoy).toBeLessThan(c.ahora!.t); // el día 4 de 25: antes de la mitad del bloque
    expect(c.hechas).toBe(0);
    const antes = constelacion(arbol('2026-11-01'), '2026-11-01');
    expect([antes.enCurso, antes.hoy, antes.ahora]).toEqual([false, 0, undefined]);
    const despues = constelacion(arbol('2028-01-10'), '2028-01-10');
    expect([despues.enCurso, despues.hoy]).toEqual([false, 5]);
  });

  it('el tamaño sale de las horas y el color, del área', () => {
    const c = constelacion(arbol(), HOY);
    const de = (id: string) => c.estrellas.find((e) => e.id === id)!;
    expect(de('P1').tam).toBeGreaterThan(de('CW1').tam); // 138,5 h contra 42 h
    expect(de('P1').area).toBe('var(--a-ing)');
    expect(de('W1').area).toBe('var(--a-economia)');
    expect(de('E1').area).toBe('var(--a-idi)');
    expect(de('COL').area).toBe('var(--texto-2)');
  });

  it('la espiral sale del centro: empieza arriba, se abre y sube de a poco', () => {
    const p0 = puntoEn(0), p1 = puntoEn(1), cuarto = puntoEn(0.25);
    expect([p0.x, p0.z]).toEqual([0, -RADIO_0]); // a las doce
    expect(cuarto.x).toBeGreaterThan(0); // gira como el reloj
    expect(Math.abs(cuarto.z)).toBeLessThan(0.001);
    expect(p1.r).toBeGreaterThan(p0.r);
    expect(p1.y).toBeGreaterThan(p0.y);
    expect(tramo(0, 1, 1 / 4)).toHaveLength(5 * 3);
    expect(caminoPlano(0, 0.5)).toMatch(/^M0\.000 -1\.600L/);
  });

  it('el reparto separa los bloques cortos sin desordenarlos', () => {
    const f = reparto([0.1, 0.15, 0.9]);
    expect(f(0)).toBe(0);
    expect(f(1)).toBe(1);
    const xs = [0, 0.05, 0.1, 0.15, 0.5, 0.9, 1].map(f);
    xs.slice(1).forEach((x, i) => expect(x).toBeGreaterThan(xs[i]));
    expect(f(0.15) - f(0.1)).toBeGreaterThan(0.15); // pegados en el tiempo (0,05), separados en la vuelta
  });

  it('un bloque hecho cuenta como hecho', () => {
    // English E#1 corre del 16 al 27 ene; VitalIA (P2) arranca el 28.
    act(() => marcarHito('v12:E1', '2027-01-27'));
    const c = constelacion(arbol('2027-01-29'), '2027-01-29');
    expect(c.hechas).toBe(1);
    expect(c.estrellas.find((e) => e.id === 'E1')!.estado).toBe('hecho');
    expect(c.ahora?.id).toBe('P2');
  });
});

describe('Mapa 2.0 · la pantalla (sin WebGL: el mapa plano)', () => {
  it('dibuja las 20 estrellas, hoy y las fases, sin lienzo ni botones de vista', () => {
    const { container } = abrir('#/metas/constelacion');
    expect(container.querySelectorAll('.cs-estrella')).toHaveLength(20);
    expect(container.querySelectorAll('.cs-estrella.ahora')).toHaveLength(1);
    expect(container.querySelector('.cs-hoy')).toBeTruthy();
    expect(container.querySelectorAll('.cs-cinta path.pasado')).toHaveLength(1); // lo que ya pasó de PetrIA
    expect(container.querySelector('canvas')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Todo' })).toBeNull();
    expect(screen.getByRole('group', { name: /^Mapa del plan: 20 bloques en 5 fases, 0 hechos\. Ahora: PetrIA\./ })).toBeTruthy();
  });

  it('tocar una estrella abre la hoja del bloque', () => {
    const { container } = abrir('#/metas/constelacion');
    fireEvent.click(container.querySelectorAll('.cs-estrella')[3]);
    const hoja = screen.getByRole('dialog', { name: 'VitalIA' });
    expect(within(hoja).getByRole('link', { name: 'Abrir' }).getAttribute('href')).toBe('#/metas/periodos/P2');
  });

  it('abajo van los números y las cinco fases, para entrar', () => {
    abrir('#/metas/constelacion');
    const fases = within(screen.getByRole('region', { name: 'Fases' })).getAllByRole('link');
    expect(fases).toHaveLength(5);
    expect(fases[0].getAttribute('href')).toBe('#/metas/periodos/F1');
    expect(screen.getByText('Bloques hechos')).toBeTruthy();
    expect(screen.getByText('Llegada · 12 dic')).toBeTruthy(); // el fin estimado del plan: 12 dic 2027
  });

  it('lo hecho se pinta como hecho y se cuenta', () => {
    act(() => marcarHito('v12:E1', '2027-01-27'));
    const { container } = abrir('#/metas/constelacion', '2027-01-29');
    expect(container.querySelectorAll('.cs-estrella.hecho')).toHaveLength(1);
    expect(screen.getByRole('group', { name: /1 hechos\. Ahora: VitalIA\./ })).toBeTruthy();
  });
});
