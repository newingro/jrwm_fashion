#!/usr/bin/env node
// Collaudo nel browser della build in dist/ (o di BASE_URL se impostato), versione
// in bianco e nero. Larghezze 320, 375, 390, 768, 1024, 1440; primo schermo su
// smartphone; ritaglio della copertina; colori calcolati; menu, barra in basso,
// ingrandimento, contatti e copia dell'indirizzo; attributi di conversione;
// pagine legali e 404; script disattivati; font di riserva; zoom 200%; movimento
// ridotto; contrasto; richieste esterne e archiviazione; misure di laboratorio.
//
// Uso: npm run build:demo && npm test      (--schermate aggiorna docs/schermate)

import { chromium } from 'playwright';
import sharp from 'sharp';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { avviaAnteprima, registro, verifica } from './lib/server.mjs';

const SCHERMATE = process.argv.includes('--schermate');
const RIS = 'test-risultati';
mkdirSync(RIS, { recursive: true });
if (SCHERMATE) mkdirSync('docs/schermate', { recursive: true });

const azienda = JSON.parse(readFileSync('dati/azienda.json', 'utf8'));
const S = azienda.showroom;
const INDIRIZZO = `${S.via}, ${S.cap} ${S.citta} (${S.provincia})`;
// Scatti del lookbook come li mostra l'anteprima (stesso criterio del sito).
const LOOK = JSON.parse(readFileSync(process.env.JRWM_MANIFEST || 'dati/media.json', 'utf8'))
  .filter((v) => v.section === 'lookbook' && v.preview === true)
  .sort((a, b) => a.order - b.order);
const due = (n) => String(n).padStart(2, '0');

let server = null;
const BASE = process.env.BASE_URL || ((server = await avviaAnteprima()), server.base);
const origine = new URL(BASE).origin;
const browser = await chromium.launch();
const r = registro('Collaudo');

// Raccolta globale di richieste esterne e intestazioni Set-Cookie.
const esterne = new Set();
const setCookie = new Set();
async function nuovoContesto(opz = {}) {
  const c = await browser.newContext({ deviceScaleFactor: 1, ...opz });
  await c.addInitScript(() => {
    // Rettangoli dei soli nodi di testo (non dei blocchi che li contengono).
    window.rettangoliTesto = (e) => {
      const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
      const out = [];
      for (let n = w.nextNode(); n; n = w.nextNode()) {
        if (!n.textContent.trim() || n.parentElement.closest('.sr-only')) continue;
        const rg = document.createRange();
        rg.selectNodeContents(n);
        out.push(...Array.from(rg.getClientRects()).filter((q) => q.width > 0 && q.height > 0));
      }
      return out;
    };
    // Controllo dei colori calcolati di tutti gli elementi visibili.
    window.controllaColori = (radice = document.body) => {
      const PALETTE = new Set(['0,0,0', '255,255,255', '72,72,72', '215,215,215']);
      const errori = [];
      const nome = (e) => (e.className?.baseVal ?? e.className ?? '').toString().split(' ')[0] || e.tagName.toLowerCase();
      const prova = (e, prop, val) => {
        if (!val || val === 'none' || val === 'transparent') return;
        const m = val.match(/rgba?\(([^)]+)\)/);
        if (!m) return errori.push(`${nome(e)} ${prop}: ${val}`);
        const v = m[1].split(/[\s,/]+/).filter(Boolean).map(Number);
        const a = v.length > 3 ? v[3] : 1;
        if (a === 0) return;
        if (a < 1) errori.push(`${nome(e)} ${prop} trasparente: ${val}`);
        else if (!PALETTE.has(v.slice(0, 3).join(','))) errori.push(`${nome(e)} ${prop}: ${val}`);
      };
      for (const e of [radice, ...radice.querySelectorAll('*')]) {
        if (!e.getClientRects().length) continue;
        const c = getComputedStyle(e);
        if (c.visibility === 'hidden') continue;
        prova(e, 'color', c.color);
        prova(e, 'background-color', c.backgroundColor);
        prova(e, 'text-decoration-color', c.textDecorationColor);
        for (const lato of ['Top', 'Right', 'Bottom', 'Left']) {
          if (parseFloat(c[`border${lato}Width`]) > 0 && c[`border${lato}Style`] !== 'none') prova(e, `border-${lato}`, c[`border${lato}Color`]);
        }
        if (e instanceof SVGElement) {
          prova(e, 'fill', c.fill);
          prova(e, 'stroke', c.stroke);
        }
        if (c.boxShadow !== 'none') errori.push(`${nome(e)} ombra ${c.boxShadow}`);
        if (c.textShadow !== 'none') errori.push(`${nome(e)} ombra del testo`);
        if (c.backgroundImage !== 'none') errori.push(`${nome(e)} immagine di sfondo o sfumatura`);
        if (['TopLeft', 'TopRight', 'BottomLeft', 'BottomRight'].some((k) => parseFloat(c[`border${k}Radius`]) > 0)) errori.push(`${nome(e)} angolo arrotondato`);
        if (parseFloat(c.opacity) < 1) errori.push(`${nome(e)} opacità ${c.opacity}`);
        if (e.tagName === 'IMG' && e.closest('main, dialog')) {
          if (!e.classList.contains('jrwm-photo')) errori.push(`foto senza classe jrwm-photo: ${e.currentSrc}`);
          else if (e.dataset.view !== 'original' && c.filter !== 'grayscale(1)') errori.push(`foto non in bianco e nero (${c.filter}): ${e.currentSrc}`);
        }
      }
      return [...new Set(errori)];
    };
    // Quota di un riquadro della foto (frazioni dell'immagine) visibile nell'elemento.
    window.quotaVisibile = (img, riquadro) => {
      const b = img.getBoundingClientRect();
      const scala = Math.max(b.width / img.naturalWidth, b.height / img.naturalHeight);
      const dw = img.naturalWidth * scala;
      const dh = img.naturalHeight * scala;
      const [px, py] = getComputedStyle(img).objectPosition.split(' ').map((v) => parseFloat(v) / 100);
      const ox = b.left + (b.width - dw) * px;
      const oy = b.top + (b.height - dh) * py;
      const l = ox + riquadro.x0 * dw;
      const rr = ox + riquadro.x1 * dw;
      const t = oy + riquadro.y0 * dh;
      const bb = oy + riquadro.y1 * dh;
      const vis = Math.max(0, Math.min(rr, b.right) - Math.max(l, b.left)) * Math.max(0, Math.min(bb, b.bottom) - Math.max(t, b.top));
      return vis / ((rr - l) * (bb - t));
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
      await new Promise((ok) => setTimeout(ok, 50));
    }
    scrollTo(0, 0);
  });
  await p.waitForLoadState('networkidle');
  await p.waitForFunction(() => Array.from(document.images).every((i) => i.complete));
  await p.waitForTimeout(250);
}

// Riquadri della copertina attuale (frazioni dell'immagine 1254×1254), controllati
// a occhio sul file. Se la copertina cambia, le prove del ritaglio si saltano.
const VISO = { x0: 0.55, x1: 0.75, y0: 0.1, y1: 0.35 };
const MANO = { x0: 0.24, x1: 0.38, y0: 0.51, y1: 0.65 };
const RISVOLTO = { x0: 0.12, x1: 0.3, y0: 0.25, y1: 0.6 };

const LARGHEZZE = [
  [320, 568],
  [375, 667],
  [390, 844],
  [768, 1024],
  [1024, 768],
  [1440, 900],
];

// ---------------------------------------------------------------- Home per larghezza
for (const [w, h] of LARGHEZZE) {
  r.sezione(`Home a ${w}×${h}`);
  const mobile = w < 768;
  const ctx = await nuovoContesto({ viewport: { width: w, height: h }, hasTouch: mobile, isMobile: mobile });
  const p = await ctx.newPage();
  const scaricati = [];
  p.on('request', (q) => q.url().includes('/media/') && scaricati.push(new URL(q.url()).pathname));
  await p.goto(BASE + '/', { waitUntil: 'networkidle' });
  await p.evaluate(() => document.fonts.ready);

  if (mobile) {
    await r.prova('primo schermo: nome, attività, città, indirizzo, Maps e Chiama senza aprire il menu', async () => {
      const d = await p.evaluate(() => {
        const voci = {
          nome: '.testata__logo img',
          attivita: '.apertura .occhiello',
          titolo: '.apertura__titolo',
          indirizzo: '.apertura__indirizzo',
          maps: '.apertura__azioni .pulsante',
          chiama: '.apertura__chiama',
          indicazioniTestata: '.testata__indicazioni',
        };
        return Object.fromEntries(Object.entries(voci).map(([k, s]) => {
          const e = document.querySelector(s);
          const b = e.getBoundingClientRect();
          const cima = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
          return [k, { dentro: b.top >= 0 && b.bottom <= innerHeight && b.width > 0, scoperto: !!cima && (e === cima || e.contains(cima)), fondo: Math.round(b.bottom) }];
        }));
      });
      const testo = await p.evaluate(() => [document.querySelector('.apertura__titolo').textContent, document.querySelector('.apertura .occhiello').textContent].join(' '));
      verifica(/Prato/.test(testo) && /Ingrosso/.test(testo), `testo: ${testo}`);
      const ko = Object.entries(d).filter(([k, v]) => !(v.dentro && v.scoperto) && (w === 390 || ['maps', 'indicazioniTestata', 'nome'].includes(k)));
      verifica(!ko.length, `fuori dal primo schermo o coperti: ${ko.map(([k, v]) => `${k} (fondo ${v.fondo})`)}`);
      return w === 390 ? `tutto entro ${Math.max(...Object.values(d).map((v) => v.fondo))} px su ${h}` : `indicazioni subito raggiungibili (pulsante a ${d.maps.fondo} px)`;
    });

    await r.prova('testi dell’apertura senza sovrapposizioni e senza tagli', async () => {
      const d = await p.evaluate(() => {
        const blocchi = Array.from(document.querySelectorAll('.apertura__testo > *, .apertura__azioni > *, .apertura__foto')).filter((e) => e.offsetParent !== null);
        const q = blocchi.map((e) => ({ e, n: e.className, b: e.getBoundingClientRect(), largo: e.scrollWidth > e.clientWidth + 1 }));
        const sovrapposti = [];
        for (let i = 0; i < q.length; i++) for (let j = i + 1; j < q.length; j++) {
          const a = q[i].b, b = q[j].b;
          if (q[i].e.contains(q[j].e) || q[j].e.contains(q[i].e)) continue;
          if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) sovrapposti.push(`${q[i].n} / ${q[j].n}`);
        }
        return { sovrapposti, tagliati: q.filter((x) => x.largo).map((x) => x.n) };
      });
      verifica(!d.sovrapposti.length, `sovrapposti: ${d.sovrapposti}`);
      verifica(!d.tagliati.length, `testo che esce dal blocco: ${d.tagliati}`);
    });
  }

  await r.prova('un solo H1 su due righe, dimensione adatta alla larghezza', async () => {
    const d = await p.evaluate(() => {
      const h1 = document.querySelectorAll('h1');
      const c = getComputedStyle(h1[0]);
      const righe = Array.from(h1[0].querySelectorAll('.titolo__riga')).map((s) => {
        const tops = new Set(rettangoliTesto(s).map((q) => Math.round(q.top / 4)));
        return { testo: s.textContent.trim(), righe: tops.size };
      });
      return { n: h1.length, testo: h1[0].textContent.replace(/\s+/g, ' ').trim(), px: parseFloat(c.fontSize), font: c.fontFamily, righe, corsivo: h1[0].querySelector('em')?.textContent };
    });
    verifica(d.n === 1 && d.testo === 'Pronto moda donna a Prato.', `h1: ${d.n} “${d.testo}”`);
    verifica(d.righe.length === 2 && d.righe.every((x) => x.righe === 1), `righe: ${JSON.stringify(d.righe)}`);
    verifica(d.corsivo === 'a Prato.', `corsivo su “${d.corsivo}”`);
    verifica(/Bodoni Moda/.test(d.font), `font ${d.font}`);
    if (w === 1440) verifica(d.px >= 86 && d.px <= 96, `H1 ${d.px} px invece di circa 94`);
    if (w === 390) verifica(d.px >= 52 && d.px <= 56, `H1 ${d.px} px invece di circa 54`);
    return `H1 ${d.px.toFixed(1)} px, “${d.righe.map((x) => x.testo).join(' / ')}”`;
  });

  await r.prova('fascia dell’intestazione, logo e margini', async () => {
    const d = await p.evaluate(() => {
      const testata = document.querySelector('.testata').getBoundingClientRect();
      const logo = document.querySelector('.testata__logo img').getBoundingClientRect();
      const occhiello = document.querySelector('.apertura .occhiello').getBoundingClientRect();
      const lookbook = document.querySelector('.lookbook .contenitore').firstElementChild.getBoundingClientRect();
      return {
        alt: testata.height,
        filetto: getComputedStyle(document.querySelector('.testata')).borderBottomWidth,
        logoW: logo.width,
        centro: logo.left + logo.width / 2 - document.documentElement.clientWidth / 2,
        logoSx: logo.left,
        margineApertura: occhiello.left,
        margine: lookbook.left,
      };
    });
    verifica(d.filetto === '1px', `filetto ${d.filetto}`);
    if (w >= 1024) {
      verifica(Math.abs(d.alt - 91) <= 1.5, `intestazione ${d.alt} px invece di circa 90`);
      verifica(Math.abs(d.logoW - 134) <= 0.5, `logo largo ${d.logoW}`);
      verifica(Math.abs(d.centro) <= 2, `logo spostato di ${d.centro.toFixed(1)} px dal centro della finestra`);
    } else {
      verifica(Math.abs(d.alt - 63) <= 1.5, `intestazione ${d.alt} px invece di circa 62`);
      verifica(Math.abs(d.logoW - 95) <= 0.5 && Math.abs(d.logoSx - d.margine) <= 1.5, `logo ${d.logoW} px a ${d.logoSx} px da sinistra`);
    }
    const atteso = w < 424 ? 20 : w * 0.0472;
    verifica(Math.abs(d.margine - atteso) <= 1.5, `margine ${d.margine} px invece di ${atteso.toFixed(1)}`);
    if (w === 1440) verifica(Math.abs(d.margineApertura - 68) <= 1, `margine del testo nell’apertura ${d.margineApertura} px`);
    return `intestazione ${Math.round(d.alt)} px, logo ${d.logoW} px${w >= 1024 ? `, centro a ${d.centro.toFixed(1)} px` : ''}, margine ${d.margine.toFixed(1)} px`;
  });

  await r.prova('apertura: testo su bianco e foto in proporzione', async () => {
    const d = await p.evaluate(() => {
      const t = document.querySelector('.apertura__testo').getBoundingClientRect();
      const f = document.querySelector('.apertura__foto').getBoundingClientRect();
      const testata = document.querySelector('.testata').getBoundingClientRect();
      const testi = rettangoliTesto(document.querySelector('.apertura__testo'));
      const sullaFoto = testi.filter((q) => q.right > f.left + 1 && q.left < f.right - 1 && q.bottom > f.top + 1 && q.top < f.bottom - 1).length;
      // Nessun contenuto dell'apertura deve uscire dal blocco e invadere la sezione dopo.
      const a = document.querySelector('.apertura').getBoundingClientRect();
      const dopo = document.querySelector('.apertura').nextElementSibling?.getBoundingClientRect();
      const fuori = Math.max(t.bottom, f.bottom) - a.bottom;
      return { t: [t.left, t.top, t.width, t.height], f: [f.left, f.top, f.width, f.height, f.right], cw: document.documentElement.clientWidth, sotto: testata.bottom, sullaFoto, fuori, sovrapposta: dopo ? a.bottom - dopo.top : 0 };
    });
    verifica(!d.sullaFoto, `${d.sullaFoto} righe di testo sopra la foto`);
    verifica(d.fuori <= 1 && d.sovrapposta <= 1, `l’apertura esce dal suo blocco di ${Math.round(Math.max(d.fuori, d.sovrapposta))} px`);
    if (w >= 768) verifica(Math.abs(d.f[3] - d.t[3]) <= 1, `foto alta ${d.f[3]} px, colonna di testo ${d.t[3]} px`);
    if (w >= 768) {
      verifica(Math.abs(d.t[2] - d.cw * 0.48) <= 2, `pannello bianco largo ${d.t[2]} px invece del 48%`);
      verifica(Math.abs(d.f[0] - (d.t[0] + d.t[2])) <= 1 && Math.abs(d.f[4] - d.cw) <= 1, 'colonne non affiancate senza spazio');
      verifica(Math.abs(d.f[1] - d.sotto) <= 1, 'foto non attaccata all’intestazione');
      if (w === 1440) verifica(Math.abs(d.f[2] - 748) <= 4 && Math.abs(d.f[3] - 696) <= 8, `foto ${d.f[2]}×${d.f[3]} invece di circa 748×696`);
    } else if (h >= 640) {
      verifica(d.f[1] < d.t[1], 'su smartphone la foto deve stare sopra il testo');
      if (w === 390) verifica(Math.abs(d.f[3] - 304) <= 6, `foto alta ${d.f[3]} px invece di circa 304`);
    } else {
      verifica(d.t[1] < d.f[1], 'sui telefoni bassi il testo deve precedere la foto');
    }
    return `foto ${Math.round(d.f[2])}×${Math.round(d.f[3])}`;
  });

  await r.prova('ritaglio della copertina: viso, mano e risvolto', async () => {
    await p.waitForFunction(() => document.querySelector('.apertura__foto img')?.complete);
    const d = await p.evaluate(([viso, mano, risvolto]) => {
      const img = document.querySelector('.apertura__foto img');
      if (!img.currentSrc.includes('/media/copertina')) return null;
      return { viso: quotaVisibile(img, viso), mano: quotaVisibile(img, mano), risvolto: quotaVisibile(img, risvolto) };
    }, [VISO, MANO, RISVOLTO]);
    if (!d) return 'copertina diversa: prova saltata, controllare a occhio';
    verifica(d.viso >= 0.98 && d.mano >= 0.98 && d.risvolto >= 0.8, JSON.stringify(d));
    return `viso ${Math.round(d.viso * 100)}%, mano ${Math.round(d.mano * 100)}%, risvolto ${Math.round(d.risvolto * 100)}%`;
  });

  await r.prova('nessuna animazione d’ingresso su titolo e azione principale', async () => {
    const d = await p.evaluate(() => ({
      animazioni: document.getAnimations().length,
      h1: getComputedStyle(document.querySelector('h1')).opacity,
      maps: getComputedStyle(document.querySelector('.apertura__azioni .pulsante')).opacity,
    }));
    verifica(!d.animazioni && d.h1 === '1' && d.maps === '1', JSON.stringify(d));
  });

  await caricaTutto(p);

  await r.prova('nessuno scorrimento orizzontale', async () => {
    const d = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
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

  await r.prova('solo bianco, nero, #484848 e #d7d7d7; foto in bianco e nero; angoli vivi', async () => {
    const e = await p.evaluate(() => controllaColori());
    verifica(!e.length, e.slice(0, 12).join('; '));
  });

  await r.prova('testo corrente 16–19 px, interlinea 1,45–1,6, font locali', async () => {
    const d = await p.evaluate(() => ({
      misure: ['.apertura__paragrafo', '.lookbook__intro', '.showroom__paragrafo', '.contatti__orari'].map((s) => {
        const c = getComputedStyle(document.querySelector(s));
        return [s, parseFloat(c.fontSize), parseFloat(c.lineHeight) / parseFloat(c.fontSize), c.fontFamily];
      }),
      font: ['400 16px "DM Sans"', '400 16px "Bodoni Moda"', 'italic 400 16px "Bodoni Moda"'].map((f) => document.fonts.check(f)),
    }));
    for (const [s, px, lh, f] of d.misure) verifica(px >= 16 && px <= 19.01 && lh >= 1.449 && lh <= 1.601 && /DM Sans/.test(f), `${s}: ${px} px, interlinea ${lh.toFixed(2)}, ${f}`);
    verifica(d.font.every(Boolean), `font non caricati: ${d.font}`);
    return d.misure.map(([, px, lh]) => `${px.toFixed(1)}/${lh.toFixed(2)}`).join(' ');
  });

  await r.prova('bersagli di almeno 44 px e pulsanti alti 50–58 px', async () => {
    const d = await p.evaluate(() => {
      const visibili = Array.from(document.querySelectorAll('a, button')).filter((e) => e.getClientRects().length && !e.closest('dialog, .barra, .menu__pannello') && !e.classList.contains('salta'));
      const piccoli = visibili
        .map((e) => ({ t: (e.textContent.trim() || e.querySelector('img')?.alt || e.className).slice(0, 30), b: e.getBoundingClientRect() }))
        .filter(({ b }) => b.width < 44 || b.height < 44)
        .map(({ t, b }) => `“${t}” ${Math.round(b.width)}×${Math.round(b.height)}`);
      const pulsanti = Array.from(document.querySelectorAll('main .pulsante, .apertura__chiama, .testata__indicazioni'))
        .filter((e) => e.getClientRects().length && (e.classList.contains('pulsante') || getComputedStyle(e).borderTopWidth !== '0px'))
        .map((e) => [e.textContent.trim().slice(0, 20), e.getBoundingClientRect().height]);
      return { piccoli, pulsanti };
    });
    verifica(!d.piccoli.length, d.piccoli.join(', '));
    const fuori = d.pulsanti.filter(([, hh]) => hh < 50 || hh > 58);
    verifica(!fuori.length, `pulsanti fuori misura: ${fuori.map(([t, hh]) => `${t} ${hh}`)}`);
    return `pulsanti ${[...new Set(d.pulsanti.map(([, hh]) => Math.round(hh)))].join('/')} px`;
  });

  await r.prova('spazio tra le sezioni 56–112 px', async () => {
    const v = await p.evaluate(() => Array.from(document.querySelectorAll('.sezione')).map((s) => parseFloat(getComputedStyle(s).paddingTop)));
    verifica(v.every((x) => x >= 56 && x <= 112), `spazi ${v}`);
    return `${v[0]} px`;
  });

  await r.prova('lookbook: 4:5, 16 px tra le foto, didascalie con +', async () => {
    const v = await p.evaluate(() =>
      Array.from(document.querySelectorAll('.lookbook__cornice')).map((c) => {
        const b = c.getBoundingClientRect();
        const voce = c.closest('.lookbook__voce');
        return { x: Math.round(b.left), y: Math.round(b.top + scrollY), w: b.width, h: b.height, nome: voce.querySelector('.lookbook__nome').textContent, piu: !!voce.querySelector('.lookbook__piu')?.getClientRects().length, bordo: getComputedStyle(voce.querySelector('.lookbook__link')).borderTopWidth };
      }),
    );
    const cont = await p.evaluate(() => document.querySelector('.lookbook__griglia').getBoundingClientRect().width);
    verifica(v.length === LOOK.length, `${v.length} foto`);
    verifica(v.map((c) => c.nome).join('|') === LOOK.map((l) => l.title).join('|'), `ordine ${v.map((c) => c.nome)}`);
    for (const c of v) verifica(Math.abs(c.w / c.h - 0.8) < 0.01 && c.piu && c.bordo === '0px', `${c.nome}: ${c.w}×${c.h}, + ${c.piu}, bordo ${c.bordo}`);
    if (v.length === 3) {
      if (w >= 768) {
        verifica(v.every((c) => c.y === v[0].y && Math.abs(c.h - v[0].h) < 1), 'tre colonne non allineate');
        verifica(Math.abs(v[1].x - (v[0].x + v[0].w) - 16) <= 1, `spazio tra le foto ${v[1].x - v[0].x - v[0].w} px`);
      } else {
        verifica(Math.abs(v[0].w - cont) <= 1, 'la prima foto non occupa tutta la larghezza');
        verifica(v[1].y === v[2].y && Math.abs(v[1].w - v[2].w) < 1 && v[1].y > v[0].y, 'seconda e terza non affiancate');
      }
    }
    return v.map((c) => `${Math.round(c.w)}×${Math.round(c.h)}`).join(' ');
  });

  await r.prova('showroom: blocco nero, foto al 54%, lato nero alto come la foto', async () => {
    const d = await p.evaluate(() => {
      const s = document.querySelector('.showroom').getBoundingClientRect();
      const f = document.querySelector('.showroom__foto').getBoundingClientRect();
      const t = document.querySelector('.showroom__testo').getBoundingClientRect();
      return { s: [s.width, s.height], f: [f.left, f.top, f.width, f.height], t: [t.left, t.top, t.width, t.height], cw: document.documentElement.clientWidth, fondo: getComputedStyle(document.querySelector('.showroom')).backgroundColor };
    });
    verifica(d.fondo === 'rgb(0, 0, 0)' && Math.abs(d.s[0] - d.cw) <= 1, `fondo ${d.fondo}, largo ${d.s[0]}`);
    if (w >= 768) {
      verifica(Math.abs(d.f[2] - d.cw * 0.54) <= 2 && d.f[0] <= 0.5, `foto larga ${d.f[2]} px`);
      verifica(Math.abs(d.t[3] - d.f[3]) <= 1 && Math.abs(d.s[1] - d.f[3]) <= 1, `foto ${d.f[3]} px, testo ${d.t[3]} px`);
    } else {
      verifica(d.f[1] < d.t[1], 'su smartphone la foto deve stare sopra il testo');
    }
    return `foto ${Math.round(d.f[2])}×${Math.round(d.f[3])}`;
  });

  await r.prova('dove siamo: recapiti e foto nell’ordine giusto', async () => {
    const d = await p.evaluate(() => {
      const t = document.querySelector('.contatti__testo').getBoundingClientRect();
      const f = document.querySelector('.contatti__foto').getBoundingClientRect();
      return { t: [t.left, t.top], f: [f.left, f.top] };
    });
    if (w >= 768) verifica(d.t[0] < d.f[0], 'recapiti non a sinistra della facciata');
    else verifica(d.t[1] < d.f[1], 'su smartphone i recapiti devono precedere l’immagine');
  });

  if (w === 1440 || w === 390) await p.screenshot({ path: `${RIS}/home-${w}.png`, fullPage: true });
  await ctx.close();
}

// ---------------------------------------------------------------- Font di riserva
r.sezione('Titolo con i font di riserva (WOFF2 bloccati)');
for (const [w, h] of [
  [320, 568],
  [390, 844],
  [768, 1024],
  [1440, 900],
]) {
  await r.prova(`due righe leggibili a ${w} con Georgia e Arial`, async () => {
    const ctx = await nuovoContesto({ viewport: { width: w, height: h } });
    await ctx.route('**/*.woff2', (rt) => rt.abort());
    const p = await ctx.newPage();
    await p.goto(BASE + '/', { waitUntil: 'networkidle' });
    const d = await p.evaluate(() => ({
      righe: Array.from(document.querySelectorAll('.titolo__riga')).map((s) => new Set(rettangoliTesto(s).map((q) => Math.round(q.top / 4))).size),
      largo: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      bodoni: document.fonts.check('400 16px "Bodoni Moda"') && [...document.fonts].some((f) => f.family.includes('Bodoni') && f.status === 'loaded'),
    }));
    await ctx.close();
    verifica(!d.bodoni, 'il font non è stato bloccato');
    verifica(d.righe.length === 2 && d.righe.every((x) => x === 1) && d.largo <= 0, JSON.stringify(d));
  });
}

// ---------------------------------------------------------------- Intestazione e ancore
r.sezione('Intestazione, ancore e focus (1440)');
{
  const ctx = await nuovoContesto({ viewport: { width: 1440, height: 900 } });
  const p = await ctx.newPage();
  await p.goto(BASE + '/', { waitUntil: 'networkidle' });
  for (const id of ['lookbook', 'showroom', 'contatti']) {
    await r.prova(`“${id}” nell’intestazione porta alla sezione`, async () => {
      await p.evaluate(() => scrollTo(0, 0));
      await p.click(`.testata__nav a[href="#${id}"]`);
      await p.waitForFunction((x) => {
        const t = document.getElementById(x).getBoundingClientRect().top;
        return location.hash === '#' + x && t >= -2 && t <= 40;
      }, id, { timeout: 4000 });
    });
  }
  await r.prova('il logo riporta all’inizio della pagina', async () => {
    await p.click('.testata__logo');
    await p.waitForFunction(() => scrollY === 0, null, { timeout: 4000 });
  });
  await r.prova('telefono e “Indicazioni” nell’intestazione', async () => {
    const a = await p.$eval('.testata__indicazioni', (e) => ({ href: e.href, target: e.target, rel: e.rel, testo: e.textContent.trim(), freccia: !!e.querySelector('svg') }));
    verifica(a.href === S.indicazioni && a.testo.startsWith('Indicazioni') && a.freccia, JSON.stringify(a));
    verifica(a.target === '_blank' && /noopener/.test(a.rel) && /noreferrer/.test(a.rel), 'target/rel non corretti');
    const tel = await p.$eval('.testata__telefono', (e) => [e.getAttribute('href'), e.textContent.trim()]);
    verifica(tel[0] === S.tel && tel[1].includes(S.telefono), `telefono ${tel}`);
  });
  await r.prova('collegamento per saltare al contenuto e focus visibile in palette', async () => {
    await p.goto(BASE + '/', { waitUntil: 'networkidle' });
    await p.keyboard.press('Tab');
    const salta = await p.evaluate(() => {
      const e = document.activeElement;
      return { cls: e.className, top: e.getBoundingClientRect().top };
    });
    verifica(salta.cls === 'salta' && salta.top >= 0, 'il primo Tab non mostra “Salta al contenuto”');
    const stili = [];
    for (let i = 0; i < 40; i++) {
      await p.keyboard.press('Tab');
      stili.push(await p.evaluate(() => {
        const e = document.activeElement;
        if (e === document.body) return null;
        const c = getComputedStyle(e);
        // Colore del contorno contro il fondo su cui è disegnato: fuori dall'elemento
        // se lo scostamento è positivo, dentro se è negativo.
        let f = parseFloat(c.outlineOffset) >= 0 ? e.parentElement : e;
        let fondo = 'rgb(255, 255, 255)';
        for (; f; f = f.parentElement) {
          const b = getComputedStyle(f).backgroundColor;
          if (!/rgba\(.*,\s*0\)$|transparent/.test(b)) { fondo = b; break; }
        }
        return { t: (e.textContent.trim() || e.tagName).slice(0, 24), stile: c.outlineStyle, larg: c.outlineWidth, colore: c.outlineColor, fondo };
      }));
    }
    stili.splice(0, stili.length, ...stili.filter(Boolean));
    const ko = stili.filter((s) => s.stile !== 'solid' || s.larg !== '2px' || !['rgb(0, 0, 0)', 'rgb(255, 255, 255)'].includes(s.colore) || s.colore === s.fondo);
    verifica(!ko.length, `focus non visibile: ${ko.map((s) => `${s.t} ${s.stile} ${s.larg} ${s.colore} su ${s.fondo}`).join('; ')}`);
    return `${stili.length} elementi con contorno di 2 px`;
  });
  await r.prova('stati al passaggio del mouse in palette, freccia di 3 px in 180 ms', async () => {
    await p.goto(BASE + '/', { waitUntil: 'networkidle' });
    const errori = [];
    for (const s of ['.testata__indicazioni', '.apertura__azioni .pulsante', '.apertura__chiama', '.testata__nav a', '.contatti__link', '.piede__legale a']) {
      await p.hover(s);
      await p.waitForTimeout(260);
      errori.push(...(await p.$eval(s, (e) => controllaColori(e))));
    }
    await p.hover('.apertura__azioni .pulsante');
    await p.waitForTimeout(260);
    const f = await p.$eval('.apertura__azioni .pulsante .freccia', (e) => {
      const m = new DOMMatrix(getComputedStyle(e).transform);
      return { d: Math.hypot(m.e, m.f), durata: getComputedStyle(e).transitionDuration };
    });
    verifica(!errori.length, errori.join('; '));
    verifica(Math.abs(f.d - 3) <= 0.1 && f.durata === '0.18s', JSON.stringify(f));
    await p.hover('.lookbook__voce:nth-child(1) .lookbook__cornice');
    await p.waitForTimeout(700);
    const z = await p.$eval('.lookbook__voce:nth-child(1) img', (e) => ({ scala: new DOMMatrix(getComputedStyle(e).transform).a, filtro: getComputedStyle(e).filter }));
    verifica(z.scala > 1 && z.scala <= 1.0201 && z.filtro === 'grayscale(1)', JSON.stringify(z));
    return `freccia ${f.d.toFixed(2)} px in ${f.durata}, foto ×${z.scala.toFixed(3)} sempre in bianco e nero`;
  });
  await ctx.close();
}

// ---------------------------------------------------------------- Menu compatto
r.sezione('Menu compatto (390)');
{
  const ctx = await nuovoContesto({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const p = await ctx.newPage();
  await p.goto(BASE + '/', { waitUntil: 'networkidle' });
  const aperto = () => p.evaluate(() => ({ exp: document.querySelector('.menu__pulsante').getAttribute('aria-expanded'), vis: !!document.querySelector('.menu__pannello').getClientRects().length }));

  await r.prova('“Indicazioni” e menu a due linee a destra del logo', async () => {
    const d = await p.evaluate(() => {
      const l = document.querySelector('.testata__logo').getBoundingClientRect();
      const a = document.querySelector('.testata__indicazioni').getBoundingClientRect();
      const m = document.querySelector('.menu__pulsante').getBoundingClientRect();
      const btn = document.querySelector('.menu__pulsante');
      return { ordine: l.right <= a.left && a.right <= m.left, m: [m.width, m.height], ctrl: btn.getAttribute('aria-controls'), exp: btn.getAttribute('aria-expanded'), nome: btn.textContent.trim() };
    });
    verifica(d.ordine && d.m[0] >= 44 && d.m[1] >= 44, JSON.stringify(d));
    verifica(d.ctrl === 'menu-pannello' && d.exp === 'false' && d.nome === 'Menu', JSON.stringify(d));
  });
  await r.prova('apertura: aria-expanded, tre ancore e “Chiama lo showroom”, pagina ferma', async () => {
    const prima = await p.evaluate(() => scrollY);
    await p.click('.menu__pulsante');
    const s = await aperto();
    verifica(s.exp === 'true' && s.vis, JSON.stringify(s));
    const voci = await p.$$eval('.menu__pannello a', (a) => a.map((e) => [e.getAttribute('href'), e.textContent.replace(/\s+/g, ' ').trim()]));
    verifica(voci.map((v) => v[0]).join() === `#lookbook,#showroom,#contatti,${S.tel}`, `voci ${JSON.stringify(voci)}`);
    verifica(voci[3][1].startsWith('Chiama lo showroom'), voci[3][1]);
    verifica((await p.evaluate(() => scrollY)) === prima, 'la pagina si è spostata');
    const colori = await p.evaluate(() => controllaColori(document.querySelector('.testata')));
    verifica(!colori.length, colori.join('; '));
  });
  await r.prova('Esc chiude e riporta il focus sul pulsante', async () => {
    await p.keyboard.press('Escape');
    const s = await aperto();
    verifica(s.exp === 'false' && !s.vis, JSON.stringify(s));
    verifica(await p.evaluate(() => document.activeElement.classList.contains('menu__pulsante')), 'focus non torna al pulsante');
  });
  await r.prova('apribile da tastiera, Tab entra nelle voci', async () => {
    await p.focus('.menu__pulsante');
    await p.keyboard.press('Enter');
    verifica((await aperto()).exp === 'true', 'Invio non apre');
    await p.keyboard.press('Tab');
    const f = await p.evaluate(() => document.activeElement.textContent.trim());
    verifica(f === 'Lookbook', `dopo Tab il focus è su “${f}”`);
    await p.keyboard.press('Escape');
  });
  await r.prova('si chiude dopo la scelta e porta alla sezione', async () => {
    await p.click('.menu__pulsante');
    await p.click('.menu__pannello a[href="#contatti"]');
    verifica((await aperto()).exp === 'false', 'resta aperto');
    await p.waitForFunction(() => location.hash === '#contatti' && Math.abs(document.getElementById('contatti').getBoundingClientRect().top) < 40);
  });
  await r.prova('clic esterno chiude; allargando la finestra si chiude', async () => {
    await p.evaluate(() => scrollTo(0, 0));
    await p.click('.menu__pulsante');
    // Clic sul titolo, fuori dal pannello e lontano dai link.
    const t = await p.$eval('.apertura__titolo', (e) => { const b = e.getBoundingClientRect(); return [b.left + 10, b.top + b.height / 2]; });
    await p.mouse.click(t[0], t[1]);
    verifica((await aperto()).exp === 'false', 'il clic esterno non chiude');
    await p.click('.menu__pulsante');
    await p.setViewportSize({ width: 1100, height: 844 });
    await p.waitForTimeout(100);
    const s = await p.evaluate(() => document.querySelector('.menu__pulsante').getAttribute('aria-expanded'));
    await p.setViewportSize({ width: 390, height: 844 });
    verifica(s === 'false', 'resta aperto oltre 1024 px');
  });
  await ctx.close();
}

// ---------------------------------------------------------------- Barra in basso
r.sezione('Barra in basso su smartphone (390)');
{
  const ctx = await nuovoContesto({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const p = await ctx.newPage();
  await p.goto(BASE + '/', { waitUntil: 'networkidle' });
  const barra = () => p.evaluate(() => {
    const b = document.querySelector('[data-barra]');
    const q = b.getBoundingClientRect();
    return { visibile: b.classList.contains('barra--visibile') && getComputedStyle(b).visibility === 'visible', inert: b.inert, attiva: document.documentElement.classList.contains('barra-attiva'), fondo: Math.round(q.bottom), spazio: parseFloat(getComputedStyle(document.body).paddingBottom) };
  });
  const vai = async (y) => {
    await p.evaluate((yy) => scrollTo(0, yy), y);
    await p.waitForTimeout(350);
  };
  await r.prova('mai all’ingresso', async () => {
    await p.waitForTimeout(500);
    const b = await barra();
    verifica(!b.visibile && b.inert && !b.attiva && b.spazio === 0, JSON.stringify(b));
  });
  await r.prova('compare dopo aver superato i pulsanti dell’apertura, con spazio compensativo', async () => {
    const y = await p.evaluate(() => document.querySelector('#lookbook').offsetTop + 200);
    await vai(y);
    const b = await barra();
    verifica(b.visibile && !b.inert && b.attiva && b.fondo === 844 && b.spazio > 60, JSON.stringify(b));
    const l = await p.$$eval('[data-barra] a', (a) => a.map((e) => [e.getAttribute('href'), e.textContent.replace(/\s+/g, ' ').trim(), e.getBoundingClientRect().height]));
    verifica(l[0][0] === S.indicazioni && l[0][1].startsWith('Indicazioni') && l[1][0] === S.tel && l[1][1].startsWith('Chiama'), JSON.stringify(l));
    verifica(l.every((x) => x[2] >= 50 && x[2] <= 58), `altezze ${l.map((x) => x[2])}`);
    const colori = await p.evaluate(() => controllaColori(document.querySelector('[data-barra]')));
    verifica(!colori.length, colori.join('; '));
    return `spazio in fondo ${b.spazio} px`;
  });
  await r.prova('sparisce quando tornano visibili i pulsanti dell’apertura', async () => {
    await vai(0);
    verifica(!(await barra()).visibile, 'resta visibile in cima');
  });
  await r.prova('sparisce con il menu aperto e torna alla chiusura', async () => {
    const y = await p.evaluate(() => document.querySelector('#lookbook').offsetTop + 200);
    await vai(y);
    await p.evaluate(() => document.querySelector('.menu__pulsante').click());
    await p.waitForTimeout(100);
    const durante = await barra();
    await p.keyboard.press('Escape');
    await p.waitForTimeout(100);
    const dopo = await barra();
    verifica(!durante.visibile && dopo.visibile, `menu aperto ${durante.visibile}, chiuso ${dopo.visibile}`);
  });
  await r.prova('sparisce con la galleria aperta', async () => {
    await p.click('.lookbook__voce:nth-child(1) .lookbook__link');
    await p.waitForTimeout(100);
    const b = await barra();
    await p.keyboard.press('Escape');
    verifica(!b.visibile, 'visibile sopra la galleria');
  });
  await r.prova('sparisce quando si vede il blocco dei contatti', async () => {
    const y = await p.evaluate(() => document.querySelector('#contatti').offsetTop - 100);
    await vai(y);
    verifica(!(await barra()).visibile, 'visibile sopra i contatti');
  });
  await r.prova('non compare su desktop', async () => {
    await p.setViewportSize({ width: 1440, height: 900 });
    const y = await p.evaluate(() => document.querySelector('#lookbook').offsetTop + 200);
    await vai(y);
    const b = await barra();
    await p.setViewportSize({ width: 390, height: 844 });
    verifica(!b.visibile && !b.attiva, JSON.stringify(b));
  });
  await ctx.close();
}

// ---------------------------------------------------------------- Ingrandimento
for (const [w, h] of [
  [1440, 900],
  [390, 844],
]) {
  r.sezione(`Ingrandimento del lookbook (${w})`);
  const mobile = w < 768;
  const ctx = await nuovoContesto({ viewport: { width: w, height: h }, hasTouch: mobile, isMobile: mobile });
  const p = await ctx.newPage();
  await p.goto(BASE + '/#lookbook', { waitUntil: 'networkidle' });
  const n = LOOK.length;
  const stato = () =>
    p.evaluate(() => {
      const d = document.querySelector('[data-lightbox]');
      const img = d.querySelector('[data-immagine]');
      const b = img.getBoundingClientRect();
      return {
        aperto: d.open,
        contatore: d.querySelector('.lightbox__contatore').textContent.replace(/\s+/g, ' ').trim(),
        titolo: d.querySelector('[data-titolo]').textContent,
        testo: d.querySelector('[data-testo]').textContent,
        alt: img.alt,
        filtro: getComputedStyle(img).filter,
        colore: !d.querySelector('[data-colore]').hidden,
        dentro: b.top >= 0 && b.left >= 0 && b.bottom <= innerHeight && b.right <= innerWidth,
        caricata: img.complete && img.naturalWidth > 0,
        focus: document.activeElement?.closest('[data-lightbox]') ? document.activeElement.textContent.trim() : document.activeElement?.className,
        bloccata: getComputedStyle(document.documentElement).overflow === 'hidden',
      };
    });

  await r.prova('apertura con clic: foto, titolo, testo, contatore, focus su Chiudi', async () => {
    await p.click('.lookbook__voce:nth-child(1) .lookbook__link');
    await p.waitForFunction(() => document.querySelector('[data-immagine]').complete);
    const s = await stato();
    verifica(s.aperto && s.contatore === `01 / ${due(n)}` && s.titolo === LOOK[0].title, JSON.stringify(s));
    verifica(s.testo === LOOK[0].description && s.alt === LOOK[0].alt, `testo “${s.testo}”, alt “${s.alt}”`);
    verifica(s.focus.startsWith('Chiudi'), `focus su ${s.focus}`);
    verifica(s.dentro && s.caricata && s.filtro === 'grayscale(1)', 'immagine fuori dalla finestra, non caricata o a colori');
    verifica(!s.colore, '“Vedi a colori” mostrato per un’immagine non approvata');
    const colori = await p.evaluate(() => controllaColori(document.querySelector('[data-lightbox]')));
    verifica(!colori.length, colori.join('; '));
  });
  await r.prova('pagina bloccata sotto l’ingrandimento', async () => {
    const y0 = await p.evaluate(() => scrollY);
    await p.mouse.wheel(0, 800);
    await p.waitForTimeout(150);
    verifica((await stato()).bloccata && (await p.evaluate(() => scrollY)) === y0, 'la pagina scorre');
  });
  await r.prova('frecce della tastiera e pulsanti precedente/successiva', async () => {
    await p.keyboard.press('ArrowRight');
    let s = await stato();
    verifica(s.contatore === `02 / ${due(n)}` && s.titolo === LOOK[1].title && s.testo === LOOK[1].description, s.contatore);
    await p.keyboard.press('ArrowLeft');
    await p.keyboard.press('ArrowLeft');
    s = await stato();
    verifica(s.contatore === `${due(n)} / ${due(n)}` && s.titolo === LOOK[n - 1].title, `ritorno circolare: ${s.contatore}`);
    await p.click('[data-successiva]');
    verifica((await stato()).contatore === `01 / ${due(n)}`, 'Successiva');
    await p.click('[data-precedente]');
    verifica((await stato()).contatore === `${due(n)} / ${due(n)}`, 'Precedente');
  });
  await r.prova('il focus resta nell’ingrandimento', async () => {
    for (let i = 0; i < 8; i++) await p.keyboard.press('Tab');
    const dentro = await p.evaluate(() => !!document.activeElement.closest('[data-lightbox]') || document.activeElement === document.body);
    verifica(dentro, 'il focus esce verso la pagina');
  });
  if (mobile) {
    await r.prova('scorrimento col dito', async () => {
      const cdp = await ctx.newCDPSession(p);
      const tocco = async (tipo, x) => cdp.send('Input.dispatchTouchEvent', { type: tipo, touchPoints: tipo === 'touchEnd' ? [] : [{ x, y: 400 }] });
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
  await r.prova('Esc chiude e riporta il focus sulla foto di partenza', async () => {
    await p.keyboard.press('Escape');
    await p.waitForFunction(() => !document.querySelector('[data-lightbox]').open && !document.documentElement.classList.contains('lightbox-aperto'), null, { timeout: 2000 }).catch(() => {});
    const s = await stato();
    verifica(!s.aperto && !s.bloccata, 'ingrandimento ancora aperto o pagina bloccata');
    const f = await p.evaluate(() => document.activeElement.closest('.lookbook__voce')?.querySelector('.lookbook__nome').textContent);
    verifica(f === LOOK[0].title, `focus su ${f}`);
  });
  await r.prova('apertura da tastiera con Invio, chiusura con Chiudi', async () => {
    await p.focus('.lookbook__voce:nth-child(2) .lookbook__link');
    await p.keyboard.press('Enter');
    verifica((await stato()).contatore === `02 / ${due(n)}`, 'Invio non apre la seconda foto');
    await p.click('[data-chiudi]');
    await p.waitForTimeout(50);
    verifica(!(await stato()).aperto, 'Chiudi non chiude');
  });
  await r.prova('“Vedi dove siamo” chiude e porta ai contatti', async () => {
    await p.click('.lookbook__voce:nth-child(3) .lookbook__link');
    await p.click('[data-dove]');
    await p.waitForFunction(() => Math.abs(document.getElementById('contatti').getBoundingClientRect().top) <= 40, null, { timeout: 4000 }).catch(() => {});
    const d = await p.evaluate(() => ({
      aperto: document.querySelector('[data-lightbox]').open,
      hash: location.hash,
      focus: document.activeElement.id,
      top: Math.round(document.getElementById('contatti').getBoundingClientRect().top),
    }));
    verifica(!d.aperto && d.hash === '#contatti' && d.focus === 'contatti-titolo' && Math.abs(d.top) <= 40, JSON.stringify(d));
  });
  if (SCHERMATE) {
    await p.click('.lookbook__voce:nth-child(2) .lookbook__link');
    await p.waitForFunction(() => document.querySelector('[data-immagine]').complete);
    await p.screenshot({ path: `${RIS}/dialog-${w}.png` });
    await p.keyboard.press('Escape');
  }
  await ctx.close();
}

// ---------------------------------------------------------------- Contatti
r.sezione('Dove siamo e copia dell’indirizzo');
{
  const ctx = await nuovoContesto({ viewport: { width: 390, height: 844 }, permissions: ['clipboard-read', 'clipboard-write'] });
  const p = await ctx.newPage();
  await p.goto(BASE + '/', { waitUntil: 'networkidle' });
  await r.prova('telefono, email e indicazioni dalla stessa fonte', async () => {
    const l = await p.evaluate(() => Array.from(document.querySelectorAll('a')).map((a) => ({ h: a.getAttribute('href'), t: a.target, r: a.rel })));
    const tel = l.filter((a) => a.h.startsWith('tel:'));
    verifica(tel.length >= 6 && tel.every((a) => a.h === S.tel), `tel: ${tel.map((a) => a.h)}`);
    verifica(l.some((a) => a.h === `mailto:${S.email}`), 'mailto mancante');
    const maps = l.filter((a) => /google\.com\/maps|maps\.app\.goo\.gl/.test(a.h));
    verifica(maps.every((a) => a.t === '_blank' && /noopener/.test(a.r) && /noreferrer/.test(a.r)), 'link a Maps senza _blank/noopener/noreferrer');
    verifica(maps.filter((a) => a.h === S.indicazioni).length === 4 && maps.every((a) => a.h === S.indicazioni || a.h === S.maps), `link a Maps: ${maps.map((a) => a.h)}`);
    const dest = new URL(S.indicazioni).searchParams.get('destination');
    verifica(/JRWM/.test(dest) && /140\/17/.test(dest), `destinazione ${dest}`);
    return `4 link alle indicazioni (intestazione, apertura, barra, contatti) verso “${dest}”`;
  });
  await r.prova('indirizzo completo selezionabile, orari non inventati', async () => {
    const d = await p.evaluate(() => {
      const a = document.querySelector('.contatti__indirizzo');
      const sel = getSelection();
      sel.selectAllChildren(a);
      const testo = sel.toString().replace(/\s+/g, ' ').trim();
      sel.removeAllRanges();
      return { testo, orari: document.querySelector('.contatti__orari').textContent.trim(), selezione: getComputedStyle(a).userSelect };
    });
    verifica(d.testo.replace(' ,', ',') === INDIRIZZO || d.testo === INDIRIZZO.replace(', 59100', ' , 59100'), `selezione “${d.testo}”`);
    verifica(d.orari === 'Per gli orari di oggi, chiamaci prima di partire.', d.orari);
    const html = await p.content();
    verifica(!/aperto ora|chiuso ora|aperto adesso|parcheggio|ingresso libero/i.test(html), 'stato aperto/chiuso, parcheggio o accesso dichiarati');
  });
  await r.prova('“Copia indirizzo” copia via, CAP, città e provincia e lo conferma', async () => {
    const prima = await p.$eval('[data-copia-esito]', (e) => e.textContent);
    await p.click('[data-copia]');
    await p.waitForTimeout(150);
    const appunti = await p.evaluate(() => navigator.clipboard.readText());
    const esito = await p.$eval('[data-copia-esito]', (e) => [e.textContent, e.getAttribute('aria-live')]);
    verifica(prima === '' && appunti === INDIRIZZO, `appunti “${appunti}”`);
    verifica(esito[0] === 'Indirizzo copiato.' && esito[1] === 'polite', JSON.stringify(esito));
    return `“${appunti}”`;
  });
  await ctx.close();

  const ctx2 = await nuovoContesto({ viewport: { width: 390, height: 844 } });
  await ctx2.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('negato')) } });
  });
  const q = await ctx2.newPage();
  await q.goto(BASE + '/', { waitUntil: 'networkidle' });
  await r.prova('se la copia non riesce: nessuna conferma, indirizzo selezionato', async () => {
    await q.click('[data-copia]');
    await q.waitForTimeout(150);
    const d = await q.evaluate(() => ({ esito: document.querySelector('[data-copia-esito]').textContent, sel: getSelection().toString().replace(/\s+/g, ' ').trim() }));
    verifica(d.esito === '' && d.sel.includes(S.via) && d.sel.includes('59100 Prato (PO)'), JSON.stringify(d));
  });
  await ctx2.close();
}

// ---------------------------------------------------------------- Attributi di conversione
r.sezione('Attributi data-action e data-position (nessun tracciamento)');
{
  const ctx = await nuovoContesto({ viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage();
  await p.goto(BASE + '/', { waitUntil: 'networkidle' });
  await r.prova('ogni link di conversione ha azione e posizione', async () => {
    const l = await p.evaluate(() =>
      Array.from(document.querySelectorAll('a[href^="tel:"], a[href^="mailto:"], a[href*="google.com/maps"], [data-copia]')).map((e) => ({
        href: e.getAttribute('href') || 'copia',
        a: e.dataset.action,
        p: e.dataset.position,
      })),
    );
    const senza = l.filter((x) => !x.a || !x.p);
    verifica(!senza.length, `senza attributi: ${JSON.stringify(senza)}`);
    const posizioni = (az) => l.filter((x) => x.a === az).map((x) => x.p).sort().join(',');
    verifica(posizioni('indicazioni') === 'apertura,barra,contatti,testata', `indicazioni: ${posizioni('indicazioni')}`);
    verifica(posizioni('chiamata') === 'apertura,barra,contatti,menu,showroom,testata', `chiamate: ${posizioni('chiamata')}`);
    verifica(posizioni('copia-indirizzo') === 'contatti', `copia: ${posizioni('copia-indirizzo')}`);
    verifica(l.filter((x) => x.a === 'indicazioni').every((x) => x.href === S.indicazioni), 'indicazioni verso destinazioni diverse');
    return `${l.length} elementi: indicazioni ${posizioni('indicazioni')}; chiamate ${posizioni('chiamata')}`;
  });
  await ctx.close();
  for (const [percorso, pos] of [['/vecchia-pagina/', '404']]) {
    const c = await nuovoContesto({ viewport: { width: 390, height: 844 } });
    const q = await c.newPage();
    await q.goto(BASE + percorso, { waitUntil: 'networkidle' });
    await r.prova(`azioni della pagina ${pos}`, async () => {
      const l = await q.$$eval('main a[href^="tel:"], main a[href*="google.com/maps"]', (a) => a.map((e) => [e.dataset.action, e.dataset.position]));
      verifica(l.length >= 2 && l.every(([a, pp]) => a && pp), JSON.stringify(l));
    });
    await c.close();
  }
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
        sezioni: Array.from(document.querySelectorAll('.pagina__ritorno a')).map((a) => a.getAttribute('href')),
        nav: Array.from(document.querySelectorAll('.testata__nav a, .menu__pannello a')).map((a) => a.getAttribute('href')),
        logo: document.querySelector('.testata__logo').getAttribute('href'),
        piede: Array.from(document.querySelectorAll('.piede__legale a')).map((a) => a.getAttribute('href')),
        larghezza: document.querySelector('.testo-lungo').getBoundingClientRect().width,
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        colori: controllaColori(),
      }));
      verifica(d.h1.length === 1 && d.h1[0] === titolo, `h1 ${d.h1}`);
      verifica(d.dt && !Number.isNaN(Date.parse(d.dt)) && d.data, 'data di aggiornamento mancante');
      verifica(d.home && d.logo === '/' && ['/#lookbook', '/#showroom', '/#contatti'].every((x) => d.sezioni.includes(x) && d.nav.includes(x)), `ritorni ${d.sezioni} / ${d.nav}`);
      verifica(d.piede.join() === '/privacy/,/cookie/,/note-legali/', `footer ${d.piede}`);
      verifica(d.larghezza <= 737, `testo largo ${d.larghezza} px`);
      verifica(d.overflow <= 0, `scorrimento orizzontale di ${d.overflow} px`);
      verifica(!d.colori.length, d.colori.slice(0, 6).join('; '));
      return `aggiornata il ${d.data}`;
    });
  }
  await r.prova(`404 utile a ${w}`, async () => {
    const risp = await p.goto(BASE + '/vecchia-pagina-inesistente/', { waitUntil: 'networkidle' });
    verifica(risp.status() === 404, `stato ${risp.status()}`);
    const d = await p.evaluate(() => ({
      h1: document.querySelector('h1')?.textContent.replace(/\s+/g, ' ').trim(),
      home: !!document.querySelector('.non-trovata a[href="/"]'),
      ind: document.querySelector('.non-trovata a[href*="google.com/maps/dir"]')?.getAttribute('href'),
      tel: !!document.querySelector('.non-trovata a[href^="tel:"]'),
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      colori: controllaColori(),
    }));
    verifica(d.h1 === 'Pagina non trovata.' && d.home && d.ind === S.indicazioni && d.tel && d.overflow <= 0, JSON.stringify(d));
    verifica(!d.colori.length, d.colori.join('; '));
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
  await r.prova(`contenuto e azioni senza script a ${w}`, async () => {
    const d = await p.evaluate(() => ({
      h1: document.querySelector('h1').getBoundingClientRect().height > 0,
      sezioni: ['lookbook', 'showroom', 'contatti'].every((id) => document.getElementById(id)?.getBoundingClientRect().height > 100),
      pulsanti: Array.from(document.querySelectorAll('.lookbook__link')).map((b) => b.disabled),
      testi: Array.from(document.querySelectorAll('.lookbook__descrizione')).filter((e) => e.getClientRects().length).length,
      originali: Array.from(document.querySelectorAll('a[href*="/media/"]')).length,
      barra: !!document.querySelector('[data-barra]').getClientRects().length,
      azioni: ['.apertura__azioni .pulsante', '.apertura__chiama', '.contatti__azioni .pulsante'].every((s) => document.querySelector(s).getClientRects().length),
    }));
    verifica(d.h1 && d.sezioni && d.azioni, 'titolo, sezioni o azioni non visibili');
    verifica(d.pulsanti.length === 3 && d.pulsanti.every(Boolean) && d.testi === 3, `scatti: ${JSON.stringify(d)}`);
    verifica(!d.originali && !d.barra, `link a file originali ${d.originali}, barra ${d.barra}`);
  });
  if (w < 768) {
    await r.prova('menu utilizzabile senza script', async () => {
      await p.click('.menu__senza-js');
      await p.waitForTimeout(800);
      verifica(await p.isVisible('.menu__pannello a[href="#showroom"]'), 'menu non apribile');
      await p.click('.menu__pannello a[href="#showroom"]');
      await p.waitForTimeout(200);
      const d = await p.evaluate(() => ({ hash: location.hash, pannello: !!document.querySelector('.menu__pannello').getClientRects().length }));
      verifica(d.hash === '#showroom' && !d.pannello, JSON.stringify(d));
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
      freccia: getComputedStyle(document.querySelector('.freccia')).transitionDuration,
      scroll: getComputedStyle(document.documentElement).scrollBehavior,
    }));
    verifica(parseFloat(d.img) <= 0.001 && parseFloat(d.freccia) <= 0.001 && d.scroll === 'auto', JSON.stringify(d));
  });
  await ctx.close();
}
for (const [w, h] of [
  [640, 400],
  [720, 450],
]) {
  const ctx = await nuovoContesto({ viewport: { width: w, height: h }, deviceScaleFactor: 2 });
  const p = await ctx.newPage();
  for (const percorso of ['/', '/privacy/', '/cookie/', '/note-legali/', '/pagina-inesistente/']) {
    await r.prova(`200% (finestra ${w * 2}×${h * 2}) ${percorso}: nessun taglio orizzontale`, async () => {
      await p.goto(BASE + percorso, { waitUntil: 'networkidle' });
      const d = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      verifica(d <= 0, `scorrimento orizzontale di ${d} px`);
    });
  }
  await r.prova(`200% (${w * 2} px): menu e azioni raggiungibili, zoom non bloccato`, async () => {
    await p.goto(BASE + '/', { waitUntil: 'networkidle' });
    const vp = await p.$eval('meta[name="viewport"]', (m) => m.content);
    verifica(!/user-scalable\s*=\s*no|maximum-scale\s*=\s*1(\.0)?\b/.test(vp), `viewport ${vp}`);
    if (await p.isVisible('.menu__pulsante')) {
      await p.click('.menu__pulsante');
      verifica(await p.isVisible('.menu__pannello a[href="#contatti"]'), 'menu non apribile');
      await p.keyboard.press('Escape');
    }
    for (const s of ['.apertura__azioni .pulsante', '.apertura__chiama']) {
      await p.locator(s).scrollIntoViewIfNeeded();
      verifica(await p.isVisible(s), `${s} non visibile`);
    }
  });
  await ctx.close();
}

// ---------------------------------------------------------------- Contrasto
r.sezione('Contrasto (WCAG AA)');
for (const [w, h] of [
  [1440, 900],
  [390, 844],
]) {
  await r.prova(`ogni testo visibile a ${w} contro il proprio fondo`, async () => {
    const ctx = await nuovoContesto({ viewport: { width: w, height: h } });
    const p = await ctx.newPage();
    await p.goto(BASE + '/', { waitUntil: 'networkidle' });
    const d = await p.evaluate(() => {
      const rgb = (s) => s.match(/[\d.]+/g).map(Number);
      const lum = ([r0, g0, b0]) => {
        const f = (c) => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
        return 0.2126 * f(r0) + 0.7152 * f(g0) + 0.0722 * f(b0);
      };
      const sfondo = (e) => {
        for (; e; e = e.parentElement) {
          if (e.tagName === 'IMG') return null;
          const v = rgb(getComputedStyle(e).backgroundColor);
          if (v.length < 4 || v[3] > 0.9) return v.slice(0, 3);
        }
        return [255, 255, 255];
      };
      const esiti = [];
      for (const e of document.querySelectorAll('body *')) {
        const testo = Array.from(e.childNodes).some((n) => n.nodeType === 3 && n.textContent.trim());
        if (!testo || !e.getClientRects().length || e.closest('.sr-only, [hidden], dialog:not([open])')) continue;
        const c = getComputedStyle(e);
        const fondo = sfondo(e);
        if (!fondo) continue;
        const L1 = lum(rgb(c.color));
        const L2 = lum(fondo);
        const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
        esiti.push({ s: (e.className || e.tagName).toString().split(' ')[0], ratio, minimo: parseFloat(c.fontSize) >= 24 ? 3 : 4.5 });
      }
      return esiti;
    });
    await ctx.close();
    const ko = d.filter((x) => x.ratio < x.minimo);
    verifica(!ko.length, ko.map((x) => `${x.s} ${x.ratio.toFixed(2)}:1`).join(', '));
    return `${d.length} testi, minimo ${Math.min(...d.map((x) => x.ratio)).toFixed(2)}:1`;
  });
}

// ---------------------------------------------------------------- Misure di laboratorio
r.sezione('Misure di laboratorio (obiettivi, non dati reali degli utenti)');
async function misura(viewport, rallenta) {
  const ctx = await nuovoContesto({ viewport, hasTouch: viewport.width < 768 });
  const p = await ctx.newPage();
  const cdp = await ctx.newCDPSession(p);
  if (rallenta) {
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 });
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  }
  await p.addInitScript(() => {
    window.__m = { lcp: 0, lcpEl: '', cls: 0, inp: 0 };
    new PerformanceObserver((l) => l.getEntries().forEach((e) => { window.__m.lcp = e.startTime; window.__m.lcpEl = e.element?.className || e.element?.tagName || ''; })).observe({ type: 'largest-contentful-paint', buffered: true });
    new PerformanceObserver((l) => l.getEntries().forEach((e) => !e.hadRecentInput && (window.__m.cls += e.value))).observe({ type: 'layout-shift', buffered: true });
    new PerformanceObserver((l) => l.getEntries().forEach((e) => (window.__m.inp = Math.max(window.__m.inp, e.duration)))).observe({ type: 'event', buffered: true, durationThreshold: 16 });
  });
  await p.goto(BASE + '/', { waitUntil: 'load' });
  await p.waitForTimeout(rallenta ? 2500 : 800);
  if (viewport.width < 768) {
    await p.click('.menu__pulsante');
    await p.keyboard.press('Escape');
    // Scorrimento fino alla comparsa della barra (spostamenti sotto controllo).
    await p.evaluate(() => scrollTo(0, document.querySelector('#lookbook').offsetTop + 200));
    await p.waitForTimeout(400);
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
    return `LCP ${Math.round(m.lcp)} ms (${m.lcpEl}), CLS ${m.cls.toFixed(3)}, interazione più lenta ${Math.round(m.inp)} ms`;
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
  await p.click('.lookbook__voce:nth-child(1) .lookbook__link');
  await p.keyboard.press('Escape');
  const d = await p.evaluate(async () => ({ l: localStorage.length, s: sessionStorage.length, i: (await indexedDB.databases()).length, c: document.cookie }));
  const cookie = await ctx.cookies();
  await ctx.close();
  verifica(!cookie.length && !d.l && !d.s && !d.i && !d.c, JSON.stringify({ cookie, ...d }));
});

// ---------------------------------------------------------------- Schermate da consegnare
if (SCHERMATE) {
  r.sezione('Schermate per la revisione');
  // Movimento ridotto: nessuna transizione catturata a metà.
  const salva = async (nome, viewport, dsf, url = '/', pre = null, intera = !pre) => {
    const mobile = viewport.width < 768;
    const ctx = await nuovoContesto({ viewport, deviceScaleFactor: dsf, reducedMotion: 'reduce', hasTouch: mobile, isMobile: mobile });
    const p = await ctx.newPage();
    await p.goto(BASE + url, { waitUntil: 'networkidle' });
    await caricaTutto(p);
    if (pre) await pre(p);
    const png = await p.screenshot({ fullPage: intera });
    await sharp(png).jpeg({ quality: 80, mozjpeg: true }).toFile(`docs/schermate/${nome}.jpg`);
    await ctx.close();
  };
  await r.prova('mobile, poi desktop', async () => {
    await salva('01-mobile-390-primo-schermo', { width: 390, height: 844 }, 2, '/', async () => {});
    await salva('02-mobile-390-pagina-intera', { width: 390, height: 844 }, 2);
    await salva('03-mobile-390-menu', { width: 390, height: 844 }, 2, '/', async (p) => p.click('.menu__pulsante'));
    await salva('04-mobile-390-barra', { width: 390, height: 844 }, 2, '/', async (p) => {
      await p.evaluate(() => scrollTo(0, document.querySelector('#lookbook').offsetTop - 40));
      await p.waitForTimeout(400);
    });
    await salva('05-mobile-390-ingrandimento', { width: 390, height: 844 }, 2, '/', async (p) => {
      await p.click('.lookbook__voce:nth-child(2) .lookbook__link');
      await p.waitForFunction(() => document.querySelector('[data-immagine]').complete);
    });
    await salva('06-mobile-320-primo-schermo', { width: 320, height: 568 }, 2, '/', async () => {});
    await salva('07-mobile-375-primo-schermo', { width: 375, height: 667 }, 2, '/', async () => {});
    await salva('08-desktop-1440-primo-schermo', { width: 1440, height: 900 }, 2, '/', async () => {});
    await salva('09-desktop-1440-pagina-intera', { width: 1440, height: 900 }, 2);
    await salva('10-desktop-1440-ingrandimento', { width: 1440, height: 900 }, 2, '/', async (p) => {
      await p.click('.lookbook__voce:nth-child(1) .lookbook__link');
      await p.waitForFunction(() => document.querySelector('[data-immagine]').complete);
    });
    await salva('11-tablet-768', { width: 768, height: 1024 }, 2, '/', async () => {});
    await salva('12-desktop-1024', { width: 1024, height: 768 }, 2, '/', async () => {});
    await salva('13-privacy-1440', { width: 1440, height: 900 }, 1, '/privacy/');
    await salva('14-404-390', { width: 390, height: 844 }, 2, '/pagina-che-non-esiste/');
  });
}

await browser.close();
server?.ferma();
const { esiti, ko } = r.fine();
writeFileSync(`${RIS}/collaudo.json`, JSON.stringify({ data: new Date().toISOString(), base: BASE, esiti, misure }, null, 2));
process.exit(ko.length ? 1 : 0);
