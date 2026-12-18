# JRWM Fashion — nuovo sito

Sito statico di JRWM Fashion, pronto moda donna all’ingrosso a Prato:
home con apertura, lookbook, showroom e contatti, pagine privacy, cookie,
note legali e 404. Astro + TypeScript, CSS nativo, poco JavaScript, nessun
backend, nessun servizio esterno caricato prima di un clic.

Questa è la **demo per la revisione del cliente**: immagini generate con IA,
dati in attesa di conferma, pagine marcate `noindex`. Il rilascio pubblico
resta bloccato finché non arrivano le conferme elencate in
[`docs/CONFERME_NECESSARIE.md`](docs/CONFERME_NECESSARIE.md).

## Avvio in locale

Serve Node.js 22.12 o successivo (con npm).

```bash
npm ci
```

```bash
npm run dev
```

Il sito si apre su <http://localhost:4321>. Le modifiche a testi, dati e foto
si vedono subito.

## Build della demo

```bash
npm run build:demo
```

```bash
npm run anteprima
```

`build:demo` crea `dist/` e subito dopo controlla l’output (file vietati, immagini
non ammesse, residui del vecchio sito, richieste esterne, link rotti, un H1 per
pagina, `noindex`). `anteprima` serve `dist/` su <http://localhost:4321>.

La cartella `dist/` è statica: si può aprire con qualsiasi server di file statici.
Non va pubblicata sul dominio: è la demo, non il sito definitivo.

## Le tre modalità

| Modalità | Comando | Immagini | Indicizzazione | Note di revisione | Uscita |
| --- | --- | --- | --- | --- | --- |
| Anteprima (demo) | `npm run build:demo` | quelle con `preview: true` | `noindex, nofollow`, robots chiuso | visibili | `dist/` |
| Simulazione del rilascio | `npm run build:simulazione` | solo quelle approvate (oggi nessuna) | `noindex, nofollow` | visibili | `dist-simulazione/` |
| Rilascio | `JRWM_SITO=https://dominio-approvato npm run build:rilascio` | solo approvate; showroom e facciata solo foto reali | indicizzabile, `sitemap.xml` | vietate | `dist/` |

La simulazione mostra come apparirebbe il sito pubblico con le sole immagini
approvate: le sezioni senza foto restano composte, in versione solo testo.

Variabili d’ambiente: `JRWM_MODALITA` (`anteprima`, `simulazione`, `rilascio`),
`JRWM_SITO` (dominio canonico in https, obbligatorio nel rilascio),
`JRWM_MANIFEST` e `JRWM_OUTDIR` (usate dalle prove automatiche).

## Prima della pubblicazione

```bash
npm run verifica:rilascio
```

Elenca tutto ciò che blocca il rilascio: dominio, approvazioni scritte, dati
societari da visura, testi legali e dati dell’hosting, marchio ufficiale, foto
approvate, decisioni sulla migrazione. Esce con errore finché manca qualcosa.
`npm run conferme` riscrive lo stesso elenco in `docs/CONFERME_NECESSARIE.md`.

`npm run build:rilascio` esegue la stessa verifica, poi la build e il controllo
dell’output in modalità rilascio; si ferma al primo problema. Le approvazioni in
`dati/azienda.json` si impostano a `true` solo con un riscontro scritto di JRWM:
non vanno cambiate per far passare il controllo.

Sull’ambiente definitivo (hosting e CDN), prima di collegare il dominio:

```bash
npm run verifica:ambiente -- https://indirizzo-di-prova --rilascio
```

Controlla codici di risposta, `robots.txt`, `sitemap.xml`, intestazioni
`Set-Cookie` e `X-Robots-Tag`, richieste esterne, cookie e archiviazione nel browser.
Il risultato va riportato in `dati/legale.json` e nella pagina cookie.

Dominio, DNS, caselle email e sito attuale non si toccano da questo progetto.

## Dove si cambia cosa

| Cosa | Dove |
| --- | --- |
| Testi del sito | `src/testi/it.ts` |
| Indirizzo, telefono, email, link Maps, orari, dati societari, approvazioni | `dati/azienda.json` |
| Foto, ordine, titoli, alt, approvazioni delle immagini | `dati/media.json` — guida in [`AGGIORNA_FOTO.md`](AGGIORNA_FOTO.md) |
| Dati per privacy e cookie (hosting, conservazione, basi giuridiche, date) | `dati/legale.json` |
| Testi di privacy, cookie e note legali | `src/contenuti/it/` |
| Logo e favicon (unico punto di sostituzione) | `src/config/marchio.ts` |
| Colori e caratteri | `brand/palette.css` |
| Decisioni sulla migrazione dal sito attuale | `dati/migrazione.json`, [`docs/MIGRAZIONE.md`](docs/MIGRAZIONE.md) |

Nei file di dati `null` significa «da fornire»: in demo compare una nota di
revisione, nel rilascio blocca la build. `false` significa «non applicabile»: la
riga non compare (per esempio `"socioUnico": false`). Gli orari si mostrano solo
se forniti; altrimenti il sito invita a chiamare prima di partire.

Per sostituire il logo provvisorio: copia i file ufficiali in `brand/`, aggiorna
i percorsi e le proporzioni in `src/config/marchio.ts` (il nome dei file non deve
più contenere «bozza») e imposta l’approvazione `logo` dopo il riscontro scritto.

## Prove automatiche

| Comando | Cosa fa |
| --- | --- |
| `npm run check` | controllo di tipi e componenti |
| `npm run verifica:media` | manifest foto: id, file, dimensioni, metadati, alt, approvazioni |
| `npm run verifica:output` | controlla una build già fatta (`-- dist-simulazione --modalita simulazione` per le altre) |
| `npm test` | collaudo nel browser della build in `dist/` (aggiungi `-- --schermate` per aggiornare `docs/schermate/`) |
| `npm run test:layout` | lookbook con 1, 2, 4 e 7 foto |
| `npm run test:sostituzione` | sostituzione della copertina dall’originale alla build |
| `npm run test:negativi` | verifica che i controlli si accorgano degli errori |
| `npm run test:tutto` | build demo e tutte le prove |
| `npm run video:demo` | dopo `build:demo`, due video muti della demo (telefono 1080×2338 e computer 1920×1080) in `test-risultati/video/`; serve ffmpeg |

Le prove nel browser usano Playwright con Chromium: se manca, si installa con
`npx playwright install chromium`. I risultati dettagliati finiscono in
`test-risultati/` (ignorata da git). L’ultimo esito è riassunto in
[`docs/COLLAUDO.md`](docs/COLLAUDO.md).

## Struttura

```
brand/          caratteri, colori, logo provvisorio, favicon
dati/           azienda.json, media.json, legale.json, migrazione.json
media/          foto convertite in WebP (solo quelle collegate al manifest vengono pubblicate)
integrazioni/   integrazione Astro: copia le sole foto ammesse, robots.txt e sitemap per modalità
scripts/        build per modalità, conversione foto, verifiche
src/            pagine, componenti, testi, stili
test/           prove automatiche
docs/           collaudo, conferme necessarie, migrazione, schermate
```

## Note tecniche

- Nessun cookie, nessuna archiviazione nel browser, nessun font o script esterno:
  Google Maps si apre solo con un clic, in una nuova scheda.
- La copertina è l’unica immagine a priorità alta; le altre sono differite e, con
  gli script attivi, attendono la copertina per non rallentarla su reti lente.
- Gli indirizzi delle immagini contengono un’impronta del file (`?v=…`): una foto
  sostituita con lo stesso nome non resta nella cache dei browser.
- La telemetria anonima di Astro è disattivata negli script di build; per
  disattivarla anche in `npm run dev`: `npx astro telemetry disable`.
- `npm audit` segnala 4 vulnerabilità moderate in dipendenze usate solo durante la
  build (`svgo` → `css-what`, richieste da Astro). Non finiscono nel sito pubblicato;
  la correzione proposta da npm riporterebbe Astro a una versione vecchia, quindi
  conviene attendere un aggiornamento di Astro.
