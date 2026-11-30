// App di Slotto: senza connessione mostra una pagina chiara. Non conserva
// nessuna pagina dell'agenda né dati dei clienti.
const CACHE = "slotto-senza-rete-1";
const PAGINA = "/senza-connessione.html";

self.addEventListener("install", (evento) => {
  evento.waitUntil(caches.open(CACHE).then((c) => c.add(PAGINA)));
  self.skipWaiting();
});

self.addEventListener("activate", (evento) => {
  evento.waitUntil(
    caches
      .keys()
      .then((nomi) => Promise.all(nomi.filter((n) => n !== CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (evento) => {
  // solo l'apertura di una pagina; tutto il resto passa com'è
  if (evento.request.mode !== "navigate") return;
  evento.respondWith(fetch(evento.request).catch(() => caches.match(PAGINA)));
});
