import { describe, expect, it } from 'vitest';
import { PAPERS_ID, PAPERS_V12, actividadPapers, temaDelPost } from './papers';
import { ajustarDia, planRoutine } from './routines';
import { capituloAbierto, focusUnit } from './study';
import type { StudyState } from './study-types';

describe('v12.1 · papers', () => {
  it('una actividad con un paper por unidad, en el orden de los bloques; los sueltos al final', () => {
    // v13: solo los bloques del año 1 (PetrIA, Math W2 y AdversarIA); los papers de P6, P9 y P10 quedaron en el año 2.
    expect(PAPERS_V12.map((p) => p.bloque)).toEqual(['P1', 'P1', 'W2', 'W2', 'P8', 'P8', null, null]);
    const a = actividadPapers();
    expect(a.units).toHaveLength(8);
    expect(a.units![0]).toMatchObject({ n: 1, title: 'word2vec (2013) (opcional)', test: { count: 5, min: 15 } });
  });

  it('el siguiente paper se abre con la tesis del anterior, como un capítulo', () => {
    const a = actividadPapers();
    const st = { units: { [PAPERS_ID]: { 1: { learnedOn: '2026-11-25', tests: [] } } }, reviews: [], activities: [a] } as unknown as StudyState;
    expect(capituloAbierto(a, st)?.n).toBe(1);
    expect(focusUnit(a, st, '2026-11-26')).toBeUndefined();
  });

  it('la tesis de paper de la última semana es el tema del post del martes o el jueves', () => {
    // v13: Attention Is All You Need es el paper 5 (el primero de AdversarIA, 9–22 nov 2027); la tesis del miércoles 10 es el tema del post del jueves 11.
    const st = { tesis: [{ itemId: 'x', activityId: PAPERS_ID, unit: 5, text: '…', mode: 'app' as const, savedOn: '2027-11-10', practice: [] }] };
    expect(temaDelPost(st, '2027-11-11')).toBe('Attention Is All You Need (2017)');
    expect(temaDelPost(st, '2027-11-18')).toBeNull();
    const dia = ajustarDia(planRoutine('semana-proyecto', 'completo'), { postDelDia: true, postTema: temaDelPost(st, '2027-11-11') });
    expect(dia.find((p) => p.block.id === 'post')!.block.tasks![0]).toBe('Post de LinkedIn (EN + ES) sobre la tesis de Attention Is All You Need (2017)');
  });
});
