// Disposizione del lookbook per qualsiasi numero di immagini, senza caselle vuote.
// Desktop (12 colonne): righe da tre; se avanzano due immagini occupano metà riga
// ciascuna; se ne avanza una sola prende tutta la riga: foto grande come le altre
// (un terzo) e, accanto, titolo e testo del dettaglio.
// Smartphone (2 colonne): la prima grande, poi coppie affiancate; un'ultima
// immagine spaiata torna grande.

/** @param {number} n @returns {{ desktop: 'terzo'|'meta'|'intero', mobile: 'grande'|'meta' }[]} */
export function disposizione(n) {
  const desktop = [];
  const resto3 = n % 3;
  for (let i = 0; i < n - resto3; i++) desktop.push('terzo');
  if (resto3 === 2) desktop.push('meta', 'meta');
  if (resto3 === 1) desktop.push('intero');

  const mobile = [];
  if (n > 0) mobile.push('grande');
  const dopo = n - 1;
  for (let i = 0; i < dopo - (dopo % 2); i++) mobile.push('meta');
  if (dopo > 0 && dopo % 2 === 1) mobile.push('grande');

  return Array.from({ length: n }, (_, i) => ({ desktop: desktop[i], mobile: mobile[i] }));
}

/** Valore di `sizes` coerente con la disposizione (evita di scaricare file troppo grandi). */
export function misure({ desktop, mobile }) {
  const d =
    desktop === 'meta'
      ? '(min-width: 100rem) 49rem, (min-width: 48rem) 46vw'
      : '(min-width: 100rem) 33rem, (min-width: 48rem) 30vw';
  const m = mobile === 'grande' ? 'calc(100vw - 2.5rem)' : 'calc(50vw - 1.75rem)';
  return `${d}, ${m}`;
}
