"use client";

import { useEffect, useState } from "react";
import { emailCollegata } from "./chi-sono";

// Next prepara la pagina "non trovata" anche quando non si vede: la sessione si
// legge solo qui, quando compare davvero.
export function Account() {
  const [email, setEmail] = useState<string | null>(null);
  useEffect(() => {
    emailCollegata().then(setEmail, () => {});
  }, []);

  return email ? (
    <p>
      Sei collegato come <strong className="break-all">{email}</strong>.
    </p>
  ) : null;
}
