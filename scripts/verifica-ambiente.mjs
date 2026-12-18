#!/usr/bin/env node
// Verifica di un ambiente pubblicato (locale, di prova o definitivo, compresi hosting e CDN):
// - intestazioni Set-Cookie e X-Robots-Tag di ogni pagina;
// - richieste di rete verso domini diversi da quello del sito, prima di qualsiasi clic;
// - cookie, localStorage, sessionStorage, IndexedDB e Cache Storage nel browser;
// - stato HTTP delle pagine, della 404, di robots.txt e sitemap.
// Non clicca mai link esterni e non contatta servizi di terzi.
//
// Uso: npm run verifica:ambiente -- https://indirizzo-di-prova.example [--rilascio]

import { chromium } from 'playwright';

const args = process.argv.slice(2);
const base = args.find((a) => /^https?:\/\//.test(a));
const rilascio = args.includes('--rilascio');
if (!base) {
  console.error('Uso: npm run verifica:ambiente -- <URL del sito> [--rilascio]');
  process.exit(1);
}
const origine = new URL(base).origin;
const PAGINE = ['/', '/privacy/', '/cookie/', '/note-legali/'];
const errori = [];
const righe = [];

// 1. Intestazioni HTTP
for (const p of [...PAGINE, '/robots.txt', '/pagina-inesistente-verifica/']) {
  const r = await fetch(origine + p, { redirect: 'manual' });
  const cookie = r.headers.getSetCookie?.() ?? [];
  const xrobots = r.headers.get('x-robots-tag');
  righe.push(`${r.status} ${p}${cookie.length ? `  Set-Cookie: ${cookie.join(' | ')}` : ''}${xrobots ? `  X-Robots-Tag: ${xrobots}` : ''}`);
  if (cookie.length) errori.push(`${p}: l’hosting imposta cookie (${cookie.map((c) => c.split('=')[0]).join(', ')}): vanno descritti nella pagina cookie.`);
  if (p === '/pagina-inesistente-verifica/' && r.status !== 404) errori.push(`La pagina inesistente risponde ${r.status} invece di 404.`);
  else if (p !== '/pagina-inesistente-verifica/' && r.status !== 200) errori.push(`${p} risponde ${r.status}.`);
  if (rilascio && xrobots && /noindex/i.test(xrobots)) errori.push(`${p}: X-Robots-Tag noindex in rilascio.`);
}
if (rilascio) {
  const s = await fetch(origine + '/sitemap.xml');
  righe.push(`${s.status} /sitemap.xml`);
  if (s.status !== 200) errori.push('sitemap.xml non raggiungibile in rilascio.');
}

// 2. Comportamento nel browser
const browser = await chromium.launch();
const contesto = await browser.newContext({ viewport: { width: 390, height: 844 } });
const esterne = new Set();
contesto.on('request', (req) => {
  const u = new URL(req.url());
  if (!['http:', 'https:'].includes(u.protocol)) return;
  if (u.origin !== origine) esterne.add(`${u.host}${u.pathname}`);
});
const pagina = await contesto.newPage();
for (const p of [...PAGINE, '/pagina-inesistente-verifica/']) {
  await pagina.goto(origine + p, { waitUntil: 'networkidle' });
  await pagina.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += innerHeight / 2) {
      scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 60));
    }
  });
  await pagina.waitForLoadState('networkidle');
}
const archivio = await pagina.evaluate(async () => ({
  local: localStorage.length,
  session: sessionStorage.length,
  idb: indexedDB.databases ? (await indexedDB.databases()).length : 0,
  cache: 'caches' in self ? (await caches.keys()).length : 0,
  sw: navigator.serviceWorker ? (await navigator.serviceWorker.getRegistrations()).length : 0,
}));
const cookieBrowser = await contesto.cookies();
await browser.close();

righe.push(`Richieste esterne prima di un clic: ${esterne.size ? [...esterne].join(', ') : 'nessuna'}`);
righe.push(`Cookie nel browser: ${cookieBrowser.length ? cookieBrowser.map((c) => `${c.name} (${c.domain})`).join(', ') : 'nessuno'}`);
righe.push(`localStorage ${archivio.local}, sessionStorage ${archivio.session}, IndexedDB ${archivio.idb}, Cache Storage ${archivio.cache}, service worker ${archivio.sw}`);
if (esterne.size) errori.push(`Richieste verso domini esterni senza clic: ${[...esterne].join(', ')}`);
if (cookieBrowser.length) errori.push(`Cookie presenti nel browser: ${cookieBrowser.map((c) => c.name).join(', ')}`);
if (archivio.local + archivio.session + archivio.idb + archivio.cache + archivio.sw) errori.push('Il sito salva dati nel browser.');

console.log(`\nVerifica ambiente ${origine} (${new Date().toISOString().slice(0, 10)})\n`);
for (const r of righe) console.log(`  ${r}`);
if (errori.length) {
  console.log('');
  for (const e of errori) console.error(`✗ ${e}`);
  process.exit(1);
}
console.log('\n✓ Nessun cookie, nessuna archiviazione nel browser, nessuna richiesta esterna prima di un clic.');
console.log('  Riporta data ed esito in dati/legale.json → cookie.verificaAmbienteFinale e strumentiHosting: [].');
