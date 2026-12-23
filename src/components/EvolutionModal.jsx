import { useMemo, useRef, useState } from 'react';
import { Trophy } from 'lucide-react';
import Modal from './Modal.jsx';
import { exercicio, nomeDoExercicio, useStore } from '../state/store.jsx';
import { evolucaoDe, formatNum, recordesDe, textoSerie } from '../lib/progresso.js';
import { formatDate } from '../lib/text.js';

const MEDIDAS = {
  kg: { aba: 'Carga', titulo: 'Maior carga do treino (kg)', un: ' kg' },
  rm: { aba: '1RM est.', titulo: '1RM estimada (kg)', un: ' kg' },
  volume: { aba: 'Volume', titulo: 'Volume do treino (kg × reps)', un: ' kg' },
  reps: { aba: 'Reps', titulo: 'Maior número de repetições', un: ' reps' },
};

const W = 340;
const H = 180;
const M = { t: 24, r: 16, b: 26, l: 44 };

/** Escala com passos "redondos" (1, 2, 2,5 ou 5 × 10ⁿ). */
function escala(min, max) {
  const folga = max === min ? Math.max(1, max * 0.1) : (max - min) * 0.1;
  const de = Math.max(0, min - folga);
  const bruto = (max + folga - de) / 3;
  const pot = 10 ** Math.floor(Math.log10(bruto));
  const passo = [1, 2, 2.5, 5, 10].map((m) => m * pot).find((p) => p >= bruto);
  const ini = Math.floor(de / passo) * passo;
  const marcas = [];
  for (let v = ini; v < max + folga + passo; v += passo) marcas.push(Math.round(v * 100) / 100);
  return marcas;
}

function Grafico({ pontos, medida, un }) {
  const [sel, setSel] = useState(pontos.length - 1);
  const ref = useRef(null);
  const valores = pontos.map((p) => p[medida]);
  const marcas = escala(Math.min(...valores), Math.max(...valores));
  const [y0, y1] = [marcas[0], marcas[marcas.length - 1]];
  const tempos = pontos.map((p) => Date.parse(p.data));
  const vao = tempos[tempos.length - 1] - tempos[0];
  const x = (i) => (vao ? M.l + ((tempos[i] - tempos[0]) / vao) * (W - M.l - M.r) : (M.l + W - M.r) / 2);
  const y = (v) => M.t + (1 - (v - y0) / (y1 - y0)) * (H - M.t - M.b);
  const atual = Math.min(sel, pontos.length - 1);

  const escolher = (e) => {
    const box = ref.current.getBoundingClientRect();
    const px = ((e.clientX - box.left) / box.width) * W;
    let melhor = 0;
    pontos.forEach((_, i) => { if (Math.abs(x(i) - px) < Math.abs(x(melhor) - px)) melhor = i; });
    setSel(melhor);
  };
  const tecla = (e) => {
    if (e.key === 'ArrowLeft') setSel(Math.max(0, atual - 1));
    else if (e.key === 'ArrowRight') setSel(Math.min(pontos.length - 1, atual + 1));
    else return;
    e.preventDefault();
  };
  const ancora = x(atual) > W - 90 ? 'end' : x(atual) < M.l + 50 ? 'start' : 'middle';

  return (
    <svg
      ref={ref}
      viewBox={`0 0 ${W} ${H}`}
      className="w-full touch-pan-y select-none"
      role="slider"
      tabIndex={0}
      aria-label="Gráfico de evolução. Use as setas para percorrer os treinos."
      aria-valuemin={1}
      aria-valuemax={pontos.length}
      aria-valuenow={atual + 1}
      aria-valuetext={`${formatDate(pontos[atual].data)}: ${formatNum(valores[atual])}${un}`}
      onPointerDown={escolher}
      onPointerMove={escolher}
      onKeyDown={tecla}
    >
      {marcas.map((v) => (
        <g key={v}>
          <line x1={M.l} x2={W - M.r} y1={y(v)} y2={y(v)} stroke="#232C38" strokeWidth="1" />
          <text x={M.l - 6} y={y(v) + 4} textAnchor="end" fontSize="11" fill="#9AA7B6">{formatNum(v)}</text>
        </g>
      ))}
      <text x={x(0)} y={H - 8} textAnchor={vao ? 'start' : 'middle'} fontSize="11" fill="#9AA7B6">{formatDate(pontos[0].data)}</text>
      {vao > 0 && <text x={W - M.r} y={H - 8} textAnchor="end" fontSize="11" fill="#9AA7B6">{formatDate(pontos[pontos.length - 1].data)}</text>}
      <line x1={x(atual)} x2={x(atual)} y1={M.t} y2={H - M.b} stroke="#9AA7B6" strokeWidth="1" />
      <polyline points={pontos.map((_, i) => `${x(i)},${y(valores[i])}`).join(' ')} fill="none" stroke="rgb(var(--accent))" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      {pontos.length <= 20 && pontos.map((p, i) => <circle key={p.data} cx={x(i)} cy={y(valores[i])} r="4" fill="rgb(var(--accent))" stroke="#141A22" strokeWidth="2" />)}
      <circle cx={x(atual)} cy={y(valores[atual])} r="6" fill="rgb(var(--accent))" stroke="#141A22" strokeWidth="2" />
      <text x={x(atual)} y={14} textAnchor={ancora} fontSize="13" fontWeight="700" fill="#FFFFFF">
        {formatNum(valores[atual])}{un} · {formatDate(pontos[atual].data)}
      </text>
    </svg>
  );
}

export default function EvolutionModal({ exId, onClose }) {
  const { state } = useStore();
  const [medida, setMedida] = useState('kg');
  const pontos = useMemo(() => (exId ? evolucaoDe(state.historico, exId) : []), [state.historico, exId]);
  if (!exId) return <Modal open={false} onClose={onClose} />;

  const item = state.historico.flatMap((h) => h.itens).find((i) => i.id === exId);
  const segundos = item?.un === 's' || exercicio(state, exId)?.prescricao?.unidade === 's';
  const info = (m) => (m === 'reps' && segundos ? { aba: 'Tempo', titulo: 'Maior tempo (s)', un: ' s' } : MEDIDAS[m]);
  const abas = Object.keys(MEDIDAS).filter((m) => pontos.some((p) => p[m] != null));
  const m = abas.includes(medida) ? medida : abas[0];
  const doGrafico = pontos.filter((p) => p[m] != null);
  const recordes = recordesDe(pontos);

  return (
    <Modal open onClose={onClose} title={nomeDoExercicio(state, exId, item?.nome)} labelledBy="evolucao-title">
      {pontos.length === 0 ? (
        <p className="py-6 text-center text-muted">Ainda não há séries registradas deste exercício.</p>
      ) : (
        <>
          {abas.length > 0 && (
            <>
              <h3 className="text-sm font-bold uppercase tracking-wide text-muted">Recordes</h3>
              <dl className="mt-2 grid grid-cols-2 gap-2">
                {abas.map((k) => (
                  <div key={k} className="rounded-xl bg-bg p-3">
                    <dt className="flex items-center gap-1 text-xs text-muted"><Trophy size={12} aria-hidden="true" /> {info(k).aba}</dt>
                    <dd className="mt-0.5 text-lg font-bold text-white">{formatNum(recordes[k].valor)}{info(k).un}</dd>
                    <dd className="text-xs text-muted">{formatDate(recordes[k].data)}</dd>
                  </div>
                ))}
              </dl>

              {abas.length > 1 && (
                <div className="mt-4 flex gap-1 rounded-xl bg-bg p-1" role="group" aria-label="Medida do gráfico">
                  {abas.map((k) => (
                    <button key={k} type="button" aria-pressed={k === m} onClick={() => setMedida(k)} className={`h-10 flex-1 rounded-lg text-sm font-semibold ${k === m ? 'bg-line text-white' : 'text-muted'}`}>{info(k).aba}</button>
                  ))}
                </div>
              )}
              <p className="mt-3 text-sm font-semibold text-white">{info(m).titulo}</p>
              <Grafico key={m} pontos={doGrafico} medida={m} un={info(m).un} />
              {doGrafico.length === 1 && <p className="text-center text-xs text-muted">A linha aparece a partir do segundo treino.</p>}
              {m === 'rm' && <p className="mt-1 text-xs text-muted">Estimativa pela fórmula de Epley, com séries de até 12 repetições. Não é um convite para testar a carga máxima.</p>}
            </>
          )}

          <h3 className="mt-5 text-sm font-bold uppercase tracking-wide text-muted">Treinos</h3>
          <ul className="mt-2 divide-y divide-line">
            {[...pontos].reverse().slice(0, 30).map((p) => (
              <li key={p.data} className="flex gap-3 py-2 text-sm">
                <span className="w-20 shrink-0 whitespace-nowrap text-muted">{formatDate(p.data)}</span>
                <span className="text-white">{p.sets.map((s) => textoSerie(s, segundos)).join(' · ')}</span>
              </li>
            ))}
          </ul>
          {pontos.length > 30 && <p className="text-xs text-muted">Mostrando os 30 treinos mais recentes.</p>}
        </>
      )}
    </Modal>
  );
}
