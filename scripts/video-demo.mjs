// Registra due video muti della demo locale (telefono e computer) da mandare al cliente.
//   npm run build:demo && npm run video:demo            (entrambi)
//   npm run video:demo -- telefono | computer           (uno solo)
// I video finiscono in test-risultati/video/ (escluso da git). Serve ffmpeg nel PATH.
// I fotogrammi arrivano dallo screencast di Chromium alla risoluzione del dispositivo e
// vengono rimontati a 30 fps costanti, con un cartello iniziale e uno finale.
// Tutto resta in locale: nessuna pubblicazione, nessun servizio esterno.
import { chromium } from 'playwright';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { avviaAnteprima } from '../test/lib/server.mjs';

const PROGETTO = fileURLToPath(new URL('..', import.meta.url));
const USCITA = path.join(PROGETTO, 'test-risultati/video');

const FORMATI = {
  computer: {
    nome: 'JRWM-demo-computer',
    contesto: { viewport: { width: 1440, height: 810 }, deviceScaleFactor: 4 / 3 },
    uscita: { w: 1920, h: 1080 },
    etichetta: 'Versione da computer',
  },
  telefono: {
    nome: 'JRWM-demo-telefono',
    contesto: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
    uscita: { w: 1080, h: 2338 },
    etichetta: 'Versione da telefono',
  },
};

// ---------- strato sovrapposto: cursore, tocchi, scorrimento morbido ----------
const STRATO = () => {
  const facile = (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
  const freccia = `<svg width="26" height="26" viewBox="0 0 26 26"><path d="M5 3 L5 21 L9.6 16.8 L12.7 23.6 L15.6 22.3 L12.6 15.6 L18.9 15.6 Z" fill="#111" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>`;
  const mano = `<svg width="26" height="26" viewBox="0 0 26 26"><path d="M9.2 12.2V5.4a1.6 1.6 0 0 1 3.2 0v5.4V9.6a1.6 1.6 0 0 1 3.2 0v1.6a1.6 1.6 0 0 1 3.2 0v1.2a1.6 1.6 0 0 1 3.2 0v5.2c0 3.4-2.6 5.8-6 5.8h-1.8c-2.2 0-3.6-.9-4.8-2.6l-3.6-5c-.7-1-.4-2.2.6-2.7.8-.4 1.7-.1 2.3.6z" fill="#fff" stroke="#111" stroke-width="1.4" stroke-linejoin="round"/></svg>`;
  const avvia = () => {
    if (window.__demo || !document.body) return;
    const strato = document.createElement('div');
    strato.setAttribute('popover', 'manual');
    strato.style.cssText =
      'position:fixed;inset:0;width:auto;height:auto;margin:0;padding:0;border:0;background:transparent;pointer-events:none;overflow:visible;color:inherit;';
    const cursore = document.createElement('div');
    cursore.style.cssText = 'position:absolute;left:0;top:0;width:26px;height:26px;display:none;will-change:transform;filter:drop-shadow(0 1px 2px rgb(0 0 0 / .35));';
    cursore.innerHTML = freccia;
    strato.append(cursore);
    document.body.append(strato);
    strato.showPopover();
    let x = -100, y = -100, forma = 'freccia';
    const disegna = () => {
      const sotto = document.elementFromPoint(x, y);
      const nuova = sotto && sotto.closest('a,button,summary,[role=button]') ? 'mano' : 'freccia';
      if (nuova !== forma) {
        forma = nuova;
        cursore.innerHTML = forma === 'mano' ? mano : freccia;
      }
      const dx = forma === 'mano' ? -9 : -5, dy = forma === 'mano' ? -4 : -3;
      cursore.style.transform = `translate(${x + dx}px, ${y + dy}px)`;
    };
    const cerchio = (cx, cy, d) => {
      const c = document.createElement('div');
      c.style.cssText = `position:absolute;left:${cx - d / 2}px;top:${cy - d / 2}px;width:${d}px;height:${d}px;border-radius:50%;` +
        'background:rgb(255 255 255 / .55);border:2px solid rgb(34 31 28 / .55);box-shadow:0 2px 10px rgb(0 0 0 / .25);box-sizing:border-box;';
      strato.append(c);
      return c;
    };
    window.__demo = {
      mostraCursore(xx, yy) { x = xx; y = yy; cursore.style.display = 'block'; disegna(); },
      cursore(x1, y1, ms) {
        const x0 = x, y0 = y, t0 = performance.now();
        return new Promise((ok) => {
          const passo = (ora) => {
            const p = Math.min(1, (ora - t0) / ms), e = facile(p);
            x = x0 + (x1 - x0) * e; y = y0 + (y1 - y0) * e;
            disegna();
            p < 1 ? requestAnimationFrame(passo) : ok();
          };
          requestAnimationFrame(passo);
        });
      },
      ridisegna: () => disegna(),
      clic(cx, cy) {
        const c = cerchio(cx, cy, 34);
        c.style.background = 'rgb(0 0 0 / .14)';
        c.style.borderColor = 'rgb(0 0 0 / .55)';
        c.animate([{ transform: 'scale(.4)', opacity: 1 }, { transform: 'scale(1.25)', opacity: 0 }], { duration: 520, easing: 'ease-out' }).onfinish = () => c.remove();
        cursore.animate([{ scale: '1' }, { scale: '.86' }, { scale: '1' }], { duration: 220 });
      },
      tocco(cx, cy) {
        const c = cerchio(cx, cy, 48);
        c.animate([{ transform: 'scale(.55)', opacity: 0.95 }, { transform: 'scale(1)', opacity: 0.9, offset: 0.35 }, { transform: 'scale(1.15)', opacity: 0 }], { duration: 650, easing: 'ease-out' }).onfinish = () => c.remove();
      },
      dito: null,
      ditoGiu(cx, cy) { this.dito = cerchio(cx, cy, 48); this.dito.animate([{ transform: 'scale(.6)' }, { transform: 'scale(1)' }], { duration: 140, fill: 'forwards' }); },
      ditoMuovi(cx, cy) { if (this.dito) { this.dito.style.left = `${cx - 24}px`; this.dito.style.top = `${cy - 24}px`; } },
      ditoSu() { const d = this.dito; this.dito = null; if (d) d.animate([{ opacity: 1 }, { opacity: 0, transform: 'scale(1.1)' }], { duration: 320, fill: 'forwards' }).onfinish = () => d.remove(); },
      scorri(y1, ms) {
        const y0 = scrollY, t0 = performance.now();
        const max = document.documentElement.scrollHeight - innerHeight;
        const meta = Math.max(0, Math.min(max, y1));
        return new Promise((ok) => {
          const passo = (ora) => {
            const p = Math.min(1, (ora - t0) / ms);
            window.scrollTo({ top: y0 + (meta - y0) * facile(p), behavior: 'instant' });
            disegna();
            p < 1 ? requestAnimationFrame(passo) : ok();
          };
          requestAnimationFrame(passo);
        });
      },
      primoPiano() { strato.hidePopover(); strato.showPopover(); },
    };
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', avvia);
  else avvia();
};

// ---------- registrazione ----------
function registratore(cdp, cartella) {
  const fotogrammi = [];
  let attivo = false, i = 0;
  cdp.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
    cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
    if (!attivo) return;
    const file = path.join(cartella, `f${String(i++).padStart(6, '0')}.jpg`);
    writeFileSync(file, Buffer.from(data, 'base64'));
    const tr = Date.now() / 1000;
    fotogrammi.push({ file, t: metadata.timestamp ?? tr, tr });
  });
  return {
    fotogrammi,
    async avvia() {
      attivo = true;
      await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 94, everyNthFrame: 1 });
    },
    async ferma() {
      const fine = Date.now() / 1000;
      await cdp.send('Page.stopScreencast');
      attivo = false;
      return fine;
    },
  };
}

function scriviLista(fotogrammi, fineRicevuta, file) {
  // Il tempo dei fotogrammi e quello di Node possono avere origini diverse: allineo.
  const scarti = fotogrammi.map((f) => f.tr - f.t).sort((x, y) => x - y);
  const fine = fineRicevuta - scarti[Math.floor(scarti.length / 2)];
  const righe = ['ffconcat version 1.0'];
  fotogrammi.forEach((f, k) => {
    const dopo = k + 1 < fotogrammi.length ? fotogrammi[k + 1].t : fine;
    righe.push(`file '${f.file}'`, `duration ${Math.max(0.001, dopo - f.t).toFixed(4)}`);
  });
  righe.push(`file '${fotogrammi.at(-1).file}'`);
  writeFileSync(file, righe.join('\n') + '\n');
  return fine - fotogrammi[0].t;
}

// ---------- cartelli di apertura e chiusura ----------
const datiFont = (f) => `data:font/woff2;base64,${readFileSync(path.join(PROGETTO, 'brand', f)).toString('base64')}`;
function cartello(tipo, formato, telefono) {
  const logo = readFileSync(path.join(PROGETTO, 'brand/jrwm-bozza-nero.svg'), 'utf8').replace(/<title>.*?<\/title>/, '');
  const t = telefono;
  const corpo =
    tipo === 'apertura'
      ? `<p class="et">Anteprima per la revisione</p><h1>Il nuovo sito</h1><p class="sotto">${formato.etichetta}</p>`
      : `<p class="et">Anteprima per la revisione</p><h2>Versione di prova,<br>non ancora pubblicata.</h2>
         <p class="nota">Immagini generate con IA a scopo illustrativo.<br>Logo, recapiti e testi in attesa di conferma.</p>`;
  return `<!doctype html><html lang="it"><head><meta charset="utf-8"><style>
    @font-face { font-family: "Bodoni Moda"; src: url(${datiFont('BodoniModa_400Regular.woff2')}) format("woff2"); }
    @font-face { font-family: "DM Sans"; src: url(${datiFont('DMSans_400Regular.woff2')}) format("woff2"); }
    html, body { margin: 0; height: 100%; background: #ffffff; color: #000000; }
    body { display: grid; place-items: center; font-family: "DM Sans", Arial, sans-serif; text-align: center; }
    main { padding: 0 ${t ? 28 : 80}px; }
    .logo svg { width: ${t ? 236 : 280}px; height: auto; display: block; margin: 0 auto ${t ? 40 : 48}px; }
    .et { font-size: ${t ? 12.5 : 13}px; letter-spacing: .2em; text-transform: uppercase; color: #484848; margin: 0 0 ${t ? 18 : 22}px; }
    h1 { font-family: "Bodoni Moda", Georgia, serif; font-weight: 400; font-size: ${t ? 56 : 72}px; line-height: 1; margin: 0 0 ${t ? 18 : 22}px; letter-spacing: -.01em; }
    h2 { font-family: "Bodoni Moda", Georgia, serif; font-weight: 400; font-size: ${t ? 36 : 44}px; line-height: 1.15; margin: 0 0 ${t ? 22 : 26}px; }
    .sotto { font-size: ${t ? 19 : 19}px; color: #484848; margin: 0; }
    .nota { font-size: ${t ? 16.5 : 17}px; line-height: 1.55; color: #484848; margin: 0; }
    .linea { width: 48px; height: 1px; background: #000000; margin: ${t ? 30 : 36}px auto 0; }
  </style></head><body><main><div class="logo">${logo}</div>${corpo}<div class="linea"></div></main></body></html>`;
}

// ---------- percorsi ----------
const attendi = (ms) => new Promise((r) => setTimeout(r, ms));

function azioni(page, cdp, telefono) {
  const vh = page.viewportSize().height;
  let cx = 0, cy = 0;
  const box = async (sel, n = 0) => {
    const b = await page.locator(sel).nth(n).boundingBox();
    if (!b) throw new Error(`Elemento non visibile: ${sel}`);
    return b;
  };
  const cimaDoc = (sel, n = 0) => page.evaluate(([s, k]) => { const r = document.querySelectorAll(s)[k].getBoundingClientRect(); return { top: r.top + scrollY, bottom: r.bottom + scrollY }; }, [sel, n]);
  const a = {
    attendi,
    async cursoreIniziale(x, y) {
      cx = x; cy = y;
      await page.mouse.move(x, y);
      await page.evaluate(([x, y]) => window.__demo.mostraCursore(x, y), [x, y]);
    },
    async muovi(x, y, ms) {
      const d = Math.hypot(x - cx, y - cy);
      ms ??= Math.round(Math.min(1100, Math.max(520, 420 + d * 0.5)));
      await page.evaluate(([x, y, ms]) => window.__demo.cursore(x, y, ms), [x, y, ms]);
      cx = x; cy = y;
      await page.mouse.move(x, y);
      await page.evaluate(() => window.__demo.ridisegna());
    },
    async sopra(sel, n = 0, ms) {
      const b = await box(sel, n);
      await a.muovi(Math.round(b.x + b.width / 2), Math.round(b.y + b.height / 2), ms);
    },
    async clic(sel, n = 0) {
      await a.sopra(sel, n);
      await attendi(160);
      await page.evaluate(([x, y]) => window.__demo.clic(x, y), [cx, cy]);
      await page.mouse.down();
      await attendi(70);
      await page.mouse.up();
    },
    async tocca(sel, n = 0) {
      const b = await box(sel, n);
      const x = Math.round(b.x + b.width / 2), y = Math.round(b.y + b.height / 2);
      await page.evaluate(([x, y]) => window.__demo.tocco(x, y), [x, y]);
      await attendi(90);
      await page.touchscreen.tap(x, y);
    },
    async scorri(y, ms) {
      const da = await page.evaluate(() => scrollY);
      ms ??= Math.round(Math.min(2600, Math.max(900, 600 + Math.abs(y - da) * 0.85)));
      await page.evaluate(([y, ms]) => window.__demo.scorri(y, ms), [y, ms]);
    },
    async scorriA(sel, margine = 0, ms) {
      const { top } = await cimaDoc(sel);
      await a.scorri(top - margine, ms);
    },
    async scorriFondoA(sel, n = 0, margine = 24, ms) {
      const { bottom } = await cimaDoc(sel, n);
      await a.scorri(bottom + margine - vh, ms);
    },
    async scorriFine(ms) {
      await a.scorri(1e7, ms);
    },
    async trascina(x0, y0, x1, y1, ms = 360) {
      const tocco = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1, radiusX: 12, radiusY: 12, force: 1 }] });
      await page.evaluate(([x, y]) => window.__demo.ditoGiu(x, y), [x0, y0]);
      await tocco('touchStart', x0, y0);
      await attendi(120);
      const passi = Math.round(ms / 16);
      for (let k = 1; k <= passi; k++) {
        const p = k / passi, e = 1 - Math.pow(1 - p, 2);
        const x = x0 + (x1 - x0) * e, y = y0 + (y1 - y0) * e;
        await page.evaluate(([x, y]) => window.__demo.ditoMuovi(x, y), [x, y]);
        await tocco('touchMove', x, y);
        await attendi(10);
      }
      await tocco('touchEnd', x1, y1);
      await page.evaluate(() => window.__demo.ditoSu());
    },
    primoPiano: () => page.evaluate(() => window.__demo.primoPiano()),
    nascondiCursore: () => page.evaluate(() => window.__demo.mostraCursore(-200, -200)),
  };
  return a;
}

async function percorsoComputer(a) {
  await a.cursoreIniziale(1060, 600);
  await a.attendi(2600); // apertura
  await a.clic('.testata__nav a[href="#lookbook"]');
  await a.attendi(1300);
  await a.scorriFondoA('.lookbook__voce', 0, 36, 1100);
  await a.attendi(400);
  await a.sopra('.lookbook__link', 2);
  await a.attendi(650);
  await a.sopra('.lookbook__link', 1);
  await a.attendi(650);
  await a.clic('.lookbook__link', 0);
  await a.attendi(450);
  await a.primoPiano();
  await a.attendi(1500);
  await a.clic('[data-successiva]');
  await a.attendi(1400);
  await a.clic('[data-successiva]');
  await a.attendi(1400);
  await a.clic('[data-chiudi]');
  await a.attendi(800);
  await a.muovi(1300, 420);
  await a.scorriA('#showroom', 0);
  await a.attendi(2800);
  await a.scorriA('#contatti', 0);
  await a.attendi(900);
  await a.sopra('.contatti__link', 1);
  await a.attendi(1600);
  await a.muovi(1300, 300);
  await a.scorriFine();
  await a.attendi(2600);
  await a.scorri(0, 2300);
  await a.attendi(1400);
}

async function percorsoTelefono(a, page) {
  await a.attendi(2600); // apertura
  await a.tocca('.menu__pulsante');
  await a.attendi(1400);
  await a.tocca('[data-voce-menu][href="#lookbook"]');
  await a.attendi(1500);
  await a.scorriFondoA('.lookbook__voce', 0, 28, 1000);
  await a.attendi(1100);
  await a.tocca('.lookbook__link', 0);
  await a.attendi(450);
  await a.primoPiano();
  await a.attendi(1150);
  const fig = await page.locator('[data-figura]').boundingBox();
  const yy = Math.round(fig.y + fig.height * 0.5);
  await a.trascina(300, yy, 90, yy);
  await a.attendi(1400);
  await a.tocca('[data-successiva]');
  await a.attendi(1400);
  await a.tocca('[data-chiudi]');
  await a.attendi(900);
  await a.scorriFondoA('.lookbook__voce', 2, 28);
  await a.attendi(1300);
  await a.scorriA('#showroom', 0);
  await a.attendi(2000);
  await a.scorriFondoA('#showroom', 0, 0);
  await a.attendi(1800);
  await a.scorriA('#contatti', 0);
  await a.attendi(2600);
  await a.scorriFine();
  await a.attendi(2600);
  await a.scorri(0, 2300);
  await a.attendi(1400);
}

// ---------- montaggio ----------
function ffmpeg(args) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: 'inherit' });
  if (r.status !== 0) throw new Error(`ffmpeg uscito con ${r.status}`);
}

async function registra(browser, base, chiave) {
  const f = FORMATI[chiave];
  const telefono = chiave === 'telefono';
  const cartella = mkdtempSync(path.join(tmpdir(), `jrwm-video-${chiave}-`));
  try {
    const ctx = await browser.newContext({ ...f.contesto, locale: 'it-IT', reducedMotion: 'no-preference' });
    // Cartelli
    const cartelli = await ctx.newPage();
    for (const tipo of ['apertura', 'chiusura']) {
      await cartelli.setContent(cartello(tipo, f, telefono), { waitUntil: 'load' });
      await cartelli.evaluate(() => document.fonts.ready);
      await cartelli.screenshot({ path: path.join(cartella, `${tipo}.jpg`), type: 'jpeg', quality: 95 });
    }
    await cartelli.close();

    await ctx.addInitScript(STRATO);
    const page = await ctx.newPage();
    const richieste = new Set();
    page.on('request', (r) => richieste.add(new URL(r.url()).host));
    const errori = [];
    page.on('pageerror', (e) => errori.push(e.message));
    page.on('console', (m) => m.type() === 'error' && errori.push(m.text()));

    // Passata di riscaldamento: tutte le immagini in cache, poi si riparte dall'alto.
    await page.goto(base + '/', { waitUntil: 'networkidle' });
    await page.evaluate(async () => {
      const urls = new Set();
      document.querySelectorAll('img').forEach((i) => { i.loading = 'eager'; });
      document.querySelectorAll('[data-voce]').forEach((v) => urls.add(new URL(v.dataset.src, location.href).href));
      await Promise.all([...urls].map((u) => new Promise((ok) => { const i = new Image(); i.onload = i.onerror = ok; i.src = u; })));
      await Promise.all([...document.images].map((i) => i.decode().catch(() => {})));
    });
    await page.goto(base + '/', { waitUntil: 'networkidle' });
    await page.evaluate(async () => {
      document.querySelectorAll('img').forEach((i) => { i.loading = 'eager'; });
      await document.fonts.ready;
      await Promise.all([...document.images].map((i) => i.decode().catch(() => {})));
    });
    await attendi(600);

    const cdp = await ctx.newCDPSession(page);
    const reg = registratore(cdp, cartella);
    const a = azioni(page, cdp, telefono);
    await reg.avvia();
    await attendi(300);
    if (telefono) await percorsoTelefono(a, page);
    else await percorsoComputer(a);
    const fine = await reg.ferma();
    await ctx.close();

    const lista = path.join(cartella, 'lista.txt');
    const durata = scriviLista(reg.fotogrammi, fine, lista);
    const { w, h } = f.uscita;
    const out = path.join(USCITA, `${f.nome}.mp4`);
    const A = 2.6, C = 3.6, D = 0.4;
    const norm = `scale=${w}:${h}:flags=lanczos,setsar=1,format=yuv420p`;
    ffmpeg([
      '-loop', '1', '-framerate', '30', '-t', String(A), '-i', path.join(cartella, 'apertura.jpg'),
      '-f', 'concat', '-safe', '0', '-i', lista,
      '-loop', '1', '-framerate', '30', '-t', String(C), '-i', path.join(cartella, 'chiusura.jpg'),
      '-filter_complex',
      `[0]${norm},fade=t=in:st=0:d=${D}:color=0xffffff,fade=t=out:st=${A - D}:d=${D}:color=0xffffff[a];` +
        `[1]fps=30,${norm},fade=t=in:st=0:d=${D}:color=0xffffff,fade=t=out:st=${(durata - D).toFixed(3)}:d=${D}:color=0xffffff[b];` +
        `[2]${norm},fade=t=in:st=0:d=${D}:color=0xffffff[c];[a][b][c]concat=n=3:v=1:a=0[v]`,
      '-map', '[v]', '-c:v', 'libx264', '-preset', 'slow', '-crf', telefono ? '21' : '20', '-profile:v', 'high',
      '-pix_fmt', 'yuv420p', '-r', '30', '-movflags', '+faststart', out,
    ]);
    const esterni = [...richieste].filter((h) => h && !h.startsWith('127.0.0.1'));
    if (esterni.length || errori.length) throw new Error(`Registrazione ${chiave}: richieste esterne ${esterni.join(', ') || 'nessuna'}; errori ${errori.join(' | ') || 'nessuno'}`);
    return `${path.relative(PROGETTO, out)}  (${(durata + A + C).toFixed(1)} s, ${reg.fotogrammi.length} fotogrammi registrati)`;
  } finally {
    rmSync(cartella, { recursive: true, force: true });
  }
}

const scelta = process.argv[2] || 'tutti';
if (scelta !== 'tutti' && !FORMATI[scelta]) {
  console.error('Uso: npm run video:demo [-- telefono|computer]');
  process.exit(1);
}
if (!existsSync(path.join(PROGETTO, 'dist/index.html'))) {
  console.error('Manca dist/: esegui prima npm run build:demo.');
  process.exit(1);
}
if (spawnSync('ffmpeg', ['-version']).status !== 0) {
  console.error('ffmpeg non trovato: installalo per montare i video.');
  process.exit(1);
}
mkdirSync(USCITA, { recursive: true });
const srv = await avviaAnteprima();
const browser = await chromium.launch();
try {
  for (const k of scelta === 'tutti' ? ['telefono', 'computer'] : [scelta]) {
    console.log(`✓ ${await registra(browser, srv.base, k)}`);
  }
} finally {
  await browser.close();
  srv.ferma();
}
