// Rinnova la sessione scaduta prima di mostrare le pagine riservate.
// Il controllo dei permessi resta in ogni pagina e azione.
import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";

export async function proxy(request: NextRequest) {
  let risposta = NextResponse.next({ request });
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (daScrivere, intestazioni) => {
          for (const c of daScrivere) request.cookies.set(c.name, c.value);
          risposta = NextResponse.next({ request });
          for (const c of daScrivere) risposta.cookies.set(c.name, c.value, c.options);
          for (const [nome, valore] of Object.entries(intestazioni ?? {}))
            risposta.headers.set(nome, valore);
        },
      },
    },
  );
  await supabase.auth.getClaims();
  return risposta;
}

export const config = {
  matcher: [
    "/agenda/:path*",
    "/abbonamenti",
    "/accedi",
    "/registrati",
    "/invito/:path*",
    "/password/:path*",
  ],
};
