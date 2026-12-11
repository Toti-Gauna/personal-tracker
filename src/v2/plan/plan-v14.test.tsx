/**
 * Plan v13 · las pantallas nuevas por su ruta de verdad (el router del Plan las tiene que mostrar, no solo el componente suelto):
 * Videos, Revisión trimestral, Año 2, y las filas de "El año" (Modo empleo, Interview invite, horas de PetrIA, ventana por día).
 */
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { leerRuta } from '../../lib/routes';
import { getState, register, resetState, setState, startDay } from '../../state/store';
import { limpiarCapas } from '../kit/capas';
import GlobalV2 from '../marco/Global';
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

describe('Plan v13 · rutas nuevas', () => {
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

describe('Plan v13 · Videos', () => {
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

describe('Plan v13 · El año', () => {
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

  it('las horas de PetrIA: la revisión única ofrece sumar la diferencia, con los números, y queda hecha', async () => {
    abrir('#/metas');
    fireEvent.click(await screen.findByText('Horas de PetrIA del 21 al 28 nov'));
    expect(within(dialogo()).getByText(/Faltan 55 h para llegar a 55/)).toBeTruthy();
    fireEvent.click(within(dialogo()).getByRole('button', { name: 'Sumar 55 h' }));
    expect(plan().petria).toMatchObject({ chequeado: HOY, sumadas: 55 });
    expect(Object.keys(plan().horasManuales ?? {})).toHaveLength(8);
    expect(screen.queryByText('Horas de PetrIA del 21 al 28 nov')).toBeNull();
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
    act(() => setState((s) => ({ ...s, plan: { ...s.plan, reservas: { 'claude-architect': { examen: '2026-12-17', reservado: '2026-11-20' } } } })));
    expect(await screen.findByText(/Fuera de su ventana/)).toBeTruthy();
    expect(plan().reservas?.['claude-architect']?.examen).toBe('2026-12-17');
  });
});
