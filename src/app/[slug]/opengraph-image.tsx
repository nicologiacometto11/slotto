// L'immagine che compare quando si condivide il link di un'attività.
import { ImageResponse } from "next/og";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getDb } from "@/db";
import { leggiConfigurazione } from "@/db/configurazione";

export const alt = "Prenota online";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Anteprima({ params }: { params: Promise<{ slug: string }> }) {
  await connection();
  const { slug } = await params;
  const c = await leggiConfigurazione(getDb(), slug);
  if (!c) notFound();
  const { nome, logoUrl, indirizzo } = c.attivita;
  // i nomi lunghi si rimpiccioliscono per stare nel riquadro
  const grandezza = nome.length > 48 ? 64 : nome.length > 24 ? 80 : 104;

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
        <div
          style={{
            width: 150,
            height: 150,
            borderRadius: 40,
            background: "#ffffff",
            color: "#1e40af",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 96,
          }}
        >
          {logoUrl ? (
            // dentro ImageResponse si usa <img>, non il componente di Next
            <img src={logoUrl} alt="" width={130} height={130} style={{ objectFit: "contain" }} />
          ) : (
            nome.slice(0, 1).toUpperCase()
          )}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={{ display: "flex", fontSize: grandezza, lineHeight: 1.1 }}>{nome}</div>
          {indirizzo ? (
            <div style={{ display: "flex", fontSize: 34, color: "#dbeafe" }}>{indirizzo}</div>
          ) : null}
        </div>
        <div
          style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}
        >
          <div
            style={{
              display: "flex",
              background: "#fb923c",
              color: "#0f172a",
              fontSize: 40,
              borderRadius: 24,
              padding: "22px 40px",
            }}
          >
            Prenota online
          </div>
          <div style={{ display: "flex", fontSize: 32, color: "#dbeafe" }}>con Slotto</div>
        </div>
      </div>
    ),
    size,
  );
}
