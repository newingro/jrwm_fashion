#!/usr/bin/env node
// Lookbook con un numero qualsiasi di foto: costruisce il sito con manifest
// temporanei da 1, 2, 4 e 7 scatti (riusando i file esistenti) e controlla
// ordine, testo introduttivo, proporzioni 4:5, didascalie con +, righe senza
// celle vuote, bianco e nero e numerazione nell'ingrandimento.
// Non modifica dati/media.json: i manifest e le build vanno in test-risultati/.
//
// Uso: npm run test:layout   (aggiungi --schermate per salvare le immagini)

import { chromium } from 'playwright';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { avviaAnteprima, eseguiBuild, registro, verifica } from './lib/server.mjs';

const QUANTI = (process.argv.find((a) => /^--n=/.test(a))?.slice(4) || '1,2,4,7').split(',').map(Number);
const SCHERMATE = process.argv.includes('--schermate');
const RIS = 'test-risultati/layout';
mkdirSync(RIS, { recursive: true });

const base = JSON.parse(readFileSync('dati/media.json', 'utf8'));
const modelli = base.filter((v) => v.id === 'completo' || v.id === 'maglia' || v.id === 'abito' || v.id === 'tessuti');
const altre = base.filter((v) => v.section !== 'lookbook' && v.section !== 'riserva');

function manifest(n) {
  const look = Array.from({ length: n }, (_, i) => {
    const m = modelli[i % modelli.length];
    return { ...m, id: `prova-${i + 1}`, section: 'lookbook', order: 100 + i * 10, title: `Prova ${i + 1}`, preview: true };
  });
  // Ordine nel file volutamente rovesciato: conta il campo order.
  return [...altre, ...look.reverse()];
}

const r = registro('Lookbook con N foto');
const browser = await chromium.launch();

for (const n of QUANTI) {
  const percorso = `${RIS}/media-${n}.json`;
  const out = `${RIS}/dist-${n}`;
  writeFileSync(percorso, JSON.stringify(manifest(n), null, 2));
  rmSync(out, { recursive: true, force: true });
  const env = { JRWM_MANIFEST: percorso, JRWM_OUTDIR: out };
  r.sezione(`${n} foto`);
  try {
    await eseguiBuild(env);
  } catch (e) {
    await r.prova('build', () => verifica(false, e.log || e.message));
    continue;
  }
  const server = await avviaAnteprima(env);

  for (const [w, h] of [
    [1440, 900],
    [1024, 768],
    [390, 844],
    [320, 568],
  ]) {
    const p = await browser.newPage({ viewport: { width: w, height: h } });
    await p.goto(server.base + '/#lookbook', { waitUntil: 'networkidle' });
    await p.evaluate(async () => {
      await document.fonts.ready;
      for (const li of document.querySelectorAll('.lookbook__voce')) {
        li.scrollIntoView();
        await new Promise((ok) => setTimeout(ok, 60));
      }
      document.getElementById('lookbook').scrollIntoView();
    });
    await p.waitForLoadState('networkidle');
    await p.waitForFunction(() => Array.from(document.querySelectorAll('.lookbook__voce img')).every((i) => i.complete));

    await r.prova(`${w}px: ordine, 4:5, didascalie e nessuna cella vuota`, async () => {
      const d = await p.evaluate(() => {
        const g = document.querySelector('.lookbook__griglia').getBoundingClientRect();
        const voci = Array.from(document.querySelectorAll('.lookbook__voce')).map((li) => {
          const b = li.getBoundingClientRect();
          const c = li.querySelector('.lookbook__cornice').getBoundingClientRect();
          return {
            nome: li.querySelector('.lookbook__nome')?.textContent,
            piu: !!li.querySelector('.lookbook__piu')?.getClientRects().length,
            filtro: getComputedStyle(li.querySelector('img')).filter,
            l: b.left, r: b.right, t: Math.round(b.top), w: b.width,
            rapporto: c.width / c.height,
            img: li.querySelector('img').complete && li.querySelector('img').naturalWidth > 0,
          };
        });
        return {
          g: { l: g.left, r: g.right, w: g.width },
          voci,
          intro: document.querySelector('.lookbook__intro').textContent,
          nota: document.querySelector('.lookbook__nota')?.textContent,
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        };
      });
      const N = d.voci.length;
      verifica(N === n, `${N} voci invece di ${n}`);
      verifica(n === 3 ? d.intro.startsWith('Tre dettagli') : d.intro.startsWith('I dettagli da osservare'), `introduzione “${d.intro}”`);
      verifica(n === 1 ? /^Immagine illustrativa/.test(d.nota) : /^Immagini illustrative/.test(d.nota), `nota IA “${d.nota}”`);
      d.voci.forEach((v, i) => {
        verifica(v.nome === `Prova ${i + 1}` && v.piu, `posizione ${i + 1}: ${v.nome}, + ${v.piu}`);
        verifica(v.filtro === 'grayscale(1)', `${v.nome}: filtro ${v.filtro}`);
        verifica(Math.abs(v.rapporto - 0.8) < 0.01, `${v.nome}: proporzioni ${v.rapporto.toFixed(3)}`);
        verifica(v.img, `${v.nome}: immagine non caricata`);
      });
      verifica(d.overflow <= 0, `scorrimento orizzontale di ${d.overflow} px`);

      // Righe: ogni riga deve coprire tutta la larghezza della griglia.
      const righe = [...new Set(d.voci.map((v) => v.t))].map((t) => d.voci.filter((v) => v.t === t));
      righe.forEach((riga, i) => {
        const sx = Math.min(...riga.map((v) => v.l));
        const dx = Math.max(...riga.map((v) => v.r));
        verifica(Math.abs(sx - d.g.l) < 2 && Math.abs(dx - d.g.r) < 2, `riga ${i + 1} con celle vuote (${Math.round(sx - d.g.l)}…${Math.round(d.g.r - dx)} px)`);
      });
      // Una voce a tutta riga è ammessa solo in fondo (su mobile anche la prima, per scelta di impaginazione).
      const piene = d.voci.map((v, i) => (Math.abs(v.w - d.g.w) < 2 ? i : -1)).filter((i) => i >= 0);
      const ammesse = w >= 768 ? [N - 1] : [0, N - 1];
      verifica(piene.every((i) => ammesse.includes(i)), `voci a tutta riga in posizione ${piene.map((i) => i + 1)}`);
      if (w >= 768) verifica(piene.length <= 1, `più voci a tutta riga: ${piene.map((i) => i + 1)}`);
      return righe.map((rg) => rg.length).join('+');
    });

    if (w === 1440 || w === 390) {
      await r.prova(`${w}px: dialog con ${n} foto`, async () => {
        await p.click('.lookbook__voce:last-child .lookbook__link');
        const d = await p.evaluate(() => {
          const dl = document.querySelector('[data-lightbox]');
          return {
            open: dl.open,
            numero: dl.querySelector('[data-numero]').textContent,
            cont: dl.querySelector('.lightbox__contatore').textContent.replace(/\s+/g, ' ').trim(),
            nav: !dl.querySelector('[data-successiva]').hidden,
          };
        });
        const nn = String(n).padStart(2, '0');
        verifica(d.open && d.cont === `${nn} / ${nn}` && d.numero === nn, `contatore ${d.cont}, numero ${d.numero}`);
        verifica(d.nav === n > 1, n > 1 ? 'pulsanti di navigazione nascosti' : 'pulsanti visibili con una sola foto');
        await p.keyboard.press('Escape');
      });
      if (SCHERMATE) {
        await p.evaluate(() => { document.activeElement?.blur(); document.getElementById('lookbook').scrollIntoView(); });
        await p.locator('#lookbook').screenshot({ path: `${RIS}/lookbook-${n}-${w}.png` });
      }
    }
    await p.close();
  }
  server.ferma();
}

await browser.close();
const { ko } = r.fine();
process.exit(ko.length ? 1 : 0);
