// Misura quanto colore contiene una foto. Serve a una sola cosa: offrire
// «Vedi a colori» solo se l’originale è davvero a colori. Su uno scatto già
// monocromatico il pulsante mostrerebbe la stessa immagine (e il sito non
// colora mai una foto in bianco e nero).
// Gira solo in build o negli script, mai nel browser.

import sharp from 'sharp';

/** Sotto questa soglia (media di max−min dei canali, 0–255) la foto è monocromatica. */
export const SOGLIA_MONOCROMATICA = 6;

/** Croma media su una miniatura di 64 px: 0 per il bianco e nero puro. */
export async function cromaMedia(file) {
  const { data, info } = await sharp(file).resize(64, 64, { fit: 'inside' }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  let somma = 0;
  const pixel = info.width * info.height;
  for (let i = 0; i < data.length; i += info.channels) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    somma += Math.max(r, g, b) - Math.min(r, g, b);
  }
  return pixel ? somma / pixel : 0;
}

export async function aColori(file) {
  return (await cromaMedia(file)) >= SOGLIA_MONOCROMATICA;
}
