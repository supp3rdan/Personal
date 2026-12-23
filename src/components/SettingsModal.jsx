import { useRef } from 'react';
import { Download, Trash2, Upload } from 'lucide-react';
import Modal from './Modal.jsx';
import { apagarDadosAntigos, exportData, lerBackup, useStore } from '../state/store.jsx';

function Toggle({ label, desc, checked, onChange }) {
  return (
    <label className="flex min-h-[3.5rem] cursor-pointer items-center justify-between gap-3 border-b border-line py-2">
      <span>
        <span className="block font-semibold text-white">{label}</span>
        {desc && <span className="block text-xs text-muted">{desc}</span>}
      </span>
      <input type="checkbox" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="relative h-8 w-14 shrink-0 rounded-full bg-line transition-colors after:absolute after:left-1 after:top-1 after:h-6 after:w-6 after:rounded-full after:bg-white after:transition-transform peer-checked:bg-accent peer-checked:after:translate-x-6 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-accent" aria-hidden="true" />
    </label>
  );
}

export default function SettingsModal({ open, onClose, onToast }) {
  const { state, dispatch, semEspaco } = useStore();
  const fileRef = useRef(null);
  const cfg = state.config;
  const set = (value) => dispatch({ type: 'config', value });

  const exportar = () => {
    const blob = new Blob([JSON.stringify(exportData(state), null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `treino-abc-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    onToast('Backup exportado.');
  };

  const importar = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const { estado, data, treinos, ignorados } = lerBackup(await file.text());
      const n = (q) => `${q} ${q === 1 ? 'treino' : 'treinos'}`;
      const aviso = [
        `Backup${data ? ` de ${new Date(data).toLocaleDateString('pt-BR')}` : ''} com ${n(treinos)} no histórico.`,
        ...(ignorados > 0 ? [`${n(ignorados)} com dados inválidos ${ignorados === 1 ? 'será ignorado' : 'serão ignorados'}.`] : []),
        `Ele substitui tudo o que está neste aparelho (${n(state.historico.length)}). Se quiser guardar os dados atuais, cancele e toque em Exportar antes.`,
        'Importar agora?',
      ].join('\n\n');
      if (!window.confirm(aviso)) return;
      dispatch({ type: 'importar', estado });
      onToast('Backup importado com sucesso.');
      onClose();
    } catch (err) {
      onToast(err.message || 'Não foi possível ler o arquivo.');
    }
  };

  const resetar = () => {
    if (!window.confirm('Apagar perfil, treinos personalizados, cargas e histórico? Isso não pode ser desfeito.')) return;
    dispatch({ type: 'resetar' });
    apagarDadosAntigos();
    onToast('Dados apagados.');
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title="Ajustes" labelledBy="settings-title">
      <Toggle label="Descanso automático" desc="Inicia o timer ao marcar uma série" checked={cfg.autoDescanso} onChange={(v) => set({ autoDescanso: v })} />
      <Toggle label="Som ao fim do descanso" checked={cfg.som} onChange={(v) => set({ som: v })} />
      <Toggle label="Vibração" desc="Em celulares compatíveis" checked={cfg.vibrar} onChange={(v) => set({ vibrar: v })} />
      <Toggle label="GIFs da ExerciseDB" desc="Tenta carregar GIF animado nos detalhes (precisa de internet)" checked={cfg.gifs} onChange={(v) => set({ gifs: v })} />

      <h3 className="mt-5 text-sm font-bold uppercase tracking-wide text-muted">Dados</h3>
      {semEspaco && <p role="alert" className="mt-2 rounded-xl border border-red-500/40 p-3 text-sm text-red-200">O navegador não está salvando seus dados: o espaço acabou ou está bloqueado. Exporte um backup agora.</p>}
      <div className="mt-2 grid grid-cols-2 gap-2">
        <button type="button" onClick={exportar} className="flex h-12 items-center justify-center gap-2 rounded-xl bg-line font-semibold text-white"><Download size={18} /> Exportar</button>
        <button type="button" onClick={() => fileRef.current?.click()} className="flex h-12 items-center justify-center gap-2 rounded-xl bg-line font-semibold text-white"><Upload size={18} /> Importar</button>
      </div>
      <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={importar} />
      <button type="button" onClick={resetar} className="mt-2 flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-red-500/40 font-semibold text-red-300"><Trash2 size={18} /> Resetar dados</button>

      <p className="mt-5 text-center text-xs text-muted">
        Mídia: free-exercise-db (domínio público) e ExerciseDB. Este app não substitui a orientação de um profissional de Educação Física.
      </p>
    </Modal>
  );
}
