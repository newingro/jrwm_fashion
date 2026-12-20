# Conferme necessarie per il rilascio

Documento interno, non pubblicato. Generato il 2026-12-20 con `npm run conferme`.

## Bloccanti (39)

### Ambiente

- [ ] Dominio definitivo non impostato (JRWM_SITO).  
  Imposta JRWM_SITO=https://… con il dominio approvato prima di npm run build:rilascio.

### Approvazioni

- [ ] recapiti: non ancora approvato (indirizzo, telefono ed email da pubblicare).  
  Serve un riscontro scritto di JRWM prima di impostarlo a true.
- [ ] datiSocietari: non ancora approvato (dati societari da visura aggiornata).  
  Serve un riscontro scritto di JRWM prima di impostarlo a true.
- [ ] logo: non ancora approvato (marchio ufficiale al posto della bozza).  
  Serve un riscontro scritto di JRWM prima di impostarlo a true.
- [ ] testiLegali: non ancora approvato (testi di privacy, cookie e note legali).  
  Serve un riscontro scritto di JRWM prima di impostarlo a true.
- [ ] verificaHosting: non ancora approvato (verifica di rete, cookie e intestazioni sull’hosting definitivo).  
  Serve un riscontro scritto di JRWM prima di impostarlo a true.
- [ ] media: non ancora approvato (selezione complessiva delle immagini).  
  Serve un riscontro scritto di JRWM prima di impostarlo a true.

### Dati societari

- [ ] Sede legale: da fornire.  
  Indirizzo della sede legale da visura (non dedurlo dallo showroom).
- [ ] Ufficio del Registro delle Imprese: da fornire.  
  Ufficio presso cui la società è iscritta (art. 2250 c.c.).
- [ ] Numero di iscrizione al Registro delle Imprese: da fornire.  
  Di norma coincide con il codice fiscale: confermarlo da visura.
- [ ] Numero REA: da fornire.  
  Campo distinto da verificare in visura.
- [ ] Capitale sociale effettivamente versato: da fornire.  
  Importo risultante dall’ultimo bilancio approvato (art. 2250 c.c.).
- [ ] Socio unico: da fornire.  
  true se la società ha un unico socio, false in caso contrario.
- [ ] Stato di liquidazione: da fornire.  
  true se in liquidazione, false in caso contrario.
- [ ] Direzione e coordinamento: da fornire.  
  Nome della società controllante se applicabile, altrimenti false.
- [ ] PEC: da fornire.  
  Indirizzo PEC da visura, campo distinto da verificare.
- [ ] Contatto per la privacy: da fornire.  
  Email o recapito a cui inviare le richieste sui dati personali (può coincidere con info@).

### Testi legali

- [ ] Responsabile della protezione dei dati (DPO): da completare con il titolare.  
  false se non nominato, altrimenti { "nome": …, "email": … }.
- [ ] Fornitore di hosting e CDN: da completare con il titolare.  
  Nome e sede del fornitore che ospiterà il sito.
- [ ] Ubicazione dei server: da completare con il titolare.  
  Paese o area (es. Unione europea) in cui sono trattati log e dati.
- [ ] Dati registrati nei log: da completare con il titolare.  
  Campi effettivamente registrati dall’hosting (IP, data, pagina, user agent…).
- [ ] Conservazione dei log: da completare con il titolare.  
  Durata o criterio indicati dal fornitore.
- [ ] Fornitore della posta: da completare con il titolare.  
  Servizio che gestisce la casella info@jrwmfashion.com.
- [ ] Conservazione delle richieste: da completare con il titolare.  
  Per quanto JRWM conserva email e note delle telefonate.
- [ ] Altri destinatari: da completare con il titolare.  
  false se nessuno, altrimenti elenco (consulenti, gestionali…).
- [ ] Trasferimenti fuori dallo SEE: da completare con il titolare.  
  false se nessuno, altrimenti paesi e garanzie adottate.
- [ ] Decisioni automatizzate: da completare con il titolare.  
  false se non previste, altrimenti descrizione.
- [ ] Verifica cookie sull’ambiente finale: da completare con il titolare.  
  Data ed esito di npm run verifica:ambiente sull’URL definitivo.
- [ ] Cookie impostati da hosting/CDN: da completare con il titolare.  
  [] se nessuno, altrimenti { nome, finalita, durata, fornitore } per ciascuno.
- [ ] Titolarità dei contenuti: da completare con il titolare.  
  Chi detiene i diritti su testi, marchio e fotografie pubblicate.
- [ ] Basi giuridiche presenti come proposta, non ancora confermate.  
  Il titolare o il suo consulente confermano o correggono i testi in dati/legale.json e impostano stato: "confermata".

### Marchio

- [ ] Il sito usa ancora i loghi provvisori (jrwm-bozza-*.svg).  
  Copia il marchio ufficiale in brand/ e aggiorna gli import in src/config/marchio.ts.

### Foto

- [ ] Nessuna copertina approvata per l’apertura.  
  Serve uno scatto autorizzato in formato quadrato, con viso, mano e risvolto leggibili a 390 e a 1440 px (o un’immagine IA autorizzata come ispirazione, che resterà etichettata). Senza copertina l’apertura esce solo testo.
- [ ] Nessuno scatto approvato per il lookbook.  
  Servono capi reali in verticale 4:5 (la griglia accetta qualsiasi numero), oppure immagini IA autorizzate come ispirazione. Senza foto approvate la sezione e la sua voce di menu vengono omesse.

### Migrazione

- [ ] dominioCanonico: Dominio definitivo approvato (con o senza www) da usare per canonici e sitemap.
- [ ] versioneInglese: Decisione approvata su /en/: aggiornarla con i nuovi recapiti o concordare la destinazione equivalente.
- [ ] redirectVecchieRotte: Elenco delle vecchie rotte e dei soli redirect corrispondenti approvati.
- [ ] backupSitoAttuale: Backup ripristinabile del sito attuale eseguito prima del passaggio.
- [ ] verificaIndicazioniTelefono: Prova del link indicazioni da iPhone, Android e computer: destinazione JRWM, civico 140/17.

## Da valutare (8)

- Recapiti: Orari non forniti: il sito mostra “Per gli orari di oggi, chiamaci prima di partire.” Se JRWM fornisce gli orari, inseriscili in showroom.orari come elenco di righe.
- Recapiti: Modalità di visita non confermata: il sito non indica appuntamenti o requisiti di accesso.
- Foto: copertina (hero): non approvata per la pubblicazione, esclusa dall’output pubblico.
- Foto: completo (lookbook): non approvata per la pubblicazione, esclusa dall’output pubblico.
- Foto: maglia (lookbook): non approvata per la pubblicazione, esclusa dall’output pubblico.
- Foto: abito (lookbook): non approvata per la pubblicazione, esclusa dall’output pubblico.
- Foto: showroom (showroom): immagine IA della sede, esclusa dal rilascio. La sezione verrà mostrata senza foto. Per mostrarla serve una foto autentica autorizzata (vedi AGGIORNA_FOTO.md).
- Foto: facciata (contatti): immagine IA della sede, esclusa dal rilascio. La sezione verrà mostrata senza foto. Per mostrarla serve una foto autentica autorizzata (vedi AGGIORNA_FOTO.md).

## Controlli manuali

- [ ] Eseguire npm run verifica:ambiente -- <URL di prova sull’hosting definitivo> e riportare l’esito in dati/legale.json (cookie.verificaAmbienteFinale).
- [ ] Controllare che dominio, record DNS e caselle email restino invariati durante il passaggio.
- [ ] Ricontrollare i testi legali con i riferimenti: Reg. UE 2016/679 artt. 12–13; Garante, FAQ cookie e linee guida del 10 giugno 2021; art. 2250 c.c.; art. 35 DPR 633/1972.
- [ ] Far approvare la composizione definitiva anche su smartphone, verificando il volto e il testo su ogni nuova copertina.

## Già a posto (0)

