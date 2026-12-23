// Estado do app sem React: formato, migração, validação e reducer. É o que os testes cobrem.
import EXERCISES from '../data/exercises.json';
import { WORKOUTS } from '../data/workouts.js';
import { prescribe } from '../lib/prescription.js';
import { bateuRecorde, resumoSeries } from '../lib/progresso.js';
import { traducaoDe, traduzir } from '../lib/traducao.js';

export const SCHEMA = 2;
export const KEYS = ['perfil', 'nivel', 'planos', 'exCache', 'cargas', 'checks', 'historico', 'config', 'proximo', 'nutricao'];
export const KEYS_V1 = ['perfil', 'nivel', 'trocas', 'extras', 'exCache', 'cargas', 'checks', 'historico', 'config', 'proximo', 'nutricao'];
export const PERFIS = ['masculino', 'feminino'];
export const LETRAS = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];
export const MAX_TREINOS = LETRAS.length;
const MAX_SERIES = 12;

export { EXERCISES };
export const BY_ID = Object.fromEntries(EXERCISES.map((e) => [e.id, e]));

export const planoPadrao = (perfil) =>
  ['A', 'B', 'C'].map((id) => ({
    id,
    nome: WORKOUTS[perfil][id].nome,
    itens: WORKOUTS[perfil][id].exercicios.map((exId) => ({ slotId: exId, exId })),
  }));

export const estadoInicial = () => ({
  perfil: 'masculino',
  nivel: 'intermediario',
  planos: { masculino: planoPadrao('masculino'), feminino: planoPadrao('feminino') }, // { perfil: [{ id, nome, itens: [{ slotId, exId }] }] }
  exCache: {}, // { exId: ex } cópia dos exercícios da API usados nos treinos (para funcionar offline)
  cargas: {}, // { exId: { atual: [{ kg, reps }], ultima: { series: [{ kg, reps }], data } } }
  checks: {}, // { perfil: { treino: { exId: [bool...] } } }
  historico: [], // [{ data, perfil, treino, letra, nome, itens: [{ id, nome, series, kg, reps, sets, un, recorde }] }]
  config: { autoDescanso: true, gifs: true, som: true, vibrar: true },
  proximo: {}, // { perfil: idDoTreino }
  nutricao: { sexo: null, idade: '', peso: '', altura: '', atividade: 'moderado', objetivo: 'manter', dieta: 'onivoro', restricoes: [] },
});

// ---------- validação ----------

const ehObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const obj = (v) => (ehObj(v) ? v : {});
const lista = (v) => (Array.isArray(v) ? v : []);
const texto = (v, max = 80) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const num = (v) => {
  if (v === '' || v == null || typeof v === 'boolean') return null;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 && n <= 99999 ? n : null;
};
const dataValida = (v) => typeof v === 'string' && !Number.isNaN(Date.parse(v));
const serie = (s) => ({ kg: num(obj(s).kg), reps: num(obj(s).reps) });

function exercicioValido(e) {
  return ehObj(e) && typeof e.id === 'string' && typeof e.nome === 'string' && typeof e.musculoPrincipal === 'string'
    && Array.isArray(e.passos) && e.passos.every((p) => typeof p === 'string') && ehObj(e.prescricao)
    && ['series', 'repsMin', 'repsMax', 'descansoSeg'].every((k) => num(e.prescricao[k]) > 0) && e.prescricao.series <= MAX_SERIES;
}

function limparPlano(v, perfil, existe) {
  const ids = new Set();
  const treinos = lista(v).filter((t) => ehObj(t) && texto(t.id) && !ids.has(t.id) && ids.add(t.id)).slice(0, MAX_TREINOS).map((t) => {
    const usados = new Set();
    const slots = new Set();
    const itens = lista(t.itens).filter((i) => {
      if (!ehObj(i) || typeof i.slotId !== 'string' || !existe(i.exId) || usados.has(i.exId) || slots.has(i.slotId)) return false;
      usados.add(i.exId);
      slots.add(i.slotId);
      return true;
    }).map(({ slotId, exId }) => ({ slotId, exId }));
    return { id: t.id, nome: texto(t.nome, 40) || 'Treino', itens };
  });
  return treinos.length ? treinos : planoPadrao(perfil);
}

/** Recebe dados de qualquer origem (aparelho ou backup) e devolve um estado que não quebra as telas. */
export function sanitizar(bruto) {
  const d = obj(bruto);
  const base = estadoInicial();

  const exCache = {};
  for (const e of Object.values(obj(d.exCache))) {
    if (exercicioValido(e) && !BY_ID[e.id]) exCache[e.id] = traduzir({ ...e, musculosSecundarios: lista(e.musculosSecundarios).filter((m) => typeof m === 'string'), alternativas: lista(e.alternativas).filter((a) => typeof a === 'string') });
  }
  const existe = (id) => typeof id === 'string' && (Object.hasOwn(BY_ID, id) || Object.hasOwn(exCache, id));

  const cargas = {};
  for (const [id, c] of Object.entries(obj(d.cargas))) {
    if (!ehObj(c)) continue;
    const atual = lista(c.atual).slice(0, MAX_SERIES).map(serie);
    const series = lista(obj(c.ultima).series).slice(0, MAX_SERIES).map(serie);
    const out = {};
    if (atual.length) out.atual = atual;
    if (series.length && dataValida(c.ultima.data)) out.ultima = { series, data: c.ultima.data };
    if (out.atual || out.ultima) cargas[id] = out;
  }

  const checks = {};
  for (const p of PERFIS) {
    checks[p] = {};
    for (const [t, exs] of Object.entries(obj(obj(d.checks)[p]))) {
      checks[p][t] = Object.fromEntries(Object.entries(obj(exs)).filter(([, v]) => Array.isArray(v)).map(([k, v]) => [k, v.slice(0, MAX_SERIES).map(Boolean)]));
    }
  }

  const historico = lista(d.historico)
    .filter((h) => ehObj(h) && dataValida(h.data) && PERFIS.includes(h.perfil) && typeof h.treino === 'string')
    .map((h) => ({
      data: h.data,
      perfil: h.perfil,
      treino: h.treino,
      ...(texto(h.letra) && { letra: texto(h.letra, 2) }),
      ...(texto(h.nome) && { nome: texto(h.nome) }),
      itens: lista(h.itens).filter((i) => ehObj(i) && typeof i.id === 'string').map((i) => ({
        id: i.id,
        nome: texto(i.nome) || i.id,
        series: Math.min(MAX_SERIES, Math.floor(num(i.series) || 0)),
        kg: num(i.kg),
        reps: num(i.reps),
        ...(Array.isArray(i.sets) && { sets: i.sets.slice(0, MAX_SERIES).map(serie) }),
        ...(i.un === 's' && { un: 's' }),
        ...(i.recorde === true && { recorde: true }),
      })),
    }))
    .sort((a, b) => Date.parse(b.data) - Date.parse(a.data));

  const config = { ...base.config };
  for (const k of Object.keys(config)) if (typeof obj(d.config)[k] === 'boolean') config[k] = d.config[k];

  const n = obj(d.nutricao);
  const umDe = (v, ops, padrao) => (ops.includes(v) ? v : padrao);
  const campo = (v) => (num(v) == null ? '' : v);
  const nutricao = {
    sexo: umDe(n.sexo, PERFIS, null),
    idade: campo(n.idade),
    peso: campo(n.peso),
    altura: campo(n.altura),
    atividade: umDe(n.atividade, ['leve', 'moderado', 'alto', 'muito'], 'moderado'),
    objetivo: umDe(n.objetivo, ['perder', 'manter', 'ganhar'], 'manter'),
    dieta: umDe(n.dieta, ['onivoro', 'vegetariano', 'vegano'], 'onivoro'),
    restricoes: lista(n.restricoes).filter((r) => ['lactose', 'gluten'].includes(r)),
  };

  return {
    perfil: umDe(d.perfil, PERFIS, base.perfil),
    nivel: umDe(d.nivel, ['iniciante', 'intermediario', 'avancado'], base.nivel),
    planos: Object.fromEntries(PERFIS.map((p) => [p, limparPlano(obj(d.planos)[p], p, existe)])),
    exCache,
    cargas,
    checks,
    historico,
    config,
    proximo: Object.fromEntries(PERFIS.filter((p) => typeof obj(d.proximo)[p] === 'string').map((p) => [p, d.proximo[p]])),
    nutricao,
  };
}

/** v1 -> v2: trocas/extras viram planos editáveis e a carga única vira uma por série. */
export function migrarV1(bruto) {
  const d = obj(bruto);
  const planos = {};
  for (const perfil of PERFIS) {
    planos[perfil] = planoPadrao(perfil).map((t) => {
      const trocas = obj(obj(obj(d.trocas)[perfil])[t.id]);
      const itens = t.itens.map(({ slotId }) => ({ slotId, exId: BY_ID[trocas[slotId]] ? trocas[slotId] : slotId }));
      for (const id of lista(obj(obj(d.extras)[perfil])[t.id])) itens.push({ slotId: `extra:${id}`, exId: id });
      return { ...t, itens };
    });
  }
  const cargas = {};
  for (const [id, c] of Object.entries(obj(d.cargas))) {
    const { atual, ultima } = obj(c);
    cargas[id] = {
      ...(ehObj(atual) && (num(atual.kg) || num(atual.reps)) && { atual: Array.from({ length: 6 }, () => serie(atual)) }),
      ...(ehObj(ultima) && (num(ultima.kg) || num(ultima.reps)) && { ultima: { series: [serie(ultima)], data: ultima.data } }),
    };
  }
  const { trocas, extras, ...resto } = d;
  return { ...resto, planos, cargas };
}

export const abrirDados = (dados, schema) => sanitizar(schema >= 2 ? dados : migrarV1(dados));

// ---------- backup ----------

export function exportData(state) {
  return { app: 'treino-abc', schema: SCHEMA, exportadoEm: new Date().toISOString(), data: Object.fromEntries(KEYS.map((k) => [k, state[k]])) };
}

/** Lê o texto de um backup. Lança erro com mensagem pronta para mostrar. */
export function lerBackup(txt) {
  let json;
  try { json = JSON.parse(txt); } catch { throw new Error('Este arquivo não é um backup válido.'); }
  if (!ehObj(json) || json.app !== 'treino-abc' || !ehObj(json.data)) throw new Error('Arquivo inválido: use um backup exportado por este app.');
  const schema = Number(json.schema) || 1;
  if (schema > SCHEMA) throw new Error('Este backup é de uma versão mais nova. Atualize o app e tente de novo.');
  const conhecidas = schema >= 2 ? KEYS : KEYS_V1;
  if (!conhecidas.some((k) => json.data[k] !== undefined)) throw new Error('Este backup está vazio.');
  if (json.data.historico !== undefined && !Array.isArray(json.data.historico)) throw new Error('O histórico deste backup está corrompido.');
  const estado = abrirDados(json.data, schema);
  return {
    estado,
    data: dataValida(json.exportadoEm) ? json.exportadoEm : null,
    treinos: estado.historico.length,
    ignorados: lista(json.data.historico).length - estado.historico.length,
  };
}

// ---------- consultas ----------

export const exercicio = (state, id) => (Object.hasOwn(BY_ID, id) ? BY_ID[id] : state.exCache?.[id]);
export const nomeDoExercicio = (state, id, reserva) => exercicio(state, id)?.nome || traducaoDe(id)?.nome || reserva || id;

/** Treinos do perfil atual, com a letra pela posição. */
export const planoAtual = (state) => state.planos[state.perfil].map((t, i) => ({ ...t, letra: LETRAS[i] }));
export const treinoPorId = (state, id) => { const p = planoAtual(state); return p.find((t) => t.id === id) || p[0]; };
export const proximoTreino = (state) => treinoPorId(state, state.proximo?.[state.perfil]);

export function slotsDoTreino(state, treinoId) {
  return treinoPorId(state, treinoId).itens.map(({ slotId, exId }) => ({ slotId, ex: exercicio(state, exId) })).filter((s) => s.ex);
}

/** Ids dos treinos do perfil atual em que o exercício já está. */
export const treinosCom = (state, exId) => planoAtual(state).filter((t) => t.itens.some((i) => i.exId === exId)).map((t) => t.id);

export function workoutStats(state, treinoId) {
  const slots = slotsDoTreino(state, treinoId);
  const checks = state.checks?.[state.perfil]?.[treinoId] || {};
  let total = 0;
  let feitas = 0;
  let segundos = 0;
  for (const { ex } of slots) {
    const p = prescribe(ex, state.nivel);
    total += p.series;
    feitas += (checks[ex.id] || []).slice(0, p.series).filter(Boolean).length;
    // ~40 s por série + descanso entre séries
    segundos += p.series * 40 + Math.max(0, p.series - 1) * p.descansoSeg + 60;
  }
  const ultima = state.historico.find((h) => h.perfil === state.perfil && h.treino === treinoId);
  return {
    slots,
    exercicios: slots.length,
    total,
    feitas,
    pct: total ? Math.round((feitas / total) * 100) : 0,
    minutos: Math.round(segundos / 300) * 5,
    ultimaData: ultima?.data || null,
  };
}

/** Valor sugerido para uma série vazia: a mesma série da última vez ou, sem ela, a anterior de hoje. */
export function serieSugerida(carga, idx) {
  const atual = carga?.atual || [];
  const ultima = carga?.ultima?.series || [];
  const pega = (campo) => {
    if (ultima[idx]?.[campo] != null) return ultima[idx][campo];
    for (let i = idx - 1; i >= 0; i -= 1) if (atual[i]?.[campo] != null) return atual[i][campo];
    return ultima[ultima.length - 1]?.[campo] ?? null;
  };
  return { kg: pega('kg'), reps: pega('reps') };
}

/** Monta o registro do treino só com as séries marcadas. */
export function montarSessao(state, treinoId, data = new Date().toISOString()) {
  const treino = treinoPorId(state, treinoId);
  const checks = state.checks?.[state.perfil]?.[treinoId] || {};
  const itens = [];
  for (const { ex } of slotsDoTreino(state, treinoId)) {
    const p = prescribe(ex, state.nivel);
    const atual = state.cargas[ex.id]?.atual || [];
    const sets = [];
    for (let i = 0; i < p.series; i += 1) if (checks[ex.id]?.[i]) sets.push(serie(atual[i]));
    if (!sets.length) continue;
    const { kg, reps } = resumoSeries(sets);
    itens.push({
      id: ex.id,
      nome: ex.nome,
      series: sets.length,
      kg,
      reps,
      sets,
      ...(p.unidade === 's' && { un: 's' }),
      ...(bateuRecorde(state.historico, ex.id, sets) && { recorde: true }),
    });
  }
  return { data, perfil: state.perfil, treino: treinoId, letra: treino.letra, nome: treino.nome, itens };
}

// ---------- reducer ----------

const setIn = (alvo, path, value) => {
  const [head, ...rest] = path;
  return { ...alvo, [head]: rest.length ? setIn(alvo?.[head] || {}, rest, value) : value };
};

const mover = (arr, de, dir) => {
  const para = de + dir;
  if (de < 0 || para < 0 || para >= arr.length) return arr;
  const out = [...arr];
  [out[de], out[para]] = [out[para], out[de]];
  return out;
};

const editarPlano = (s, fn) => ({ ...s, planos: { ...s.planos, [s.perfil]: fn(s.planos[s.perfil]) } });
const editarItens = (s, id, fn) => editarPlano(s, (p) => p.map((t) => (t.id === id ? { ...t, itens: fn(t.itens) } : t)));
const guardar = (s, ex) => (BY_ID[ex.id] ? s : { ...s, exCache: { ...s.exCache, [ex.id]: ex } });
const desmarcar = (s, treino, exId) => {
  const { [exId]: _, ...resto } = s.checks?.[s.perfil]?.[treino] || {};
  return { ...s, checks: setIn(s.checks, [s.perfil, treino], resto) };
};

export function reducer(s, a) {
  switch (a.type) {
    case 'perfil': return { ...s, perfil: a.value };
    case 'nivel': return { ...s, nivel: a.value };
    case 'config': return { ...s, config: { ...s.config, ...a.value } };
    case 'nutricao': return { ...s, nutricao: { ...s.nutricao, ...a.value } };

    case 'toggleSerie': {
      const { treino, exId, idx, total } = a;
      const antes = s.checks?.[s.perfil]?.[treino]?.[exId] || [];
      const marcas = Array.from({ length: total }, (_, i) => !!antes[i]);
      marcas[idx] = !marcas[idx];
      const s2 = { ...s, checks: setIn(s.checks, [s.perfil, treino, exId], marcas) };
      if (!marcas[idx]) return s2;
      // ao marcar, o que estava em branco recebe o valor sugerido que aparece no campo
      const carga = s.cargas[exId];
      const dica = serieSugerida(carga, idx);
      const agora = serie(carga?.atual?.[idx]);
      return reducer(s2, { type: 'serie', exId, idx, value: { kg: agora.kg ?? dica.kg, reps: agora.reps ?? dica.reps } });
    }

    case 'serie': {
      const atual = [...(s.cargas[a.exId]?.atual || [])];
      while (atual.length <= a.idx) atual.push({ kg: null, reps: null });
      atual[a.idx] = serie({ ...atual[a.idx], ...a.value });
      return { ...s, cargas: setIn(s.cargas, [a.exId, 'atual'], atual) };
    }

    case 'aplicarCarga': { // usa a carga sugerida nas séries ainda não marcadas
      const marcas = s.checks?.[s.perfil]?.[a.treino]?.[a.exId] || [];
      let s2 = s;
      for (let idx = 0; idx < a.total; idx += 1) if (!marcas[idx]) s2 = reducer(s2, { type: 'serie', exId: a.exId, idx, value: { kg: a.kg } });
      return s2;
    }

    case 'trocar': {
      const treino = s.planos[s.perfil].find((t) => t.id === a.treino);
      const item = treino?.itens.find((i) => i.slotId === a.slotId);
      if (!item || treino.itens.some((i) => i.exId === a.ex.id)) return s;
      const s2 = editarItens(guardar(s, a.ex), a.treino, (itens) => itens.map((i) => (i === item ? { ...i, exId: a.ex.id } : i)));
      return desmarcar(s2, a.treino, item.exId);
    }

    case 'adicionar': return editarItens(guardar(s, a.ex), a.treino, (itens) => {
      if (itens.some((i) => i.exId === a.ex.id)) return itens;
      let slotId = a.ex.id;
      while (itens.some((i) => i.slotId === slotId)) slotId = `+${slotId}`;
      return [...itens, { slotId, exId: a.ex.id }];
    });

    case 'remover': {
      const item = s.planos[s.perfil].find((t) => t.id === a.treino)?.itens.find((i) => i.slotId === a.slotId);
      if (!item) return s;
      return desmarcar(editarItens(s, a.treino, (itens) => itens.filter((i) => i.slotId !== a.slotId)), a.treino, item.exId);
    }

    case 'moverExercicio': return editarItens(s, a.treino, (itens) => mover(itens, itens.findIndex((i) => i.slotId === a.slotId), a.dir));

    case 'treinoCriar': return editarPlano(s, (p) => (p.length >= MAX_TREINOS || p.some((t) => t.id === a.id) ? p : [...p, { id: a.id, nome: texto(a.nome, 40) || 'Novo treino', itens: [] }]));
    case 'treinoRenomear': return editarPlano(s, (p) => p.map((t) => (t.id === a.id ? { ...t, nome: texto(a.nome, 40) || t.nome } : t)));
    case 'treinoMover': return editarPlano(s, (p) => mover(p, p.findIndex((t) => t.id === a.id), a.dir));
    case 'treinoExcluir': return editarPlano(s, (p) => (p.length > 1 ? p.filter((t) => t.id !== a.id) : p));
    case 'planoPadrao': return editarPlano(s, () => planoPadrao(s.perfil));

    case 'finalizar': {
      const { sessao } = a;
      const cargas = { ...s.cargas };
      // o que foi digitado sem marcar a série é descartado e não vira "Última vez"
      for (const { ex } of slotsDoTreino(s, sessao.treino)) {
        if (!cargas[ex.id]) continue;
        const { atual, ...resto } = cargas[ex.id];
        cargas[ex.id] = resto;
      }
      for (const it of sessao.itens) if (it.kg != null || it.reps != null) cargas[it.id] = { ultima: { series: it.sets, data: sessao.data } };
      const plano = s.planos[s.perfil];
      const pos = plano.findIndex((t) => t.id === sessao.treino);
      return {
        ...s,
        cargas,
        historico: [sessao, ...s.historico],
        checks: setIn(s.checks, [s.perfil, sessao.treino], {}),
        proximo: { ...s.proximo, [s.perfil]: plano[(pos + 1) % plano.length].id },
      };
    }

    case 'importar': return a.estado;
    case 'resetar': return estadoInicial();
    default: return s;
  }
}
