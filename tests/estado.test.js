import { describe, expect, it } from 'vitest';
import { BY_ID, estadoInicial, exportData, lerBackup, migrarV1, montarSessao, planoAtual, proximoTreino, reducer, sanitizar, slotsDoTreino, workoutStats } from '../src/state/estado.js';

const SUP = 'supino-reto-barra';
const roda = (s, ...acoes) => acoes.reduce(reducer, s);
const marca = (exId, idx, treino = 'A') => ({ type: 'toggleSerie', treino, exId, idx, total: 4 });
const serie = (exId, idx, value) => ({ type: 'serie', exId, idx, value });
const fim = (s, treino = 'A', data = '2026-12-01T10:00:00.000Z') => reducer(s, { type: 'finalizar', sessao: montarSessao(s, treino, data) });

describe('registro por série', () => {
  it('guarda cada série marcada com a sua carga', () => {
    let s = roda(estadoInicial(), serie(SUP, 0, { kg: 40, reps: 12 }), marca(SUP, 0), serie(SUP, 1, { kg: 45, reps: 10 }), marca(SUP, 1));
    s = fim(s);
    expect(s.historico[0].itens).toHaveLength(1);
    expect(s.historico[0].itens[0]).toMatchObject({ id: SUP, series: 2, kg: 45, sets: [{ kg: 40, reps: 12 }, { kg: 45, reps: 10 }] });
    expect(s.cargas[SUP]).toEqual({ ultima: { series: [{ kg: 40, reps: 12 }, { kg: 45, reps: 10 }], data: '2026-12-01T10:00:00.000Z' } });
  });

  it('carga digitada sem marcar série não vira "Última vez"', () => {
    let s = roda(estadoInicial(), serie(SUP, 0, { kg: 40, reps: 12 }), marca(SUP, 0), serie('supino-inclinado-halteres', 0, { kg: 20 }));
    s = fim(s);
    expect(s.cargas['supino-inclinado-halteres']).toEqual({});
    expect(s.historico[0].itens.map((i) => i.id)).toEqual([SUP]);
  });

  it('não perde a última carga de um exercício pulado', () => {
    let s = fim(roda(estadoInicial(), serie(SUP, 0, { kg: 40, reps: 12 }), marca(SUP, 0)));
    s = fim(roda(s, serie(SUP, 0, { kg: 99 }), serie('crossover', 0, { kg: 15, reps: 12 }), marca('crossover', 0)), 'A', '2026-12-05T10:00:00.000Z');
    expect(s.cargas[SUP].ultima).toEqual({ series: [{ kg: 40, reps: 12 }], data: '2026-12-01T10:00:00.000Z' });
  });

  it('ao marcar em branco usa a série da última vez, depois a anterior', () => {
    let s = fim(roda(estadoInicial(), serie(SUP, 0, { kg: 40, reps: 12 }), marca(SUP, 0)));
    s = roda(s, marca(SUP, 0), serie(SUP, 0, { kg: 42.5 }), marca(SUP, 1));
    expect(s.cargas[SUP].atual.slice(0, 2)).toEqual([{ kg: 42.5, reps: 12 }, { kg: 42.5, reps: 12 }]);
  });

  it('não corta o histórico em 200 treinos', () => {
    let s = estadoInicial();
    for (let i = 0; i < 250; i += 1) s = fim(roda(s, marca(SUP, 0)), 'A', new Date(1.7e12 + i * 864e5).toISOString());
    expect(s.historico).toHaveLength(250);
    expect(sanitizar(s).historico).toHaveLength(250);
  });
});

describe('treinos próprios', () => {
  it('cria, renomeia, reordena e segue a sequência ABCD', () => {
    let s = roda(estadoInicial(), { type: 'treinoCriar', id: 'x', nome: 'Braços' }, { type: 'adicionar', treino: 'x', ex: BY_ID['rosca-direta'] }, { type: 'treinoRenomear', id: 'x', nome: ' Só braços ' });
    expect(planoAtual(s).map((t) => t.letra + t.nome).at(-1)).toBe('DSó braços');
    s = fim(roda(s, marca('terra-romeno', 0, 'C')), 'C');
    expect(proximoTreino(s).id).toBe('x');
    s = fim(roda(s, marca('rosca-direta', 0, 'x')), 'x');
    expect(proximoTreino(s).id).toBe('A');
    s = reducer(s, { type: 'treinoMover', id: 'x', dir: -1 });
    expect(planoAtual(s).map((t) => t.id)).toEqual(['A', 'B', 'x', 'C']);
  });

  it('excluir o próximo treino não quebra a sequência e o último não pode sair', () => {
    let s = { ...estadoInicial(), proximo: { masculino: 'B' } };
    s = reducer(s, { type: 'treinoExcluir', id: 'B' });
    expect(proximoTreino(s).id).toBe('A');
    s = roda(s, { type: 'treinoExcluir', id: 'A' }, { type: 'treinoExcluir', id: 'C' });
    expect(planoAtual(s)).toHaveLength(1);
  });

  it('reordena, troca e remove exercícios sem repetir', () => {
    let s = reducer(estadoInicial(), { type: 'moverExercicio', treino: 'A', slotId: SUP, dir: 1 });
    expect(slotsDoTreino(s, 'A')[1].ex.id).toBe(SUP);
    expect(reducer(s, { type: 'trocar', treino: 'A', slotId: SUP, ex: BY_ID.crossover })).toBe(s);
    s = reducer(s, { type: 'trocar', treino: 'A', slotId: SUP, ex: BY_ID['supino-maquina'] });
    expect(slotsDoTreino(s, 'A')[1]).toMatchObject({ slotId: SUP, ex: { id: 'supino-maquina' } });
    s = reducer(s, { type: 'adicionar', treino: 'A', ex: BY_ID[SUP] });
    expect(new Set(planoAtual(s)[0].itens.map((i) => i.slotId)).size).toBe(8);
    s = reducer(s, { type: 'remover', treino: 'A', slotId: SUP });
    expect(slotsDoTreino(s, 'A').map((x) => x.ex.id)).not.toContain('supino-maquina');
  });

  it('mexer em um perfil não altera o outro, e treino vazio não quebra a conta', () => {
    const s = roda(estadoInicial(), { type: 'treinoCriar', id: 'x', nome: 'X' });
    expect(s.planos.feminino).toHaveLength(3);
    expect(workoutStats(s, 'x')).toMatchObject({ total: 0, pct: 0 });
  });
});

const V1 = {
  perfil: 'feminino', nivel: 'avancado',
  trocas: { masculino: { A: { [SUP]: 'supino-maquina' } } },
  extras: { masculino: { B: ['prancha', 'fedb:Zottman_Curl'] } },
  exCache: { 'fedb:Zottman_Curl': { id: 'fedb:Zottman_Curl', nome: 'Zottman Curl', musculoPrincipal: 'biceps', musculosSecundarios: [], equipamento: 'halteres', tipo: 'isolador', prescricao: { series: 3, repsMin: 10, repsMax: 15, descansoSeg: 60 }, passos: ['Stand up.'], passosIdioma: 'en', alternativas: [], apiRefs: { freeExerciseDb: 'Zottman_Curl' } } },
  cargas: { [SUP]: { atual: { kg: 42 }, ultima: { kg: 40, reps: 10, data: '2026-11-20T10:00:00.000Z' } } },
  checks: { masculino: { A: { [SUP]: [true, false] } } },
  historico: [{ data: '2026-11-20T10:00:00.000Z', perfil: 'masculino', treino: 'A', itens: [{ id: SUP, nome: 'Supino', series: 3, kg: 40, reps: 10 }] }],
  config: { som: false }, proximo: { masculino: 'B' },
};

describe('migração da v1 e backup', () => {
  it('leva trocas, extras, cargas e histórico para o formato novo', () => {
    const s = sanitizar(migrarV1(V1));
    expect(s.planos.masculino[0].itens[0]).toEqual({ slotId: SUP, exId: 'supino-maquina' });
    expect(s.planos.masculino[1].itens.slice(-2).map((i) => i.exId)).toEqual(['prancha', 'fedb:Zottman_Curl']);
    expect(s.exCache['fedb:Zottman_Curl']).toMatchObject({ nome: 'Rosca Zottman', nomeEn: 'Zottman Curl', passosEn: ['Stand up.'] });
    expect(s.cargas[SUP].ultima.series).toEqual([{ kg: 40, reps: 10 }]);
    expect(s.cargas[SUP].atual[0]).toEqual({ kg: 42, reps: null });
    expect(s).toMatchObject({ perfil: 'feminino', nivel: 'avancado', proximo: { masculino: 'B' }, config: { som: false, gifs: true } });
    expect(s.historico).toHaveLength(1);
    expect(sanitizar(s)).toEqual(s);
  });

  it('importa backup antigo e novo', () => {
    expect(lerBackup(JSON.stringify({ app: 'treino-abc', schema: 1, data: V1 })).treinos).toBe(1);
    const s = fim(roda(estadoInicial(), serie(SUP, 0, { kg: 40, reps: 12 }), marca(SUP, 0)));
    expect(lerBackup(JSON.stringify(exportData(s))).estado).toEqual(sanitizar(s));
  });

  it('recusa arquivos que não são backup', () => {
    for (const t of ['oi', '[]', 'null', '{"app":"outro","data":{}}', '{"app":"treino-abc","data":[]}', '{"app":"treino-abc","data":{}}', '{"app":"treino-abc","data":{"historico":"x"}}', '{"app":"treino-abc","schema":9,"data":{"perfil":"masculino"}}']) {
      expect(() => lerBackup(t)).toThrow();
    }
  });

  it('dados corrompidos viram um estado que as telas conseguem abrir', () => {
    const lixo = ['x', 7, null, [], [null, 1], { masculino: 'x' }, { [SUP]: { atual: 'a', ultima: { series: 3 } } }];
    for (const v of lixo) {
      const s = sanitizar(Object.fromEntries(['perfil', 'nivel', 'planos', 'exCache', 'cargas', 'checks', 'historico', 'config', 'proximo', 'nutricao'].map((k) => [k, v])));
      expect(workoutStats(s, 'A').exercicios).toBe(7);
      expect(() => fim(roda(s, marca(SUP, 0)))).not.toThrow();
      expect(() => sanitizar(migrarV1({ trocas: v, extras: v, cargas: v }))).not.toThrow();
    }
  });
});
