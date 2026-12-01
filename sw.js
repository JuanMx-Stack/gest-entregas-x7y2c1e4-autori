// Gestión de Entregas: cachea exclusivamente iconos y la página pública de acceso.
// NO cachear API, Google Sheets, Gemini, respuestas ni datos privados.
const CACHE='gestion-entregas-pwa-shell-v1';
const STATIC=['./manifest.webmanifest','./icons/icon-192.png','./icons/icon-512.png'];
self.addEventListener('install', event=>{
  event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(STATIC)));
  self.skipWaiting();
});
self.addEventListener('activate', event=>{
  event.waitUntil((async()=>{for (const key of await caches.keys()) if (key.startsWith('gestion-entregas-pwa-shell-') && key!==CACHE) await caches.delete(key);await self.clients.claim()})());
});
self.addEventListener('fetch', event=>{
  const req=event.request;
  if(req.method!=='GET'||new URL(req.url).origin!==self.location.origin)return;
  const url=new URL(req.url);
  if(!STATIC.some(x=>url.pathname.endsWith(x.slice(2))))return;
  event.respondWith(fetch(req).then(response=>{
    if(response.ok){const copy=response.clone();caches.open(CACHE).then(c=>c.put(req,copy));}
    return response;
  }).catch(()=>caches.match(req)));
});
