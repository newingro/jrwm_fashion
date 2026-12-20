#!/usr/bin/env node
// Scansione dell'output statico prima di consegnarlo o pubblicarlo.
// Cerca file privati, originali, materiale commerciale, residui del vecchio sito,
// dati interni di approvazione, risorse esterne, immagini non ammesse,
// link interni rotti e problemi di base (un solo H1, titoli unici, robots).
//
// Uso: npm run verifica:output -- [cartella] [--modalita anteprima|simulazione|rilascio]
//      (predefiniti: dist, anteprima)

import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import path from 'node:path';
import { caricaManifest, selezionaVoci, fileAmmessi } from '../src/lib/media-core.mjs';
import { leggiAmbiente } from '../src/lib/ambiente.mjs';

const args = process.argv.slice(2);
const modalita = args.includes('--modalita') ? args[args.indexOf('--modalita') + 1] : 'anteprima';
const cartella = path.resolve(args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--modalita') || 'dist');
const radice = process.cwd();
const ambiente = leggiAmbiente({ ...process.env, JRWM_MODALITA: modalita });
const azienda = JSON.parse(readFileSync(path.join(radice, 'dati/azienda.json'), 'utf8'));

const errori = [];
const avvisi = [];
const ok = [];

if (!existsSync(cartella)) {
  console.error(`Cartella ${cartella} inesistente: esegui prima la build.`);
  process.exit(1);
}

function elenca(dir) {
  return readdirSync(dir).flatMap((n) => {
    const p = path.join(dir, n);
    return statSync(p).isDirectory() ? elenca(p) : [p];
  });
}
const file = elenca(cartella);
const rel = (p) => path.relative(cartella, p).split(path.sep).join('/');

// 1. File che non devono mai essere pubblicati.
const VIETATI = [
  [/\.(png|jpe?g|tiff?|psd|heic|raw|cr2|nef)$/i, 'originale o immagine non convertita'],
  [/\.(md|json|map|ts|mjs|env|zip|log)$/i, 'file di progetto o di dati'],
  [/(^|\/)(dati|riferimenti|brief|originali|Originali_IA|MetaCraft|scripts|src)\//i, 'cartella interna'],
  [/(PROMPT|INIZIA_QUI|Proposta|Prima_del_lancio|AGGIORNA_FOTO|CONFERME|README|OFL-)/i, 'documento interno'],
];
for (const f of file) {
  const r = rel(f);
  for (const [re, perche] of VIETATI) if (re.test(r)) errori.push(`File vietato nell’output (${perche}): ${r}`);
}

// 2. Solo le immagini ammesse nella modalità.
const voci = caricaManifest(radice, ambiente.manifest);
const ammessi = fileAmmessi(selezionaVoci(voci, ambiente.selezioneImmagini));
const media = file.filter((f) => rel(f).startsWith('media/'));
for (const f of media) if (!ammessi.has(rel(f))) errori.push(`Immagine non ammessa in ${modalita}: ${rel(f)}`);
for (const a of ammessi) if (!existsSync(path.join(cartella, a))) errori.push(`Immagine ammessa ma mancante nell’output: ${a}`);
ok.push(`${media.length} file in media/, tutti ammessi in ${modalita}`);

// 3. Contenuti testuali.
const testuali = file.filter((f) => /\.(html|css|js|xml|txt|svg|webmanifest)$/i.test(f));
const VIETATO_TESTO = [
  [/barcellona/i, 'vecchio indirizzo (Via Barcellona)'],
  [/752\s?025/, 'vecchio numero di telefono'],
  [/\bS\s?\/\s?S\s?19\b|\bSS19\b/i, 'stagione datata S/S 19'],
  [/jrwmfashion\.com\/en/i, 'link alla vecchia versione inglese'],
  [/metacraft/i, 'riferimento a MetaCraft'],
  [/\b590\s?€|€\s?590\b|\b49\s?€|€\s?49\b|\b588\s?€|1\.178|al mese|canone|preventiv|listino prezzi|proposta commerciale/i, 'cifre o testi commerciali'],
  [/approvedForLive|"approvazioni"|approvazioni:|_istruzioni|"preview"\s*:/, 'dati interni di approvazione'],
  [/Originali_IA|PROMPT_JRWM|riferimenti\/desktop|riferimenti\/mobile/i, 'riferimento a file privati'],
  [/[a-z0-9._%+-]+@(gmail|googlemail|yahoo|hotmail|outlook|live|libero|icloud)\.[a-z]+/i, 'indirizzo email personale'],
  [/googletagmanager|google-analytics|gtag\(|fbq\(|connect\.facebook|hotjar|clarity\.ms|fonts\.googleapis|fonts\.gstatic|maps\.googleapis|<iframe/i, 'tracciamento, font remoti o incorporamenti'],
  [/WhatsApp|wa\.me/i, 'WhatsApp senza recapito dedicato'],
  [/carrello|aggiungi al carrello|checkout|login|accedi all|area riservata/i, 'funzioni di vendita o accesso'],
  [/aggregateRating|"offers"|priceRange|"price"|recension/i, 'prezzi, valutazioni o recensioni'],
  [/http:\/\/(localhost|127\.0\.0\.1)|\/home\/|\/root\//, 'percorsi locali'],
  [/DA SCRIVERE|lorem ipsum|\bTODO\b|\bTBD\b|\bXXX\b|\[inserire|segnaposto/i, 'segnaposto o testo incompleto'],
];
if (modalita === 'rilascio') VIETATO_TESTO.push([/Da completare|in attesa di conferma|bozza/i, 'testo provvisorio in rilascio']);
const DOMINI_AMMESSI = ['www.google.com', 'maps.app.goo.gl', 'www.garanteprivacy.it', 'policies.google.com', 'schema.org', 'www.w3.org', 'www.sitemaps.org'];
if (ambiente.sito) DOMINI_AMMESSI.push(new URL(ambiente.sito).host);

const titoli = new Map();
for (const f of testuali) {
  const r = rel(f);
  const t = readFileSync(f, 'utf8');
  for (const [re, perche] of VIETATO_TESTO) {
    const m = t.match(re);
    if (m) errori.push(`${r}: ${perche} (“${m[0].slice(0, 60)}”)`);
  }
  // Archiviazione nel browser: si cerca solo nel codice (script), non nei testi delle pagine.
  const codice = r.endsWith('.js') ? t : [...t.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]).join('\n');
  const archivio = codice.match(/localStorage|sessionStorage|indexedDB|document\.cookie|caches\.open|serviceWorker/);
  if (archivio) errori.push(`${r}: il codice usa archiviazione nel browser (“${archivio[0]}”)`);
  for (const m of t.matchAll(/https?:\/\/([a-z0-9.-]+)/gi)) {
    if (!DOMINI_AMMESSI.includes(m[1].toLowerCase())) errori.push(`${r}: dominio esterno non previsto ${m[1]}`);
  }

  if (!r.endsWith('.html')) continue;

  // Risorse caricate automaticamente: devono essere locali.
  for (const m of t.matchAll(/<(img|script|link|source|video|audio|iframe|embed|object)\b[^>]*?\s(src|href|srcset)="([^"]+)"/gi)) {
    const [, tag, attr, valore] = m;
    if (tag.toLowerCase() === 'link' && !/rel="(stylesheet|icon|preload|modulepreload)"/.test(m[0])) continue;
    for (const u of valore.split(',').map((x) => x.trim().split(/\s+/)[0])) {
      if (/^(https?:)?\/\//i.test(u)) errori.push(`${r}: <${tag} ${attr}> esterno caricato senza clic: ${u}`);
    }
  }
  if (/rel="(prefetch|preconnect|dns-prefetch|prerender)"/i.test(t)) errori.push(`${r}: prefetch o preconnect verso terzi`);

  // H1, titolo, robots, lingua.
  const h1 = (t.match(/<h1\b/g) || []).length;
  if (h1 !== 1) errori.push(`${r}: ${h1} elementi h1 (deve essercene uno)`);
  const titolo = (t.match(/<title>([^<]*)<\/title>/) || [])[1];
  if (!titolo) errori.push(`${r}: <title> mancante`);
  else if (titoli.has(titolo)) errori.push(`${r}: titolo uguale a ${titoli.get(titolo)}`);
  else titoli.set(titolo, r);
  if (!/<html lang="it"/.test(t)) errori.push(`${r}: lang="it" mancante`);
  const noindex = /<meta name="robots" content="noindex, nofollow">/.test(t);
  if (modalita !== 'rilascio' && !noindex) errori.push(`${r}: manca noindex, nofollow in ${modalita}`);
  if (modalita === 'rilascio' && noindex) errori.push(`${r}: noindex presente in rilascio`);
  if (modalita === 'rilascio' && /nota-revisione|avviso-anteprima/.test(t)) errori.push(`${r}: note di revisione o avviso demo in rilascio`);
  if (modalita === 'rilascio' && /og:image" content="[^"]*(copertina|completo|maglia|abito|showroom|facciata|tessuti)/.test(t)) {
    errori.push(`${r}: immagine demo nei metadati social`);
  }
  if (modalita !== 'rilascio' && /og:image/.test(t)) errori.push(`${r}: og:image presente in ${modalita}`);

  // Recapiti coerenti con dati/azienda.json.
  for (const m of t.matchAll(/href="(tel:[^"]*)"/g)) if (m[1] !== azienda.showroom.tel) errori.push(`${r}: link telefonico inatteso ${m[1]}`);
  for (const m of t.matchAll(/href="mailto:([^"]*)"/g)) {
    const consentiti = [azienda.showroom.email, azienda.societa?.pec, azienda.societa?.contattoPrivacy].filter(Boolean);
    if (!consentiti.includes(m[1])) errori.push(`${r}: indirizzo email inatteso ${m[1]}`);
  }
  for (const m of t.matchAll(/href="(https:\/\/www\.google\.com\/maps[^"]*)"/g)) {
    if (m[1].replaceAll('&amp;', '&') !== azienda.showroom.indicazioni) errori.push(`${r}: link indicazioni diverso da dati/azienda.json`);
  }

  // Link e immagini interni esistenti.
  for (const m of t.matchAll(/\s(?:href|src)="(\/[^"#?]*)(?:\?[^"#]*)?(#[^"]*)?"/g)) {
    const [, percorso, ancora] = m;
    let destinazione = path.join(cartella, percorso);
    if (percorso.endsWith('/')) destinazione = path.join(destinazione, 'index.html');
    if (!existsSync(destinazione)) errori.push(`${r}: link interno rotto ${percorso}`);
    else if (ancora && destinazione.endsWith('.html')) {
      const html = readFileSync(destinazione, 'utf8');
      if (!html.includes(`id="${ancora.slice(1)}"`)) errori.push(`${r}: ancora inesistente ${percorso}${ancora}`);
    }
  }
  for (const m of t.matchAll(/\shref="#([^"]+)"/g)) {
    if (!t.includes(`id="${m[1]}"`)) errori.push(`${r}: ancora locale inesistente #${m[1]}`);
  }
}
ok.push(`${testuali.length} file di testo controllati, ${titoli.size} pagine HTML`);

// 3b. Palette in bianco e nero: nei fogli di stile, negli stili in linea, negli SVG
// e nel theme-color compaiono solo #fff, #000, #484848, #d7d7d7 (o trasparente).
// Niente sfumature, ombre, angoli arrotondati né filtri diversi dal bianco e nero.
const PALETTE = new Set(['#ffffff', '#000000', '#484848', '#d7d7d7']);
const esadecimale = (h) => {
  let x = h.slice(1).toLowerCase();
  if (x.length === 3 || x.length === 4) x = [...x].map((c) => c + c).join('');
  return { colore: `#${x.slice(0, 6)}`, alfa: x.length === 8 ? parseInt(x.slice(6), 16) / 255 : 1 };
};
const daRgb = (v) => {
  const n = v.match(/[\d.]+%?/g).map((c) => (c.endsWith('%') ? parseFloat(c) / 100 : parseFloat(c)));
  const [r0, g0, b0, a = 1] = n;
  return { colore: '#' + [r0, g0, b0].map((c) => Math.round(c).toString(16).padStart(2, '0')).join(''), alfa: a };
};
const NOMI = /(?<![\w-])(red|blue|green|yellow|orange|purple|pink|brown|gr[ae]y|silver|navy|teal|maroon|olive|lime|aqua|fuchsia|beige|ivory|wheat|tan|gold|crimson|coral|salmon|khaki|indigo|violet)(?![\w-])/i;
let regoleCss = 0;
for (const f of testuali) {
  const r = rel(f);
  const t = readFileSync(f, 'utf8');
  const blocchi = r.endsWith('.css') || r.endsWith('.svg')
    ? [t]
    : [...t.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>|\sstyle="([^"]*)"/gi)].map((m) => m[1] ?? m[2]);
  if (r.endsWith('.html')) {
    const tema = (t.match(/<meta name="theme-color" content="([^"]+)"/) || [])[1];
    if (tema && !PALETTE.has(esadecimale(tema).colore)) errori.push(`${r}: theme-color fuori palette ${tema}`);
  }
  for (const b of blocchi) {
    // I nomi dei font o degli url non contano: si tolgono prima di cercare i colori.
    const css = b.replace(/url\([^)]*\)/g, 'url()').replace(/"[^"]*"|'[^']*'/g, '""');
    regoleCss += (css.match(/[;{]/g) || []).length;
    for (const m of css.matchAll(/#[0-9a-f]{3,8}\b/gi)) {
      const { colore, alfa } = esadecimale(m[0]);
      if (!PALETTE.has(colore) && alfa > 0) errori.push(`${r}: colore fuori palette ${m[0]}`);
      else if (alfa > 0 && alfa < 1) errori.push(`${r}: trasparenza decorativa ${m[0]}`);
    }
    for (const m of css.matchAll(/rgba?\([^)]*\)/gi)) {
      const { colore, alfa } = daRgb(m[0]);
      if (alfa > 0 && !PALETTE.has(colore)) errori.push(`${r}: colore fuori palette ${m[0]}`);
      else if (alfa > 0 && alfa < 1) errori.push(`${r}: trasparenza decorativa ${m[0]}`);
    }
    for (const [re, perche] of [
      [/hsla?\(|hwb\(|lab\(|lch\(|oklab\(|oklch\(|color-mix\(|color\(/i, 'notazione di colore non controllabile'],
      [/(linear|radial|conic)-gradient/i, 'sfumatura'],
      [/(box|text)-shadow\s*:\s*(?!none)/i, 'ombra'],
      [/border(-[a-z]+)?-radius\s*:\s*(?!0[;}\s]|0px)/i, 'angolo arrotondato'],
      [/filter\s*:\s*(?!none|grayscale\((100%|1)?\))[^;}]+/i, 'filtro diverso dal bianco e nero'],
      [/opacity\s*:\s*0?\.\d/i, 'trasparenza decorativa'],
    ]) {
      const m = css.match(re);
      if (m) errori.push(`${r}: ${perche} (“${m[0].slice(0, 50)}”)`);
    }
    const nome = css.match(new RegExp(`(?:color|background|border|outline|fill|stroke)[a-z-]*\\s*:[^;}]*${NOMI.source}`, 'i'));
    if (nome) errori.push(`${r}: colore con nome fuori palette (“${nome[0].slice(0, 50)}”)`);
  }
}
ok.push(`palette in bianco e nero rispettata in ${regoleCss} regole e attributi di stile`);

// 4. robots e sitemap coerenti con l'ambiente.
const robots = existsSync(path.join(cartella, 'robots.txt')) ? readFileSync(path.join(cartella, 'robots.txt'), 'utf8') : '';
if (modalita === 'rilascio') {
  if (!/Allow: \//.test(robots) || !/Sitemap: https:\/\//.test(robots)) errori.push('robots.txt di rilascio senza Allow o Sitemap');
  if (!existsSync(path.join(cartella, 'sitemap.xml'))) errori.push('sitemap.xml mancante in rilascio');
} else {
  if (!/Disallow: \//.test(robots)) errori.push(`robots.txt in ${modalita} deve bloccare l’indicizzazione`);
  if (existsSync(path.join(cartella, 'sitemap.xml'))) errori.push(`sitemap.xml presente in ${modalita}`);
}

const peso = file.reduce((s, f) => s + statSync(f).size, 0);
ok.push(`peso totale ${(peso / 1024 / 1024).toFixed(2)} MB in ${file.length} file`);

for (const o of ok) console.log(`✓ ${o}`);
for (const a of avvisi) console.log(`! ${a}`);
for (const e of errori) console.error(`✗ ${e}`);
if (errori.length) {
  console.error(`\n${errori.length} problemi nell’output ${rel(cartella) || cartella}.`);
  process.exit(1);
}
console.log(`\n✓ Output ${path.relative(radice, cartella)} pulito (${modalita}).`);
