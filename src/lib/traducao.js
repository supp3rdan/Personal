// Nomes em português e orientação por tipo de movimento para os exercícios do free-exercise-db.
// Os dados ficam em src/data/traducao.json: { exercicios: { idFedb: [nome, movimento] }, movimentos: { codigo: [passos] } }.
import DADOS from '../data/traducao.json';

// Levantamentos olímpicos, strongman e acrobáticos: pedem um aviso mais forte
const TECNICOS = new Set(['CLE', 'SNA', 'JER', 'CJE', 'PPR', 'SBA', 'KSN', 'KCL', 'TUR', 'PED', 'PNE', 'CZE', 'CAY', 'MUS', 'COR', 'PMA', 'AJS', 'GMO', 'SPC', 'BRA', 'PES', 'MOI', 'RCK', 'AGO', 'FLP', 'LEG', 'JEF', 'TLA', 'DEG']);
const DICA_TECNICO = 'Movimento técnico: aprenda com um profissional e comece com pouca carga. Pare se sentir dor.';

const PREFIXO = 'fedb:';

export function traducaoDe(id) {
  const t = typeof id === 'string' && id.startsWith(PREFIXO) ? DADOS.exercicios[id.slice(PREFIXO.length)] : null;
  if (!t) return null;
  return { nome: t[0], passos: DADOS.movimentos[t[1]], dica: TECNICOS.has(t[1]) ? DICA_TECNICO : null };
}

/** Aplica a tradução a um exercício da API. Mantém o texto original em nomeEn/passosEn. */
export function traduzir(ex) {
  const t = traducaoDe(ex.id);
  if (!t || ex.nomeEn) return ex;
  return {
    ...ex,
    nome: t.nome,
    nomeEn: ex.nome,
    passos: t.passos,
    passosEn: ex.passos,
    passosIdioma: 'movimento',
    dicaSeguranca: t.dica || ex.dicaSeguranca,
  };
}
