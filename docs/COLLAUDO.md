# Collaudo della demo

Esito delle verifiche eseguite il 18 dicembre 2026 sulla build di anteprima
(`npm run build:demo`), con Chromium headless (Playwright 1.63) su Linux e Node 22.
Ogni prova si ripete con i comandi indicati. Le schermate sono in `docs/schermate/`.

## Riepilogo

| Prova | Comando | Esito |
| --- | --- | --- |
| Collaudo nel browser a 320, 390, 768, 1024 e 1440 px | `npm test` | 102 superate su 102 (103 con `-- --schermate`) |
| Lookbook con 1, 2, 4 e 7 foto | `npm run test:layout` | 24 su 24 |
| Sostituzione della copertina (conversione, EXIF/GPS, build) | `npm run test:sostituzione` | 14 su 14 |
| Controlli che devono fallire (output sporcato, rilascio senza conferme) | `npm run test:negativi` | 20 su 20 |
| Manifest foto | `npm run verifica:media` | valido, 0 avvisi |
| Output demo e simulazione | `npm run build:demo`, `npm run build:simulazione` | puliti |
| Tipi e componenti | `npm run check` | 0 errori, 0 avvisi |
| Rete, cookie e archiviazione sul server locale | `npm run verifica:ambiente -- http://127.0.0.1:4321` | nessuna richiesta esterna, nessun cookie, nessun dato salvato |
| Conferme per il rilascio | `npm run verifica:rilascio` | **bloccato**, come previsto: 39 punti in `docs/CONFERME_NECESSARIE.md` |

## Cosa controlla il collaudo nel browser

- **Impaginazione** a cinque larghezze: nessuno scorrimento orizzontale, intestazione
  di 88 px (64 px su telefono), apertura di 685 px a 1440, titolo principale di 100 px
  a 1440 e 55 px a 390, un solo H1 per pagina, testo corrente 16–19 px con interlinea
  ≥ 1,5, pulsanti dell’apertura visibili senza scorrere, viso della copertina mai
  coperto dal testo, lookbook in 4:5 (tre colonne su desktop, prima foto grande e due
  affiancate su telefono), immagini tutte caricate e mai due versioni della stessa foto.
- **Bersagli tattili**: tutti i link e pulsanti visibili misurano almeno 44×44 px.
- **Ancore**: Lookbook, Showroom, Contatti e «Lookbook ↓» portano alla sezione,
  senza che l’intestazione la copra; dalle pagine interne si torna a `/#sezione`.
- **Menu su telefono**: si apre senza spostare la pagina, si chiude con Esc
  (il focus torna al pulsante), dopo la scelta e con un clic esterno; funziona da
  tastiera e anche con gli script disattivati.
- **Visore del lookbook** (desktop e telefono): titolo, contatore 01 / 03, alt,
  focus su «Chiudi», pagina bloccata sotto, frecce della tastiera e pulsanti con
  ritorno circolare, focus che resta nel visore, scorrimento col dito, Esc che
  chiude e riporta il focus sulla foto di partenza, apertura con Invio.
- **Contatti**: telefono, email, indicazioni e scheda Google Maps letti da
  `dati/azienda.json`; link esterni in una nuova scheda con `noopener noreferrer`;
  destinazione delle indicazioni «JRWM Srl, Via Chemnitz 140/17»; indirizzo
  selezionabile e copiabile così com’è; nessuno stato aperto/chiuso.
- **Pagine informative e 404**: raggiungibili da indirizzo diretto, un H1,
  data di aggiornamento, larghezza del testo limitata, ritorno alla home; la 404
  risponde con codice 404 e offre home, indicazioni e telefono.
- **Senza script**: testi, sezioni e menu restano utilizzabili; ogni foto del lookbook
  è un link all’immagine intera.
- **Movimento ridotto**: niente transizioni né scorrimento animato.
- **Ingrandimento al 200%** (finestre equivalenti a 1280 e 1440 px): nessun taglio
  orizzontale su home, privacy e note legali, menu e azioni raggiungibili.
- **Focus visibile** su ogni elemento raggiunto con Tab e collegamento
  «Salta al contenuto» come primo elemento.
- **Rete e dati**: in tutte le prove nessuna richiesta verso altri domini prima di
  un clic, nessuna intestazione Set-Cookie, nessun cookie, localStorage,
  sessionStorage o IndexedDB.

## Contrasto

| Dove | Misura | Minimo WCAG AA |
| --- | --- | --- |
| Testi su fondi pieni (28 elementi: titoli, testi, link, footer, note) | da 7,04:1 in su | 4,5:1 (3:1 per testi grandi) |
| Apertura 1440: titolo / testo / occhiello / link | 3,9 / 7,7 / 7,3 / 7,8 :1 | 3:1 titolo (100 px), 4,5:1 il resto |
| Apertura 390: titolo / testo / occhiello / link | 10,4 / 16,6 / 8,0 / 16,5 :1 | come sopra |
| Apertura 320: titolo / testo / link | 7,1 / 10,6 / 15,6 :1 | come sopra |

Sulla foto il contrasto è calcolato in modo prudente: testo contro il 5% di pixel
più chiari dell’area occupata dalle lettere, a testo nascosto.

## Prestazioni (laboratorio, non dati reali degli utenti)

| Indicatore | Obiettivo | Misurato |
| --- | --- | --- |
| LCP, 390 px, rete 1,6 Mbit/s con 150 ms di latenza e CPU rallentata ×4 | ≤ 2,5 s | **1,42 s** (la copertina) |
| LCP, 1440 px, server locale senza rallentamenti | ≤ 2,5 s | 0,05 s |
| CLS | ≤ 0,1 | 0,000 (desktop), 0,003 (telefono rallentato) |
| Interazione più lenta (menu, apertura visore, frecce, chiusura) | ≤ 200 ms | 32–40 ms |
| Peso della home | — | circa 1,0 MB su telefono 3×, 0,95 MB su desktop 1×, 15 richieste, tutte locali |

Durante il collaudo è emerso che, su rete lenta, le foto del lookbook appena sotto
la piega toglievano banda alla copertina (LCP 2,7–3,1 s). Ora attendono che la
copertina sia arrivata (o il primo scorrimento): LCP sceso a 1,42 s, nessuno
spostamento del layout perché le cornici hanno già le proporzioni. Senza script le
foto si caricano normalmente.

Sono misure di laboratorio in Chromium. LCP, CLS e INP reali vanno letti sui dati
degli utenti dopo la pubblicazione (per esempio dal rapporto Core Web Vitals di
Search Console), con l’hosting e la CDN definitivi.

## Controlli non eseguiti o non eseguibili da qui

- **Telefoni reali e altri motori**: il collaudo usa solo Chromium. Safari su iPhone,
  Chrome su Android e Firefox vanno provati a mano prima del rilascio.
- **Apertura dei link di Google Maps nelle app** (indicazioni e scheda) da smartphone:
  da verificare a mano, iPhone e Android.
- **Lettori di schermo** (VoiceOver, TalkBack, NVDA): struttura, etichette e annunci
  sono predisposti ma non provati con un lettore reale.
- **Hosting e CDN definitivi**: intestazioni, cookie tecnici, log e redirect si
  verificano solo sull’ambiente finale con
  `npm run verifica:ambiente -- https://indirizzo-di-prova --rilascio`.
- **Build di rilascio**: bloccata finché mancano le conferme (è il comportamento atteso).
  Non è stata forzata né sono state modificate le approvazioni.
- **Sito attuale**: risponde con un certificato HTTPS autofirmato scaduto nel 2020, quindi
  le vecchie pagine non sono state lette né inventariate; dettagli e cosa serve in
  `docs/MIGRAZIONE.md`.
