import { useState } from 'react';
import { AlertTriangle, ChevronDown, Pencil, Droplets, Flame, Info, Leaf, Salad, Wheat } from 'lucide-react';
import { useStore } from '../state/store.jsx';
import {
  ATIVIDADES, DIETAS, OBJETIVOS, RESTRICOES,
  calcular, exemploDia, fontesProteina, nutrientesAtencao,
} from '../lib/nutrition.js';

function Segmented({ label, options, value, onChange }) {
  return (
    <div>
      <p className="mb-1.5 text-xs font-semibold text-muted">{label}</p>
      <div className={`grid gap-1 rounded-xl bg-bg p-1`} style={{ gridTemplateColumns: `repeat(${Object.keys(options).length}, minmax(0, 1fr))` }} role="radiogroup" aria-label={label}>
        {Object.entries(options).map(([v, o]) => (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={value === v}
            onClick={() => onChange(v)}
            className={`h-11 rounded-lg px-1 text-sm font-semibold transition-colors ${value === v ? 'bg-accent text-bg' : 'text-muted'}`}
          >
            {o.label || o}
          </button>
        ))}
      </div>
      {options[value]?.desc && <p className="mt-1 text-xs text-muted">{options[value].desc}</p>}
    </div>
  );
}

function NumberField({ label, unit, value, onChange, min, max, step = 1 }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-semibold text-muted">{label}</span>
      <span className="flex h-12 items-center rounded-xl border border-line bg-bg pr-3 focus-within:border-accent">
        <input
          type="number"
          inputMode="decimal"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="h-full w-full min-w-0 bg-transparent pl-3 text-lg font-bold tabular-nums text-white placeholder:text-muted/40 focus:outline-none"
          placeholder="—"
        />
        <span className="text-sm text-muted">{unit}</span>
      </span>
    </label>
  );
}

function Secao({ titulo, Icon, children, aberta = false }) {
  return (
    <details className="group rounded-2xl border border-line bg-card" open={aberta}>
      <summary className="flex min-h-[3.5rem] cursor-pointer list-none items-center gap-3 px-4 font-bold text-white [&::-webkit-details-marker]:hidden">
        <Icon size={20} className="shrink-0 text-accent" aria-hidden="true" />
        <span className="flex-1">{titulo}</span>
        <ChevronDown size={20} className="shrink-0 text-muted transition-transform group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="px-4 pb-4">{children}</div>
    </details>
  );
}

function Macro({ nome, gramas, kcal, total, cor }) {
  const pct = total ? Math.round((kcal / total) * 100) : 0;
  return (
    <div className="rounded-xl bg-bg p-3">
      <p className="text-xs font-semibold text-muted">{nome}</p>
      <p className="text-2xl font-black tabular-nums text-white">{gramas}<span className="text-sm font-semibold text-muted"> g</span></p>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-line" aria-hidden="true">
        <div className={`h-full rounded-full ${cor}`} style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-1 text-[11px] text-muted">{pct}% das calorias</p>
    </div>
  );
}

export default function NutritionView() {
  const { state, dispatch } = useStore();
  const n = state.nutricao;
  const sexo = n.sexo || state.perfil;
  const set = (value) => dispatch({ type: 'nutricao', value });
  const r = calcular({ ...n, sexo });
  // formulário começa aberto só se ainda faltam dados
  const [formAberto, setFormAberto] = useState(() => !r);
  const toggleRestricao = (k) => set({ restricoes: n.restricoes.includes(k) ? n.restricoes.filter((x) => x !== k) : [...n.restricoes, k] });

  return (
    <div className="space-y-4 pt-4">
      <div>
        <h2 className="text-2xl font-black text-white">Nutrição</h2>
        <p className="text-sm text-muted">Metas diárias estimadas a partir dos seus dados e do seu treino.</p>
      </div>

      {!r && (
        <p className="rounded-2xl border border-dashed border-line p-5 text-center text-sm text-muted">
          Preencha idade, peso e altura para ver suas metas de calorias, proteína e água.
        </p>
      )}

      {r?.bloqueio === 'menor' && (
        <div className="flex gap-3 rounded-2xl border border-amber-400/30 bg-amber-400/10 p-4 text-sm text-amber-50">
          <Info className="shrink-0 text-amber-300" size={20} aria-hidden="true" />
          <p>Estas metas são calculadas só para adultos. Na adolescência, as necessidades mudam com o crescimento: o ideal é montar a alimentação com um nutricionista. As dicas gerais abaixo continuam valendo.</p>
        </div>
      )}

      {r && !r.bloqueio && (
        <section className="space-y-3" aria-label="Suas metas" aria-live="polite">
          {r.avisos.map((a) => (
            <div key={a} className="flex gap-3 rounded-2xl border border-amber-400/30 bg-amber-400/10 p-4 text-sm text-amber-50">
              <AlertTriangle className="shrink-0 text-amber-300" size={20} aria-hidden="true" />
              <p>{a}</p>
            </div>
          ))}

          <div className="rounded-2xl border border-accent/40 bg-accent/5 p-4">
            <p className="flex items-center gap-1.5 text-sm font-semibold text-accent"><Flame size={16} aria-hidden="true" /> Meta diária</p>
            <p className="text-4xl font-black tabular-nums text-white">{r.kcal.toLocaleString('pt-BR')}<span className="text-base font-semibold text-muted"> kcal</span></p>
            <p className="mt-1 text-xs text-muted">
              Gasto estimado: {r.get.toLocaleString('pt-BR')} kcal · {OBJETIVOS[r.objetivoAplicado].label.toLowerCase()}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <Macro nome="Proteína" gramas={r.proteina} kcal={r.proteina * 4} total={r.kcal} cor="bg-accent" />
            <Macro nome="Carboidrato" gramas={r.carbo} kcal={r.carbo * 4} total={r.kcal} cor="bg-success" />
            <Macro nome="Gordura" gramas={r.gordura} kcal={r.gordura * 9} total={r.kcal} cor="bg-amber-400" />
          </div>

          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl bg-card p-3"><Droplets className="mx-auto text-accent" size={18} aria-hidden="true" /><p className="mt-1 font-bold text-white">{r.agua.toLocaleString('pt-BR')} L</p><p className="text-[11px] text-muted">água + 0,5 L no treino</p></div>
            <div className="rounded-xl bg-card p-3"><Wheat className="mx-auto text-accent" size={18} aria-hidden="true" /><p className="mt-1 font-bold text-white">{r.fibras} g</p><p className="text-[11px] text-muted">de fibras</p></div>
            <div className="rounded-xl bg-card p-3"><Salad className="mx-auto text-accent" size={18} aria-hidden="true" /><p className="mt-1 font-bold text-white">~{r.proteinaRefeicao} g</p><p className="text-[11px] text-muted">proteína por refeição</p></div>
          </div>

          <p className="text-xs leading-relaxed text-muted">
            IMC {r.imc.toFixed(1).replace('.', ',')} ({r.imcClasse}). O IMC não diferencia músculo de gordura, então use como referência geral.
            Proteína: {r.proteinaGkg.toFixed(1).replace('.', ',')} g por kg{r.pesoRef !== Math.round(Number(n.peso)) ? ` (sobre um peso de referência de ${r.pesoRef} kg)` : ''}.
          </p>
        </section>
      )}

      <details
        className="group rounded-2xl border border-line bg-card"
        open={formAberto}
        onToggle={(e) => setFormAberto(e.currentTarget.open)}
      >
        <summary className="flex min-h-[3.5rem] cursor-pointer list-none items-center gap-3 px-4 [&::-webkit-details-marker]:hidden">
          <Pencil size={18} className="shrink-0 text-accent" aria-hidden="true" />
          <span className="min-w-0 flex-1">
            <span className="block font-bold text-white">Seus dados</span>
            {!formAberto && r && !r.bloqueio && (
              <span className="block truncate text-xs text-muted">
                {n.idade} anos · {n.peso} kg · {n.altura} cm · {OBJETIVOS[n.objetivo].label} · {DIETAS[n.dieta].label}
              </span>
            )}
          </span>
          <ChevronDown size={20} className="shrink-0 text-muted transition-transform group-open:rotate-180" aria-hidden="true" />
        </summary>
        <div className="space-y-4 px-4 pb-4" role="group" aria-label="Seus dados">
        <Segmented label="Sexo" options={{ masculino: 'Masculino', feminino: 'Feminino' }} value={sexo} onChange={(v) => set({ sexo: v })} />
        <div className="grid grid-cols-3 gap-2">
          <NumberField label="Idade" unit="anos" value={n.idade} min={1} max={100} onChange={(v) => set({ idade: v })} />
          <NumberField label="Peso" unit="kg" value={n.peso} min={30} max={300} step={0.1} onChange={(v) => set({ peso: v })} />
          <NumberField label="Altura" unit="cm" value={n.altura} min={120} max={230} onChange={(v) => set({ altura: v })} />
        </div>
        <Segmented label="Objetivo" options={OBJETIVOS} value={n.objetivo} onChange={(v) => set({ objetivo: v })} />
        <Segmented label="Alimentação" options={DIETAS} value={n.dieta} onChange={(v) => set({ dieta: v })} />
        <div>
          <p className="mb-1.5 text-xs font-semibold text-muted">Nível de atividade</p>
          <div className="space-y-1.5" role="radiogroup" aria-label="Nível de atividade">
            {Object.entries(ATIVIDADES).map(([v, o]) => (
              <button
                key={v}
                type="button"
                role="radio"
                aria-checked={n.atividade === v}
                onClick={() => set({ atividade: v })}
                className={`flex min-h-[3rem] w-full items-center justify-between rounded-xl border px-3 text-left text-sm ${n.atividade === v ? 'border-accent bg-accent/10' : 'border-line bg-bg'}`}
              >
                <span className={`font-semibold ${n.atividade === v ? 'text-accent' : 'text-white'}`}>{o.label}</span>
                <span className="text-xs text-muted">{o.desc}</span>
              </button>
            ))}
          </div>
        </div>
        <div>
          <p className="mb-1.5 text-xs font-semibold text-muted">Restrições (opcional)</p>
          <div className="flex flex-wrap gap-2">
            {Object.entries(RESTRICOES).map(([k, l]) => (
              <button
                key={k}
                type="button"
                aria-pressed={n.restricoes.includes(k)}
                onClick={() => toggleRestricao(k)}
                className={`h-10 rounded-full border px-4 text-sm font-semibold ${n.restricoes.includes(k) ? 'border-accent bg-accent text-bg' : 'border-line bg-bg text-white'}`}
              >
                {l}
              </button>
            ))}
          </div>
        </div>
        </div>
      </details>
      <Secao titulo="Exemplo de dia" Icon={Salad} aberta={!!r && !r.bloqueio}>
        <ul className="space-y-3">
          {exemploDia(n.dieta, n.restricoes).map((m) => (
            <li key={m.refeicao}>
              <p className="text-sm font-bold text-white">{m.refeicao}</p>
              <p className="text-sm leading-snug text-muted">{m.itens}</p>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-muted">Ajuste as porções para chegar perto das suas metas. Não precisa ser exato todo dia: a média da semana é o que conta.</p>
      </Secao>

      <Secao titulo={`Fontes de proteína (${DIETAS[n.dieta].label.toLowerCase()})`} Icon={Leaf}>
        <ul className="divide-y divide-line">
          {fontesProteina(n.dieta, n.restricoes).map((f) => (
            <li key={f.nome} className="flex items-center justify-between gap-3 py-2 text-sm">
              <span className="min-w-0">
                <span className="block text-white">{f.nome}</span>
                <span className="block text-xs text-muted">{f.porcao}{f.nota ? ` · ${f.nota}` : ''}</span>
              </span>
              <span className="shrink-0 font-bold tabular-nums text-accent">{f.prot} g</span>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-xs text-muted">Valores aproximados; confira o rótulo do produto.</p>
        {n.dieta === 'vegano' && (
          <p className="mt-2 text-xs text-muted">Misture fontes ao longo do dia (ex.: arroz com feijão, tofu, lentilha) para ter todos os aminoácidos essenciais.</p>
        )}
      </Secao>

      {n.dieta !== 'onivoro' && (
        <Secao titulo="Nutrientes que pedem atenção" Icon={AlertTriangle}>
          <ul className="space-y-3">
            {nutrientesAtencao(n.dieta).map((x) => (
              <li key={x.nome}>
                <p className="text-sm font-bold text-white">{x.nome}</p>
                <p className="text-sm leading-snug text-muted">{x.texto}</p>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-muted">Faça exames de sangue periodicamente (B12, ferritina, vitamina D).</p>
        </Secao>
      )}

      <Secao titulo="Dicas para o dia de treino" Icon={Flame}>
        <ul className="list-disc space-y-2 pl-5 text-sm leading-snug text-muted">
          <li><span className="text-white">Distribua a proteína</span> em 4 a 5 refeições, a cada 3–4 horas, com 20–40 g em cada.</li>
          <li><span className="text-white">Pré-treino:</span> 1 a 2 horas antes, uma refeição com carboidrato e um pouco de proteína (ex.: banana com aveia e iogurte).</li>
          <li><span className="text-white">Pós-treino:</span> uma refeição com proteína e carboidrato nas horas seguintes. Não precisa ser imediato.</li>
          <li><span className="text-white">Hidratação:</span> beba água ao longo do dia e cerca de 0,5 L a mais por hora de treino. Urina clara é um bom sinal.</li>
          <li><span className="text-white">Suplementos:</span> não são obrigatórios. Creatina e proteína em pó podem ajudar a bater as metas; converse com um profissional antes.</li>
          <li><span className="text-white">Peso na balança</span> oscila de um dia para outro. Compare médias semanais e ajuste ~100–200 kcal se não houver mudança em 2–3 semanas.</li>
        </ul>
      </Secao>

      <p className="text-center text-xs leading-relaxed text-muted">
        Estimativas para adultos saudáveis. Não substituem a avaliação de um nutricionista, principalmente em caso de gestação, doenças ou uso de medicamentos.
      </p>
    </div>
  );
}
