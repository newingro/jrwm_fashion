// Integrazione Astro del sito JRWM Fashion.
// - valida il manifest foto prima di ogni build (errori = build fermata);
// - in sviluppo serve da /media/ solo le immagini ammesse nella modalità corrente;
// - a fine build copia in dist/media/ solo quelle immagini: le altre non entrano
//   nell'output pubblico, nemmeno come file non collegati;
// - scrive robots.txt (e sitemap.xml solo in rilascio con dominio approvato).

import { createReadStream, existsSync, mkdirSync, copyFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  caricaManifest,
  validaStruttura,
  validaFile,
  selezionaVoci,
  fileAmmessi,
} from '../src/lib/media-core.mjs';
import { verificaRilascio } from '../src/lib/verifica-rilascio.mjs';

export default function jrwm(ambiente) {
  const radice = process.cwd();
  let ammessi = new Set();

  function preparaMedia(logger) {
    const voci = caricaManifest(radice, ambiente.manifest);
    const struttura = validaStruttura(voci);
    const files = struttura.errori.length ? { errori: [], avvisi: [] } : validaFile(voci, radice);
    const errori = [...struttura.errori, ...files.errori];
    for (const a of [...struttura.avvisi, ...files.avvisi]) logger.warn(a);
    if (errori.length) {
      throw new Error(`Manifest foto (${ambiente.manifest}) non valido:\n- ${errori.join('\n- ')}`);
    }
    const selezionate = selezionaVoci(voci, ambiente.selezioneImmagini);
    ammessi = fileAmmessi(selezionate);
    logger.info(
      `modalità ${ambiente.modalita}: ${selezionate.length} immagini ammesse (${selezionate.map((v) => v.id).join(', ') || 'nessuna'})`,
    );
  }

  return {
    name: 'jrwm',
    hooks: {
      'astro:config:setup': ({ command, addWatchFile, logger }) => {
        for (const f of [ambiente.manifest, 'dati/azienda.json', 'dati/legale.json']) {
          addWatchFile(path.resolve(radice, f));
        }
        if (command === 'build' && ambiente.modalita === 'rilascio') {
          const esito = verificaRilascio({ radice, ambiente });
          if (esito.bloccanti.length) {
            throw new Error(
              `Build di rilascio fermata: ${esito.bloccanti.length} punti da risolvere. Esegui “npm run verifica:rilascio” per il dettaglio.`,
            );
          }
        }
        if (command === 'dev' || command === 'build') preparaMedia(logger);
      },

      'astro:server:setup': ({ server }) => {
        server.middlewares.use((req, res, next) => {
          const url = new URL(req.url, 'http://locale');
          if (!url.pathname.startsWith('/media/')) return next();
          const relativo = decodeURIComponent(url.pathname.slice(1));
          if (!ammessi.has(relativo)) {
            res.statusCode = 404;
            return res.end('Immagine non disponibile in questa modalità');
          }
          const file = path.resolve(radice, relativo);
          if (!existsSync(file)) {
            res.statusCode = 404;
            return res.end();
          }
          res.setHeader('Content-Type', 'image/webp');
          res.setHeader('Cache-Control', 'no-cache');
          createReadStream(file).pipe(res);
        });
      },

      'astro:build:done': ({ dir, pages, logger }) => {
        const uscita = fileURLToPath(dir);
        mkdirSync(path.join(uscita, 'media'), { recursive: true });
        for (const rel of ammessi) {
          copyFileSync(path.resolve(radice, rel), path.join(uscita, rel));
        }
        logger.info(`copiate ${ammessi.size} immagini in ${path.relative(radice, path.join(uscita, 'media'))}`);

        // robots.txt e sitemap.xml coerenti con l'ambiente.
        if (ambiente.indicizzabile && ambiente.sito) {
          const urls = pages
            .map((p) => '/' + p.pathname.replace(/^\/+/, ''))
            .filter((p) => !p.startsWith('/404'))
            .sort();
          const sitemap = [
            '<?xml version="1.0" encoding="UTF-8"?>',
            '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
            ...urls.map((u) => `  <url><loc>${ambiente.sito}${u}</loc></url>`),
            '</urlset>',
            '',
          ].join('\n');
          writeFileSync(path.join(uscita, 'sitemap.xml'), sitemap);
          writeFileSync(path.join(uscita, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${ambiente.sito}/sitemap.xml\n`);
        } else {
          writeFileSync(
            path.join(uscita, 'robots.txt'),
            `# Versione di ${ambiente.modalita}: non indicizzare.\nUser-agent: *\nDisallow: /\n`,
          );
        }
      },
    },
  };
}
