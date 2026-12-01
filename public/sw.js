// App di Slotto: notifiche e pagina chiara senza connessione. Non conserva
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

// Notifiche di prenotazioni, spostamenti e disdette.
self.addEventListener("push", (evento) => {
  let m = {};
  try {
    m = evento.data.json();
  } catch {
    // meglio una notifica generica che nessuna: l'iPhone la pretende
  }
  evento.waitUntil(
    self.registration.showNotification(m.titolo || "Slotto", {
      body: m.testo || "C'è una novità in agenda.",
      icon: "/icona-192.png",
      tag: m.id,
      data: { url: m.url },
    }),
  );
});

self.addEventListener("notificationclick", (evento) => {
  evento.notification.close();
  let url = new URL(evento.notification.data?.url || "/agenda", self.location.origin);
  // solo pagine di Slotto
  if (url.origin !== self.location.origin) url = new URL("/agenda", self.location.origin);
  evento.waitUntil(
    (async () => {
      const aperte = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const agenda = aperte.find((c) => new URL(c.url).pathname.startsWith("/agenda"));
      if (agenda) {
        try {
          await agenda.focus();
          if (await agenda.navigate(url.href)) return;
        } catch {
          // finestra non comandabile: se ne apre una
        }
      }
      await self.clients.openWindow(url.href);
    })(),
  );
});
