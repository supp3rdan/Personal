import { ArrowDown, ArrowUp, Check, Info, Minus, Plus, Repeat, Timer as TimerIcon, Trash2, TrendingUp } from 'lucide-react';
import ExerciseMedia from './ExerciseMedia.jsx';
import { MUSCULOS } from '../lib/labels.js';
import { prescribe, repsLabel } from '../lib/prescription.js';
import { formatNum, sugestaoDeCarga, textoSerie } from '../lib/progresso.js';
import { formatDate } from '../lib/text.js';
import { serieSugerida, useStore } from '../state/store.jsx';
import { useTimer } from '../state/timer.jsx';

function Stepper({ label, value, onChange, step, placeholder }) {
  const bump = (d) => onChange(Math.max(0, Math.round((Number(value ?? placeholder ?? 0) + d) * 10) / 10));
  return (
    <div className="flex h-12 min-w-0 flex-1 items-center rounded-xl border border-line bg-bg">
      <button type="button" onClick={() => bump(-step)} className="flex h-12 w-9 shrink-0 items-center justify-center text-muted active:text-accent" aria-label={`Diminuir ${label}`}>
        <Minus size={16} />
      </button>
      <input
        type="number"
        inputMode="decimal"
        step="any"
        min="0"
        value={value ?? ''}
        placeholder={placeholder != null ? String(placeholder) : '–'}
        onChange={(e) => onChange(e.target.value === '' ? null : Math.max(0, Number(e.target.value)))}
        className="h-12 w-full min-w-0 bg-transparent text-center text-lg font-bold tabular-nums text-white placeholder:text-muted/60 focus:outline-none"
        aria-label={label}
      />
      <button type="button" onClick={() => bump(step)} className="flex h-12 w-9 shrink-0 items-center justify-center text-muted active:text-accent" aria-label={`Aumentar ${label}`}>
        <Plus size={16} />
      </button>
    </div>
  );
}

const acao = 'flex h-11 items-center gap-1 rounded-lg px-2 text-xs font-semibold';

export default function ExerciseCard({ ex, slotId, treino, ordem, total, editando, onOpen, onRemove, onMove, onEvolucao }) {
  const { state, dispatch } = useStore();
  const timer = useTimer();
  const p = prescribe(ex, state.nivel);
  const checks = state.checks?.[state.perfil]?.[treino]?.[ex.id] || [];
  const feitas = Array.from({ length: p.series }, (_, i) => !!checks[i]);
  const concluidas = feitas.filter(Boolean).length;
  const completo = concluidas === p.series;
  const carga = state.cargas[ex.id] || {};
  const ultima = carga.ultima;
  const segundos = p.unidade === 's';
  const comCarga = !segundos && ex.equipamento !== 'peso-corporal';
  const dica = comCarga && !completo ? sugestaoDeCarga(ex, state.nivel, ultima) : null;

  const toggle = (idx) => {
    const marcando = !feitas[idx];
    dispatch({ type: 'toggleSerie', treino, exId: ex.id, idx, total: p.series });
    if (marcando && navigator.vibrate && state.config.vibrar) navigator.vibrate(30);
    // descanso automático, exceto depois da última série do exercício
    const fimDoExercicio = marcando && concluidas + 1 === p.series;
    if (marcando && state.config.autoDescanso && !fimDoExercicio) timer.start(p.descansoSeg, ex.nome);
  };
  const mudar = (idx, value) => dispatch({ type: 'serie', exId: ex.id, idx, value });

  return (
    <article className={`rounded-2xl border bg-card p-3 transition-colors ${completo ? 'border-success/60' : 'border-line'}`}>
      <button type="button" onClick={() => onOpen(ex, slotId)} className="flex w-full items-start gap-3 text-left" aria-label={`Ver detalhes de ${ex.nome}`}>
        <ExerciseMedia ex={ex} className="h-16 w-16 shrink-0 rounded-xl" />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 text-xs font-medium text-muted">
            <span>{ordem}.</span>
            <span>{MUSCULOS[ex.musculoPrincipal] || ex.musculoPrincipal}</span>
            {completo && <Check size={16} className="ml-auto text-success" aria-label="Exercício concluído" />}
          </div>
          <h3 className="mt-0.5 text-base font-bold leading-snug text-white">{ex.nome}</h3>
          <p className="mt-1 flex items-center gap-3 text-sm">
            <span className="font-bold text-accent">{p.series} × {repsLabel(p)}</span>
            <span className="flex items-center gap-1 text-muted"><TimerIcon size={13} aria-hidden="true" />{p.descansoSeg}s</span>
          </p>
        </div>
        <Info size={18} className="mt-0.5 shrink-0 text-muted/70" aria-hidden="true" />
      </button>

      {editando ? (
        <div className="mt-3 flex gap-2">
          <button type="button" disabled={ordem === 1} onClick={() => onMove(-1)} className="flex h-12 flex-1 items-center justify-center rounded-xl bg-line text-white disabled:opacity-30" aria-label={`Subir ${ex.nome}`}><ArrowUp size={20} /></button>
          <button type="button" disabled={ordem === total} onClick={() => onMove(1)} className="flex h-12 flex-1 items-center justify-center rounded-xl bg-line text-white disabled:opacity-30" aria-label={`Descer ${ex.nome}`}><ArrowDown size={20} /></button>
          <button type="button" onClick={() => onRemove(ex)} className="flex h-12 flex-1 items-center justify-center gap-1 rounded-xl border border-red-500/40 text-sm font-semibold text-red-300" aria-label={`Remover ${ex.nome}`}><Trash2 size={16} aria-hidden="true" /> Remover</button>
        </div>
      ) : (
        <>
          {dica && (
            <div className="mt-3 flex items-center gap-2 rounded-xl bg-bg px-3 py-2 text-sm">
              <p className="min-w-0 flex-1 leading-snug text-muted">
                {dica.tipo === 'subir'
                  ? <><span className="font-bold text-white">Suba para {formatNum(dica.kg)} kg.</span> Você completou todas as séries no topo da faixa.</>
                  : <><span className="font-bold text-white">Mantenha {formatNum(dica.kg)} kg</span> e busque {dica.reps} reps em todas as {p.series} séries.</>}
              </p>
              {dica.tipo === 'subir' && (
                <button type="button" onClick={() => dispatch({ type: 'aplicarCarga', treino, exId: ex.id, total: p.series, kg: dica.kg })} className="h-10 shrink-0 rounded-lg bg-accent/15 px-3 font-bold text-accent active:bg-accent active:text-bg">Usar</button>
              )}
            </div>
          )}

          <div className="mt-3 flex gap-2 text-center text-xs font-medium text-muted" aria-hidden="true">
            <span className="w-12 shrink-0">Série</span>
            {comCarga && <span className="flex-1">Carga (kg)</span>}
            <span className="flex-1">{segundos ? 'Tempo (s)' : 'Repetições'}</span>
          </div>
          <div className="mt-1 space-y-2">
            {feitas.map((ok, i) => {
              const s = carga.atual?.[i] || {};
              const sug = serieSugerida(carga, i);
              return (
                <div key={i} className="flex gap-2" role="group" aria-label={`Série ${i + 1}`}>
                  <button
                    type="button"
                    onClick={() => toggle(i)}
                    aria-pressed={ok}
                    aria-label={`Série ${i + 1}${ok ? ' concluída' : ''}`}
                    className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border text-base font-bold transition-colors ${
                      ok ? 'border-success bg-success text-bg' : 'border-line bg-bg text-white active:border-accent'
                    }`}
                  >
                    {ok ? <Check size={20} strokeWidth={3} /> : i + 1}
                  </button>
                  {comCarga && <Stepper label={`carga da série ${i + 1}, em kg`} step={ex.equipamento === 'halteres' ? 1 : 2.5} value={s.kg} placeholder={sug.kg} onChange={(kg) => mudar(i, { kg })} />}
                  <Stepper label={segundos ? `tempo da série ${i + 1}, em segundos` : `repetições da série ${i + 1}`} step={segundos ? 5 : 1} value={s.reps} placeholder={sug.reps} onChange={(reps) => mudar(i, { reps })} />
                </div>
              );
            })}
          </div>

          <p className="mt-2 text-xs leading-relaxed text-muted">
            {ultima ? <>Última vez ({formatDate(ultima.data)}): <span className="text-white">{ultima.series.map((s) => textoSerie(s, segundos)).join(' · ')}</span></> : 'Sem registro anterior'}
          </p>
          <div className="-mx-2 flex justify-between">
            <button type="button" onClick={() => onEvolucao(ex.id)} className={`${acao} text-muted active:bg-line`}><TrendingUp size={14} aria-hidden="true" /> Evolução</button>
            <button type="button" onClick={() => onOpen(ex, slotId, true)} className={`${acao} text-accent active:bg-accent/10`}><Repeat size={14} aria-hidden="true" /> Trocar</button>
          </div>
        </>
      )}
    </article>
  );
}
