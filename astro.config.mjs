// @ts-check
import { defineConfig } from 'astro/config';
import { leggiAmbiente } from './src/lib/ambiente.mjs';
import jrwm from './integrazioni/jrwm.mjs';

const ambiente = leggiAmbiente();
const outDir =
  process.env.JRWM_OUTDIR || (ambiente.modalita === 'simulazione' ? './dist-simulazione' : './dist');

export default defineConfig({
  site: ambiente.sito ?? undefined,
  outDir,
  trailingSlash: 'ignore',
  build: { format: 'directory', inlineStylesheets: 'never' },
  // Nessun prefetch: nessuna richiesta prima del clic.
  prefetch: false,
  devToolbar: { enabled: false },
  integrations: [jrwm(ambiente)],
  vite: {
    // Font, loghi e favicon restano file separati (nessun data: URI).
    build: { assetsInlineLimit: 0 },
    define: {
      __JRWM_AMBIENTE__: JSON.stringify(ambiente),
    },
  },
});
