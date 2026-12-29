// "App" do KRAKMAP: página e dados vêm da internet quando dá (sempre a versão nova);
// pedaços do mapa e fotos ficam guardados no aparelho depois da primeira vez (abre rápido, gasta menos internet).
const VERSAO = "krakmap-2";
self.addEventListener("install", (e) => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => !k.startsWith(VERSAO)).map(k => caches.delete(k))))
    .then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  // O site mora em /mapa/: só /mapa/mapa/ (pedaços) e /mapa/fotos/ ficam guardados; o resto vem sempre novo.
  const guardaFixo = /^\/mapa\/(mapa|fotos)\//.test(url.pathname) || url.hostname === "unpkg.com";
  if (guardaFixo) {
    e.respondWith(caches.open(VERSAO + "-fixo").then(async c => {
      const tem = await c.match(req);
      if (tem) return tem;
      const r = await fetch(req);
      if (r.ok) c.put(req, r.clone());
      return r;
    }));
  } else if (url.origin === location.origin) {
    e.respondWith(fetch(req).then(r => {
      if (r.ok) { const copia = r.clone(); e.waitUntil(caches.open(VERSAO + "-pagina").then(c => c.put(req, copia))); }
      return r;
    }).catch(() => caches.match(req)));
  }
});
