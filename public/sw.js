// Service worker. No build, o plugin de vite.config.js troca os dois marcadores abaixo pela
// versão (hash dos arquivos) e pela lista completa do app, que é baixada já na primeira visita.
const VERSION = '__VERSAO__';
const SHELL_FILES = ['__ARQUIVOS__'];
const SHELL = `abc-app-${VERSION}`;
const MEDIA = 'abc-v1-media'; // fotos já vistas: continuam valendo entre versões
const REDE_MS = 4000; // sinal ruim de academia: depois disso abre a cópia salva

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(SHELL);
    await cache.addAll(SHELL_FILES.map((f) => new Request(f, { cache: 'reload' })));
    // logo após um deploy, a CDN pode servir o index antigo. Sem conferir, o app offline apontaria para um JS que não existe.
    const html = await (await cache.match('./index.html')).text();
    const js = SHELL_FILES.filter((f) => /assets\/index-.*\.js$/.test(f));
    if (!js.every((f) => html.includes(f.replace('./', '')))) {
      await caches.delete(SHELL);
      throw new Error('index.html de outra versão: tenta de novo na próxima visita');
    }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('abc-') && k !== SHELL && k !== MEDIA).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

async function navegar(req) {
  const salvo = await caches.match('./index.html', { cacheName: SHELL });
  if (!salvo) return fetch(req);
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), REDE_MS);
  try {
    const res = await fetch(req.url, { signal: ctrl.signal });
    return res.ok ? res : salvo;
  } catch {
    return salvo;
  } finally {
    clearTimeout(t);
  }
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Imagens/GIFs externos: devolve o cache na hora e atualiza em segundo plano
  if (url.origin !== self.location.origin) {
    if (req.destination === 'image') {
      e.respondWith(
        caches.open(MEDIA).then(async (cache) => {
          const cached = await cache.match(req);
          const network = fetch(req)
            .then((res) => { if (res.ok || res.type === 'opaque') cache.put(req, res.clone()); return res; })
            .catch(() => cached || Response.error());
          return cached || network;
        })
      );
    }
    return;
  }

  // Só cuida do que está dentro do app: o domínio tem outros sites
  if (!url.href.startsWith(self.registration.scope)) return;
  if (req.mode === 'navigate') { e.respondWith(navegar(req)); return; }
  e.respondWith(caches.match(req, { cacheName: SHELL }).then((cached) => cached || fetch(req)));
});
