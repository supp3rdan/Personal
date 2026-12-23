import { useState } from 'react';
import { ArrowDown, ArrowUp, Check, ChevronRight, Clock, Pencil, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { MAX_TREINOS, planoAtual, proximoTreino, useStore, workoutStats } from '../state/store.jsx';
import { NIVEIS } from '../lib/labels.js';
import { formatDate } from '../lib/text.js';

function WorkoutCard({ info, onStart }) {
  const { state } = useStore();
  const treino = info.id;
  const st = workoutStats(state, treino);
  const proximo = proximoTreino(state).id === treino;
  const emAndamento = st.feitas > 0;

  let status = st.ultimaData ? `Último: ${formatDate(st.ultimaData)}` : 'Ainda não feito';
  if (emAndamento) status = `Em andamento · ${st.pct}%`;

  return (
    <button
      type="button"
      onClick={() => onStart(treino)}
      className={`flex w-full items-center gap-4 rounded-2xl border p-4 text-left transition-colors active:bg-line ${
        proximo ? 'border-accent/60 bg-accent/5' : 'border-line bg-card'
      }`}
      aria-label={`Abrir Treino ${info.letra}: ${info.nome}`}
    >
      <span className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-3xl font-black ${proximo ? 'bg-accent text-bg' : 'bg-line text-white'}`}>
        {info.letra}
      </span>
      <span className="min-w-0 flex-1">
        {proximo && <span className="mb-0.5 block text-xs font-bold uppercase tracking-wide text-accent">Próximo treino</span>}
        <span className="block text-lg font-bold leading-tight text-white">{info.nome}</span>
        <span className="mt-1 flex items-center gap-1.5 text-sm text-muted">
          {st.exercicios} {st.exercicios === 1 ? 'exercício' : 'exercícios'} · <Clock size={13} aria-hidden="true" /> ~{st.minutos} min
        </span>
        <span className={`mt-0.5 block text-xs ${emAndamento ? 'font-semibold text-success' : 'text-muted'}`}>{status}</span>
        {emAndamento && (
          <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-line" aria-hidden="true">
            <span className="block h-full rounded-full bg-success" style={{ width: `${st.pct}%` }} />
          </span>
        )}
      </span>
      <ChevronRight className="shrink-0 text-muted" size={22} aria-hidden="true" />
    </button>
  );
}

function EditorCard({ info, pos, total, onToast }) {
  const { dispatch } = useStore();
  const [nome, setNome] = useState(info.nome);
  const salvar = () => {
    if (!nome.trim()) { setNome(info.nome); return; }
    if (nome.trim() !== info.nome) dispatch({ type: 'treinoRenomear', id: info.id, nome });
  };
  const excluir = () => {
    if (!window.confirm(`Excluir o Treino ${info.letra} (${info.nome})? O histórico dele continua guardado.`)) return;
    dispatch({ type: 'treinoExcluir', id: info.id });
    onToast('Treino excluído.');
  };
  const botao = 'flex h-12 flex-1 items-center justify-center rounded-xl bg-line text-white disabled:opacity-30';
  return (
    <div className="rounded-2xl border border-line bg-card p-3">
      <label className="flex items-center gap-3">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-line text-2xl font-black text-white">{info.letra}</span>
        <span className="sr-only">Nome do Treino {info.letra}</span>
        <input value={nome} maxLength={40} onChange={(e) => setNome(e.target.value)} onBlur={salvar} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} className="h-12 w-full min-w-0 rounded-xl border border-line bg-bg px-3 text-base font-semibold text-white focus:border-accent focus:outline-none" />
      </label>
      <div className="mt-2 flex gap-2">
        <button type="button" disabled={pos === 0} onClick={() => dispatch({ type: 'treinoMover', id: info.id, dir: -1 })} className={botao} aria-label={`Subir Treino ${info.letra}`}><ArrowUp size={20} /></button>
        <button type="button" disabled={pos === total - 1} onClick={() => dispatch({ type: 'treinoMover', id: info.id, dir: 1 })} className={botao} aria-label={`Descer Treino ${info.letra}`}><ArrowDown size={20} /></button>
        <button type="button" disabled={total === 1} onClick={excluir} className="flex h-12 flex-1 items-center justify-center rounded-xl border border-red-500/40 text-red-300 disabled:opacity-30" aria-label={`Excluir Treino ${info.letra}`}><Trash2 size={18} /></button>
      </div>
    </div>
  );
}

export default function HomeView({ onStart, onToast }) {
  const { state, dispatch } = useStore();
  const [editando, setEditando] = useState(false);
  const plano = planoAtual(state);
  const letras = plano.map((t) => t.letra);

  const criar = () => dispatch({ type: 'treinoCriar', id: `t${Date.now().toString(36)}`, nome: 'Novo treino' });
  const restaurar = () => {
    if (!window.confirm('Voltar para a divisão ABC original deste perfil? Seus treinos personalizados serão perdidos. Histórico e cargas continuam guardados.')) return;
    dispatch({ type: 'planoPadrao' });
    setEditando(false);
    onToast('Divisão original restaurada.');
  };
  return (
    <div className="space-y-4 pt-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-2xl font-black text-white">Seus treinos</h2>
          <p className="text-sm text-muted">
            {editando ? 'Mude nomes e ordem. Os exercícios você edita dentro de cada treino.' : plano.length > 1 ? `Siga a sequência ${letras.join(' → ')} e recomece.` : 'Repita este treino.'}
          </p>
        </div>
        <button type="button" onClick={() => setEditando((v) => !v)} aria-pressed={editando} className={`flex h-11 shrink-0 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold ${editando ? 'bg-accent text-bg' : 'text-muted active:bg-line'}`}>
          {editando ? <><Check size={16} aria-hidden="true" /> Pronto</> : <><Pencil size={15} aria-hidden="true" /> Editar</>}
        </button>
      </div>

      <div className="space-y-3">
        {plano.map((t, i) => (editando
          ? <EditorCard key={t.id} info={t} pos={i} total={plano.length} onToast={onToast} />
          : <WorkoutCard key={t.id} info={t} onStart={onStart} />))}
        {editando && (
          <>
            <button type="button" disabled={plano.length >= MAX_TREINOS} onClick={criar} className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent/15 text-sm font-bold text-accent disabled:opacity-40">
              <Plus size={18} aria-hidden="true" /> {plano.length >= MAX_TREINOS ? `Limite de ${MAX_TREINOS} treinos` : 'Criar treino'}
            </button>
            <button type="button" onClick={restaurar} className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl text-sm font-semibold text-muted">
              <RotateCcw size={16} aria-hidden="true" /> Restaurar divisão original
            </button>
          </>
        )}
      </div>

      <div>
        <h3 className="mb-2 text-sm font-semibold text-muted">Nível</h3>
        <div className="grid grid-cols-3 gap-1 rounded-xl bg-card p-1" role="radiogroup" aria-label="Nível de experiência">
          {Object.entries(NIVEIS).map(([v, l]) => (
            <button
              key={v}
              type="button"
              role="radio"
              aria-checked={state.nivel === v}
              onClick={() => dispatch({ type: 'nivel', value: v })}
              className={`h-11 rounded-lg text-sm font-semibold transition-colors ${state.nivel === v ? 'bg-accent text-bg' : 'text-muted'}`}
            >
              {l}
            </button>
          ))}
        </div>
        <p className="mt-2 text-xs text-muted">O nível ajusta séries e repetições de todos os exercícios.</p>
      </div>
    </div>
  );
}
