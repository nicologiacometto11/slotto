// L'immagine che compare quando si condivide un link di Slotto.
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

export const alt = "Slotto: le prenotazioni online per la tua attività";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// letto una volta alla pubblicazione, così l'immagine resta statica
const logo = `data:image/png;base64,${(
  await readFile(join(process.cwd(), "public/logo-slotto.png"))
).toString("base64")}`;

export default function Anteprima() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 80,
          background: "#1e40af",
          color: "#ffffff",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 28 }}>
          <div
            style={{
              width: 110,
              height: 110,
              borderRadius: 30,
              background: "#ffffff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {/* dentro ImageResponse si usa <img>, non il componente di Next */}
            <img src={logo} alt="" width={84} height={84} />
          </div>
          <div style={{ display: "flex", fontSize: 68 }}>Slotto</div>
        </div>
        <div style={{ display: "flex", fontSize: 72, lineHeight: 1.15, maxWidth: 960 }}>
          Le prenotazioni online per la tua attività, semplici e senza doppioni.
        </div>
        <div
          style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}
        >
          <div
            style={{
              display: "flex",
              background: "#fb923c",
              color: "#0f172a",
              fontSize: 36,
              borderRadius: 24,
              padding: "20px 36px",
            }}
          >
            Prova gratis per 14 giorni
          </div>
          <div style={{ display: "flex", fontSize: 36, color: "#dbeafe" }}>slotto.eu</div>
        </div>
      </div>
    ),
    size,
  );
}
