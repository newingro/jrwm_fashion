#!/usr/bin/env node
// Build per modalità, con lo stesso comando su macOS, Linux e Windows.
// Dopo ogni build esegue il controllo dell'output; in rilascio, prima della
// build, esegue la verifica delle conferme e si ferma se manca qualcosa.
//
// Uso: node scripts/build.mjs anteprima | simulazione | rilascio
// (di solito tramite npm run build:demo, build:simulazione, build:rilascio)

import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const modalita = process.argv[2] || 'anteprima';
if (!['anteprima', 'simulazione', 'rilascio'].includes(modalita)) {
  console.error(`Modalità sconosciuta “${modalita}”: usa anteprima, simulazione o rilascio.`);
  process.exit(1);
}

const astro = fileURLToPath(new URL('../node_modules/astro/bin/astro.mjs', import.meta.url));
const env = { ...process.env, JRWM_MODALITA: modalita, ASTRO_TELEMETRY_DISABLED: '1' };
const cartella = process.env.JRWM_OUTDIR || (modalita === 'simulazione' ? 'dist-simulazione' : 'dist');

function esegui(titolo, args) {
  console.log(`\n— ${titolo}`);
  const r = spawnSync(process.execPath, args, { stdio: 'inherit', env });
  if (r.status !== 0) {
    console.error(`\n✗ ${titolo}: non superato. Nessuna build da pubblicare.`);
    process.exit(r.status || 1);
  }
}

if (modalita === 'rilascio') esegui('Verifica delle conferme per il rilascio', ['scripts/verifica-rilascio.mjs']);
esegui(`Build (${modalita})`, [astro, 'build']);
esegui('Controllo dell’output', ['scripts/verifica-output.mjs', cartella, '--modalita', modalita]);
console.log(`\n✓ Build ${modalita} pronta in ${cartella}/`);
