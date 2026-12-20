# Collaudo della demo — versione 2, bianco e nero

Esito delle verifiche eseguite il 20 dicembre 2026 sulla build di anteprima
(`npm run build:demo`), con Chromium headless (Playwright 1.63) su Linux e Node 22.
Ogni prova si ripete con i comandi indicati. Le schermate sono in `docs/schermate/`
(prima quelle da smartphone, poi quelle desktop).

Gli obiettivi (per esempio LCP ≤ 2,5 s) sono distinti dai valori misurati: i numeri
sotto vengono da prove di laboratorio, non da utenti reali.

## Riepilogo

| Prova | Comando | Esito |
| --- | --- | --- |
| Collaudo nel browser a 320, 375, 390, 768, 1024 e 1440 px | `npm test` | 166 superate su 166 (167 con `-- --schermate`) |
| Lookbook con 1, 2, 4 e 7 foto | `npm run test:layout` | 24 su 24 |
| Sostituzione della copertina e regola di «Vedi a colori» | `npm run test:sostituzione` | 16 su 16 |
| Controlli che devono fallire (output sporcato, colori fuori palette, rilascio senza conferme) | `npm run test:negativi` | 29 su 29 |
| Manifest foto | `npm run verifica:media` | valido, 0 avvisi |
| Output demo e simulazione | `npm run build:demo`, `npm run build:simulazione` | puliti; palette rispettata in 799 regole e attributi di stile |
| Tipi e componenti | `npm run check` | 0 errori, 0 avvisi |
| Rete, cookie e archiviazione sul server locale | `npm run verifica:ambiente -- <indirizzo locale>` | nessuna richiesta esterna, nessun cookie, nessun dato salvato |
| Build di rilascio | `npm run build:rilascio` | **bloccata**, come previsto (uscita 1): 39 punti in `docs/CONFERME_NECESSARIE.md` |

## Verifiche richieste dal brief (§8)

| Verifica | Esito misurato |
| --- | --- |
| 390×844: nome, attività, città, indirizzo, Maps e Chiama visibili senza aprire il menu | sì, tutto entro 767 px su 844 |
| 320×568 e 375×667: indicazioni subito raggiungibili, nessuna sovrapposizione | sì; a 320 il testo passa prima della foto, pulsante Maps a 455 px; a 375 la foto resta sopra, pulsante a 660 px |
| 1440×900 confrontato con la tavola | intestazione 91 px, logo 134 px centrato (scarto 0 px), pannello bianco 48%, foto 749×696, H1 91 px su due righe |
| Indicazioni da intestazione, apertura, barra e contatti | 4 link, tutti da `showroom.indicazioni`, destinazione «JRWM Srl, Via Chemnitz 140/17, 59100 Prato, Italia» |
| Telefono ovunque | 6 link `tel:+3905741490689` (intestazione, menu, apertura, barra, showroom, contatti) |
| Ritorno dalla galleria | Esc riporta il focus sulla foto di partenza; «Vedi dove siamo» chiude e porta a `#contatti` |
| Senza JavaScript | contenuti, link e menu (con `:target`) utilizzabili; descrizioni del lookbook visibili; nessun link ai file delle foto; barra assente |
| `data-action` e `data-position` | su tutti i 12 link di conversione e sulla copia dell’indirizzo; nessuno script li legge |

## Cosa controlla il collaudo nel browser

- **Impaginazione** a sei larghezze: nessuno scorrimento orizzontale; intestazione di
  91 px su desktop e 63 px su smartphone; margini di 20 px su smartphone e 4,7% su
  desktop (68 px a 1440); un solo H1 su due righe («Pronto moda / donna a Prato.»):
  91,2 px a 1440, 53,9 a 390, 43,8 a 320. Testo dell’apertura mai sopra la foto, e
  apertura che non esce dal proprio blocco a nessuna larghezza. Foto dell’apertura
  390×304 a 390×844. Ritaglio della copertina misurato su viso, mano e risvolto (100%
  visibili da 320 a 1440, risvolto 94% a 768). Spazio tra le sezioni da 56 a 101 px;
  lookbook in 4:5 con 16 px tra le foto; showroom nero con foto al 54% e lato nero
  alto quanto la foto; contatti prima della foto su smartphone.
- **Palette**: su ogni pagina, colori di testo, fondi, bordi, sottolineature e icone SVG
  solo tra `#ffffff`, `#000000`, `#484848` e `#d7d7d7`; nessuna ombra, gradiente,
  angolo arrotondato o trasparenza decorativa; foto sempre con `grayscale(1)`, anche
  al passaggio del mouse.
- **Caratteri**: Bodoni Moda e DM Sans caricati dai WOFF2 locali; testo corrente 16–17 px
  con interlinea 1,45–1,55. Con i WOFF2 bloccati, il titolo resta su due righe leggibili
  con Georgia e Arial a 320, 390, 768 e 1440.
- **Bersagli e pulsanti**: tutti i link e pulsanti visibili misurano almeno 44×44 px;
  pulsanti rettangolari alti 50–52 px.
- **Movimento**: nessuna animazione d’ingresso; al passaggio del mouse la freccia si
  sposta di 3 px (misurati 2,97) in 180 ms e le foto si ingrandiscono al massimo del
  2% (×1,020), restando in bianco e nero.
- **Intestazione e menu**: ancore Lookbook, Showroom, Dove siamo; logo che riporta
  all’inizio. Su smartphone il menu a due linee ha `aria-expanded`, contiene le tre
  ancore e «Chiama lo showroom». Si chiude con Esc (il focus torna al pulsante), dopo
  la scelta, con un clic esterno e allargando la finestra. Funziona da tastiera.
- **Barra in basso (390)**: mai all’ingresso. Compare dopo i pulsanti dell’apertura,
  con 72 px di spazio compensativo in fondo. Sparisce quando i pulsanti tornano
  visibili, con il menu o la galleria aperti e quando si vedono i contatti. Non compare
  su desktop.
- **Ingrandimento del lookbook** (1440 e 390): titolo, descrizione, contatore, alt,
  focus su «Chiudi», pagina bloccata sotto, frecce della tastiera e pulsanti,
  focus che resta nel visore, scorrimento col dito, Esc, apertura con Invio.
  «Vedi a colori» resta nascosto sulle immagini IA. Con una foto autentica approvata
  e a colori compare e il ritorno ripristina il bianco e nero; su una foto autentica
  monocromatica non compare (`test:sostituzione`).
- **Dove siamo**: «Copia indirizzo» copia «Via Chemnitz, 140/17, 59100 Prato (PO)» e lo
  conferma in un’area `aria-live`. Se la copia non riesce, nessuna conferma compare
  e l’indirizzo viene selezionato. Orari non inventati: «Per gli orari di oggi,
  chiamaci prima di partire.»
- **Pagine informative e 404** a 320 e 1440: raggiungibili da indirizzo diretto, un H1,
  data di aggiornamento, link a home, `/#lookbook`, `/#showroom`, `/#contatti`;
  la 404 risponde con codice 404 e offre home, indicazioni e telefono.
- **Movimento ridotto**: niente transizioni né scorrimento animato.
- **Ingrandimento al 200%** (finestre equivalenti a 1280 e 1440 px): nessun taglio
  orizzontale su home, pagine informative e 404; menu e azioni raggiungibili; zoom
  non bloccato.
- **Focus visibile** su tutti i 39 elementi raggiunti con Tab (contorno di 2 px in
  palette) e collegamento «Salta al contenuto» come primo elemento.
- **Rete e dati**: in tutte le prove nessuna richiesta verso altri domini prima di un
  clic, nessuna intestazione Set-Cookie, nessun cookie, localStorage, sessionStorage
  o IndexedDB.

## Contrasto

Calcolato su ogni testo visibile contro il proprio fondo: 64 testi a 1440 e 61 a 390.
Il valore minimo è 9,15:1 (grigio `#484848` su bianco); nero su bianco e bianco su
nero arrivano a 21:1. Il minimo WCAG AA è 4,5:1 (3:1 per i testi grandi). Il testo non
sta mai sopra le foto.

## Prestazioni (laboratorio, non dati reali degli utenti)

| Indicatore | Obiettivo | Misurato |
| --- | --- | --- |
| LCP, 390 px, rete 1,6 Mbit/s con 150 ms di latenza e CPU rallentata ×4 | ≤ 2,5 s | 1,43–1,46 s (la copertina) |
| LCP, 1440 px, server locale senza rallentamenti | ≤ 2,5 s | 0,05–0,06 s |
| CLS | ≤ 0,1 | 0,000 (desktop), 0,006–0,007 (telefono rallentato) |
| Interazione più lenta (menu, apertura visore, frecce, chiusura) | ≤ 200 ms | 40–88 ms a seconda del giro |
| Peso della home | — | 1,06 MB su telefono 3×, 0,77 MB su desktop 1×; 16 richieste, tutte locali |

La copertina è l’unica immagine a priorità alta; le altre sono differite e attendono la
copertina. LCP, CLS e INP reali vanno letti sui dati degli utenti dopo la
pubblicazione (per esempio dal rapporto Core Web Vitals di Search Console), con
hosting e CDN definitivi.

## Correzioni emerse durante il collaudo

- Tra 768 e 1024 px la foto dell’apertura usciva dal blocco: fino a 61 px sopra
  l’inizio del lookbook. L’apertura ora ha un’altezza minima e cresce con il testo.
  Il collaudo controlla che nessun contenuto dell’apertura esca dal blocco e che foto
  e colonna di testo abbiano la stessa altezza.
- Senza JavaScript le foto del lookbook aprivano i file originali, che sono a colori.
  Ora sono pulsanti disattivati e le descrizioni compaiono sotto le foto.
- Il titolo principale veniva letto dai lettori di schermo come «modadonna»: aggiunto
  lo spazio tra le due righe.
- «Vedi a colori» si basava solo su origine e approvazione. Ora la build misura anche
  il colore del file, quindi non compare su uno scatto già monocromatico.

## Controlli non eseguiti o non eseguibili da qui

- **Telefoni reali e altri motori**: il collaudo usa solo Chromium emulato. Safari su
  iPhone, Chrome su Android e Firefox vanno provati a mano. In particolare: area sicura
  (`safe-area-inset-bottom`) della barra su iPhone con barra dei gesti, comparsa della
  barra durante lo scorrimento reale, scomparsa con la tastiera virtuale aperta,
  scorrimento col dito nella galleria, zoom con due dita.
- **Apertura dei link di Google Maps nelle app** da smartphone (iPhone e Android, con e
  senza app Maps): la destinazione esatta va verificata a mano.
- **Chiamata dal link `tel:`** su un telefono reale.
- **Lettori di schermo** (VoiceOver, TalkBack, NVDA): struttura, etichette e annunci
  sono predisposti ma non provati con un lettore reale.
- **Colore dei link visitati**: verificato dal codice (stesso colore dei link normali,
  in palette), non dal browser, che per privacy non espone lo stato dei link visitati.
- **Tastiera fisica e mouse reali** sui computer: la navigazione da tastiera è provata
  in emulazione.
- **Hosting e CDN definitivi**: intestazioni, cookie tecnici, log e redirect si
  verificano solo sull’ambiente finale con
  `npm run verifica:ambiente -- https://indirizzo-di-prova --rilascio`.
- **Build di rilascio**: bloccata finché mancano le conferme (è il comportamento atteso).
  Non è stata forzata e le approvazioni non sono state modificate.
- **Sito attuale e vecchia versione `/en/`**: il dominio risponde ancora con un
  certificato HTTPS autofirmato scaduto nel 2020 (ricontrollato il 20 dicembre 2026),
  quindi le vecchie pagine non sono state lette né inventariate. Dettagli in
  `docs/MIGRAZIONE.md`.
