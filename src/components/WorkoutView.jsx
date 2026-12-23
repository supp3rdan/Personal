import { useState } from 'react';
import { ArrowLeft, Check, Flag, Pencil, Plus, Sparkles } from 'lucide-react';
import ExerciseCard from './ExerciseCard.jsx';
import { montarSessao, planoAtual, proximoTreino, reducer, treinoPorId, useStore, workoutStats } from '../state/store.jsx';
import { NIVEIS } from '../lib/labels.js';
import { useWakeLock } from '../lib/hooks.js';

export default function WorkoutView({ treino, onBack, onSwitch, onOpen, onToast, onAddExercise, onEvolucao }) {
  const { state, dispatch } = useStore();
  const [editando, setEditando] = useState(false);
  const plano = planoAtual(state);
  const info = treinoPorId(state, treino);
  const { slots, total, feitas, pct } = workoutStats(state, treino);
  const proximo = proximoTreino(state).id;

  useWakeLock(feitas > 0 && pct < 100);

  const finalizar = () => {
    if (feitas === 0) { onToast('Marque pelo menos uma série antes de finalizar.'); return; }
    if (pct < 100 && !window.confirm(`Você fez ${pct}% do treino. Finalizar mesmo assim?`)) return;
    const acaoFinal = { type: 'finalizar', sessao: montarSessao(state, treino) };
    const recordes = acaoFinal.sessao.itens.filter((i) => i.recorde).length;
    const depois = proximoTreino(reducer(state, acaoFinal));
    dispatch(acaoFinal);
    onToast(`Treino ${info.letra} concluído!${recordes ? ` ${recordes} ${recordes === 1 ? 'recorde novo' : 'recordes novos'}.` : ''} Próximo: Treino ${depois.letra}.`);
    onBack();
  };

  return (
    <div className="space-y-3">
      <div className="sticky top-[var(--header-h)] z-20 -mx-4 border-b border-line bg-bg/95 px-4 pb-3 pt-2 backdrop-blur">
        <div className="flex items-center gap-1">
          <button type="button" onClick={onBack} className="-ml-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white active:bg-line" aria-label="Voltar para os treinos">
            <ArrowLeft size={22} />
          </button>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold uppercase tracking-wide text-accent">Treino {info.letra}</p>
            <h2 className="text-lg font-black leading-tight text-white">{info.nome}</h2>
            <p className="text-xs text-muted">{feitas} de {total} séries · nível {NIVEIS[state.nivel]}</p>
          </div>
          <span className="pl-2 text-xl font-black tabular-nums text-accent" aria-hidden="true">{pct}%</span>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-line" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Progresso do treino">
          <div className={`h-full rounded-full transition-[width] duration-200 ${pct === 100 ? 'bg-success' : 'bg-accent'}`} style={{ width: `${pct}%` }} />
        </div>
        {/* troca rápida entre treinos sem voltar à tela inicial */}
        {plano.length > 1 && <div className="mt-3 grid auto-cols-fr grid-flow-col gap-1 rounded-xl bg-card p-1" role="tablist" aria-label="Escolher treino">
          {plano.map(({ id: t, letra, nome }) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={t === treino}
              aria-label={`Treino ${letra}: ${nome}`}
              onClick={() => onSwitch(t)}
              className={`relative h-9 rounded-lg text-sm font-bold transition-colors ${t === treino ? 'bg-line text-white' : 'text-muted'}`}
            >
              {plano.length <= 3 ? `Treino ${letra}` : letra}
              {t === proximo && t !== treino && <span className="absolute right-2 top-1.5 h-1.5 w-1.5 rounded-full bg-accent" aria-hidden="true" />}
            </button>
          ))}
        </div>}
      </div>

      <div className="flex min-h-11 items-center justify-between gap-2">
        {proximo === treino && feitas === 0 && !editando ? (
          <p className="flex items-center gap-2 text-sm font-semibold text-accent">
            <Sparkles size={16} aria-hidden="true" /> Este é o seu próximo treino.
          </p>
        ) : <span />}
        {slots.length > 0 && (
          <button type="button" onClick={() => setEditando((v) => !v)} aria-pressed={editando} className={`flex h-11 shrink-0 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold ${editando ? 'bg-accent text-bg' : 'text-muted active:bg-line'}`}>
            {editando ? <><Check size={16} aria-hidden="true" /> Pronto</> : <><Pencil size={15} aria-hidden="true" /> Editar</>}
          </button>
        )}
      </div>

      {slots.length === 0 && (
        <p className="rounded-2xl border border-dashed border-line p-6 text-center text-muted">Este treino está vazio. Adicione exercícios pela Biblioteca.</p>
      )}

      <div className="space-y-3">
        {slots.map(({ slotId, ex }, i) => (
          <ExerciseCard
            key={slotId}
            ex={ex}
            slotId={slotId}
            treino={treino}
            ordem={i + 1}
            total={slots.length}
            editando={editando}
            onOpen={(e, sid, swap) => onOpen({ ex: e, slotId: sid, treino, swap })}
            onRemove={(e) => { dispatch({ type: 'remover', treino, slotId }); onToast(`${e.nome} removido do Treino ${info.letra}.`); }}
            onMove={(dir) => dispatch({ type: 'moverExercicio', treino, slotId, dir })}
            onEvolucao={onEvolucao}
          />
        ))}
      </div>

      <button type="button" onClick={onAddExercise} className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl text-sm font-bold text-accent active:bg-accent/10">
        <Plus size={18} aria-hidden="true" /> Adicionar exercício
      </button>

      {slots.length > 0 && !editando && (
        <button type="button" onClick={finalizar} className={`flex h-14 w-full items-center justify-center gap-2 rounded-2xl text-lg font-black ${pct === 100 ? 'bg-success text-bg' : 'border border-line bg-card text-white'}`}>
          <Flag size={20} aria-hidden="true" /> Finalizar treino
        </button>
      )}
    </div>
  );
}
