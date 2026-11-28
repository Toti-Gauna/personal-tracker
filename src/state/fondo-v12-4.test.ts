import { beforeEach, describe, expect, it } from 'vitest';
import { CANALES_LEAD, META_LEADS, periodosComerciales, recordatoriosFondo, sugerenciaPausas } from '../data/fondo';
import { fondoEn, nombreSlot } from '../data/pistas-dia';
import { agregarLead, estadoLead, setItem } from './fondo';
import { getState, register, resetState } from './store';

beforeEach(() => { resetState(); register('Toti', 'Abi', '2026-11-16'); });

describe('v13 · slots comerciales: leads con canal, marca elegida y nombre con el rubro', () => {
  it('un lead lleva nombre, fecha, canal y estado; la venta apunta a 11 (la marca y 10 negocios parecidos)', () => {
    expect(META_LEADS).toBe(11);
    expect(CANALES_LEAD).toEqual(['email', 'WhatsApp', 'LinkedIn', 'Instagram', 'llamada', 'en persona']);
    // La venta del slot #1 arranca el 30 dic (los días 1 a 7, 23–29 dic, son de build).
    agregarLead('com-1', { nombre: 'Aquasol', contactado: '2026-12-30', canal: 'email', estado: 'contactado' });
    agregarLead('com-1', { nombre: 'Aqua Park Norte', contactado: '2026-12-31', canal: 'WhatsApp', estado: 'contactado' });
    estadoLead('com-1', getState().plan.fondo!['com-1'].leads![1].id, 'reunión');
    expect(getState().plan.fondo!['com-1'].leads!.map((l) => [l.nombre, l.contactado, l.canal, l.estado])).toEqual([
      ['Aquasol', '2026-12-30', 'email', 'contactado'], ['Aqua Park Norte', '2026-12-31', 'WhatsApp', 'reunión'],
    ]);
  });

  it('la pregunta de la marca (regional o grande) se guarda por slot y apaga el recordatorio de ese slot', () => {
    const antes = recordatoriosFondo(getState().plan, '2027-02-11').map((r) => r.id); // 14 días antes del slot #3 (25 feb)
    expect(antes).toContain('marca-com-3');
    setItem('com-3', { perfilMarca: 'regional' });
    expect(getState().plan.fondo!['com-3'].perfilMarca).toBe('regional');
    expect(recordatoriosFondo(getState().plan, '2027-02-11').map((r) => r.id)).not.toContain('marca-com-3');
    // Cada slot tiene su pregunta, también los que ya traen marca (#1 Aquasol: el 9 dic, 14 días antes del 23 dic).
    expect(recordatoriosFondo(getState().plan, '2026-12-09').map((r) => r.id)).toContain('marca-com-1');
  });

  it('los 8 slots del año 1 ya traen marca y se nombran con ella; uno sin marca se nombraría por su rubro hasta que elegís la marca', () => {
    expect(periodosComerciales(getState().plan).map((x) => x.nombre)).toEqual([
      '#1 · Aquasol and water parks', '#2 · Cinemacenter', '#3 · miboletería', "#4 · McDonald's", '#5 · Supermarkets', '#6 · SportClub and gyms', '#7 · Car dealerships', '#8 · Balnearios',
    ]);
    // Ya no queda ningún slot "a definir" (los #9 en adelante pasaron al año 2), pero el nombre sigue la regla: marca, la elegida o el rubro.
    expect(nombreSlot({ n: 9, marca: null, sector: 'Teatros' })).toBe('#9 Teatros');
    expect(nombreSlot({ n: 9, marca: null, sector: 'Teatros' }, 'Mercado Pago')).toBe('#9 Mercado Pago');
    expect(nombreSlot({ n: 1, marca: 'Aquasol and water parks', sector: 'Aquasol and water parks' }, 'Otra')).toBe('#1 Aquasol and water parks');
    // Elegir la marca de un slot no cambia el nombre de los demás.
    setItem('com-3', { marca: 'Mercado Pago' });
    expect(periodosComerciales(getState().plan).find((x) => x.id === 'com-1')!.nombre).toBe('#1 · Aquasol and water parks');
  });

  it('con el uso de Claude sobre el umbral se sugiere pausar primero lo comercial y después lo secundario (nunca solo)', () => {
    const f = fondoEn('2026-12-29'); // Hangar v2.0 y el slot #1
    expect(sugerenciaPausas(86, 85, f).map((x) => x.pista)).toEqual(['comercial', 'secundaria']);
    expect(sugerenciaPausas(86, 85, { ...f, comercial: null }).map((x) => x.pista)).toEqual(['secundaria']);
  });
});
