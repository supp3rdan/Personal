import { createContext, useContext, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { KEYS, KEYS_V1, SCHEMA, abrirDados, reducer } from './estado.js';

export * from './estado.js';

// Cada formato tem o seu prefixo: se o cache abrir uma versão antiga do app, ela não mexe nos dados novos.
const P1 = 'abc:v1:';
const P = 'abc:v2:';
const CACHES_DESCARTAVEIS = ['abc:v1:catalogo', 'abc:v2:catalogo', 'abc:v1:gifs'];

const ler = (prefixo, chaves) => {
  const out = {};
  for (const k of chaves) {
    try {
      const v = localStorage.getItem(prefixo + k);
      if (v != null) out[k] = JSON.parse(v);
    } catch { /* valor corrompido ou storage bloqueado: usa o padrão */ }
  }
  return out;
};

function gravar(chave, valor) {
  try { localStorage.setItem(chave, valor); return true; } catch { /* cheio ou bloqueado */ }
  // sem espaço: o catálogo é só cache e pode ser baixado de novo; o histórico não
  try {
    CACHES_DESCARTAVEIS.forEach((k) => localStorage.removeItem(k));
    localStorage.setItem(chave, valor);
    return true;
  } catch { return false; }
}

function init() {
  const v2 = ler(P, KEYS);
  return Object.keys(v2).length ? abrirDados(v2, SCHEMA) : abrirDados(ler(P1, KEYS_V1), 1);
}

/** Apaga também os dados do formato antigo, que ficam guardados depois da conversão. */
export function apagarDadosAntigos() {
  try { KEYS_V1.forEach((k) => localStorage.removeItem(P1 + k)); } catch { /* storage bloqueado */ }
}

const Ctx = createContext(null);

export function StoreProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, undefined, init);
  const [semEspaco, setSemEspaco] = useState(false);
  const salvo = useRef({});

  useEffect(() => {
    let ok = true;
    for (const k of KEYS) {
      if (salvo.current[k] === state[k]) continue;
      if (gravar(P + k, JSON.stringify(state[k]))) salvo.current[k] = state[k];
      else ok = false;
    }
    setSemEspaco(!ok);
  }, [state]);

  // pede ao navegador para não apagar os dados quando faltar espaço no aparelho
  useEffect(() => { navigator.storage?.persist?.().catch(() => {}); }, []);

  useEffect(() => {
    document.documentElement.dataset.perfil = state.perfil;
  }, [state.perfil]);

  const value = useMemo(() => ({ state, dispatch, semEspaco }), [state, semEspaco]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useStore = () => useContext(Ctx);
