/** Campo che una persona non vede né raggiunge: se arriva compilato, è un robot. */
export function Trappola() {
  return (
    <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
      <label>
        Lascia vuoto
        <input type="text" name="campo_vuoto" tabIndex={-1} autoComplete="off" />
      </label>
    </div>
  );
}
