import { useMemo, useState } from 'react';
import { CalendarCheck, ChevronRight, TrendingUp, Trophy } from 'lucide-react';
import { nomeDoExercicio, useStore } from '../state/store.jsx';
import { WORKOUTS } from '../data/workouts.js';
import { evolucaoDe, formatNum, recordesDe, seriesDoItem, textoSerie } from '../lib/progresso.js';

const PAGINA = 30;

const fmt = (iso) => {
  const d = new Date(iso);
  const t = d.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: 'short', ...(d.getFullYear() !== new Date().getFullYear() && { year: 'numeric' }) });
  return t.charAt(0).toUpperCase() + t.slice(1);
};

function Vazio({ Icon, children }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-line p-8 text-center">
      <Icon className="text-muted" size={32} aria-hidden="true" />
      <p className="text-muted">{children}</p>
    </div>
  );
}

function Treinos({ onEvolucao }) {
  const { state } = useStore();
  const [limite, setLimite] = useState(PAGINA);
  const [aberto, setAberto] = useState(null);
  const sessoes = state.historico;
  if (!sessoes.length) return <Vazio Icon={CalendarCheck}>Quando você finalizar um treino, ele aparece aqui com as cargas de cada série.</Vazio>;

  return (
    <>
      <ul className="space-y-2">
        {sessoes.slice(0, limite).map((h) => {
          const feitos = h.itens.filter((i) => i.series > 0);
          const recordes = feitos.filter((i) => i.recorde).length;
          const letra = h.letra || h.treino;
          const nome = h.nome || WORKOUTS[h.perfil]?.[h.treino]?.nome || `Treino ${letra}`;
          const expandido = aberto === h.data;
          return (
            <li key={h.data} className="rounded-2xl border border-line bg-card">
              <button type="button" onClick={() => setAberto(expandido ? null : h.data)} aria-expanded={expandido} className="flex w-full items-center gap-3 p-3 text-left">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-line text-lg font-black text-white">{letra}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-bold text-white">{nome}</span>
                  <span className="block text-xs text-muted">{fmt(h.data)} · {feitos.length} {feitos.length === 1 ? 'exercício' : 'exercícios'}</span>
                </span>
                {recordes > 0 && <span className="flex shrink-0 items-center gap-1 text-xs font-bold text-amber-300"><Trophy size={14} aria-hidden="true" /> {recordes} <span className="sr-only">{recordes === 1 ? 'recorde' : 'recordes'}</span></span>}
                <ChevronRight size={18} className={`shrink-0 text-muted transition-transform ${expandido ? 'rotate-90' : ''}`} aria-hidden="true" />
              </button>
              {expandido && (
                <ul className="divide-y divide-line border-t border-line px-3">
                  {feitos.map((i) => (
                    <li key={i.id}>
                      <button type="button" onClick={() => onEvolucao(i.id)} className="w-full py-2 text-left">
                        <span className="flex items-center gap-1.5 text-sm font-semibold text-white">
                          {nomeDoExercicio(state, i.id, i.nome)}
                          {i.recorde && <Trophy size={13} className="shrink-0 text-amber-300" aria-label="Recorde" />}
                        </span>
                        <span className="block text-xs leading-relaxed text-muted">
                          {seriesDoItem(i).map((s) => textoSerie(s, i.un === 's')).join(' · ') || `${i.series} ${i.series === 1 ? 'série' : 'séries'}`}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
      {sessoes.length > limite && (
        <button type="button" onClick={() => setLimite((l) => l + PAGINA)} className="h-12 w-full rounded-xl border border-line bg-card font-semibold text-white">
          Mostrar mais ({sessoes.length - limite} restantes)
        </button>
      )}
    </>
  );
}

function Evolucao({ onEvolucao }) {
  const { state } = useStore();
  const linhas = useMemo(() => {
    const vistos = new Map(); // o histórico vem do mais novo para o mais antigo: a ordem já é a dos feitos por último
    for (const h of state.historico) for (const i of h.itens) if (i.series > 0 && !vistos.has(i.id)) vistos.set(i.id, i);
    return [...vistos.values()].map((i) => {
      const pontos = evolucaoDe(state.historico, i.id);
      return { item: i, vezes: pontos.length, pontos, rec: recordesDe(pontos) };
    }).filter((l) => l.vezes > 0);
  }, [state.historico]);

  if (!linhas.length) return <Vazio Icon={TrendingUp}>Finalize treinos com carga ou repetições para ver recordes e gráficos por exercício.</Vazio>;
  return (
    <ul className="space-y-2">
      {linhas.map(({ item, vezes, pontos, rec }) => {
        const m = rec.kg ? 'kg' : 'reps';
        const un = m === 'kg' ? ' kg' : item.un === 's' ? ' s' : ' reps';
        const com = pontos.filter((p) => p[m] != null);
        const dif = com.length > 1 ? Math.round((com[com.length - 1][m] - com[0][m]) * 10) / 10 : null;
        return (
          <li key={item.id}>
            <button type="button" onClick={() => onEvolucao(item.id)} className="flex w-full items-center gap-3 rounded-2xl border border-line bg-card p-3 text-left active:border-accent">
              <span className="min-w-0 flex-1">
                <span className="block truncate font-bold text-white">{nomeDoExercicio(state, item.id, item.nome)}</span>
                <span className="block text-xs text-muted">
                  {vezes} {vezes === 1 ? 'treino' : 'treinos'}
                  {dif != null && dif !== 0 && ` · ${dif > 0 ? '+' : '−'}${formatNum(Math.abs(dif))}${un} desde o início`}
                </span>
              </span>
              {rec[m] && <span className="flex shrink-0 items-center gap-1 text-sm font-bold text-white"><Trophy size={14} className="text-amber-300" aria-label="Recorde" /> {formatNum(rec[m].valor)}{un}</span>}
              <ChevronRight size={18} className="shrink-0 text-muted" aria-hidden="true" />
            </button>
          </li>
        );
      })}
    </ul>
  );
}

export default function HistoryView({ onEvolucao }) {
  const { state } = useStore();
  const [aba, setAba] = useState('treinos');
  const seteDias = Date.now() - 7 * 864e5;
  const naSemana = state.historico.filter((h) => new Date(h.data).getTime() >= seteDias).length;

  return (
    <div className="space-y-4 pt-4">
      <div>
        <h2 className="text-2xl font-black text-white">Histórico</h2>
        <p className="text-sm text-muted">{naSemana} {naSemana === 1 ? 'treino' : 'treinos'} nos últimos 7 dias · {state.historico.length} no total</p>
      </div>
      <div className="grid grid-cols-2 gap-1 rounded-xl bg-card p-1" role="group" aria-label="O que mostrar">
        {[['treinos', 'Treinos'], ['evolucao', 'Evolução']].map(([v, l]) => (
          <button key={v} type="button" aria-pressed={aba === v} onClick={() => setAba(v)} className={`h-11 rounded-lg text-sm font-semibold ${aba === v ? 'bg-line text-white' : 'text-muted'}`}>{l}</button>
        ))}
      </div>
      {aba === 'treinos' ? <Treinos onEvolucao={onEvolucao} /> : <Evolucao onEvolucao={onEvolucao} />}
    </div>
  );
}
