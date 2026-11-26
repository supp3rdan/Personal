// Cálculos de orientação nutricional para adultos saudáveis que treinam.
// Referências: equação de Mifflin-St Jeor (gasto basal), ISSN Position Stand: protein and exercise (2017)
// — 1,4–2,0 g/kg/dia para a maioria de quem treina, 20–40 g por refeição a cada 3–4 h.

export const ATIVIDADES = {
  leve: { label: 'Leve', desc: 'Treina 1–3x por semana e trabalha sentado', fator: 1.375 },
  moderado: { label: 'Moderado', desc: 'Treina 3–5x por semana', fator: 1.55 },
  alto: { label: 'Alto', desc: 'Treina 6–7x por semana ou trabalho físico', fator: 1.725 },
  muito: { label: 'Muito alto', desc: 'Treino pesado diário + trabalho físico', fator: 1.9 },
};

export const OBJETIVOS = {
  perder: { label: 'Perder gordura', desc: 'Déficit moderado, preservando músculo' },
  manter: { label: 'Manter', desc: 'Recomposição e manutenção do peso' },
  ganhar: { label: 'Ganhar massa', desc: 'Superávit leve para hipertrofia' },
};

export const DIETAS = {
  onivoro: { label: 'Onívora', desc: 'Come de tudo' },
  vegetariano: { label: 'Vegetariana', desc: 'Sem carnes; com ovos e/ou laticínios' },
  vegano: { label: 'Vegana', desc: 'Nenhum alimento de origem animal' },
};

export const RESTRICOES = {
  lactose: 'Sem lactose',
  gluten: 'Sem glúten',
};

export const imcClasse = (imc) => {
  if (imc < 18.5) return 'abaixo do peso';
  if (imc < 25) return 'peso adequado';
  if (imc < 30) return 'sobrepeso';
  return 'obesidade';
};

const r5 = (n) => Math.round(n / 5) * 5;
const r50 = (n) => Math.round(n / 50) * 50;

/**
 * Retorna null se faltar dado. Retorna { bloqueio } para menores de 18 anos.
 * Para quem tem IMC < 18,5, o objetivo "perder" vira "manter" (com aviso).
 */
export function calcular({ sexo, idade, peso, altura, atividade, objetivo, dieta }) {
  const p = Number(peso);
  const h = Number(altura);
  const a = Number(idade);
  if (!p || !h || !a || p < 30 || p > 300 || h < 120 || h > 230 || a > 100) return null;
  if (a < 18) return { bloqueio: 'menor' };

  const m = h / 100;
  const imc = p / (m * m);
  const avisos = [];

  let obj = objetivo;
  if (obj === 'perder' && imc < 18.5) {
    obj = 'manter';
    avisos.push('Seu IMC está abaixo de 18,5, então o app não calcula déficit calórico. Procure um nutricionista para montar um plano seguro.');
  }

  // Mifflin-St Jeor
  const tmb = 10 * p + 6.25 * h - 5 * a + (sexo === 'feminino' ? -161 : 5);
  const get = tmb * (ATIVIDADES[atividade]?.fator || 1.55);

  let kcal = get;
  if (obj === 'perder') kcal = get - Math.min(get * 0.15, 600);
  if (obj === 'ganhar') kcal = get + Math.min(get * 0.1, 400);
  // nunca abaixo do gasto basal: déficits agressivos prejudicam saúde e desempenho
  if (kcal < tmb) kcal = tmb;

  // Com IMC > 30, a proteína é calculada sobre um peso de referência (IMC 25) para não superestimar
  const pesoRef = imc > 30 ? 25 * m * m : p;
  let gkg = { perder: 2.0, manter: 1.6, ganhar: 1.8 }[obj];
  if (dieta === 'vegano') gkg = Math.min(gkg * 1.1, 2.2); // proteínas vegetais têm digestibilidade um pouco menor
  const proteina = gkg * pesoRef;

  const gordura = Math.max(0.8 * pesoRef, (kcal * 0.25) / 9);
  const carbo = Math.max(0, (kcal - proteina * 4 - gordura * 9) / 4);

  return {
    imc,
    imcClasse: imcClasse(imc),
    tmb: r50(tmb),
    get: r50(get),
    kcal: r50(kcal),
    objetivoAplicado: obj,
    proteina: r5(proteina),
    proteinaGkg: gkg,
    proteinaRefeicao: r5(Math.min(50, Math.max(20, proteina / 4))), // dividida em 4 refeições
    gordura: r5(gordura),
    carbo: r5(carbo),
    agua: Math.round((p * 35) / 100) / 10, // litros/dia, sem contar o treino
    fibras: Math.round((kcal / 1000) * 14),
    pesoRef: Math.round(pesoRef),
    avisos,
  };
}

// Fontes de proteína (valores aproximados por porção)
const FONTES = [
  { nome: 'Peito de frango grelhado', porcao: '100 g', prot: 31, dietas: ['onivoro'] },
  { nome: 'Patinho moído', porcao: '100 g cozido', prot: 30, dietas: ['onivoro'] },
  { nome: 'Peixe (tilápia, merluza)', porcao: '100 g', prot: 26, dietas: ['onivoro'] },
  { nome: 'Atum em água', porcao: '1 lata (120 g)', prot: 28, dietas: ['onivoro'] },
  { nome: 'Ovos', porcao: '2 unidades', prot: 12, dietas: ['onivoro', 'vegetariano'] },
  { nome: 'Iogurte natural / grego', porcao: '170 g', prot: 10, dietas: ['onivoro', 'vegetariano'], lactose: true },
  { nome: 'Queijo cottage', porcao: '100 g', prot: 11, dietas: ['onivoro', 'vegetariano'], lactose: true },
  { nome: 'Whey protein', porcao: '30 g', prot: 22, dietas: ['onivoro', 'vegetariano'], lactose: true, nota: 'versão isolada tem pouca lactose' },
  { nome: 'Tofu firme', porcao: '100 g', prot: 13, dietas: ['onivoro', 'vegetariano', 'vegano'] },
  { nome: 'Tempeh', porcao: '100 g', prot: 19, dietas: ['onivoro', 'vegetariano', 'vegano'] },
  { nome: 'Proteína de soja texturizada (PTS)', porcao: '30 g seca', prot: 15, dietas: ['onivoro', 'vegetariano', 'vegano'] },
  { nome: 'Seitan', porcao: '100 g', prot: 25, dietas: ['vegetariano', 'vegano'], gluten: true },
  { nome: 'Lentilha cozida', porcao: '1 concha (100 g)', prot: 9, dietas: ['onivoro', 'vegetariano', 'vegano'] },
  { nome: 'Grão-de-bico cozido', porcao: '100 g', prot: 9, dietas: ['onivoro', 'vegetariano', 'vegano'] },
  { nome: 'Feijão cozido', porcao: '1 concha (100 g)', prot: 5, dietas: ['onivoro', 'vegetariano', 'vegano'] },
  { nome: 'Edamame', porcao: '100 g', prot: 11, dietas: ['onivoro', 'vegetariano', 'vegano'] },
  { nome: 'Proteína vegetal em pó (ervilha/arroz)', porcao: '30 g', prot: 20, dietas: ['vegetariano', 'vegano'] },
  { nome: 'Pasta de amendoim', porcao: '2 colheres (30 g)', prot: 7, dietas: ['onivoro', 'vegetariano', 'vegano'] },
];

export function fontesProteina(dieta, restricoes = []) {
  return FONTES.filter((f) => f.dietas.includes(dieta))
    .filter((f) => !(restricoes.includes('gluten') && f.gluten))
    .map((f) => (restricoes.includes('lactose') && f.lactose && !f.nota ? { ...f, nome: `${f.nome} (zero lactose)` } : f));
}

// Exemplo de dia, adaptado à dieta e às restrições
export function exemploDia(dieta, restricoes = []) {
  const semLac = restricoes.includes('lactose');
  const semGlu = restricoes.includes('gluten');
  const pao = semGlu ? 'tapioca ou cuscuz de milho' : 'pão integral';
  const leite = dieta === 'vegano' ? 'bebida vegetal fortificada (soja)' : semLac ? 'leite zero lactose' : 'leite';
  const iogurte = dieta === 'vegano' ? 'iogurte de soja' : semLac ? 'iogurte zero lactose' : 'iogurte natural';
  const aveia = semGlu ? 'aveia certificada sem glúten' : 'aveia';
  const macarrao = semGlu ? 'arroz' : 'macarrão integral ou arroz';

  const prot = {
    onivoro: { cafe: '2 ovos mexidos', almoco: 'frango grelhado', jantar: 'peixe ou carne magra', pos: 'whey ou atum' },
    vegetariano: { cafe: '2 ovos mexidos', almoco: 'ovos ou tofu grelhado', jantar: 'omelete com legumes ou lentilha', pos: `${iogurte} + whey` },
    vegano: { cafe: 'tofu mexido com cúrcuma', almoco: 'tempeh ou PTS refogada', jantar: 'lentilha ou grão-de-bico', pos: 'proteína vegetal em pó ou edamame' },
  }[dieta];

  return [
    { refeicao: 'Café da manhã', itens: `${pao} + ${prot.cafe} + 1 fruta + café ou ${leite}` },
    { refeicao: 'Almoço', itens: `arroz e feijão + ${prot.almoco} + salada à vontade + legumes + 1 colher de azeite` },
    { refeicao: 'Pré-treino (1–2 h antes)', itens: `${iogurte} ou ${leite} com ${aveia} e banana` },
    { refeicao: 'Pós-treino', itens: `${prot.pos} + fruta ou ${pao}` },
    { refeicao: 'Jantar', itens: `${macarrao} + ${prot.jantar} + legumes refogados` },
  ];
}

export function nutrientesAtencao(dieta) {
  if (dieta === 'onivoro') return [];
  const base = [
    { nome: 'Vitamina B12', texto: dieta === 'vegano'
      ? 'Não existe em fontes vegetais confiáveis: veganos precisam de suplemento. Combine a dose com seu médico ou nutricionista.'
      : 'Ovos e laticínios têm pouca B12. Vale dosar no exame de sangue e suplementar se estiver baixa.' },
    { nome: 'Ferro', texto: 'Feijões, lentilha, tofu e folhas escuras. Coma junto com vitamina C (laranja, acerola, limão) e evite café ou chá logo depois das refeições.' },
    { nome: 'Ômega-3', texto: 'Linhaça, chia e nozes todos os dias. Óleo de algas é a opção vegana de EPA/DHA.' },
    { nome: 'Cálcio', texto: dieta === 'vegano' ? 'Bebidas vegetais e tofu fortificados com cálcio, couve, brócolis e gergelim.' : 'Laticínios cobrem bem; se consumir pouco, inclua tofu, couve e brócolis.' },
    { nome: 'Zinco', texto: 'Sementes de abóbora, castanhas, grão-de-bico e aveia. Deixar feijões de molho melhora a absorção.' },
    { nome: 'Iodo e vitamina D', texto: 'Use sal iodado com moderação. A vitamina D depende de sol; confira no exame de sangue.' },
  ];
  return base;
}
