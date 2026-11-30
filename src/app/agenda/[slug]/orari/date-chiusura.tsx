"use client";

import { useEffect, useRef } from "react";

/** "Dal giorno" e "Al giorno": il secondo non può precedere il primo. */
export function DateChiusura({ classe }: { classe: string }) {
  const al = useRef<HTMLInputElement>(null);

  // dopo un salvataggio il modulo si svuota: si toglie anche il limite
  useEffect(() => {
    const campo = al.current;
    const togli = () => campo?.removeAttribute("min");
    const modulo = campo?.form;
    modulo?.addEventListener("reset", togli);
    return () => modulo?.removeEventListener("reset", togli);
  }, []);

  return (
    <>
      <label className="flex flex-col gap-1">
        Dal giorno
        <input
          type="date"
          name="dal"
          required
          className={classe}
          onChange={(e) => {
            const campo = al.current!;
            const dal = e.target.value;
            campo.min = dal;
            // una fine già scelta ma ora precedente non vale più
            if (campo.value && campo.value < dal) campo.value = "";
          }}
        />
      </label>
      <label className="flex flex-col gap-1">
        Al giorno (compreso)
        <input ref={al} type="date" name="al" className={classe} />
      </label>
    </>
  );
}
