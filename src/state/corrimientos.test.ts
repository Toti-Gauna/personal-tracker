import { beforeEach, describe, expect, it } from 'vitest';
import { medir, sugerirCorrimiento, finProyectado } from '../data/periodos';
import { TRAMOS, tramoActivo } from '../data/plan';
import { calendarioCompleto } from '../data/plan-vistas';
import { confirmarCorrimiento, deshacerCorrimiento } from './plan';
import { getState, register, resetState } from './store';

describe('v13 · correr bloques atrasados solo con confirmación', () => {
  beforeEach(() => { resetState(); register('Toti', 'Abi', '2026-11-16'); });

  it('la sugerencia no cambia nada; al confirmarla se mueve el calendario (y Hoy); deshacer vuelve al plan', () => {
    const cal = calendarioCompleto().filter((b) => !b.pausa && b.etapa === 1 && !b.archivado && b.id !== 'P0');
    const p1 = cal.find((b) => b.id === 'P1')!;
    // v13: PetrIA (21 nov–22 dic, 32 días) al 80 % el 22 dic (su fin): faltan 6 días al ritmo del plan (el 20 % de 32 días).
    const fin = finProyectado({ ...medir({ id: 'P1', nombre: 'PetrIA', nivel: 'bloque', inicio: p1.inicio, fin: p1.fin, progreso: 0.8 }, '2026-12-22') }, '2026-12-22');
    expect(fin).toBe('2026-12-28');
    const s = sugerirCorrimiento(cal.map((b) => ({ id: b.id, inicio: b.inicio, fin: b.fin })), 'P1', fin);
    // La Cert V1 (23 dic–3 ene) y el English E#1 (4–15 ene) se corren los mismos 6 días.
    expect(s.slice(0, 3).map((x) => [x.id, x.nuevoInicio, x.nuevoFin])).toEqual([['P1', '2026-11-21', '2026-12-28'], ['CW1', '2026-12-29', '2027-01-09'], ['E1', '2027-01-10', '2027-01-21']]);
    expect(tramoActivo('2026-12-24').id).toBe('CW1');
    expect(getState().plan.corrimientos).toBeUndefined();

    confirmarCorrimiento(s.filter((x) => ['P1', 'CW1'].includes(x.id)), '2026-12-22');
    expect(getState().plan.corrimientos?.CW1).toEqual({ inicio: '2026-12-29', fin: '2027-01-09', confirmado: '2026-12-22' });
    expect(tramoActivo('2026-12-24').id).toBe('P1');
    expect(TRAMOS.find((t) => t.id === 'CW1')).toMatchObject({ inicio: '2026-12-29', fin: '2027-01-09' });

    deshacerCorrimiento(['P1', 'CW1']);
    expect(tramoActivo('2026-12-24').id).toBe('CW1');
  });
});
