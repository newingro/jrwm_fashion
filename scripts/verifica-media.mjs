#!/usr/bin/env node
// Controllo del manifest foto: id duplicati, file mancanti, dimensioni reali,
// variante piccola, alt, metadati, file non collegati e originali fuori posto.
// Uso: npm run verifica:media

import { readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import {
  caricaManifest,
  validaStruttura,
  validaFile,
  ordina,
  ammessaInAnteprima,
  ammessaInRilascio,
} from '../src/lib/media-core.mjs';
import { leggiAmbiente } from '../src/lib/ambiente.mjs';
import { cromaMedia, SOGLIA_MONOCROMATICA } from '../src/lib/croma.mjs';

const radice = process.cwd();
const { manifest } = leggiAmbiente();
let voci;
try {
  voci = caricaManifest(radice, manifest);
} catch (e) {
  console.error(`✗ ${e.message}`);
  process.exit(1);
}

const s = validaStruttura(voci);
const f = s.errori.length ? { errori: [], avvisi: [] } : validaFile(voci, radice);
const errori = [...s.errori, ...f.errori];
const avvisi = [...s.avvisi, ...f.avvisi];

// File nella cartella media/ non collegati al manifest, e originali fuori posto.
const usati = new Set(voci.flatMap((v) => [v.src, v.small].filter(Boolean)));
for (const nome of readdirSync(path.join(radice, 'media'))) {
  const rel = `media/${nome}`;
  if (!/\.webp$/i.test(nome)) errori.push(`${rel}: in media/ vanno solo WebP convertiti. Sposta gli originali fuori dal progetto.`);
  else if (!usati.has(rel)) avvisi.push(`${rel}: file non collegato al manifest (non verrà pubblicato).`);
}

if (!errori.length) {
  // Quanto colore ha l’originale: decide se nell’ingrandimento può comparire «Vedi a colori».
  const croma = new Map(await Promise.all(voci.map(async (v) => [v.id, await cromaMedia(path.join(radice, v.src))])));
  for (const v of voci) {
    if (v.origin === 'foto' && v.section === 'lookbook' && croma.get(v.id) < SOGLIA_MONOCROMATICA) {
      avvisi.push(`“${v.id}”: foto monocromatica, nell’ingrandimento non comparirà «Vedi a colori».`);
    }
  }
  const righe = ordina(voci).map((v) => {
    const kb = (rel) => (rel ? `${Math.round(statSync(path.join(radice, rel)).size / 1024)}` : '–');
    return {
      ordine: v.order,
      id: v.id,
      sezione: v.section,
      origine: v.origin,
      dimensioni: `${v.width}×${v.height}`,
      originale: croma.get(v.id) < SOGLIA_MONOCROMATICA ? 'b/n' : 'colori',
      'KB grande/720': `${kb(v.src)}/${kb(v.small)}`,
      anteprima: ammessaInAnteprima(v) ? 'sì' : 'no',
      rilascio: ammessaInRilascio(v) ? 'sì' : v.approvedForLive === null ? 'in attesa' : 'no',
    };
  });
  console.table(righe);
}

for (const a of avvisi) console.log(`! ${a}`);
for (const e of errori) console.error(`✗ ${e}`);
if (errori.length) {
  console.error(`\n${errori.length} errori nel manifest foto.`);
  process.exit(1);
}
console.log(`\n✓ Manifest valido: ${voci.length} voci, ${avvisi.length} avvisi.`);
