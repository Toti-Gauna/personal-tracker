import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { leerRuta } from '../../lib/routes';
import { getState, register, resetState, startDay } from '../../state/store';
import { limpiarCapas } from '../kit/capas';
import GlobalV2 from '../marco/Global';
import HoyV2 from './HoyV2';

function dia(fecha: string, hhmm = '09:30') {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(`${fecha}T${hhmm}:00`));
  startDay('completo', '05:00', fecha);
  const Pantalla = () => <><HoyV2 ruta={leerRuta('#/hoy')} day={getState().days[fecha]} today={fecha} /><GlobalV2 activa="hoy" pendientes={0} conBarra={false} conMini={false} /></>;
  const r = render(<Pantalla />);
  return { ...r, otra: () => r.rerender(<Pantalla />) };
}

beforeEach(() => { localStorage.clear(); resetState(); register('Toti', 'Abi', '2026-11-16'); location.hash = ''; });
afterEach(() => { act(() => limpiarCapas()); vi.useRealTimers(); });

describe('Hoy · lo que corre en el fondo (v14)', () => {
  it('la tira "En el fondo" dice la app secundaria con su versión, el slot comercial con su fase y la revisión de hoy', () => {
    dia('2027-01-11'); // lunes de la Cert window 1: Hangar v2.0 (9–15 ene) y el slot #1 (build 6–12 ene)
    const tira = within(screen.getByLabelText('En el fondo'));
    expect(tira.getByRole('link', { name: /Hangar v2\.0/ })).toHaveAttribute('href', '#/metas/fondo/hangar');
    expect(tira.getByRole('link', { name: /#1 Aquasol and water parks · build/ })).toHaveAttribute('href', '#/metas/fondo/com-1');
    expect(tira.getByRole('link', { name: /Revisión de hoy 0 de 2 h/ })).toBeInTheDocument();
  });

  it('en la venta del slot (día 8) la fase cambia a venta; en un día libre fijo se ve la pausa', () => {
    const { unmount } = dia('2027-01-13'); // día 8 del slot #1 (6 ene): empieza la venta
    expect(within(screen.getByLabelText('En el fondo')).getByRole('link', { name: /#1 .*· venta/ })).toBeInTheDocument();
    unmount();
    vi.useRealTimers();
    dia('2026-12-25'); // día libre fijo: la tira dice la pausa
    expect(within(screen.getByLabelText('En el fondo')).getByText('En pausa · Navidad')).toBeInTheDocument();
  });

  it('tildar la hora de la secundaria suma 60 min a la revisión de hoy', () => {
    const { otra } = dia('2027-01-11');
    const b = getState().days['2027-01-11'].blocks.find((x) => x.key === 'fondo-sec')!;
    fireEvent.click(screen.getByRole('button', { name: /^13:30, Secundaria/ }));
    const hoja = within(screen.getByRole('dialog'));
    for (const c of hoja.getAllByRole('checkbox')) { fireEvent.click(c); otra(); }
    expect(getState().days['2027-01-11'].blocks.find((x) => x.key === 'fondo-sec')!.tasks.every((t) => t.done)).toBe(true);
    expect(b.tasks.length).toBeGreaterThan(0);
    expect(getState().plan.revisionFondo).toEqual([expect.objectContaining({ item: 'hangar', min: 60 })]);
    otra();
    expect(within(screen.getByLabelText('En el fondo')).getByRole('link', { name: /Revisión de hoy 1 de 2 h/ })).toBeInTheDocument();
  });
});

describe('Hoy · la alerta de atraso de la principal (más de 7 días)', () => {
  it('al día no hay alerta', () => {
    dia('2026-12-14'); // tercer día del plan v14: PetrIA recién empieza, el atraso del plan todavía no pasa los 7
    expect(screen.queryByText(/días atrasado/)).toBeNull();
  });

  it('con PetrIA sin avanzar el 28 dic pasa de 7 días: lo dice con el nuevo fin estimado y qué pausar', () => {
    dia('2026-12-28'); // 12 días de atraso (el 22 dic todavía no pasa de 7; el 25 ya van 9)
    const plan = within(screen.getByRole('region', { name: 'Plan' }));
    const fila = plan.getByRole('link', { name: /Vas \d+ días atrasado/ });
    expect(fila).toHaveTextContent(/termina el .* en vez del 12 dic 2027/);
    // v14: las dos pistas comparten el bloque de 2 h, así que la hora solo vuelve a la principal si se pausan las dos.
    expect(fila).toHaveTextContent(/Pausá lo de fondo \(secundaria y comercial\): devuelve 2 h por día, unos \d+ días hasta el final/);
    // También va en la campana de avisos.
    fireEvent.click(screen.getByRole('button', { name: /^Avisos: \d+$/ }));
    expect(within(screen.getByRole('dialog', { name: 'Avisos' })).getByText(/Vas \d+ días atrasado/)).toBeInTheDocument();
  });
});
