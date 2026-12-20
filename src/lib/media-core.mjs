// Logica condivisa del manifest foto (dati/media.json).
// La usano il sito (build), l'integrazione che copia i file e gli script di verifica.
// Nessuna dipendenza esterna: le dimensioni WebP si leggono dall'intestazione del file.

import { readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';

/** Testi lasciati da completare: non devono mai arrivare online. */
export const RE_SEGNAPOSTO = /DA SCRIVERE|lorem ipsum|\bTODO\b|\bTBD\b|XXX/i;

export const SEZIONI = ['hero', 'lookbook', 'showroom', 'contatti', 'riserva'];
export const ORIGINI = ['ai', 'foto'];
/** Scene della sede: online solo con foto autentiche autorizzate. */
export const SEZIONI_SEDE = ['showroom', 'contatti'];
export const LARGHEZZA_PICCOLA = 720;

const RE_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const RE_SRC = /^media\/[a-z0-9]+(?:-[a-z0-9]+)*\.webp$/;
const RE_POS = /^(\d{1,3}(\.\d+)?%|left|center|right) (\d{1,3}(\.\d+)?%|top|center|bottom)$/;

export function caricaManifest(radice, percorso = 'dati/media.json') {
  const file = path.resolve(radice, percorso);
  const testo = readFileSync(file, 'utf8');
  try {
    return JSON.parse(testo);
  } catch (e) {
    throw new Error(`${percorso}: JSON non valido (${e.message})`);
  }
}

/** Controlli di struttura, senza leggere i file immagine. */
export function validaStruttura(voci) {
  const errori = [];
  const avvisi = [];
  if (!Array.isArray(voci)) return { errori: ['Il manifest deve essere un elenco (array).'], avvisi };

  const id = new Map();
  const ordini = new Map();
  voci.forEach((v, i) => {
    const dove = `voce ${i + 1}${v && v.id ? ` (“${v.id}”)` : ''}`;
    if (!v || typeof v !== 'object') return errori.push(`${dove}: non è un oggetto.`);

    if (typeof v.id !== 'string' || !RE_ID.test(v.id)) errori.push(`${dove}: id mancante o non valido (solo minuscole, numeri e trattini).`);
    else if (id.has(v.id)) errori.push(`${dove}: id duplicato, già usato alla voce ${id.get(v.id)}.`);
    else id.set(v.id, i + 1);

    if (!SEZIONI.includes(v.section)) errori.push(`${dove}: section “${v.section}” non valida (${SEZIONI.join(', ')}).`);
    if (typeof v.order !== 'number' || !Number.isFinite(v.order)) errori.push(`${dove}: order deve essere un numero.`);
    else if (ordini.has(v.order)) avvisi.push(`${dove}: order ${v.order} uguale alla voce ${ordini.get(v.order)}; l’ordine tra le due non è garantito.`);
    else ordini.set(v.order, i + 1);

    if (typeof v.title !== 'string' || !v.title.trim()) errori.push(`${dove}: title mancante.`);
    if (v.description !== undefined && v.description !== null && (typeof v.description !== 'string' || !v.description.trim())) {
      errori.push(`${dove}: description deve essere un testo oppure null.`);
    }
    if (v.section === 'lookbook' && !v.description) avvisi.push(`${dove}: manca description, il testo mostrato nell’ingrandimento.`);
    for (const k of ['title', 'alt', 'description']) {
      if (typeof v[k] === 'string' && RE_SEGNAPOSTO.test(v[k])) errori.push(`${dove}: ${k} ancora da scrivere (“${v[k]}”).`);
    }
    if (typeof v.alt !== 'string' || v.alt.trim().length < 10) errori.push(`${dove}: alt mancante o troppo breve (descrivi l’immagine in una frase).`);
    else if (/\.(webp|jpe?g|png)\b|^(immagine|foto|img)\b/i.test(v.alt.trim())) avvisi.push(`${dove}: alt poco descrittivo (“${v.alt}”).`);

    if (typeof v.src !== 'string' || !RE_SRC.test(v.src)) errori.push(`${dove}: src deve essere “media/nome-file.webp”.`);
    if (v.small !== null && v.small !== undefined && (typeof v.small !== 'string' || !RE_SRC.test(v.small))) errori.push(`${dove}: small deve essere “media/nome-file-720.webp” oppure null.`);
    if (v.small && v.small === v.src) errori.push(`${dove}: small e src indicano lo stesso file.`);

    for (const k of ['width', 'height']) {
      if (!Number.isInteger(v[k]) || v[k] <= 0) errori.push(`${dove}: ${k} deve essere un intero positivo.`);
    }
    if (!v.position || typeof v.position !== 'object') errori.push(`${dove}: position mancante ({ "desktop": "50% 50%", "mobile": "50% 50%" }).`);
    else for (const k of ['desktop', 'mobile']) {
      if (typeof v.position[k] !== 'string' || !RE_POS.test(v.position[k])) errori.push(`${dove}: position.${k} non valida (“${v.position[k]}”), usa ad esempio “50% 20%”.`);
    }

    if (!ORIGINI.includes(v.origin)) errori.push(`${dove}: origin “${v.origin}” non valida (${ORIGINI.join(', ')}).`);
    if (typeof v.preview !== 'boolean') errori.push(`${dove}: preview deve essere true o false.`);
    if (!(v.approvedForLive === true || v.approvedForLive === false || v.approvedForLive === null)) {
      errori.push(`${dove}: approvedForLive deve essere true, false oppure null (non ancora valutata).`);
    }
  });

  // Copertina, showroom e facciata mostrano una sola foto: la prima per order.
  for (const sez of ['hero', 'showroom', 'contatti']) {
    const stesse = voci.filter((v) => v && v.section === sez);
    if (stesse.length > 1) {
      avvisi.push(`sezione ${sez}: ${stesse.length} voci (${stesse.map((v) => v.id).join(', ')}); il sito usa solo quella ammessa con order più basso. Sposta le altre in “riserva”.`);
    }
  }

  const src = new Map();
  voci.forEach((v, i) => {
    if (!v || typeof v.src !== 'string') return;
    if (src.has(v.src)) avvisi.push(`voce ${i + 1} (“${v.id}”): usa lo stesso file della voce ${src.get(v.src)} (${v.src}).`);
    else src.set(v.src, i + 1);
  });

  return { errori, avvisi };
}

/** Controlli sui file: esistenza, dimensioni reali, variante piccola, metadati. */
export function validaFile(voci, radice) {
  const errori = [];
  const avvisi = [];
  for (const v of voci) {
    if (!v || typeof v.src !== 'string') continue;
    const dove = `“${v.id}”`;
    const grande = path.resolve(radice, v.src);
    if (!existsSync(grande)) {
      errori.push(`${dove}: file mancante ${v.src}.`);
      continue;
    }
    const info = leggiWebp(grande);
    if (!info) {
      errori.push(`${dove}: ${v.src} non è un WebP leggibile.`);
      continue;
    }
    if (info.width !== v.width || info.height !== v.height) {
      errori.push(`${dove}: dimensioni nel manifest ${v.width}×${v.height}, file reale ${info.width}×${info.height}.`);
    }
    if (info.exif || info.xmp) errori.push(`${dove}: ${v.src} contiene metadati ${[info.exif && 'EXIF', info.xmp && 'XMP'].filter(Boolean).join(' e ')}; riconverti con npm run foto:converti.`);

    if (v.small) {
      const piccolo = path.resolve(radice, v.small);
      if (!existsSync(piccolo)) {
        errori.push(`${dove}: variante piccola mancante ${v.small}.`);
      } else {
        const p = leggiWebp(piccolo);
        if (!p) errori.push(`${dove}: ${v.small} non è un WebP leggibile.`);
        else {
          if (p.width > LARGHEZZA_PICCOLA) errori.push(`${dove}: ${v.small} è largo ${p.width} px, massimo ${LARGHEZZA_PICCOLA}.`);
          if (p.width > info.width) errori.push(`${dove}: ${v.small} è più grande dell’originale (ingrandimento).`);
          const rapporto = Math.abs(p.width / p.height - info.width / info.height);
          if (rapporto > 0.01) errori.push(`${dove}: ${v.small} ha proporzioni diverse dall’originale.`);
          if (p.exif || p.xmp) errori.push(`${dove}: ${v.small} contiene metadati EXIF/XMP.`);
        }
      }
    } else if (info.width > LARGHEZZA_PICCOLA) {
      avvisi.push(`${dove}: manca la variante da ${LARGHEZZA_PICCOLA} px; sugli smartphone verrà scaricato il file grande.`);
    }

    if (v.section === 'lookbook') {
      const r = v.width / v.height;
      if (r < 0.74 || r > 0.86) avvisi.push(`${dove}: proporzioni ${v.width}×${v.height} lontane da 4:5; nel lookbook la foto verrà rifilata.`);
    }
    if (['hero', 'showroom', 'contatti'].includes(v.section) && v.width < 1200) {
      avvisi.push(`${dove}: larghezza ${v.width} px bassa per una foto a tutta larghezza (consigliati almeno 1536 px).`);
    }
  }
  return { errori, avvisi };
}

export function ordina(voci) {
  return [...voci].sort((a, b) => a.order - b.order || String(a.id).localeCompare(String(b.id)));
}

export function ammessaInAnteprima(v) {
  return v.preview === true && v.section !== 'riserva';
}

/** Online vanno solo immagini approvate; le scene della sede solo se foto autentiche. */
export function ammessaInRilascio(v) {
  if (v.approvedForLive !== true || v.section === 'riserva') return false;
  if (SEZIONI_SEDE.includes(v.section) && v.origin !== 'foto') return false;
  return true;
}

export function selezionaVoci(voci, selezione) {
  const filtro = selezione === 'anteprima' ? ammessaInAnteprima : ammessaInRilascio;
  return ordina(voci).filter(filtro);
}

/** File (relativi alla radice) che possono finire nell’output pubblico. */
export function fileAmmessi(voci) {
  const set = new Set();
  for (const v of voci) {
    set.add(v.src);
    if (v.small) set.add(v.small);
  }
  return set;
}

export function impronta(file) {
  return createHash('sha256').update(readFileSync(file)).digest('hex').slice(0, 10);
}

/**
 * Legge larghezza, altezza e presenza di metadati da un file WebP.
 * Restituisce null se il file non è un WebP valido.
 */
export function leggiWebp(file) {
  const b = readFileSync(file);
  if (b.length < 30 || b.toString('ascii', 0, 4) !== 'RIFF' || b.toString('ascii', 8, 12) !== 'WEBP') return null;
  const tipo = b.toString('ascii', 12, 16);
  let width;
  let height;
  let exif = false;
  let xmp = false;
  if (tipo === 'VP8 ') {
    width = b.readUInt16LE(26) & 0x3fff;
    height = b.readUInt16LE(28) & 0x3fff;
  } else if (tipo === 'VP8L') {
    const b0 = b[21];
    const b1 = b[22];
    const b2 = b[23];
    const b3 = b[24];
    width = 1 + (((b1 & 0x3f) << 8) | b0);
    height = 1 + (((b3 & 0x0f) << 10) | (b2 << 2) | ((b1 & 0xc0) >> 6));
  } else if (tipo === 'VP8X') {
    const flag = b[20];
    exif = Boolean(flag & 0x08);
    xmp = Boolean(flag & 0x04);
    width = 1 + b.readUIntLE(24, 3);
    height = 1 + b.readUIntLE(27, 3);
    // Controllo anche i blocchi effettivi, oltre ai flag.
    let o = 12;
    while (o + 8 <= b.length) {
      const nome = b.toString('ascii', o, o + 4);
      const lung = b.readUInt32LE(o + 4);
      if (nome === 'EXIF') exif = true;
      if (nome === 'XMP ') xmp = true;
      o += 8 + lung + (lung % 2);
    }
  } else {
    return null;
  }
  return { width, height, exif, xmp };
}
