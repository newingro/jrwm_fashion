#!/usr/bin/env node
// Collaudo nel browser della build in dist/ (o di BASE_URL se impostato).
// Larghezze 320, 390, 768, 1024, 1440; zoom 200%; script disattivati;
// movimento ridotto; menu, ancore, dialog, contatti, pagine legali, 404;
// richieste esterne, cookie e archiviazione; contrasto; misure di laboratorio.
//
// Uso: npm run build && npm test            (opzione --schermate per aggiornare docs/schermate)

import { chromium } from 'playwright';
import sharp from 'sharp';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { avviaAnteprima, registro, verifica } from './lib/server.mjs';

const SCHERMATE = process.argv.includes('--schermate');
const RIS = 'test-risultati';
mkdirSync(RIS, { recursive: true });
if (SCHERMATE) mkdirSync('docs/schermate', { recursive: true });

const azienda = JSON.parse(readFileSync('dati/azienda.json', 'utf8'));
const S = azienda.showroom;

let server = null;
const BASE = process.env.BASE_URL || ((server = await avviaAnteprima()), server.base);
const origine = new URL(BASE).origin;
const browser = await chromium.launch();
const r = registro('Collaudo');

// Raccolta globale di richieste esterne, cookie e intestazioni Set-Cookie.
const esterne = new Set();
const setCookie = new Set();
async function nuovoContesto(opz = {}) {
  const c = await browser.newContext({ deviceScaleFactor: 1, ...opz });
  // Rettangoli dei soli nodi di testo (non dei blocchi che li contengono).
  await c.addInitScript(() => {
    window.rettangoliTesto = (e) => {
      const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
      const out = [];
      for (let n = w.nextNode(); n; n = w.nextNode()) {
        if (!n.textContent.trim()) continue;
        const rg = document.createRange();
        rg.selectNodeContents(n);
        out.push(...Array.from(rg.getClientRects()).filter((r) => r.width > 0 && r.height > 0));
      }
      return out;
    };
  });
  c.on('request', (q) => {
    const u = new URL(q.url());
    if (/^https?:$/.test(u.protocol) && u.origin !== origine) esterne.add(u.href);
  });
  c.on('response', async (risp) => {
    const h = await risp.headerValue('set-cookie');
    if (h) setCookie.add(`${risp.url()} → ${h}`);
  });
  return c;
}

async function caricaTutto(p) {
  await p.evaluate(() => document.fonts.ready);
  await p.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += innerHeight * 0.6) {
      scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 50));
    }
    scrollTo(0, 0);
  });
  await p.waitForLoadState('networkidle');
  await p.waitForFunction(() => Array.from(document.images).every((i) => i.complete));
}

// Riquadro del viso nella copertina attuale (frazioni dell'immagine 1536×1024).
// Se la copertina cambia, la prova del viso si salta e va rivista a occhio.
const VISO = { x0: 0.65, x1: 0.83, y0: 0.02, y1: 0.235 };

const LARGHEZZE = [
  [320, 568],
  [390, 844],
  [768, 1024],
  [1024, 768],
  [1440, 900],
];

// ---------------------------------------------------------------- Home per larghezza
for (const [w, h] of LARGHEZZE) {
  r.sezione(`Home a ${w}×${h}`);
  const ctx = await nuovoContesto({ viewport: { width: w, height: h } });
  const p = await ctx.newPage();
  const scaricati = [];
  p.on('request', (q) => q.url().includes('/media/') && scaricati.push(new URL(q.url()).pathname));
  await p.goto(BASE + '/', { waitUntil: 'networkidle' });

  await r.prova('azioni dell’apertura visibili senza scorrere', async () => {
    const v = await p.evaluate(() =>
      ['.apertura .pulsante', '.apertura .link-sottolineato'].map((s) => document.querySelector(s).getBoundingClientRect().bottom),
    );
    verifica(v.every((b) => b <= h), `fondo dei pulsanti a ${v.map(Math.round)} px, finestra ${h}`);
    return `pulsanti entro ${Math.round(Math.max(...v))} px su ${h}`;
  });

  await caricaTutto(p);

  await r.prova('nessuno scorrimento orizzontale', async () => {
    const d = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    verifica(d <= 0, `contenuto più largo di ${d} px`);
  });

  await r.prova('immagini caricate e una sola versione per foto', async () => {
    const stato = await p.evaluate(() =>
      Array.from(document.querySelectorAll('main img:not([data-immagine])')).map((i) => ({ ok: i.complete && i.naturalWidth > 0, src: i.currentSrc || i.getAttribute('src') })),
    );
    verifica(stato.every((s) => s.ok), `immagini non caricate: ${stato.filter((s) => !s.ok).map((s) => s.src)}`);
    const nomi = scaricati.map((u) => u.replace(/^\/media\//, '').replace(/-720\.webp$|\.webp$/, ''));
    const doppie = nomi.filter((n, i) => nomi.indexOf(n) !== i);
    verifica(!doppie.length, `scaricate due versioni di: ${[...new Set(doppie)]}`);
    return scaricati.map((u) => u.replace('/media/', '')).join(', ');
  });

  await r.prova('un solo H1 e dimensioni dei titoli', async () => {
    const d = await p.evaluate(() => {
      const h1 = document.querySelectorAll('h1');
      return { n: h1.length, testo: h1[0]?.textContent.replace(/\s+/g, ' ').trim(), px: parseFloat(getComputedStyle(h1[0]).fontSize) };
    });
    verifica(d.n === 1 && d.testo === 'Pronto moda donna.', `h1: ${d.n} “${d.testo}”`);
    if (w === 1440) verifica(Math.abs(d.px - 100) <= 2, `H1 ${d.px} px invece di circa 100`);
    if (w === 390) verifica(d.px >= 54 && d.px <= 58, `H1 ${d.px} px invece di 54–58`);
    return `H1 ${Math.round(d.px)} px`;
  });

  await r.prova('altezze di intestazione e apertura', async () => {
    const d = await p.evaluate(() => ({
      testata: document.querySelector('.testata').getBoundingClientRect().height,
      apertura: document.querySelector('.apertura').getBoundingClientRect().height,
    }));
    if (w >= 768) verifica(Math.abs(d.testata - 88) <= 1, `intestazione ${d.testata} px`);
    else verifica(Math.abs(d.testata - 64) <= 1, `intestazione ${d.testata} px`);
    if (w === 1440) verifica(Math.abs(d.apertura - 685) <= 10, `apertura ${d.apertura} px invece di circa 685`);
    return `intestazione ${d.testata}, apertura ${Math.round(d.apertura)} px`;
  });

  await r.prova('volto libero: nessun testo sopra il viso della copertina', async () => {
    const d = await p.evaluate((viso) => {
      const img = document.querySelector('.apertura__foto');
      if (!img || !img.currentSrc.includes('/media/copertina')) return null;
      const b = img.getBoundingClientRect();
      const scala = Math.max(b.width / img.naturalWidth, b.height / img.naturalHeight);
      const dw = img.naturalWidth * scala;
      const dh = img.naturalHeight * scala;
      const [px, py] = getComputedStyle(img).objectPosition.split(' ').map((v) => parseFloat(v) / 100);
      const ox = b.left + (b.width - dw) * px;
      const oy = b.top + (b.height - dh) * py;
      const v = { l: ox + viso.x0 * dw, r: ox + viso.x1 * dw, t: oy + viso.y0 * dh, b: oy + viso.y1 * dh };
      const testi = Array.from(document.querySelectorAll('.apertura__contenuto > *, .apertura__azioni > *, .apertura__lookbook'))
        .filter((e) => e.offsetParent !== null)
        .flatMap((e) => rettangoliTesto(e).map((q) => ({ e: e.className || e.tagName, q })));
      const sopra = testi.filter(({ q }) => q.right > v.l && q.left < v.r && q.bottom > v.t && q.top < v.b).map((t) => t.e);
      return { sopra: [...new Set(sopra)], visibile: Math.round(Math.max(0, Math.min(v.r, innerWidth) - Math.max(v.l, 0))) };
    }, VISO);
    if (!d) return 'copertina diversa: prova saltata';
    verifica(!d.sopra.length, `testo sopra il viso: ${d.sopra}`);
    verifica(d.visibile > 40, `viso fuori inquadratura (${d.visibile} px visibili)`);
    return `viso libero, ${d.visibile} px di larghezza visibili`;
  });

  await r.prova('testo corrente 16–19 px, interlinea ≥ 1,45', async () => {
    const d = await p.evaluate(() =>
      ['.lookbook__intro', '.showroom__paragrafo', '.apertura__testo', '.contatti__orari'].map((s) => {
        const c = getComputedStyle(document.querySelector(s));
        return [s, parseFloat(c.fontSize), parseFloat(c.lineHeight) / parseFloat(c.fontSize)];
      }),
    );
    for (const [s, px, lh] of d) verifica(px >= 16 && px <= 19.01 && lh >= 1.45, `${s}: ${px} px, interlinea ${lh.toFixed(2)}`);
    return d.map(([, px]) => px.toFixed(1)).join('/') + ' px';
  });

  await r.prova('bersagli tattili di almeno 44 px', async () => {
    const piccoli = await p.evaluate(() =>
      Array.from(document.querySelectorAll('a, button, summary'))
        .filter((e) => e.offsetParent !== null && !e.closest('dialog') && !e.classList.contains('salta'))
        .map((e) => {
          const b = e.getBoundingClientRect();
          const t = (e.textContent.trim() || e.querySelector('img')?.alt || e.getAttribute('aria-label') || e.className).slice(0, 30);
          return { t, w: b.width, h: b.height };
        })
        .filter((b) => b.w > 0 && b.h > 0 && (b.w < 44 || b.h < 44)),
    );
    verifica(!piccoli.length, piccoli.map((b) => `“${b.t}” ${Math.round(b.w)}×${Math.round(b.h)}`).join(', '));
  });

  await r.prova('disposizione del lookbook', async () => {
    const v = await p.evaluate(() =>
      Array.from(document.querySelectorAll('.lookbook__cornice')).map((c) => {
        const b = c.getBoundingClientRect();
        return { x: Math.round(b.left), y: Math.round(b.top + scrollY), w: Math.round(b.width), h: Math.round(b.height) };
      }),
    );
    const cont = await p.evaluate(() => document.querySelector('.lookbook__griglia').getBoundingClientRect().width);
    verifica(v.length === 3, `${v.length} foto`);
    for (const c of v) verifica(Math.abs(c.w / c.h - 0.8) < 0.01, `rapporto ${c.w}×${c.h} diverso da 4:5`);
    if (w >= 768) {
      verifica(v.every((c) => c.y === v[0].y && c.h === v[0].h), 'tre colonne non allineate o di altezza diversa');
    } else {
      verifica(Math.abs(v[0].w - cont) <= 1, 'il primo scatto non occupa tutta la larghezza');
      verifica(v[1].y === v[2].y && v[1].w === v[2].w && v[1].y > v[0].y, 'secondo e terzo non affiancati');
    }
    return v.map((c) => `${c.w}×${c.h}`).join(' ');
  });

  if (w === 1440 || w === 390) {
    await p.screenshot({ path: `${RIS}/home-${w}.png`, fullPage: true });
  }
  await ctx.close();
}

// ---------------------------------------------------------------- Ancore
r.sezione('Ancore e navigazione (1440)');
{
  const ctx = await nuovoContesto({ viewport: { width: 1440, height: 900 } });
  const p = await ctx.newPage();
  await p.goto(BASE + '/', { waitUntil: 'networkidle' });
  for (const [sel, id] of [
    ['.testata__nav a[href="#lookbook"]', 'lookbook'],
    ['.testata__nav a[href="#showroom"]', 'showroom'],
    ['.testata__nav a[href="#contatti"]', 'contatti'],
    ['.apertura__lookbook', 'lookbook'],
  ]) {
    await r.prova(`${sel} porta a #${id}`, async () => {
      await p.evaluate(() => scrollTo(0, 0));
      await p.click(sel);
      await p.waitForFunction((id) => {
        const t = document.getElementById(id).getBoundingClientRect().top;
        return location.hash === '#' + id && t >= -2 && t <= 40;
      }, id, { timeout: 4000 });
    });
  }
  await r.prova('link “Come arrivare” verso le indicazioni', async () => {
    const a = await p.$eval('.testata__arrivo', (e) => ({ href: e.href, target: e.target, rel: e.rel }));
    verifica(a.href === S.indicazioni, `href ${a.href}`);
    verifica(a.target === '_blank' && /noopener/.test(a.rel) && /noreferrer/.test(a.rel), 'target/rel non corretti');
  });
  await r.prova('collegamento per saltare al contenuto e focus visibile', async () => {
    await p.goto(BASE + '/', { waitUntil: 'networkidle' });
    await p.keyboard.press('Tab');
    const salta = await p.evaluate(() => {
      const e = document.activeElement;
      const b = e.getBoundingClientRect();
      return { cls: e.className, top: b.top, outline: getComputedStyle(e).outlineStyle };
    });
    verifica(salta.cls === 'salta' && salta.top >= 0, 'il primo Tab non mostra “Salta al contenuto”');
    const stili = [];
    for (let i = 0; i < 12; i++) {
      await p.keyboard.press('Tab');
      stili.push(await p.evaluate(() => {
        const e = document.activeElement;
        const c = getComputedStyle(e);
        return `${e.tagName}:${c.outlineStyle}:${c.outlineWidth}`;
      }));
    }
    const senza = stili.filter((s) => /:none:|:0px$/.test(s));
    verifica(!senza.length, `elementi senza contorno di focus: ${senza}`);
    await p.keyboard.press('Shift+Tab');
    return `${stili.length} elementi con contorno`;
  });
  await ctx.close();
}

// ---------------------------------------------------------------- Menu mobile
r.sezione('Menu compatto (390)');
{
  const ctx = await nuovoContesto({ viewport: { width: 390, height: 844 }, hasTouch: true });
  const p = await ctx.newPage();
  await p.goto(BASE + '/', { waitUntil: 'networkidle' });
  const posizione = () => p.evaluate(() => [scrollY, document.querySelector('main').getBoundingClientRect().top]);

  await r.prova('“Come arrivare” resta visibile accanto al menu', async () => {
    const vis = await p.evaluate(() => {
      const a = document.querySelector('.testata__arrivo').getBoundingClientRect();
      const m = document.querySelector('.menu__pulsante').getBoundingClientRect();
      return a.width > 0 && m.width > 0 && a.right <= m.left;
    });
    verifica(vis, 'link o pulsante non visibili');
  });
  await r.prova('apertura senza spostare la pagina, chiusura con Esc e focus sul pulsante', async () => {
    const prima = await posizione();
    await p.click('.menu__pulsante');
    verifica(await p.$eval('[data-menu]', (d) => d.open), 'il menu non si apre');
    verifica(await p.isVisible('.menu__pannello a[href="#showroom"]'), 'voci non visibili');
    const dopo = await posizione();
    verifica(prima.join() === dopo.join(), `la pagina si è spostata: ${prima} → ${dopo}`);
    await p.keyboard.press('Escape');
    verifica(!(await p.$eval('[data-menu]', (d) => d.open)), 'Esc non chiude');
    verifica(await p.evaluate(() => document.activeElement.classList.contains('menu__pulsante')), 'focus non torna al pulsante');
  });
  await r.prova('si chiude dopo la scelta e porta alla sezione', async () => {
    await p.click('.menu__pulsante');
    await p.click('.menu__pannello a[href="#contatti"]');
    verifica(!(await p.$eval('[data-menu]', (d) => d.open)), 'resta aperto');
    await p.waitForFunction(() => location.hash === '#contatti' && Math.abs(document.getElementById('contatti').getBoundingClientRect().top) < 40);
  });
  await r.prova('apribile da tastiera', async () => {
    await p.focus('.menu__pulsante');
    await p.keyboard.press('Enter');
    verifica(await p.$eval('[data-menu]', (d) => d.open), 'Invio non apre');
    await p.keyboard.press('Tab');
    const f = await p.evaluate(() => document.activeElement.textContent);
    verifica(f.trim() === 'Lookbook', `dopo Tab il focus è su “${f}”`);
    await p.keyboard.press('Escape');
  });
  await r.prova('clic esterno chiude', async () => {
    await p.click('.menu__pulsante');
    await p.mouse.click(200, 700);
    verifica(!(await p.$eval('[data-menu]', (d) => d.open)), 'resta aperto');
  });
  if (SCHERMATE) {
    await p.evaluate(() => scrollTo(0, 0));
    await p.click('.menu__pulsante');
    await p.screenshot({ path: `${RIS}/menu-390.png` });
    await p.keyboard.press('Escape');
  }
  await ctx.close();
}

// ---------------------------------------------------------------- Dialog lookbook
for (const [w, h] of [
  [1440, 900],
  [390, 844],
]) {
  r.sezione(`Dialog del lookbook (${w})`);
  const ctx = await nuovoContesto({ viewport: { width: w, height: h }, hasTouch: w < 768 });
  const p = await ctx.newPage();
  await p.goto(BASE + '/#lookbook', { waitUntil: 'networkidle' });
  const stato = () =>
    p.evaluate(() => {
      const d = document.querySelector('[data-lightbox]');
      const img = d.querySelector('[data-immagine]');
      const b = img.getBoundingClientRect();
      return {
        aperto: d.open,
        contatore: d.querySelector('.lightbox__contatore').textContent.replace(/\s+/g, ' ').trim(),
        titolo: d.querySelector('[data-titolo]').textContent,
        alt: img.alt,
        dentro: b.top >= 0 && b.left >= 0 && b.bottom <= innerHeight && b.right <= innerWidth,
        caricata: img.complete && img.naturalWidth > 0,
        focus: document.activeElement?.closest('[data-lightbox]') ? document.activeElement.textContent.trim() : document.activeElement?.className,
        bloccata: getComputedStyle(document.documentElement).overflow === 'hidden',
      };
    });

  await r.prova('apertura con clic: titolo, contatore, alt, focus su Chiudi', async () => {
    await p.click('.lookbook__voce:nth-child(1) .lookbook__link');
    await p.waitForFunction(() => document.querySelector('[data-immagine]').complete);
    const s = await stato();
    verifica(s.aperto && s.contatore === '01 / 03' && s.titolo === 'Il completo', JSON.stringify(s));
    verifica(s.alt.startsWith('Completo gessato'), `alt “${s.alt}”`);
    verifica(s.focus === 'Chiudi', `focus su ${s.focus}`);
    verifica(s.dentro && s.caricata, 'immagine fuori dal viewport o non caricata');
  });
  await r.prova('pagina bloccata sotto il dialog', async () => {
    const y0 = await p.evaluate(() => scrollY);
    await p.mouse.wheel(0, 800);
    await p.waitForTimeout(150);
    const s = await stato();
    verifica(s.bloccata && (await p.evaluate(() => scrollY)) === y0, 'la pagina scorre');
  });
  await r.prova('frecce della tastiera e pulsanti precedente/successiva', async () => {
    await p.keyboard.press('ArrowRight');
    let s = await stato();
    verifica(s.contatore === '02 / 03' && s.titolo === 'La maglia', s.contatore);
    await p.keyboard.press('ArrowLeft');
    await p.keyboard.press('ArrowLeft');
    s = await stato();
    verifica(s.contatore === '03 / 03' && s.titolo === 'L’abito', `ritorno circolare: ${s.contatore}`);
    await p.click('[data-successiva]');
    s = await stato();
    verifica(s.contatore === '01 / 03', `Successiva: ${s.contatore}`);
    await p.click('[data-precedente]');
    s = await stato();
    verifica(s.contatore === '03 / 03', `Precedente: ${s.contatore}`);
  });
  await r.prova('il focus resta nel dialog', async () => {
    for (let i = 0; i < 6; i++) await p.keyboard.press('Tab');
    const dentro = await p.evaluate(() => !!document.activeElement.closest('[data-lightbox]') || document.activeElement === document.body);
    verifica(dentro, 'il focus esce verso la pagina');
  });
  if (w < 768) {
    await r.prova('scorrimento col dito', async () => {
      const cdp = await ctx.newCDPSession(p);
      const tocco = async (tipo, x) =>
        cdp.send('Input.dispatchTouchEvent', { type: tipo, touchPoints: tipo === 'touchEnd' ? [] : [{ x, y: 400 }] });
      const prima = (await stato()).contatore;
      await tocco('touchStart', 320);
      for (const x of [280, 220, 160, 100]) await tocco('touchMove', x);
      await tocco('touchEnd', 100);
      await p.waitForTimeout(100);
      const dopo = (await stato()).contatore;
      verifica(prima !== dopo, `il contatore resta ${dopo}`);
      return `${prima} → ${dopo}`;
    });
  }
  if (SCHERMATE) {
    await p.waitForFunction(() => document.querySelector('[data-immagine]').complete);
    await p.screenshot({ path: `${RIS}/dialog-${w}.png` });
  }
  await r.prova('Esc chiude e riporta il focus sulla foto di partenza', async () => {
    await p.keyboard.press('Escape');
    await p.waitForFunction(() => !document.querySelector('[data-lightbox]').open && !document.documentElement.classList.contains('lightbox-aperto'), null, { timeout: 2000 }).catch(() => {});
    const s = await stato();
    verifica(!s.aperto && !s.bloccata, 'dialog ancora aperto o pagina bloccata');
    const f = await p.evaluate(() => document.activeElement.closest('.lookbook__voce')?.querySelector('.lookbook__nome').textContent);
    verifica(f === 'Il completo', `focus su ${f}`);
  });
  await r.prova('apertura da tastiera con Invio', async () => {
    await p.focus('.lookbook__voce:nth-child(2) .lookbook__link');
    await p.keyboard.press('Enter');
    const s = await stato();
    verifica(s.aperto && s.contatore === '02 / 03', s.contatore);
    await p.click('[data-chiudi]');
    await p.waitForTimeout(50);
    verifica(!(await stato()).aperto, 'Chiudi non chiude');
  });
  await ctx.close();
}

// ---------------------------------------------------------------- Contatti
r.sezione('Contatti');
{
  const ctx = await nuovoContesto({ viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage();
  await p.goto(BASE + '/', { waitUntil: 'networkidle' });
  await r.prova('telefono, email, indicazioni e scheda Maps dai dati', async () => {
    const l = await p.evaluate(() => Array.from(document.querySelectorAll('a')).map((a) => ({ h: a.getAttribute('href'), t: a.target, r: a.rel })));
    const tel = l.filter((a) => a.h.startsWith('tel:'));
    verifica(tel.length >= 3 && tel.every((a) => a.h === 'tel:+3905741490689'), `tel: ${tel.map((a) => a.h)}`);
    verifica(l.some((a) => a.h === 'mailto:info@jrwmfashion.com'), 'mailto mancante');
    const maps = l.filter((a) => /google\.com\/maps|maps\.app\.goo\.gl/.test(a.h));
    verifica(maps.every((a) => a.t === '_blank' && /noopener/.test(a.r) && /noreferrer/.test(a.r)), 'link a Maps senza _blank/noopener/noreferrer');
    verifica(maps.some((a) => a.h === S.maps) && maps.filter((a) => a.h === S.indicazioni).length >= 3, 'indicazioni o scheda Maps mancanti');
    const dest = new URL(S.indicazioni).searchParams.get('destination');
    verifica(/JRWM/.test(dest) && /140\/17/.test(dest), `destinazione ${dest}`);
    return `destinazione: ${dest}`;
  });
  await r.prova('ordine su mobile: contatti prima della foto', async () => {
    const [t, f] = await p.evaluate(() => ['.contatti__testo', '.contatti__foto'].map((s) => document.querySelector(s).getBoundingClientRect().top));
    verifica(t < f, 'foto prima dei contatti');
  });
  await r.prova('indirizzo selezionabile e orari non inventati', async () => {
    const d = await p.evaluate(() => {
      const a = document.querySelector('.contatti__indirizzo');
      const sel = getSelection();
      sel.selectAllChildren(a);
      return { testo: sel.toString().trim(), orari: document.querySelector('.contatti__orari').textContent.trim() };
    });
    verifica(d.testo === 'Via Chemnitz, 140/17 · 59100 Prato (PO)', `selezione “${d.testo}”`);
    verifica(d.orari === 'Per conoscere gli orari, chiamaci prima di partire.', d.orari);
    const html = await p.content();
    verifica(!/aperto ora|chiuso ora|aperto adesso/i.test(html), 'stato aperto/chiuso presente');
  });
  await ctx.close();
}

// ---------------------------------------------------------------- Pagine legali e 404
r.sezione('Pagine informative e 404');
for (const [w, h] of [
  [320, 568],
  [1440, 900],
]) {
  const ctx = await nuovoContesto({ viewport: { width: w, height: h } });
  const p = await ctx.newPage();
  for (const [percorso, titolo] of [
    ['/privacy/', 'Informativa privacy'],
    ['/cookie/', 'Cookie e strumenti del sito'],
    ['/note-legali/', 'Note legali'],
  ]) {
    await r.prova(`${percorso} da URL diretto a ${w}`, async () => {
      const risp = await p.goto(BASE + percorso, { waitUntil: 'networkidle' });
      verifica(risp.status() === 200, `stato ${risp.status()}`);
      const d = await p.evaluate(() => ({
        h1: Array.from(document.querySelectorAll('h1')).map((e) => e.textContent.trim()),
        data: document.querySelector('.pagina__data time')?.textContent,
        dt: document.querySelector('.pagina__data time')?.getAttribute('datetime'),
        home: !!document.querySelector('.pagina__ritorno a[href="/"]'),
        nav: Array.from(document.querySelectorAll('.testata__nav a, .menu__pannello a')).map((a) => a.getAttribute('href')),
        piede: !!document.querySelector('footer .piede__legale'),
        larghezza: document.querySelector('.testo-lungo').getBoundingClientRect().width,
        overflow: document.documentElement.scrollWidth - innerWidth,
      }));
      verifica(d.h1.length === 1 && d.h1[0] === titolo, `h1 ${d.h1}`);
      verifica(d.dt && !Number.isNaN(Date.parse(d.dt)) && d.data, 'data di aggiornamento mancante');
      verifica(d.home && d.piede, 'ritorno alla home o footer mancanti');
      verifica(d.nav.includes('/#showroom') && d.nav.includes('/#contatti'), `ancore interne ${d.nav}`);
      verifica(d.larghezza <= 705, `testo largo ${d.larghezza} px`);
      verifica(d.overflow <= 0, `scorrimento orizzontale di ${d.overflow} px`);
      if (w === 1440 && SCHERMATE && percorso === '/privacy/') await p.screenshot({ path: `${RIS}/privacy-1440.png` });
      return `aggiornata il ${d.data}`;
    });
  }
  await r.prova(`404 utile a ${w}`, async () => {
    const risp = await p.goto(BASE + '/vecchia-pagina-inesistente/', { waitUntil: 'networkidle' });
    verifica(risp.status() === 404, `stato ${risp.status()}`);
    const d = await p.evaluate(() => ({
      h1: document.querySelector('h1')?.textContent.replace(/\s+/g, ' ').trim(),
      home: !!document.querySelector('.non-trovata a[href="/"]'),
      ind: !!document.querySelector('.non-trovata a[href*="google.com/maps/dir"]'),
      tel: !!document.querySelector('.non-trovata a[href^="tel:"]'),
      overflow: document.documentElement.scrollWidth - innerWidth,
    }));
    verifica(d.h1 === 'Pagina non trovata.' && d.home && d.ind && d.tel && d.overflow <= 0, JSON.stringify(d));
    if (w === 390 && SCHERMATE) await p.screenshot({ path: `${RIS}/404.png` });
  });
  await ctx.close();
}

// ---------------------------------------------------------------- Script disattivati
r.sezione('Script disattivati');
for (const [w, h] of [
  [390, 844],
  [1440, 900],
]) {
  const ctx = await nuovoContesto({ viewport: { width: w, height: h }, javaScriptEnabled: false });
  const p = await ctx.newPage();
  await p.goto(BASE + '/', { waitUntil: 'networkidle' });
  await r.prova(`contenuto leggibile senza script a ${w}`, async () => {
    const d = await p.evaluate(() => ({
      h1: document.querySelector('h1').getBoundingClientRect().height > 0,
      foto: Array.from(document.querySelectorAll('.lookbook__link')).map((a) => a.getAttribute('href')),
      sezioni: ['lookbook', 'showroom', 'contatti'].every((id) => document.getElementById(id)?.getBoundingClientRect().height > 100),
    }));
    verifica(d.h1 && d.sezioni, 'titolo o sezioni non visibili');
    verifica(d.foto.length === 3 && d.foto.every((h) => /^\/media\/.+\.webp\?v=/.test(h)), `link alle foto: ${d.foto}`);
  });
  if (w < 768) {
    await r.prova('menu funzionante senza script', async () => {
      await p.click('.menu__pulsante');
      verifica(await p.isVisible('.menu__pannello a[href="#lookbook"]'), 'menu non apribile');
    });
  }
  await ctx.close();
}

// ---------------------------------------------------------------- Movimento ridotto e zoom
r.sezione('Movimento ridotto e ingrandimento al 200%');
{
  const ctx = await nuovoContesto({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  const p = await ctx.newPage();
  await p.goto(BASE + '/', { waitUntil: 'networkidle' });
  await r.prova('prefers-reduced-motion: nessuna transizione né scorrimento animato', async () => {
    const d = await p.evaluate(() => ({
      img: getComputedStyle(document.querySelector('.lookbook__cornice img')).transitionDuration,
      scroll: getComputedStyle(document.documentElement).scrollBehavior,
    }));
    verifica(parseFloat(d.img) <= 0.001 && d.scroll === 'auto', JSON.stringify(d));
  });
  await r.prova('ingrandimento della foto al passaggio ≤ 1,025', async () => {
    const ctx2 = await nuovoContesto({ viewport: { width: 1440, height: 900 } });
    const q = await ctx2.newPage();
    await q.goto(BASE + '/#lookbook', { waitUntil: 'networkidle' });
    await q.hover('.lookbook__voce:nth-child(1) .lookbook__cornice');
    await q.waitForTimeout(900);
    const m = await q.$eval('.lookbook__voce:nth-child(1) img', (e) => new DOMMatrix(getComputedStyle(e).transform).a);
    await ctx2.close();
    verifica(m > 1 && m <= 1.0251, `scala ${m}`);
    return `scala ${m.toFixed(3)}`;
  });
  await ctx.close();
}
for (const [w, h] of [
  [640, 400],
  [720, 450],
]) {
  const ctx = await nuovoContesto({ viewport: { width: w, height: h }, deviceScaleFactor: 2 });
  const p = await ctx.newPage();
  for (const percorso of ['/', '/privacy/', '/note-legali/']) {
    await r.prova(`200% (finestra ${w * 2}×${h * 2}) ${percorso}: nessun taglio orizzontale`, async () => {
      await p.goto(BASE + percorso, { waitUntil: 'networkidle' });
      const d = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      verifica(d <= 0, `scorrimento orizzontale di ${d} px`);
    });
  }
  await r.prova(`200% (${w * 2} px): azioni raggiungibili e menu utilizzabile`, async () => {
    await p.goto(BASE + '/', { waitUntil: 'networkidle' });
    const visibile = await p.isVisible('.menu__pulsante');
    if (visibile) {
      await p.click('.menu__pulsante');
      verifica(await p.isVisible('.menu__pannello a[href="#contatti"]'), 'menu non apribile');
    }
    await p.locator('.apertura .pulsante').scrollIntoViewIfNeeded();
    verifica(await p.isVisible('.apertura .pulsante'), 'pulsante indicazioni non visibile');
  });
  await ctx.close();
}

// ---------------------------------------------------------------- Contrasto
r.sezione('Contrasto');
{
  const ctx = await nuovoContesto({ viewport: { width: 1440, height: 900 } });
  const p = await ctx.newPage();
  await p.goto(BASE + '/', { waitUntil: 'networkidle' });
  await caricaTutto(p);
  await r.prova('testi su fondi pieni (WCAG AA)', async () => {
    const coppie = await p.evaluate(() => {
      const rgb = (s) => s.match(/[\d.]+/g).map(Number);
      const lum = ([r, g, b]) => {
        const f = (c) => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
        return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
      };
      const sfondo = (e) => {
        for (; e; e = e.parentElement) {
          const c = getComputedStyle(e).backgroundColor;
          const v = rgb(c);
          if (v.length < 4 || v[3] > 0.9) return v.slice(0, 3);
        }
        return [251, 248, 243];
      };
      const sel = ['.occhiello', '.titolo-sezione', '.titolo-sezione em', '.lookbook__intro', '.lookbook__numero', '.didascalia-ia', '.showroom__paragrafo', '.link-sottolineato', '.contatti__orari', '.pulsante--vino', '.piede p', '.piede__titolo', '.piede__link', '.piede__fondo p', '.nota-revisione__testo', '.avviso-anteprima__testo', '.testata__arrivo', '.link-nav'];
      return sel.flatMap((s) =>
        Array.from(document.querySelectorAll(s)).filter((e) => !e.closest('.apertura')).slice(0, 2).map((e) => {
          const c = getComputedStyle(e);
          const L1 = lum(rgb(c.color));
          const L2 = lum(sfondo(e));
          const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
          const grande = parseFloat(c.fontSize) >= 24;
          return { s, ratio: +ratio.toFixed(2), minimo: grande ? 3 : 4.5 };
        }),
      );
    });
    const ko = coppie.filter((c) => c.ratio < c.minimo);
    verifica(!ko.length, ko.map((c) => `${c.s} ${c.ratio}:1`).join(', '));
    return `minimo ${Math.min(...coppie.map((c) => c.ratio))}:1 su ${coppie.length} elementi`;
  });
  for (const [w, h] of [
    [1440, 900],
    [390, 844],
    [320, 568],
  ]) {
    await r.prova(`testo chiaro sulla foto di apertura a ${w}`, async () => {
      await p.setViewportSize({ width: w, height: h });
      await p.evaluate(() => scrollTo(0, 0));
      const aree = await p.evaluate(() =>
        ['.apertura__titolo', '.apertura__testo', '.apertura .occhiello', '.apertura .link-sottolineato', '.apertura__didascalia', '.apertura__lookbook']
          .map((s) => document.querySelector(s))
          .filter((e) => e && e.offsetParent !== null)
          .map((e) => {
            // Area occupata dal testo, non dal blocco intero.
            const q = rettangoliTesto(e);
            const b = {
              left: Math.min(...q.map((r) => r.left)),
              top: Math.min(...q.map((r) => r.top)),
              right: Math.max(...q.map((r) => r.right)),
              bottom: Math.max(...q.map((r) => r.bottom)),
            };
            const c = getComputedStyle(e);
            const x = Math.max(0, b.left);
            const y = Math.max(0, b.top);
            return {
              s: e.className.split(' ')[0],
              x, y,
              w: Math.min(b.right, innerWidth) - x,
              h: Math.min(b.bottom, innerHeight) - y,
              px: parseFloat(c.fontSize),
              grassetto: parseInt(c.fontWeight, 10) >= 700,
              colore: c.color.match(/[\d.]+/g).map(Number),
            };
          })
          .filter((a) => a.w > 2 && a.h > 2),
      );
      await p.addStyleTag({ content: '.apertura__contenuto *, .apertura__lookbook { visibility: hidden !important }' });
      const buf = await p.screenshot();
      await p.evaluate(() => document.querySelectorAll('style').forEach((s) => s.textContent.includes('visibility: hidden !important') && s.remove()));
      const lumRgb = ([r0, g0, b0]) => {
        const f = (c) => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
        return 0.2126 * f(r0) + 0.7152 * f(g0) + 0.0722 * f(b0);
      };
      const esiti = [];
      for (const a of aree) {
        const { data, info } = await sharp(buf)
          .extract({ left: Math.round(a.x), top: Math.round(a.y), width: Math.max(1, Math.round(Math.min(a.w, w - a.x))), height: Math.max(1, Math.round(a.h)) })
          .raw()
          .toBuffer({ resolveWithObject: true });
        const lum = [];
        for (let i = 0; i < data.length; i += info.channels) {
          const f = (c) => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
          lum.push(0.2126 * f(data[i]) + 0.7152 * f(data[i + 1]) + 0.0722 * f(data[i + 2]));
        }
        lum.sort((x, y) => x - y);
        const p95 = lum[Math.floor(lum.length * 0.95)];
        // Colore del testo con eventuale trasparenza composta sul fondo più chiaro.
        const [cr, cg, cb, ca = 1] = a.colore;
        const lumTesto = lumRgb([cr, cg, cb]) * ca + p95 * (1 - ca);
        const ratio = (lumTesto + 0.05) / (p95 + 0.05);
        const grande = a.px >= 24 || (a.px >= 18.66 && a.grassetto);
        esiti.push({ s: a.s, ratio: +ratio.toFixed(2), minimo: grande ? 3 : 4.5 });
      }
      const ko = esiti.filter((e) => e.ratio < e.minimo);
      verifica(!ko.length, ko.map((e) => `${e.s} ${e.ratio}:1`).join(', '));
      return esiti.map((e) => `${e.s.replace('apertura__', '')} ${e.ratio}`).join(', ');
    });
  }
  await ctx.close();
}

// ---------------------------------------------------------------- Misure di laboratorio
r.sezione('Misure di laboratorio (non sono dati reali degli utenti)');
async function misura(viewport, rallenta) {
  const ctx = await nuovoContesto({ viewport });
  const p = await ctx.newPage();
  const cdp = await ctx.newCDPSession(p);
  if (rallenta) {
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 });
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  }
  await p.addInitScript(() => {
    window.__m = { lcp: 0, cls: 0, inp: 0 };
    new PerformanceObserver((l) => l.getEntries().forEach((e) => (window.__m.lcp = e.startTime))).observe({ type: 'largest-contentful-paint', buffered: true });
    new PerformanceObserver((l) => l.getEntries().forEach((e) => !e.hadRecentInput && (window.__m.cls += e.value))).observe({ type: 'layout-shift', buffered: true });
    new PerformanceObserver((l) => l.getEntries().forEach((e) => (window.__m.inp = Math.max(window.__m.inp, e.duration)))).observe({ type: 'event', buffered: true, durationThreshold: 16 });
  });
  await p.goto(BASE + '/', { waitUntil: 'load' });
  await p.waitForTimeout(rallenta ? 2500 : 800);
  // Interazioni tipiche: apertura menu (mobile) e del dialog.
  if (viewport.width < 768) {
    await p.click('.menu__pulsante');
    await p.keyboard.press('Escape');
  }
  await p.locator('.lookbook__voce:nth-child(1) .lookbook__link').scrollIntoViewIfNeeded();
  await p.waitForTimeout(300);
  await p.click('.lookbook__voce:nth-child(1) .lookbook__link');
  await p.keyboard.press('ArrowRight');
  await p.keyboard.press('Escape');
  await p.waitForTimeout(400);
  const m = await p.evaluate(() => window.__m);
  await ctx.close();
  return m;
}
const misure = [];
for (const [nome, vp, lento] of [
  ['1440 senza rallentamenti', { width: 1440, height: 900 }, false],
  ['390 con rete 1,6 Mbit/s, 150 ms e CPU ×4', { width: 390, height: 844 }, true],
]) {
  await r.prova(`LCP, CLS e interazioni: ${nome}`, async () => {
    const m = await misura(vp, lento);
    misure.push({ nome, ...m });
    verifica(m.lcp > 0, 'LCP non misurato');
    verifica(m.cls <= 0.1, `CLS ${m.cls.toFixed(3)} oltre 0,1`);
    verifica(m.lcp <= 2500, `LCP ${Math.round(m.lcp)} ms oltre 2,5 s`);
    verifica(m.inp <= 200, `interazione più lenta ${Math.round(m.inp)} ms oltre 200 ms`);
    return `LCP ${Math.round(m.lcp)} ms, CLS ${m.cls.toFixed(3)}, interazione più lenta ${Math.round(m.inp)} ms`;
  });
}

// ---------------------------------------------------------------- Rete e archiviazione
r.sezione('Rete, cookie e archiviazione (tutte le prove sopra)');
await r.prova('nessuna richiesta esterna prima di un clic', async () => {
  verifica(!esterne.size, [...esterne].join(', '));
});
await r.prova('nessuna intestazione Set-Cookie', async () => {
  verifica(!setCookie.size, [...setCookie].join(', '));
});
await r.prova('nessun cookie né dato salvato nel browser', async () => {
  const ctx = await nuovoContesto({ viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage();
  for (const u of ['/', '/privacy/', '/cookie/', '/note-legali/']) await p.goto(BASE + u, { waitUntil: 'networkidle' });
  await p.goto(BASE + '/', { waitUntil: 'networkidle' });
  await p.click('.menu__pulsante');
  await p.keyboard.press('Escape');
  const d = await p.evaluate(async () => ({ l: localStorage.length, s: sessionStorage.length, i: (await indexedDB.databases()).length, c: document.cookie }));
  const cookie = await ctx.cookies();
  await ctx.close();
  verifica(!cookie.length && !d.l && !d.s && !d.i && !d.c, JSON.stringify({ cookie, ...d }));
});

// ---------------------------------------------------------------- Schermate da consegnare
if (SCHERMATE) {
  r.sezione('Schermate per la revisione');
  const salva = async (nome, viewport, dsf, url = '/', pre = null) => {
    const ctx = await nuovoContesto({ viewport, deviceScaleFactor: dsf });
    const p = await ctx.newPage();
    await p.goto(BASE + url, { waitUntil: 'networkidle' });
    await caricaTutto(p);
    if (pre) await pre(p);
    const png = await p.screenshot({ fullPage: !pre });
    await sharp(png).jpeg({ quality: 78, mozjpeg: true }).toFile(`docs/schermate/${nome}.jpg`);
    await ctx.close();
  };
  await r.prova('desktop e mobile', async () => {
    await salva('home-desktop-1440', { width: 1440, height: 900 }, 2);
    await salva('home-mobile-390', { width: 390, height: 844 }, 2);
    await salva('home-tablet-768', { width: 768, height: 1024 }, 1);
    await salva('home-320', { width: 320, height: 568 }, 2);
    await salva('privacy-desktop-1440', { width: 1440, height: 900 }, 1, '/privacy/');
    await salva('dialog-mobile-390', { width: 390, height: 844 }, 2, '/', async (p) => {
      await p.click('.lookbook__voce:nth-child(2) .lookbook__link');
      await p.waitForFunction(() => document.querySelector('[data-immagine]').complete);
    });
    await salva('dialog-desktop-1440', { width: 1440, height: 900 }, 1, '/', async (p) => {
      await p.click('.lookbook__voce:nth-child(3) .lookbook__link');
      await p.waitForFunction(() => document.querySelector('[data-immagine]').complete);
    });
    await salva('menu-mobile-390', { width: 390, height: 844 }, 2, '/', async (p) => {
      await p.evaluate(() => scrollTo(0, 0));
      await p.click('.menu__pulsante');
    });
    await salva('404-mobile-390', { width: 390, height: 844 }, 2, '/pagina-che-non-esiste/', async () => {});
  });
}

await browser.close();
server?.ferma();
const { esiti, ko } = r.fine();
writeFileSync(`${RIS}/collaudo.json`, JSON.stringify({ data: new Date().toISOString(), base: BASE, esiti, misure }, null, 2));
process.exit(ko.length ? 1 : 0);
