import { describe, expect, it } from 'vitest';
import TRADUCAO from '../src/data/traducao.json';
import { bateuRecorde, evolucaoDe, recordesDe, rmEstimada, seriesDoItem, sugestaoDeCarga, textoSerie } from '../src/lib/progresso.js';
import { BY_ID } from '../src/state/estado.js';

const h = (data, sets) => ({ data, itens: [{ id: 'x', series: sets.length, sets }] });
const vezes = (n, kg, reps) => ({ series: Array.from({ length: n }, () => ({ kg, reps })) });

describe('evolução e recordes', () => {
  const hist = [h('2026-03-01', [{ kg: 50, reps: 5 }]), h('2026-02-01', [{ kg: 40, reps: 12 }, { kg: 45, reps: 8 }])];
  it('ordena por data e acha as melhores marcas', () => {
    const p = evolucaoDe(hist, 'x');
    expect(p.map((x) => x.kg)).toEqual([45, 50]);
    expect(p[0].volume).toBe(840);
    expect(recordesDe(p)).toMatchObject({ kg: { valor: 50, data: '2026-03-01' }, volume: { valor: 840 }, reps: { valor: 12 } });
  });
  it('recorde exige superar uma marca anterior', () => {
    expect(bateuRecorde([], 'x', [{ kg: 60, reps: 5 }])).toBe(false);
    expect(bateuRecorde(hist, 'x', [{ kg: 50, reps: 9 }])).toBe(false);
    expect(bateuRecorde(hist, 'x', [{ kg: 52.5, reps: 3 }])).toBe(true);
  });
  it('estima 1RM só até 12 repetições', () => {
    expect(rmEstimada({ kg: 60, reps: 10 })).toBe(80);
    expect(rmEstimada({ kg: 60, reps: 1 })).toBe(60);
    expect(rmEstimada({ kg: 60, reps: 15 })).toBeNull();
  });
  it('lê treinos do formato antigo', () => {
    expect(seriesDoItem({ series: 2, kg: 40, reps: 10 })).toEqual([{ kg: 40, reps: 10 }, { kg: 40, reps: 10 }]);
    expect(seriesDoItem({ series: 2, kg: null, reps: null })).toEqual([]);
    expect(textoSerie({ kg: 42.5, reps: 10 })).toBe('42,5\u00a0kg\u00a0×\u00a010');
  });
});

describe('sugestão de carga', () => {
  const sup = BY_ID['supino-reto-barra']; // 4 × 8–12
  it('sobe quando completa o topo em todas as séries', () => {
    expect(sugestaoDeCarga(sup, 'intermediario', vezes(4, 40, 12))).toEqual({ tipo: 'subir', kg: 42.5, reps: 8 });
    expect(sugestaoDeCarga(BY_ID['agachamento-livre'], 'intermediario', vezes(5, 80, 20))).toMatchObject({ tipo: 'subir', kg: 85 });
    expect(sugestaoDeCarga(BY_ID['supino-inclinado-halteres'], 'intermediario', vezes(5, 20, 20))).toMatchObject({ tipo: 'subir', kg: 22 });
  });
  it('mantém quando falta série ou repetição', () => {
    expect(sugestaoDeCarga(sup, 'intermediario', vezes(3, 40, 12))).toMatchObject({ tipo: 'manter', kg: 40 });
    expect(sugestaoDeCarga(sup, 'intermediario', vezes(4, 40, 11))).toMatchObject({ tipo: 'manter' });
  });
  it('não sugere sem dados ou em exercício por tempo', () => {
    expect(sugestaoDeCarga(sup, 'intermediario', undefined)).toBeNull();
    expect(sugestaoDeCarga(sup, 'intermediario', vezes(4, 40, null))).toBeNull();
    expect(sugestaoDeCarga(BY_ID.prancha, 'intermediario', vezes(4, 5, 60))).toBeNull();
  });
});

it('toda tradução tem nome único e um movimento com 3 passos', () => {
  const itens = Object.values(TRADUCAO.exercicios);
  expect(itens).toHaveLength(541);
  expect(new Set([...itens.map(([n]) => n), ...Object.values(BY_ID).map((e) => e.nome)]).size).toBe(541 + Object.keys(BY_ID).length);
  for (const [, mov] of itens) expect(TRADUCAO.movimentos[mov]).toHaveLength(3);
});
