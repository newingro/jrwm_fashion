# Passaggio dal sito attuale

Documento interno. Descrive cosa serve per sostituire https://www.jrwmfashion.com/
con il nuovo sito senza perdere pagine, posizionamento o posta. Nessuna di queste
operazioni è stata eseguita: dominio, DNS, caselle email e sito attuale non sono
stati toccati. Le decisioni vanno registrate in `dati/migrazione.json`; finché un
campo è `null`, `npm run verifica:rilascio` blocca il rilascio.

## Cosa si è potuto verificare (18 e 20 dicembre 2026, sola lettura)

- `https://www.jrwmfashion.com/` risponde, ma presenta un certificato HTTPS
  **autofirmato e scaduto**: emesso per `jrwmfashion.com` da sé stesso, valido dal
  6 agosto 2019 al 5 agosto 2020. I browser mostrano un avviso di sicurezza prima
  di aprire il sito. Ricontrollato il 20 dicembre 2026 anche su `/en/`: stesso
  certificato, connessione rifiutata dalla verifica.
- Per questo le pagine non sono state lette: aggirare la verifica del certificato
  non è un controllo affidabile e non è stato fatto. **L’inventario delle vecchie
  rotte non è disponibile.**
- Dal brief risultano: una versione inglese su `/en/`, testi indicizzati su
  confezione femminile, pronto moda e collezioni stagionali, riferimenti datati
  (S/S 19, Via Barcellona 5, 0574 752025) che il nuovo sito non riporta in alcun modo.

## Cosa manca e chi può fornirlo

| Elemento | Come ottenerlo |
| --- | --- |
| Elenco completo delle pagine attuali (italiano e `/en/`) | dall’hosting o dal pannello del sito attuale; in alternativa dal rapporto «Pagine» di Google Search Console, se il dominio è verificato |
| Pagine con visite o link in ingresso | Search Console (Prestazioni, Link) o statistiche dell’hosting |
| Gestore del dominio e dei DNS, record della posta (MX, SPF, DKIM, DMARC) | intestatario del dominio: servono solo in lettura, per non toccarli |
| Backup completo del sito attuale (file ed eventuale database) | hosting attuale, prima di qualsiasi cambio |
| Certificato | il nuovo hosting deve emettere un certificato valido per `www.jrwmfashion.com` e `jrwmfashion.com` prima del passaggio |

## Decisioni da prendere con JRWM

### 1. Dominio canonico (`dominioCanonico`)

Scegliere tra `https://www.jrwmfashion.com` e `https://jrwmfashion.com`.
L’altra forma reindirizza con 301 alla scelta, sempre in https. Il valore va anche
in `JRWM_SITO` per la build di rilascio (canonical, sitemap, dati strutturati).

### 2. Versione inglese (`versioneInglese`)

`/en/` non si elimina senza un piano approvato. Opzioni:

- **A. Versione inglese completa** della home e delle pagine informative su `/en/`,
  pubblicata insieme a quella italiana. I testi del sito sono già separati per lingua
  (`src/testi/it.ts`, `src/contenuti/it/`): serve una traduzione approvata e un
  collegamento tra lingue solo quando entrambe esistono (nessun selettore inattivo).
- **B. Pagina inglese essenziale** su `/en/`: chi siamo in due righe, indirizzo dello
  showroom, telefono, email, link alle indicazioni. Pagina reale e utile, non un
  rimando generico.
- **C. Nessuna versione inglese**: le vecchie pagine `/en/` reindirizzano solo dove
  esiste un contenuto equivalente in italiano; le altre rispondono con la pagina 404
  utile. Da scegliere solo se JRWM conferma che il pubblico straniero non serve.

Fino alla decisione il nuovo sito non contiene link a `/en/` e non mostra selettori di lingua.

### 3. Reindirizzamenti (`redirectVecchieRotte`)

Quando l’inventario sarà disponibile, compilare una tabella vecchio → nuovo:

| Vecchio indirizzo | Nuovo indirizzo | Codice | Nota |
| --- | --- | --- | --- |
| `/` | `/` | — | stessa pagina |
| pagina contatti / dove siamo | `/#contatti` | 301 | |
| pagina azienda / showroom | `/#showroom` | 301 | |
| pagine collezione / galleria | `/#lookbook` | 301 | solo se il contenuto è equivalente |
| privacy / cookie attuali | `/privacy/`, `/cookie/` | 301 | |
| pagine senza equivalente (stagioni passate, articoli) | — | 404 o 410 | nessun rimando in blocco alla home |

Regole: 301 solo verso contenuti equivalenti, nessun reindirizzamento indiscriminato
di tutto verso la home, catene di un solo passaggio, prova di ogni riga dopo il passaggio.
I reindirizzamenti si configurano sull’hosting definitivo (il sito è statico).

### 4. Backup (`backupSitoAttuale`)

Annotare data, contenuto e luogo di conservazione del backup completo del sito attuale,
fatto prima del passaggio.

### 5. Verifica delle indicazioni da telefono (`verificaIndicazioniTelefono`)

Aprire «Apri in Google Maps» (apertura e contatti), «Indicazioni ↗» (intestazione e
barra in basso) da un iPhone e da un Android, con e senza l’app Google Maps
installata, e confermare che portano all’ingresso corretto di Via Chemnitz 140/17.
Tutti usano lo stesso link (`showroom.indicazioni` in `dati/azienda.json`).
Annotare data, dispositivi ed esito.

## Sequenza consigliata per il passaggio

1. Approvazioni scritte e dati completi: `npm run verifica:rilascio` senza bloccanti.
2. Backup del sito attuale e inventario delle rotte.
3. Build di rilascio (`JRWM_SITO=… npm run build:rilascio`) caricata sul nuovo hosting,
   su un indirizzo di prova non pubblico, con certificato valido.
4. `npm run verifica:ambiente -- https://indirizzo-di-prova --rilascio` e prove a mano
   su telefoni reali; esito riportato in `dati/legale.json` e nella pagina cookie.
5. Configurazione dei reindirizzamenti approvati sul nuovo hosting.
6. Cambio dei soli record DNS del sito (A/AAAA o CNAME), a cura di chi gestisce il
   dominio. I record della posta restano invariati.
7. Dopo il passaggio: controllo del certificato su `www` e senza `www`, dei
   reindirizzamenti, di `robots.txt` e `sitemap.xml`; invio della sitemap in Search
   Console; verifica che la posta continui ad arrivare.
