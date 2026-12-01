import type { NextConfig } from "next";

// le pagine di Slotto (le stesse parole riservate di src/lib/abbonamento.ts)
const PAGINE_SLOTTO =
  "abbonamenti|accedi|admin|agenda|api|cookie|demo|interno|invito|nuova|password|prenotazione|privacy|registrati|stato|trattamento-dati";
const ATTIVITA = `/:slug((?!(?:${PAGINE_SLOTTO})(?:/|$))[a-z0-9-]+)`;
const cornice = (chi: string) => [
  { key: "Content-Security-Policy", value: `frame-ancestors ${chi}` },
];

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // per caricare il logo (massimo 2 MB, più il contorno del modulo)
  experimental: { serverActions: { bodySizeLimit: "3mb" } },
  // il programma dell'app va sempre ricontrollato, per ricevere gli aggiornamenti
  async headers() {
    return [
      // nessun altro sito può mostrare Slotto in un riquadro...
      { source: "/:path*", headers: cornice("'none'") },
      // ...tranne le pagine di prenotazione delle attività (vale l'ultima regola)
      { source: ATTIVITA, headers: cornice("*") },
      { source: `${ATTIVITA}/privacy`, headers: cornice("*") },
      {
        source: "/sw.js",
        headers: [{ key: "Cache-Control", value: "no-cache, no-store, must-revalidate" }],
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
