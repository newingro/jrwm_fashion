// Configurazione dell'ambiente di build.
// Unico punto in cui si decide la modalità: lo usano astro.config.mjs, il sito e gli script.
//
// JRWM_MODALITA
//   anteprima   (predefinita) demo per la revisione: immagini con preview=true,
//               noindex/nofollow, avviso demo e note di revisione visibili.
//   simulazione mostra cosa andrebbe online con le approvazioni attuali
//               (solo immagini approvate), ma resta noindex e con le note visibili.
//   rilascio    sito pubblico: solo immagini approvate, indicizzabile, nessuna nota.
//               Richiede che `npm run verifica:rilascio` sia superato.
// JRWM_SITO     dominio definitivo approvato (es. https://www.jrwmfashion.com).
//               Serve per URL canonici, sitemap e Open Graph. Obbligatorio in rilascio.
// JRWM_MANIFEST percorso alternativo del manifest foto (usato solo dai test).

export const MODALITA = ['anteprima', 'simulazione', 'rilascio'];

export function leggiAmbiente(env = process.env) {
  const modalita = (env.JRWM_MODALITA || 'anteprima').trim();
  if (!MODALITA.includes(modalita)) {
    throw new Error(`JRWM_MODALITA non valida: "${modalita}". Valori ammessi: ${MODALITA.join(', ')}.`);
  }

  let sito = null;
  if (env.JRWM_SITO && env.JRWM_SITO.trim()) {
    const url = new URL(env.JRWM_SITO.trim());
    if (url.protocol !== 'https:') throw new Error('JRWM_SITO deve usare https.');
    sito = url.origin;
  }

  return {
    modalita,
    sito,
    manifest: env.JRWM_MANIFEST || 'dati/media.json',
    selezioneImmagini: modalita === 'anteprima' ? 'anteprima' : 'approvate',
    indicizzabile: modalita === 'rilascio',
    noteRevisione: modalita !== 'rilascio',
  };
}
