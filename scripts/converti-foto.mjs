#!/usr/bin/env node
// Conversione locale e ripetibile di una foto in WebP per il sito.
// - ruota secondo l'orientamento EXIF e poi elimina tutti i metadati (EXIF, GPS, XMP, ICC);
// - riduce solo se più grande del limite, mai ingrandimenti;
// - crea la variante da 720 px solo se l'originale è più largo;
// - stampa la voce pronta da incollare in dati/media.json.
//
// Uso:
//   npm run foto:converti -- <file originale> <id> [--sezione lookbook] [--titolo "Il cappotto"]
//                          [--alt "Descrizione…"] [--descrizione "Testo dell’ingrandimento"]
//                          [--larghezza 1600] [--qualita 82] [--origine foto]
// Esempio:
//   npm run foto:converti -- ../originali/cappotto.jpg cappotto --sezione lookbook --titolo "Il cappotto"
//
// Gli originali restano fuori dal progetto (o nella cartella originali/, ignorata da git e mai pubblicata).

import sharp from 'sharp';
import { existsSync, mkdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { leggiWebp, LARGHEZZA_PICCOLA } from '../src/lib/media-core.mjs';

const args = process.argv.slice(2);
const opz = {};
const posizionali = [];
for (let i = 0; i < args.length; i++) {
  if (args[i].startsWith('--')) opz[args[i].slice(2)] = args[++i];
  else posizionali.push(args[i]);
}
const [ingresso, id] = posizionali;
if (!ingresso || !id) {
  console.error('Uso: npm run foto:converti -- <file originale> <id> [--sezione lookbook] [--titolo "…"] [--alt "…"]');
  process.exit(1);
}
if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) {
  console.error(`id non valido “${id}”: usa solo minuscole, numeri e trattini (es. cappotto-cammello).`);
  process.exit(1);
}
if (!existsSync(ingresso)) {
  console.error(`File non trovato: ${ingresso}`);
  process.exit(1);
}

const sezione = opz.sezione || 'lookbook';
const verticale = sezione === 'lookbook' || sezione === 'riserva';
const larghezzaMax = Number(opz.larghezza || (verticale ? 1200 : 1920));
const qualita = Number(opz.qualita || 82);
const cartella = path.resolve('media');
mkdirSync(cartella, { recursive: true });
const uscitaGrande = path.join(cartella, `${id}.webp`);
const uscitaPiccola = path.join(cartella, `${id}-${LARGHEZZA_PICCOLA}.webp`);

// .rotate() senza argomenti applica l'orientamento EXIF; sharp non copia
// metadati nell'output se non lo si chiede esplicitamente (withMetadata/keepMetadata).
const base = () => sharp(ingresso, { failOn: 'error' }).rotate();

const info = await base()
  .resize({ width: larghezzaMax, withoutEnlargement: true })
  .webp({ quality: qualita, effort: 6 })
  .toFile(uscitaGrande);

let piccola = null;
if (info.width > LARGHEZZA_PICCOLA) {
  piccola = await base()
    .resize({ width: LARGHEZZA_PICCOLA, withoutEnlargement: true })
    .webp({ quality: qualita, effort: 6 })
    .toFile(uscitaPiccola);
}

const controllo = leggiWebp(uscitaGrande);
if (controllo.exif || controllo.xmp) {
  console.error('Attenzione: il file prodotto contiene ancora metadati. Non pubblicarlo.');
  process.exit(1);
}

const kb = (f) => `${Math.round(statSync(f).size / 1024)} KB`;
console.log(`Creato media/${id}.webp (${info.width}×${info.height}, ${kb(uscitaGrande)})`);
if (piccola) console.log(`Creato media/${id}-${LARGHEZZA_PICCOLA}.webp (${piccola.width}×${piccola.height}, ${kb(uscitaPiccola)})`);
else console.log(`Nessuna variante piccola: l’immagine è già larga ${info.width} px (nessun ingrandimento).`);
if (verticale) {
  const r = info.width / info.height;
  if (r < 0.74 || r > 0.86) console.log(`Nota: proporzioni ${info.width}×${info.height}, lontane da 4:5. Nel lookbook verrà rifilata.`);
}

const voce = {
  id,
  section: sezione,
  order: 0,
  title: opz.titolo || 'TITOLO DA SCRIVERE',
  alt: opz.alt || 'DESCRIZIONE DA SCRIVERE',
  // Il testo che accompagna la foto nell’ingrandimento del lookbook.
  ...(verticale ? { description: opz.descrizione || 'TESTO DA SCRIVERE' } : {}),
  src: `media/${id}.webp`,
  small: piccola ? `media/${id}-${LARGHEZZA_PICCOLA}.webp` : null,
  width: info.width,
  height: info.height,
  position: { desktop: '50% 50%', mobile: '50% 50%' },
  origin: opz.origine || 'foto',
  preview: true,
  approvedForLive: null,
};
console.log('\nVoce da aggiungere a dati/media.json (imposta order, title, alt e, nel lookbook, description):\n');
console.log(JSON.stringify(voce, null, 2));
