import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

/** Preenche dist/sw.js com a lista de arquivos do build e uma versão que muda quando eles mudam. */
function precache() {
  let dist = 'dist';
  return {
    name: 'precache-sw',
    apply: 'build',
    configResolved(c) { dist = join(c.root, c.build.outDir); },
    closeBundle() {
      const arquivos = readdirSync(dist, { recursive: true, withFileTypes: true })
        .filter((d) => d.isFile() && d.name !== 'sw.js')
        .map((d) => relative(dist, join(d.parentPath, d.name)).split(sep).join('/'))
        .sort();
      const sw = readFileSync(join(dist, 'sw.js'), 'utf8');
      const hash = createHash('sha256').update(sw);
      for (const f of arquivos) hash.update(f).update(readFileSync(join(dist, f)));
      const final = sw
        .replace("'__VERSAO__'", JSON.stringify(hash.digest('hex').slice(0, 12)))
        .replace("['__ARQUIVOS__']", JSON.stringify(arquivos.map((f) => `./${f}`)));
      if (final.includes('__VERSAO__') || final.includes('__ARQUIVOS__')) throw new Error('sw.js: marcadores não encontrados');
      writeFileSync(join(dist, 'sw.js'), final);
    },
  };
}

// base relativa: funciona em qualquer subpasta (ex.: GitHub Pages)
export default defineConfig({
  plugins: [react(), precache()],
  base: './',
  test: { include: ['tests/**/*.test.js'] },
});
