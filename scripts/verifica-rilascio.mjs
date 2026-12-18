#!/usr/bin/env node
// Controllo pre-pubblicazione: elenca in dettaglio cosa manca per andare online.
// Non modifica dati né approvazioni. Esce con codice 1 se ci sono punti bloccanti.
// Uso: JRWM_SITO=https://… npm run verifica:rilascio
//      npm run conferme   (scrive docs/CONFERME_NECESSARIE.md senza fallire)

import { writeFileSync } from 'node:fs';
import { leggiAmbiente } from '../src/lib/ambiente.mjs';
import { verificaRilascio, rapportoMarkdown } from '../src/lib/verifica-rilascio.mjs';

const args = process.argv.slice(2);
const destinazione = args.includes('--scrivi') ? args[args.indexOf('--scrivi') + 1] : null;
const nonFallire = args.includes('--sempre-ok');

const ambiente = leggiAmbiente({ ...process.env, JRWM_MODALITA: 'rilascio' });
const esito = verificaRilascio({ radice: process.cwd(), ambiente });

const perArea = new Map();
for (const b of esito.bloccanti) {
  if (!perArea.has(b.area)) perArea.set(b.area, []);
  perArea.get(b.area).push(b);
}

console.log('\nControllo pre-pubblicazione JRWM Fashion\n');
for (const [area, lista] of perArea) {
  console.log(`✗ ${area} (${lista.length})`);
  for (const b of lista) {
    console.log(`   - ${b.testo}`);
    if (b.azione) console.log(`     → ${b.azione}`);
  }
}
if (esito.avvisi.length) {
  console.log('\n! Da valutare');
  for (const a of esito.avvisi) console.log(`   - ${a.area}: ${a.testo}${a.azione ? ` → ${a.azione}` : ''}`);
}
console.log('\n☐ Controlli manuali');
for (const m of esito.manuali) console.log(`   - ${m}`);
if (esito.ok.length) {
  console.log('\n✓ Già a posto');
  for (const o of esito.ok) console.log(`   - ${o}`);
}

if (destinazione) {
  writeFileSync(destinazione, rapportoMarkdown(esito));
  console.log(`\nElenco scritto in ${destinazione}`);
}

if (esito.bloccanti.length) {
  console.log(`\nRilascio NON pronto: ${esito.bloccanti.length} punti bloccanti. La build demo resta utilizzabile (npm run build:demo).`);
  process.exit(nonFallire ? 0 : 1);
}
console.log('\nRilascio pronto: puoi eseguire npm run build:rilascio.');
