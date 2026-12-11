/**
 * Plan v14 · las pantallas por su ruta de verdad (el router del Plan las tiene que mostrar, no solo el componente suelto): Videos, Revisión
 * trimestral, Año 2, las filas de "El año" (Modo empleo, Interview invite, ventana por día), el aviso del arranque real (12 dic 2026) y las
 * cuatro rutinas por defecto: el Buen día las lista y "¿A qué hora arrancás mañana?" (5 / 6 / 7 / 8 am) guarda la elegida.
 */
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { presetDe } from '../../data/routines';
import { leerRuta } from '../../lib/routes';
import { migrarV14 } from '../../state/migrar-v12';
import { getState, register, resetState, setState, startDay } from '../../state/store';
import { elegirPreset } from '../../state/v13';
import { ProximaRutina } from '../hoy/ProximaRutina';
import { limpiarCapas } from '../kit/capas';
import GlobalV2 from '../marco/Global';
import DespertarV2 from '../pantallas/DespertarV2';
import { cubreMetas } from '../registro';
import PlanV2 from './PlanV2';

const HOY = '2026-12-14';
const plan = () => getState().plan;
const Pantalla = ({ hash }: { hash: string }) => (
  <><PlanV2 ruta={leerRuta(hash)} day={getState().days[HOY]} today={HOY} /><GlobalV2 activa="metas" pendientes={0} conBarra={false} conMini={false} /></>
);
const abrir = (hash: string) => render(<Pantalla hash={hash} />);
const dialogo = () => screen.getByRole('dialog');

beforeEach(() => { localStorage.clear(); resetState(); register('Toti', 'Abi', '2026-11-16'); startDay('completo', '04:00', HOY); location.hash = ''; });
afterEach(() => { act(() => limpiarCapas()); });

describe('Plan v14 · rutas nuevas', () => {
  it('el Plan cubre #/metas/videos, trimestral y anio-2 y las pinta con su título (no el centro del Plan)', async () => {
    for (const p of ['videos', 'trimestral', 'anio-2']) expect(cubreMetas(p)).toBe(true);
    for (const [hash, titulo] of [['#/metas/videos', 'Videos'], ['#/metas/trimestral', 'Revisión trimestral'], ['#/metas/anio-2', 'Año 2']] as const) {
      const { unmount } = abrir(hash);
      expect(await screen.findByRole('heading', { level: 1, name: titulo })).toBeTruthy();
      unmount();
    }
  });

  it('#/metas/revision sigue siendo la revisión semanal', () => {
    expect(cubreMetas('revision')).toBe(false);
  });
});

describe('Plan v14 · Videos', () => {
  it('una idea se agrega, avanza de estado y al subirla queda con la fecha de hoy', async () => {
    abrir('#/metas/videos');
    fireEvent.change(await screen.findByRole('textbox', { name: 'Título' }), { target: { value: 'Cómo armé JulIA' } });
    fireEvent.click(screen.getByRole('button', { name: 'Agregar idea' }));
    expect(plan().videos).toHaveLength(1);
    expect(plan().videos![0]).toMatchObject({ titulo: 'Cómo armé JulIA', estado: 'idea', creado: HOY });
    for (let i = 0; i < 3; i++) fireEvent.click(screen.getAllByRole('button', { name: /^(Grabado|Editado|Subido)$/ })[0]);
    expect(plan().videos![0]).toMatchObject({ estado: 'subido', fecha: HOY });
  });
});

describe('Plan v14 · El año', () => {
  it('Interview invite crea la lista de 48 h, carga la entrevista y se tilda paso por paso', async () => {
    abrir('#/metas');
    fireEvent.click(await screen.findByText('Interview invite'));
    fireEvent.change(within(dialogo()).getByRole('textbox', { name: 'Empresa' }), { target: { value: 'Acme AI' } });
    fireEvent.change(within(dialogo()).getByRole('textbox', { name: 'Rol' }), { target: { value: 'AI Engineer' } });
    fireEvent.click(within(dialogo()).getByRole('button', { name: 'Crear la lista de 48 h' }));
    expect(plan().invitaciones).toHaveLength(1);
    expect(plan().invitaciones![0]).toMatchObject({ empresa: 'Acme AI', rol: 'AI Engineer', creada: HOY });
    const checks = within(await screen.findByRole('dialog')).getAllByRole('checkbox');
    expect(checks).toHaveLength(4);
    fireEvent.click(checks[0]);
    expect(Object.values(plan().invitaciones![0].hechos).filter(Boolean)).toHaveLength(1);
  });

  it('Modo empleo: muestra qué cae primero, no cambia nada hasta confirmar y se deshace', async () => {
    abrir('#/metas');
    fireEvent.click(await screen.findByText('Modo empleo'));
    expect(within(dialogo()).getByText(/29 h por semana/)).toBeTruthy();
    expect(plan().empleo).toBeUndefined();
    fireEvent.click(within(dialogo()).getByRole('button', { name: 'Confirmar el modo empleo' }));
    expect(plan().empleo).toMatchObject({ confirmado: HOY });
    expect(plan().empleo!.antes).toBeNull();
    expect(Object.keys(plan().corrimientos ?? {}).length).toBeGreaterThan(0);
    fireEvent.click(await screen.findByText('Modo empleo'));
    fireEvent.click(within(dialogo()).getByRole('button', { name: 'Volver al plan base' }));
    expect(plan().empleo).toBeUndefined();
    expect(plan().corrimientos).toEqual({});
  });

  it('la revisión única de las horas de PetrIA ya no está (se retiró en la v14: PetrIA parte de las 138,5 h que faltan)', async () => {
    abrir('#/metas');
    await screen.findByText('Modo empleo');
    expect(screen.queryByText(/Horas de PetrIA/)).toBeNull();
    expect(plan().petria).toBeUndefined();
  });

  it('la ventana por día se elige entre 4,5 y 5 h y queda guardada', async () => {
    abrir('#/metas');
    fireEvent.click(await screen.findByText('Ventana por día'));
    fireEvent.click(within(dialogo()).getByRole('radio', { name: '5 h' }));
    expect(plan().ventanaNeta).toMatchObject({ elegida: 5, preguntado: HOY });
  });

  it('un examen reservado fuera de su ventana se avisa y no se mueve', async () => {
    abrir('#/metas');
    expect(screen.queryByText(/Fuera de su ventana/)).toBeNull();
    act(() => setState((s) => ({ ...s, plan: { ...s.plan, reservas: { 'claude-architect': { examen: '2027-01-02', reservado: '2026-12-13' } } } })));
    expect(await screen.findByText(/Fuera de su ventana/)).toBeTruthy();
    expect(plan().reservas?.['claude-architect']?.examen).toBe('2027-01-02'); // la Cert V1 es del 6 al 15 ene
  });
});

describe('Plan v14 · el aviso del arranque real', () => {
  it('avisa una vez que lo de antes del 12 dic salió del avance y "Deshacer" lo devuelve', async () => {
    act(() => setState((s) => ({ ...s, plan: migrarV14({ ...s.plan, versionPlan: 'v13', hitos: { 'v12:cert:claude-architect': { hecho: '2026-12-01' }, 'v12:P1:v1.0': { hecho: '2026-11-25' } } }, HOY) })));
    expect(plan().hitos['v12:cert:claude-architect']).toBeUndefined(); // salió del avance
    expect(plan().respaldoV14?.hitos).toEqual({ 'v12:cert:claude-architect': { hecho: '2026-12-01' } });
    abrir('#/metas');
    expect(await screen.findByText('Plan v14: arranca el 12 dic')).toBeTruthy();
    expect(screen.getByText(/1 tilde quedaron fuera del avance\. PetrIA: 138,5 h\./)).toBeTruthy();
    expect(plan().respaldoV14?.aviso).toMatch(/^\d{4}-\d{2}-\d{2}$/); // el aviso se muestra una sola vez
    fireEvent.click(screen.getByRole('button', { name: 'Deshacer' }));
    expect(plan().hitos['v12:cert:claude-architect']).toEqual({ hecho: '2026-12-01' });
    expect(plan().hitos['v12:P1:v1.0']).toEqual({ hecho: '2026-11-25' }); // PetrIA nunca se movió
    expect(plan().respaldoV14).toBeUndefined();
    expect(await screen.findByText('Lo de antes volvió')).toBeTruthy();
  });
});

describe('Plan v14 · Buen día con las cuatro rutinas por defecto', () => {
  const opcion = (n: string) => within(screen.getByRole('radiogroup', { name: 'Rutina del día' })).getByRole('radio', { name: new RegExp(`Rutina ${n} am`) });

  it('lista las cuatro (5, 6, 7 y 8 am) con su hora de levantarse y de dormir, la de las 5 am marcada y la de las 8 am "para días de recuperación"', () => {
    render(<DespertarV2 date={HOY} />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Buen día, Toti');
    const opciones = within(screen.getByRole('radiogroup', { name: 'Rutina del día' })).getAllByRole('radio');
    expect(opciones).toHaveLength(4);
    expect(opciones.map((o) => o.querySelector('b')!.textContent)).toEqual(['Rutina 5 am', 'Rutina 6 am', 'Rutina 7 am', 'Rutina 8 am']);
    expect(opciones.map((o) => o.querySelector('.bd-hora')!.textContent)).toEqual(['05:00', '06:00', '07:00', '08:00']);
    expect(opciones.map((o) => o.querySelector('small')!.textContent)).toEqual([
      'Dormís a las 21:30', 'Dormís a las 22:30', 'Dormís a las 23:30', 'Para días de recuperación · dormís a las 00:30',
    ]);
    expect(opciones.map((o) => o.getAttribute('aria-checked'))).toEqual(['true', 'false', 'false', 'false']);
    expect(screen.getByRole('button', { name: /^Empezar · 05:00/ })).toBeInTheDocument();
    expect(screen.queryByRole('radio', { name: /Otra hora/ })).toBeNull(); // ya no hay completo / corto / tarde / otra hora
  });

  it('elegir una y empezar arma el día con la hora de esa rutina (7 am: despierta 07:00, duerme 23:30) y la deja como la última usada', () => {
    render(<DespertarV2 date={HOY} />);
    fireEvent.click(opcion('7'));
    expect(opcion('7')).toHaveAttribute('aria-checked', 'true');
    expect(opcion('5')).toHaveAttribute('aria-checked', 'false');
    fireEvent.click(screen.getByRole('button', { name: /Así queda tu día/ }));
    const hoja = within(screen.getByRole('dialog', { name: 'Rutina 7 am · tu día' }));
    expect(hoja.getAllByRole('listitem')[0]).toHaveTextContent('07:00');
    expect(hoja.getByText(/Dormís a las 23:30/)).toBeInTheDocument();
    act(() => limpiarCapas());
    fireEvent.click(screen.getByRole('button', { name: /^Empezar · 07:00/ }));
    const d = getState().days[HOY];
    expect(d).toMatchObject({ wake: '07:00', routine: 'completo', preset: '7', dayType: 'r7-proyecto' });
    expect(d.blocks[0]).toMatchObject({ key: 'prog', start: '07:00' });
    expect(d.blocks[d.blocks.length - 1]).toMatchObject({ key: 'sueno', start: '23:30' });
    expect(plan().rutinaPreset).toEqual({ ultimo: '7', porFecha: { [HOY]: '7' } });
  });

  it('el día 1 (sábado 12 dic) con la de las 8 am: la rutina de fin de semana que cruza la medianoche; al día siguiente, sin responder, rige esa', () => {
    const DIA1 = '2026-12-12';
    const { unmount } = render(<DespertarV2 date={DIA1} />);
    fireEvent.click(opcion('8'));
    fireEvent.click(screen.getByRole('button', { name: /^Empezar · 08:00/ }));
    const d = getState().days[DIA1];
    expect(d).toMatchObject({ wake: '08:00', routine: 'completo', preset: '8', dayType: 'r8-proyecto-finde' });
    expect(d.blocks[0]).toMatchObject({ key: 'prog', start: '08:00' });
    expect(d.blocks.find((b) => b.key === 'anki')).toMatchObject({ start: '23:50', min: 15 }); // el Anki cruza las 24:00
    expect(d.blocks[d.blocks.length - 1]).toMatchObject({ key: 'sueno', start: '00:30' });
    unmount();
    expect(presetDe(plan(), '2026-12-13')).toBe('8');
    render(<DespertarV2 date="2026-12-13" />);
    expect(opcion('8')).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('button', { name: /^Empezar · 08:00/ })).toBeInTheDocument();
  });

  it('lo que elegiste anoche llega marcado: el Buen día abre con esa rutina', () => {
    act(() => elegirPreset(HOY, '6'));
    render(<DespertarV2 date={HOY} />);
    expect(opcion('6')).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('button', { name: /^Empezar · 06:00/ })).toBeInTheDocument();
  });
});

describe('Plan v14 · "¿A qué hora arrancás mañana?" en el cierre', () => {
  const grupo = () => screen.getByRole('radiogroup', { name: '¿A qué hora arrancás mañana?' });

  it('muestra 5, 6, 7 y 8 am (la última usada marcada, la de las 5 am de fábrica) y guarda la que elegís con elegirPreset', () => {
    render(<ProximaRutina hoy={HOY} visible />);
    const opciones = within(grupo()).getAllByRole('radio');
    expect(opciones.map((o) => o.textContent)).toEqual(['5 am', '6 am', '7 am', '8 am']);
    expect(opciones.map((o) => o.getAttribute('aria-checked'))).toEqual(['true', 'false', 'false', 'false']);
    expect(screen.getByText(/Rutina 5 am: dormís a las 21:30, semana de proyecto, 5,5 h netas\./)).toBeInTheDocument();
    expect(plan().rutinaPreset).toBeUndefined();
    fireEvent.click(within(grupo()).getByRole('radio', { name: '8 am' }));
    expect(plan().rutinaPreset).toEqual({ ultimo: '8', porFecha: { '2026-12-15': '8' } }); // la de mañana, martes 15
    expect(within(grupo()).getByRole('radio', { name: '8 am' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByText(/Rutina 8 am: dormís a las 00:30, semana de proyecto, 5,5 h netas\. Para días de recuperación\./)).toBeInTheDocument();
    expect(plan().corrimientos).toBeUndefined(); // cambiar de rutina no cambia ninguna fecha del plan
  });

  it('sin respuesta rige la última que usaste: mañana ya viene marcada con la de ayer', () => {
    act(() => elegirPreset('2026-12-14', '7'));
    render(<ProximaRutina hoy="2026-12-15" visible />);
    expect(within(grupo()).getByRole('radio', { name: '7 am' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByText(/Rutina 7 am: dormís a las 23:30/)).toBeInTheDocument();
  });

  it('lo que elegís de noche rige el día siguiente con su semana: mañana es de ventana (Cert V1) y con las 6 am arma la rutina de ventana', () => {
    render(<ProximaRutina hoy="2027-01-05" visible />);
    expect(screen.getByText(/semana de ventana, 4,5 h netas/)).toBeInTheDocument();
    fireEvent.click(within(grupo()).getByRole('radio', { name: '6 am' }));
    expect(plan().rutinaPreset?.porFecha?.['2027-01-06']).toBe('6');
    act(() => startDay('completo', '06:00', '2027-01-06'));
    expect(getState().days['2027-01-06']).toMatchObject({ wake: '06:00', preset: '6', dayType: 'r6-ventana' });
  });

  it('se esconde hasta que llega el cierre', () => {
    const { container } = render(<ProximaRutina hoy={HOY} visible={false} />);
    expect(container).toBeEmptyDOMElement();
  });
});
