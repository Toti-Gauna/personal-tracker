import { beforeEach, describe, expect, it } from 'vitest';
import { medir, sugerirCorrimiento, finProyectado } from '../data/periodos';
import { TRAMOS, tramoActivo } from '../data/plan';
import { calendarioCompleto } from '../data/plan-vistas';
import { confirmarCorrimiento, deshacerCorrimiento } from './plan';
import { getState, register, resetState } from './store';

describe('v14 · correr bloques atrasados solo con confirmación', () => {
  beforeEach(() => { resetState(); register('Toti', 'Abi', '2026-11-16'); });

  it('la sugerencia no cambia nada; al confirmarla se mueve el calendario (y Hoy); deshacer vuelve al plan', () => {
    const cal = calendarioCompleto().filter((b) => !b.pausa && b.etapa === 1 && !b.archivado && b.id !== 'P0');
    const p1 = cal.find((b) => b.id === 'P1')!;
    // v14: PetrIA (12 dic–5 ene, 25 días) al 80 % el 5 ene (su fin): faltan 5 días al ritmo del plan (el 20 % de 25 días, contando el 5 ene).
    const fin = finProyectado({ ...medir({ id: 'P1', nombre: 'PetrIA', nivel: 'bloque', inicio: p1.inicio, fin: p1.fin, progreso: 0.8 }, '2027-01-05') }, '2027-01-05');
    expect(fin).toBe('2027-01-09');
    const s = sugerirCorrimiento(cal.map((b) => ({ id: b.id, inicio: b.inicio, fin: b.fin })), 'P1', fin);
    // La Cert V1 (6–15 ene) y el English E#1 (16–27 ene) se corren los mismos 4 días.
    expect(s.slice(0, 3).map((x) => [x.id, x.nuevoInicio, x.nuevoFin])).toEqual([['P1', '2026-12-12', '2027-01-09'], ['CW1', '2027-01-10', '2027-01-19'], ['E1', '2027-01-20', '2027-01-31']]);
    expect(tramoActivo('2027-01-08').id).toBe('CW1');
    expect(getState().plan.corrimientos).toBeUndefined();

    confirmarCorrimiento(s.filter((x) => ['P1', 'CW1'].includes(x.id)), '2027-01-05');
    expect(getState().plan.corrimientos?.CW1).toEqual({ inicio: '2027-01-10', fin: '2027-01-19', confirmado: '2027-01-05' });
    expect(tramoActivo('2027-01-08').id).toBe('P1');
    expect(TRAMOS.find((t) => t.id === 'CW1')).toMatchObject({ inicio: '2027-01-10', fin: '2027-01-19' });

    deshacerCorrimiento(['P1', 'CW1']);
    expect(tramoActivo('2027-01-08').id).toBe('CW1');
  });
});
