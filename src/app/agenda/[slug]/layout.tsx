import { Suspense } from "react";
import { Barra } from "./barra";

// La barra non legge dati: i permessi si controllano in ogni pagina e azione.
export default function LayoutAgenda({ children }: LayoutProps<"/agenda/[slug]">) {
  return (
    <div className="flex flex-1 flex-col pb-24">
      {children}
      <Suspense fallback={null}>
        <Barra />
      </Suspense>
    </div>
  );
}
