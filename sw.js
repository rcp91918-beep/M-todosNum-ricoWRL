const V = '1.0';
const CACHE = 'metodos-numericos-' + V;
const ARCHIVOS = [
  './', 'index.html', 'manifest.webmanifest', 'css/style.css',
  'js/app.js', 'js/ui.js', 'js/expr.js', 'js/methods.js',
  'js/numerics/raices.js', 'js/numerics/sistemas.js', 'js/numerics/ajuste.js', 'js/numerics/integracion.js',
  'lib/mathjs/math.js', 'lib/chartjs/chart.umd.js', 'lib/mathlive/mathlive.min.js',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png'
];
self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await c.addAll(ARCHIVOS);
    const fuentes = await (await fetch('lib/mathlive/fonts/lista.json')).json();
    await Promise.all(fuentes.map(f => c.add('lib/mathlive/fonts/' + f).catch(() => {})));
    self.skipWaiting();
  })());
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE && k.startsWith('metodos-numericos-')) await caches.delete(k);
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith((async () => {
    const hit = await caches.match(e.request, { ignoreSearch: true });
    if (hit) return hit;
    try {
      const r = await fetch(e.request);
      if (r.ok && new URL(e.request.url).origin === location.origin) (await caches.open(CACHE)).put(e.request, r.clone());
      return r;
    } catch (err) {
      if (e.request.mode === 'navigate') return caches.match('index.html');
      throw err;
    }
  })());
});
