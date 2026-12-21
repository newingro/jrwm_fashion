#!/usr/bin/env node
// Prova di sostituzione della copertina, come la farebbe chi mantiene il sito:
// 1. crea una foto di prova JPEG con orientamento EXIF (ruotata) e coordinate GPS;
// 2. la converte con scripts/converti-foto.mjs;
// 3. controlla rotazione, assenza di metadati, variante da 720 e nessun ingrandimento;
// 4. costruisce il sito con un manifest temporaneo in cui la copertina punta alla nuova foto;
// 5. controlla HTML, srcset, impronta anti-cache, file pubblicati e controllo dell'output;
// 6. controlla «Vedi a colori»: solo su foto autentiche approvate e davvero a colori, mai su monocromatiche;
// 7. controlla che il manifest rifiuti errori tipici (id doppio, file mancante, dimensioni, alt, segnaposto).
// Alla fine rimuove tutti i file di prova (anche in caso di errore).
//
// Uso: npm run test:sostituzione

import sharp from 'sharp';
import { chromium } from 'playwright';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { avviaAnteprima, eseguiBuild, registro, verifica } from './lib/server.mjs';
import { cromaMedia, SOGLIA_MONOCROMATICA } from '../src/lib/croma.mjs';
import { impronta, leggiWebp, validaFile, validaStruttura } from '../src/lib/media-core.mjs';

const RIS = 'test-risultati/sostituzione';
const ID = 'prova-sostituzione';
const DA_PULIRE = [`media/${ID}.webp`, `media/${ID}-720.webp`, `media/${ID}-piccola.webp`, `media/${ID}-mono.webp`];
mkdirSync(RIS, { recursive: true });
const r = registro('Sostituzione foto');

function node(...args) {
  const p = spawnSync(process.execPath, args, { encoding: 'utf8' });
  return { codice: p.status, testo: `${p.stdout}${p.stderr}` };
}

try {
  // ------------------------------------------------------------ 1. foto di prova
  const originale = `${RIS}/originale.jpg`;
  r.sezione('Foto di prova');
  await r.prova('JPEG 1000×1600 con orientamento 6 (va ruotata) e GPS', async () => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="1600">
      <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7b2d34"/><stop offset="1" stop-color="#e8dccb"/></linearGradient></defs>
      <rect width="1000" height="1600" fill="url(#g)"/>
      <rect x="0" y="0" width="1000" height="200" fill="#221f1c"/>
      <text x="80" y="140" font-size="110" fill="#fbf8f3" font-family="sans-serif">ALTO</text>
    </svg>`;
    await sharp(Buffer.from(svg))
      .jpeg({ quality: 90 })
      .withMetadata({ orientation: 6 })
      .withExifMerge({
        IFD0: { Make: 'Prova', Model: 'Fotocamera di prova' },
        IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '43/1 52/1 0/1', GPSLongitudeRef: 'E', GPSLongitude: '11/1 5/1 0/1' },
      })
      .toFile(originale);
    const m = await sharp(originale).metadata();
    verifica(m.orientation === 6 && m.width === 1000 && m.height === 1600, JSON.stringify({ o: m.orientation, w: m.width, h: m.height }));
    // Puntatore al blocco GPS (tag 0x8825) presente nell'EXIF dell'originale.
    const gps = m.exif.includes(Buffer.from([0x88, 0x25])) || m.exif.includes(Buffer.from([0x25, 0x88]));
    verifica(gps, 'blocco GPS assente nell’originale di prova');
    return `orientamento ${m.orientation}, EXIF con GPS (${m.exif.length} byte)`;
  });

  // ------------------------------------------------------------ 2. conversione
  r.sezione('Conversione');
  let voce;
  await r.prova('converti-foto produce WebP ruotato, senza metadati, con variante 720', async () => {
    const { codice, testo } = node('scripts/converti-foto.mjs', originale, ID, '--sezione', 'hero', '--titolo', 'Copertina di prova', '--alt', 'Fondo sfumato vino e avorio usato per la prova di sostituzione.');
    verifica(codice === 0, testo);
    voce = JSON.parse(testo.slice(testo.indexOf('{')));
    const grande = leggiWebp(`media/${ID}.webp`);
    const piccola = leggiWebp(`media/${ID}-720.webp`);
    verifica(grande.width === 1600 && grande.height === 1000, `grande ${grande.width}×${grande.height} (attesa 1600×1000, cioè ruotata)`);
    verifica(piccola.width === 720 && piccola.height === 450, `piccola ${piccola.width}×${piccola.height}`);
    verifica(!grande.exif && !grande.xmp && !piccola.exif && !piccola.xmp, 'metadati ancora presenti');
    const m = await sharp(`media/${ID}.webp`).metadata();
    verifica(!m.exif && !m.xmp && !m.orientation, `metadati letti da sharp: ${Object.keys(m).filter((k) => ['exif', 'xmp', 'orientation', 'icc'].includes(k))}`);
    // La fascia scura “ALTO” deve trovarsi a destra dopo la rotazione oraria.
    const { data } = await sharp(`media/${ID}-720.webp`).extract({ left: 690, top: 200, width: 20, height: 40 }).raw().toBuffer({ resolveWithObject: true });
    verifica(data[0] < 60 && data[1] < 60, `rotazione non applicata (pixel ${data[0]},${data[1]},${data[2]})`);
    verifica(voce.origin === 'foto' && voce.approvedForLive === null && voce.preview === true, 'voce proposta con valori inattesi');
    return `${grande.width}×${grande.height} + 720×450, nessun EXIF/GPS/XMP`;
  });

  await r.prova('nessun ingrandimento: un originale stretto non genera la 720', async () => {
    const stretto = `${RIS}/stretto.jpg`;
    await sharp({ create: { width: 600, height: 750, channels: 3, background: '#7b2d34' } }).jpeg().toFile(stretto);
    const { codice, testo } = node('scripts/converti-foto.mjs', stretto, `${ID}-piccola`, '--sezione', 'lookbook');
    verifica(codice === 0, testo);
    const v = JSON.parse(testo.slice(testo.indexOf('{')));
    verifica(v.width === 600 && v.small === null && !existsSync(`media/${ID}-piccola-720.webp`), JSON.stringify(v));
    const s = validaStruttura([{ ...v, order: 1 }]);
    verifica(s.errori.some((e) => /title ancora da scrivere/.test(e)) && s.errori.some((e) => /alt ancora da scrivere/.test(e)), 'segnaposto non rifiutati');
    return '600×750 senza variante; segnaposto di titolo e alt rifiutati';
  });

  // ------------------------------------------------------------ 3. build con copertina sostituita
  r.sezione('Build con la nuova copertina');
  const base = JSON.parse(readFileSync('dati/media.json', 'utf8'));
  const vecchia = base.find((v) => v.section === 'hero');
  const manifest = base.map((v) =>
    v.section === 'hero' ? { ...v, src: voce.src, small: voce.small, width: voce.width, height: voce.height, alt: voce.alt, title: voce.title } : v,
  );
  const percorso = `${RIS}/media.json`;
  const out = `${RIS}/dist`;
  writeFileSync(percorso, JSON.stringify(manifest, null, 2));
  rmSync(out, { recursive: true, force: true });

  await r.prova('build e HTML aggiornati', async () => {
    await eseguiBuild({ JRWM_MANIFEST: percorso, JRWM_OUTDIR: out });
    const html = readFileSync(`${out}/index.html`, 'utf8');
    const img = html.match(/class="apertura__foto"[^>]*>\s*(<img[^>]*>)/)?.[1] || '';
    const v = impronta(voce.src);
    verifica(img.includes(`src="/media/${ID}.webp?v=${v}"`), `src inatteso: ${img}`);
    verifica(img.includes(`/media/${ID}-720.webp?v=`) && img.includes('720w') && img.includes('1600w'), `srcset inatteso: ${img}`);
    verifica(/width="1600"/.test(img) && /height="1000"/.test(img), 'width/height non aggiornati');
    verifica(img.includes('fetchpriority="high"'), 'priorità alta persa');
    verifica(/class="jrwm-photo"/.test(img), 'classe jrwm-photo persa: la foto non sarebbe in bianco e nero');
    verifica(!html.includes(vecchia.src.replace('media/', '/media/')), 'la vecchia copertina è ancora nell’HTML');
    const pubblicati = readdirSync(`${out}/media`);
    verifica(pubblicati.includes(`${ID}.webp`) && pubblicati.includes(`${ID}-720.webp`), `file mancanti: ${pubblicati}`);
    verifica(!pubblicati.includes('copertina.webp') && !pubblicati.includes(`${ID}-piccola.webp`), `file non collegati pubblicati: ${pubblicati}`);
    return `?v=${v}, ${pubblicati.length} file in media/`;
  });

  await r.prova('controllo dell’output sulla build sostituita', async () => {
    const p = spawnSync(process.execPath, ['scripts/verifica-output.mjs', out], {
      encoding: 'utf8',
      env: { ...process.env, JRWM_MANIFEST: percorso },
    });
    verifica(p.status === 0, p.stdout + p.stderr);
  });

  await r.prova('l’impronta anti-cache cambia se cambia il file con lo stesso nome', async () => {
    const prima = impronta(voce.src);
    const copia = readFileSync(voce.src);
    await sharp(originale).rotate().resize({ width: 1600 }).modulate({ brightness: 1.1 }).webp({ quality: 82 }).toFile(voce.src);
    const dopo = impronta(voce.src);
    writeFileSync(voce.src, copia);
    verifica(prima !== dopo, 'impronta invariata');
    return `${prima} → ${dopo}`;
  });


  // ------------------------------------------------------------ 4. «Vedi a colori»
  r.sezione('Vedi a colori nell’ingrandimento');
  const mono = `media/${ID}-mono.webp`;
  const maglia = base.find((v) => v.id === 'maglia');
  await sharp(maglia.src).grayscale().webp({ quality: 82 }).toFile(mono);
  const conColori = base.map((v) => {
    if (v.id === 'completo') return { ...v, origin: 'foto', approvedForLive: true };
    if (v.id === 'maglia') return { ...v, origin: 'foto', approvedForLive: true, src: mono, small: null };
    return v;
  });
  const percorsoColori = `${RIS}/media-colori.json`;
  const outColori = `${RIS}/dist-colori`;
  writeFileSync(percorsoColori, JSON.stringify(conColori, null, 2));
  rmSync(outColori, { recursive: true, force: true });

  await r.prova('la misura del colore distingue originale e monocromatica', async () => {
    const a = await cromaMedia(base.find((v) => v.id === 'completo').src);
    const b = await cromaMedia(mono);
    verifica(a >= SOGLIA_MONOCROMATICA && b < SOGLIA_MONOCROMATICA, `croma ${a.toFixed(1)} / ${b.toFixed(1)} (soglia ${SOGLIA_MONOCROMATICA})`);
    return `completo ${a.toFixed(1)}, copia monocromatica ${b.toFixed(1)}`;
  });

  await r.prova('pulsante solo sulla foto autentica a colori; il ritorno ripristina il bianco e nero', async () => {
    const env = { JRWM_MANIFEST: percorsoColori, JRWM_OUTDIR: outColori };
    await eseguiBuild(env);
    const server = await avviaAnteprima(env);
    const browser = await chromium.launch();
    try {
      const pagina = await browser.newPage({ viewport: { width: 1440, height: 900 } });
      await pagina.goto(`${server.base}/`);
      const stato = async () =>
        pagina.evaluate(() => {
          const b = document.querySelector('.lightbox__colore');
          const img = document.querySelector('.lightbox img');
          return { visibile: b && !b.hidden && b.offsetParent !== null, testo: b?.textContent?.trim(), premuto: b?.getAttribute('aria-pressed'), filtro: img ? getComputedStyle(img).filter : '' };
        });
      const voci = pagina.locator('.lookbook__link');
      const esiti = [];
      for (const [i, nome, atteso] of [[0, 'completo (foto approvata a colori)', true], [1, 'maglia (foto approvata ma monocromatica)', false], [2, 'abito (immagine IA)', false]]) {
        await voci.nth(i).click();
        await pagina.waitForSelector('.lightbox[open]');
        const s = await stato();
        verifica(s.visibile === atteso, `${nome}: pulsante ${s.visibile ? 'visibile' : 'nascosto'}`);
        verifica(/grayscale\(1\)/.test(s.filtro), `${nome}: all’apertura la foto non è in bianco e nero (${s.filtro})`);
        if (atteso) {
          await pagina.locator('.lightbox__colore').click();
          const dopo = await stato();
          verifica(dopo.premuto === 'true' && /Torna al bianco e nero/.test(dopo.testo) && !/grayscale\(1\)/.test(dopo.filtro), `a colori: ${JSON.stringify(dopo)}`);
          await pagina.locator('.lightbox__colore').click();
          const ritorno = await stato();
          verifica(ritorno.premuto === 'false' && /Vedi a colori/.test(ritorno.testo) && /grayscale\(1\)/.test(ritorno.filtro), `ritorno: ${JSON.stringify(ritorno)}`);
        }
        esiti.push(`${nome.split(' ')[0]} ${s.visibile ? 'sì' : 'no'}`);
        await pagina.keyboard.press('Escape');
        await pagina.waitForFunction(() => !document.querySelector('.lightbox[open]'));
      }
      const griglia = await pagina.evaluate(() => [...document.querySelectorAll('.lookbook img')].every((i) => /grayscale\(1\)/.test(getComputedStyle(i).filter)));
      verifica(griglia, 'in griglia una foto approvata non è in bianco e nero');
      return esiti.join(', ');
    } finally {
      await browser.close();
      await server.ferma();
    }
  });

  // ------------------------------------------------------------ 5. errori tipici rifiutati
  r.sezione('Errori tipici nel manifest');
  const casi = [
    ['id duplicato', (m) => [...m, { ...m[1] }], /id duplicato/],
    ['file mancante', (m) => m.map((v, i) => (i === 1 ? { ...v, src: 'media/non-esiste.webp' } : v)), /non trovato|mancante|inesistente/i],
    ['dimensioni sbagliate', (m) => m.map((v, i) => (i === 1 ? { ...v, width: v.width + 10 } : v)), /dimensioni/],
    ['alt troppo breve', (m) => m.map((v, i) => (i === 1 ? { ...v, alt: 'Foto' } : v)), /alt/],
    ['sezione inesistente', (m) => m.map((v, i) => (i === 1 ? { ...v, section: 'vetrina' } : v)), /section/],
    ['approvazione non booleana', (m) => m.map((v, i) => (i === 1 ? { ...v, approvedForLive: 'sì' } : v)), /approvedForLive/],
  ];
  for (const [nome, cambia, atteso] of casi) {
    await r.prova(`rifiutato: ${nome}`, async () => {
      const m = cambia(structuredClone(base));
      const s = validaStruttura(m);
      const f = s.errori.length ? { errori: [] } : validaFile(m, process.cwd());
      const errori = [...s.errori, ...f.errori];
      verifica(errori.some((e) => atteso.test(e)), `nessun errore atteso; errori: ${errori.join(' | ') || 'nessuno'}`);
      return errori.find((e) => atteso.test(e));
    });
  }
  await r.prova('una build con manifest errato si ferma', async () => {
    const errato = `${RIS}/media-errato.json`;
    writeFileSync(errato, JSON.stringify([...base, { ...base[1] }], null, 2));
    let fermata = false;
    try {
      await eseguiBuild({ JRWM_MANIFEST: errato, JRWM_OUTDIR: `${RIS}/dist-errato` });
    } catch (e) {
      fermata = /id duplicato/.test(e.log || '');
    }
    verifica(fermata, 'la build non si è fermata sull’id duplicato');
  });
} finally {
  for (const f of DA_PULIRE) rmSync(f, { force: true });
  rmSync(`${RIS}/dist`, { recursive: true, force: true });
  rmSync(`${RIS}/dist-errato`, { recursive: true, force: true });
  rmSync(`${RIS}/dist-colori`, { recursive: true, force: true });
}

r.sezione('Pulizia');
await r.prova('nessun file di prova rimasto in media/', async () => {
  const rimasti = readdirSync('media').filter((f) => f.startsWith(ID));
  verifica(!rimasti.length, rimasti.join(', '));
});

const { ko } = r.fine();
process.exit(ko.length ? 1 : 0);
