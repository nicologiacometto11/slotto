import type { Metadata } from "next";
import { AppSlotto } from "../installa";

// l'app si installa dalle pagine di chi gestisce, non da quelle dei clienti
export const metadata: Metadata = {
  manifest: "/app.webmanifest",
  appleWebApp: { capable: true, title: "Slotto", statusBarStyle: "default" },
};

export default function LayoutGestione({ children }: LayoutProps<"/agenda">) {
  return (
    <>
      {children}
      <AppSlotto />
    </>
  );
}
