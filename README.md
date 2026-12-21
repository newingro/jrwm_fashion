# JRWM Fashion — nuovo sito

Sito statico di JRWM Fashion, pronto moda donna all’ingrosso a Prato:
landing in bianco e nero (versione 2) con apertura, lookbook, showroom e
dove siamo, pagine privacy, cookie, note legali e 404. Astro + TypeScript, CSS
nativo, poco JavaScript, nessun backend, nessun servizio esterno caricato prima
di un clic.

Palette chiusa: fondo `#ffffff`, testo e pulsanti `#000000`, testo inverso
`#ffffff`, testo secondario `#484848`, filetti `#d7d7d7`. Tutte le foto si vedono
in bianco e nero (classe `jrwm-photo`). Caratteri locali in WOFF2: Bodoni Moda per i
titoli, DM Sans per il resto.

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

`build:demo` crea `dist/` e subito dopo controlla l’output: file vietati, immagini
non ammesse, residui del vecchio sito, richieste esterne, link rotti, un H1 per
pagina, `noindex` e palette in bianco e nero (nessun colore fuori elenco, gradiente,
ombra, angolo arrotondato o trasparenza decorativa). `anteprima` serve `dist/` su
<http://localhost:4321>.

La cartella `dist/` è statica: si può aprire con qualsiasi server di file statici.
Non va pubblicata sul dominio: è la demo, non il sito definitivo.

### Anteprima online su Vercel

La demo è anche su <https://jrwm-fashion-anteprima.vercel.app/>, visibile senza
login e non indicizzata. Il progetto Vercel esegue `npm ci` e `npm run build:demo`
e pubblica `dist/`. Non usa nessun dominio personalizzato.

`vercel.json` serve solo a questa anteprima: se un link arriva con caratteri in più
dopo l’indirizzo (per esempio `/**` o `/)` copiati da un messaggio), il visitatore
va alla home invece che alla pagina 404. Lo stesso vale dopo `/privacy/`,
`/cookie/` e `/note-legali/`, che riportano alla pagina giusta. Gli indirizzi
sbagliati di altro tipo mostrano ancora la pagina 404.

## Le tre modalità

| Modalità | Comando | Immagini | Indicizzazione | Note di revisione | Uscita |
| --- | --- | --- | --- | --- | --- |
| Anteprima (demo) | `npm run build:demo` | quelle con `preview: true` | `noindex, nofollow`, robots chiuso | visibili | `dist/` |
| Simulazione del rilascio | `npm run build:simulazione` | solo quelle approvate (oggi nessuna) | `noindex, nofollow` | visibili | `dist-simulazione/` |
| Rilascio | `JRWM_SITO=https://dominio-approvato npm run build:rilascio` | solo approvate; showroom e facciata solo foto reali | indicizzabile, `sitemap.xml` | vietate | `dist/` |

La simulazione mostra come apparirebbe il sito pubblico con le sole immagini
approvate: le sezioni senza foto restano composte, in versione solo testo. Senza
foto approvate il lookbook e la sua voce di menu spariscono e le sezioni si
rinumerano.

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
| Foto, ordine, titoli, descrizioni, alt, approvazioni delle immagini | `dati/media.json` — guida in [`AGGIORNA_FOTO.md`](AGGIORNA_FOTO.md) |
| Dati per privacy e cookie (hosting, conservazione, basi giuridiche, date) | `dati/legale.json` |
| Testi di privacy, cookie e note legali | `src/contenuti/it/` |
| Logo nero su bianco, logo chiaro su nero e favicon (unico punto di sostituzione) | `src/config/marchio.ts` |
| Colori, caratteri e classe `jrwm-photo` | `brand/palette.css` |
| Impaginazione e stati (hover, focus, menu, barra, ingrandimento) | `src/styles/sito.css` |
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
| `npm run verifica:media` | manifest foto: id, file, dimensioni, metadati, alt, descrizioni, approvazioni, originale a colori o monocromatico |
| `npm run verifica:output` | controlla una build già fatta (`-- dist-simulazione --modalita simulazione` per le altre) |
| `npm test` | collaudo nel browser della build in `dist/` (aggiungi `-- --schermate` per aggiornare `docs/schermate/`) |
| `npm run test:layout` | lookbook con 1, 2, 4 e 7 foto |
| `npm run test:sostituzione` | sostituzione della copertina dall’originale alla build e regola di «Vedi a colori» |
| `npm run test:negativi` | verifica che i controlli si accorgano degli errori (anche colori fuori palette) |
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
vercel.json     solo per l’anteprima su Vercel: reindirizzamenti dei link con caratteri in più
```

## Note tecniche

- Nessun cookie, nessuna archiviazione nel browser, nessun font o script esterno,
  nessun tracciamento: Google Maps si apre solo con un clic, in una nuova scheda.
  I link di conversione hanno `data-action` e `data-position` (per esempio
  `indicazioni` / `apertura`), pronti per una misurazione futura ma oggi non letti
  da nessuno script.
- Su smartphone una barra bianca in basso («Indicazioni ↗» e «Chiama») compare solo
  dopo aver superato i pulsanti dell’apertura. Sparisce quando questi tornano visibili,
  quando si vedono i contatti e mentre sono aperti il menu, la tastiera o l’ingrandimento.
  Senza JavaScript non compare e restano i link normali.
- Le foto sorgente di lookbook, showroom e facciata sono a colori: il bianco e nero è
  applicato dal sito. Senza JavaScript le foto del lookbook non sono link ai file, così
  non si apre mai una versione a colori fuori dall’ingrandimento.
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
