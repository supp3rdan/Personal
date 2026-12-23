// Contas de evolução: séries, recordes, 1RM estimada e sugestão de carga. Sem React.
import { prescribe } from './prescription.js';

const temNumero = (v) => typeof v === 'number' && Number.isFinite(v) && v > 0;

/** Séries feitas de um item do histórico. Treinos antigos só guardavam uma carga para todas. */
export function seriesDoItem(item) {
  if (item.sets) return item.sets;
  if (!item.series || (!temNumero(item.kg) && !temNumero(item.reps))) return [];
  return Array.from({ length: item.series }, () => ({ kg: item.kg ?? null, reps: item.reps ?? null }));
}

/** 1RM estimada (Epley). Só vale para até 12 repetições; acima disso a conta erra demais. */
export function rmEstimada({ kg, reps }) {
  if (!temNumero(kg) || !temNumero(reps) || reps > 12) return null;
  return reps === 1 ? kg : Math.round(kg * (1 + reps / 30) * 10) / 10;
}

const maximo = (lista) => (lista.length ? Math.max(...lista) : null);

export function resumoSeries(sets) {
  return {
    kg: maximo(sets.map((s) => s.kg).filter(temNumero)),
    reps: maximo(sets.map((s) => s.reps).filter(temNumero)),
    rm: maximo(sets.map(rmEstimada).filter(temNumero)),
    volume: Math.round(sets.reduce((t, s) => t + (temNumero(s.kg) && temNumero(s.reps) ? s.kg * s.reps : 0), 0)) || null,
  };
}

/** Uma entrada por treino em que o exercício foi feito, da mais antiga para a mais nova. */
export function evolucaoDe(historico, exId) {
  const pontos = [];
  for (const h of historico) {
    const item = h.itens.find((i) => i.id === exId && i.series > 0);
    if (!item) continue;
    const sets = seriesDoItem(item);
    if (sets.length) pontos.push({ data: h.data, sets, ...resumoSeries(sets) });
  }
  return pontos.sort((a, b) => a.data.localeCompare(b.data));
}

/** Melhor marca de cada medida, com a data em que foi atingida pela primeira vez. */
export function recordesDe(pontos) {
  const out = {};
  for (const m of ['kg', 'rm', 'volume', 'reps']) {
    for (const p of pontos) if (p[m] != null && (!out[m] || p[m] > out[m].valor)) out[m] = { valor: p[m], data: p.data };
  }
  return out;
}

/** Recorde = superar a maior carga já registrada (ou as repetições, em exercício sem carga). A primeira vez não conta. */
export function bateuRecorde(historico, exId, sets) {
  const antes = recordesDe(evolucaoDe(historico, exId));
  const agora = resumoSeries(sets);
  if (agora.kg != null) return antes.kg != null && agora.kg > antes.kg.valor;
  return agora.reps != null && antes.kg == null && antes.reps != null && agora.reps > antes.reps.valor;
}

const PERNAS = new Set(['quadriceps', 'posteriores', 'gluteos']);

export function incremento(ex, kg) {
  if (ex.equipamento === 'halteres') return kg < 10 ? 1 : 2;
  if (ex.tipo === 'multiarticular' && PERNAS.has(ex.musculoPrincipal)) return 5;
  return 2.5;
}

/**
 * Progressão dupla: primeiro completa o topo da faixa de repetições em todas as séries, depois sobe a carga.
 * Retorna { tipo: 'subir' | 'manter', kg, reps } ou null quando faltam dados.
 */
export function sugestaoDeCarga(ex, nivel, ultima) {
  const p = prescribe(ex, nivel);
  const sets = ultima?.series || [];
  if (p.unidade === 's' || !sets.length || !sets.every((s) => temNumero(s.kg) && temNumero(s.reps))) return null;
  const topo = Math.max(...sets.map((s) => s.kg));
  const completou = sets.length >= p.series && sets.every((s) => s.kg === topo && s.reps >= p.repsMax);
  if (completou) return { tipo: 'subir', kg: Math.round((topo + incremento(ex, topo)) * 10) / 10, reps: p.repsMin };
  return { tipo: 'manter', kg: topo, reps: p.repsMax };
}

export const formatNum = (n) => Number(n).toLocaleString('pt-BR', { maximumFractionDigits: 1 });

/** Usa espaços que não quebram, para a série não se dividir entre duas linhas. */
export function textoSerie(s, segundos) {
  return montarTexto(s, segundos).replaceAll(' ', '\u00a0');
}

function montarTexto(s, segundos) {
  const reps = temNumero(s.reps) ? `${s.reps}${segundos ? ' s' : ''}` : '';
  if (!temNumero(s.kg)) return reps ? `${reps}${segundos ? '' : ' reps'}` : 'feita';
  return reps ? `${formatNum(s.kg)} kg × ${reps}` : `${formatNum(s.kg)} kg`;
}
