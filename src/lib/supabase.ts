import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

/** Client Supabase lato server, solo per l'accesso: i dati si leggono con Drizzle. */
export async function clientSupabase() {
  const archivio = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => archivio.getAll(),
        setAll: (daScrivere) => {
          try {
            for (const c of daScrivere) archivio.set(c.name, c.value, c.options);
          } catch {
            // durante il rendering i cookie non si scrivono: ci pensa il proxy
          }
        },
      },
    },
  );
}
