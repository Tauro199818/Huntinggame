// Rastro: guarda la app y el mapa para usar sin internet
const APP = "rastro-app-v3";
const TILES = "rastro-tiles";
const SHELL = ["./", "index.html", "manifest.webmanifest", "icon-192.png", "icon-512.png"];
const LIBS = ["https://unpkg.com/leaflet@1.9.4/dist/leaflet.css", "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"];
const TILE_HOSTS = ["server.arcgisonline.com", "basemap.nationalmap.gov", "gis.blm.gov"];

self.addEventListener("install", e => {
  e.waitUntil((async () => {
    const c = await caches.open(APP);
    await c.addAll(SHELL);
    for (const u of LIBS) { try { await c.add(new Request(u, { mode: "cors" })); } catch (err) {} }
  })());
  self.skipWaiting();
});

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== APP && x !== TILES).map(x => caches.delete(x)))));
  self.clients.claim();
});

self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET") return;

  // Imágenes del mapa y la librería: primero lo guardado, si no, internet (y se guarda)
  if (TILE_HOSTS.includes(url.hostname) || url.hostname === "unpkg.com") {
    const store = url.hostname === "unpkg.com" ? APP : TILES;
    e.respondWith((async () => {
      const hit = await caches.match(e.request.url);
      if (hit) return hit;
      try {
        const r = await fetch(e.request);
        if (r && (r.ok || r.type === "opaque")) { const c = await caches.open(store); c.put(e.request.url, r.clone()); }
        return r;
      } catch (err) { return new Response("", { status: 504 }); }
    })());
    return;
  }

  // La app: primero internet (para recibir mejoras), si no hay, lo guardado
  e.respondWith(fetch(e.request).then(r => {
    const cp = r.clone(); caches.open(APP).then(c => c.put(e.request, cp)); return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match("index.html"))));
});
