import { describe, expect, it } from 'vitest';
import { CERTS_V12, certV12, estadoCert, fijasDeReservas, recordatoriosActivos } from './certs-v12';
import { claveHito } from './periodos-plan';
import { PLAN_EXT } from './plan-extendido';

const plan = (x: Record<string, unknown> = {}) => ({ hitos: {}, ...x }) as never;

describe('v14 · certificaciones', () => {
  it('las 9 de las 5 cert windows del año 1, cada una en su bloque (Cert V5 a V7 y el PNPT pasaron al año 2)', () => {
    expect(CERTS_V12).toHaveLength(9);
    const porBloque = CERTS_V12.reduce<Record<string, string[]>>((o, c) => ({ ...o, [c.bloque]: [...(o[c.bloque] ?? []), c.id] }), {});
    expect(porBloque).toEqual({
      CW1: ['claude-architect', 'gh-foundations'], CW2: ['ai-103'], CW3: ['aws-mla', 'gh-actions'], CW4: ['aws-saa', 'prometheus'], CW8: ['aws-genai-pro', 'claude-dev'],
    });
    // Cert V8 (18 sep–6 oct 2027): AWS GenAI Pro el 4 oct y Claude Developer el 6 oct.
    expect(certV12('aws-genai-pro')).toMatchObject({ bloque: 'CW8', examen: '2027-10-04', listo: 80 });
    expect(certV12('claude-dev')).toMatchObject({ bloque: 'CW8', examen: '2027-10-06', listo: 85 });
    // Lo que se fue al año 2: Security+ (Cert V6) y el PNPT no están en el calendario.
    for (const id of ['secplus', 'pnpt']) expect(certV12(id), id).toBeUndefined();
  });

  it('listo con el mejor de los últimos dos simulacros; la reserva manda sobre la fecha del plan', () => {
    const c = certV12('claude-architect')!;
    // v14: la ventana de la Cert V1 es del 6 al 15 ene 2027; el examen del plan es el 11 ene y el día antes toca "Weak spots + mock".
    const e0 = estadoCert(c, plan(), '2027-01-10');
    expect(e0).toMatchObject({ examen: '2027-01-11', reservado: false, diasAlExamen: 1, ultimo: null, meta: 85, listo: false, hoy: { texto: 'Weak spots + mock' } });
    const e1 = estadoCert(c, plan({ mocks: { 'claude-architect': [{ fecha: '2027-01-09', pct: 70 }, { fecha: '2027-01-10', pct: 88 }, { fecha: '2027-01-10', pct: 82 }] }, reservas: { 'claude-architect': { examen: '2027-01-12', reservado: '2026-12-12' } } }), '2027-01-10');
    expect(e1).toMatchObject({ examen: '2027-01-12', reservado: true, ultimo: 88, listo: true, diasAlExamen: 2 });
    // En el año 1 todas piden un porcentaje (el PNPT, con su criterio en texto, pasó al año 2): un criterio en texto no da "listo" sí o no.
    expect(CERTS_V12.every((x) => typeof x.listo === 'number')).toBe(true);
    expect(estadoCert({ ...certV12('claude-dev')!, listo: 'AD lab end-to-end without guide' }, plan(), '2027-09-01')).toMatchObject({ meta: 'AD lab end-to-end without guide', listo: null });
  });

  it('renovación: validez habitual desde que la aprobás, siempre "a verificar"', () => {
    const c = certV12('gh-foundations')!;
    expect(estadoCert(c, plan(), '2027-01-04').renovacion).toEqual({ vence: null, nota: 'usual validity (to verify)' });
    expect(estadoCert(c, plan({ hitos: { [claveHito.cert('gh-foundations')]: { hecho: '2027-01-15' } } }), '2027-01-16').renovacion).toEqual({ vence: '2030-01-15', nota: 'usual validity (to verify)' });
  });

  it('avisos de reserva: desde 7 días antes hasta reservar todo; las reservas son fechas fijas', () => {
    // El aviso de Cert V1 (6–15 ene) es del 12 dic (arranca el plan de un año): se ve desde el 5 dic.
    expect(recordatoriosActivos(plan(), '2026-12-04')).toEqual([]);
    expect(recordatoriosActivos(plan(), '2026-12-12').map((r) => [r.id, r.faltan])).toEqual([['reserva-claude-gh', ['claude-architect', 'gh-foundations']]]);
    const una = plan({ reservas: { 'claude-architect': { examen: '2027-01-11', reservado: '2026-12-12' } } });
    expect(recordatoriosActivos(una, '2026-12-12')[0].faltan).toEqual(['gh-foundations']);
    const dos = plan({ reservas: { 'claude-architect': { examen: '2027-01-11', reservado: '2026-12-12' }, 'gh-foundations': { examen: '2027-01-15', reservado: '2026-12-12' } } });
    expect(recordatoriosActivos(dos, '2026-12-12')).toEqual([]);
    // Cada examen se reserva el día que empieza el bloque anterior (se ve 7 días antes): AI-103 el 28 ene, Cert V3 el 9 mar, V4 el 25 may y V8 el 27 ago.
    const ids = (hoy: string) => recordatoriosActivos(plan(), hoy).map((r) => r.id);
    expect(ids('2027-01-20')).toEqual(['reserva-claude-gh']);
    expect(ids('2027-01-21')).toEqual(['reserva-claude-gh', 'reserva-ai103']);
    expect(ids('2027-03-02')).toEqual(['reserva-claude-gh', 'reserva-ai103', 'reserva-cw3']);
    expect(ids('2027-08-19')).toEqual(['reserva-claude-gh', 'reserva-ai103', 'reserva-cw3', 'reserva-cw4', 'reserva-cambridge']);
    expect(ids('2027-08-20')).toEqual(['reserva-claude-gh', 'reserva-ai103', 'reserva-cw3', 'reserva-cw4', 'reserva-cambridge', 'reserva-cw8']);
    for (const r of (PLAN_EXT.recordatorios ?? []).filter((x) => x.certs?.length && x.id !== 'reserva-claude-gh')) {
      const bloque = PLAN_EXT.bloques.findIndex((b) => b.certs?.some((c) => c.id === r.certs![0]));
      expect(r.fecha, r.id).toBe(PLAN_EXT.bloques[bloque - 1].fechas!.inicio);
    }
    // El Cambridge no trae exámenes del plan: se cierra a mano.
    expect(ids('2027-05-10')).toContain('reserva-cambridge');
    expect(recordatoriosActivos(plan({ hitos: { 'v12:recordatorio:reserva-cambridge': { hecho: '2027-05-10' } } }), '2027-05-10').map((r) => r.id)).not.toContain('reserva-cambridge');
    expect(fijasDeReservas(dos)).toEqual([{ inicio: '2027-01-11', fin: '2027-01-11' }, { inicio: '2027-01-15', fin: '2027-01-15' }]);
  });
});
