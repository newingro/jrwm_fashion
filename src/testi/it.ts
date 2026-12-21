// Testi del sito in italiano. Per una seconda lingua: duplica questo file
// (es. en.ts), traduci i valori e crea le pagine corrispondenti in src/pages/en/.
// Recapiti e dati societari NON stanno qui: arrivano da dati/azienda.json.
// Titoli e testi delle foto NON stanno qui: arrivano dal manifest dati/media.json.

export const it = {
  lingua: 'it',
  locale: 'it_IT',
  saltaContenuto: 'Salta al contenuto',
  esterno: 'si apre in una nuova scheda',

  nav: {
    etichetta: 'Navigazione principale',
    lookbook: 'Lookbook',
    showroom: 'Showroom',
    contatti: 'Dove siamo',
    indicazioni: 'Indicazioni',
    chiama: 'Chiama lo showroom',
    menu: 'Menu',
    apriMenu: 'Apri il menu',
    home: 'JRWM Fashion, inizio pagina',
    homeInterna: 'JRWM Fashion, torna alla home',
  },

  seo: {
    home: {
      titolo: 'Pronto moda donna all’ingrosso a Prato | JRWM Fashion',
      descrizione:
        'Scopri le proposte di abbigliamento donna per boutique e rivenditori. Visita JRWM Fashion in Via Chemnitz 140/17 a Prato o chiama lo showroom.',
    },
    privacy: {
      titolo: 'Informativa privacy | JRWM Fashion',
      descrizione: 'Come JRWM S.r.l. tratta i dati di chi visita il sito o contatta lo showroom di Prato.',
    },
    cookie: {
      titolo: 'Cookie e strumenti del sito | JRWM Fashion',
      descrizione: 'Quali cookie e strumenti tecnici usa il sito di JRWM Fashion e quali collegamenti esterni contiene.',
    },
    noteLegali: {
      titolo: 'Note legali | JRWM Fashion',
      descrizione: 'Dati societari di JRWM S.r.l., natura del sito, titolarità dei contenuti e collegamenti a terzi.',
    },
    nonTrovata: {
      titolo: 'Pagina non trovata | JRWM Fashion',
      descrizione: 'La pagina cercata non esiste. Torna alla home di JRWM Fashion o apri le indicazioni per lo showroom di Prato.',
    },
  },

  apertura: {
    occhiello: ['Ingrosso', 'Per boutique e rivenditori'],
    titolo: { riga: 'Pronto moda', prima: 'donna', corsivo: 'a Prato.' },
    testo: 'Scegli i capi per il tuo negozio direttamente in showroom. Accosta i colori, senti i tessuti e guarda come cadono.',
    maps: 'Apri in Google Maps',
    mapsBreve: 'Indicazioni',
    chiama: 'Chiama lo showroom',
    chiamaBreve: 'Chiama',
    indirizzo: 'Indirizzo dello showroom',
  },

  barra: {
    etichetta: 'Azioni rapide',
    indicazioni: 'Indicazioni',
    chiama: 'Chiama',
  },

  lookbook: {
    occhiello: 'Lookbook',
    titolo: { riga: 'La scelta,', corsivo: 'da vicino.' },
    /** Con esattamente tre foto si usa la prima frase, altrimenti la seconda. */
    testoTre: 'Tre dettagli da osservare quando scegli un capo per il tuo negozio.',
    testo: 'I dettagli da osservare quando scegli un capo per il tuo negozio.',
    apri: 'apri foto e dettaglio',
  },

  showroom: {
    occhiello: 'Showroom',
    titolo: { riga: 'Una foto non', corsivo: 'basta.' },
    testo:
      'Quanto pesa una maglia? Come si muove un abito? Vieni a confrontare i modelli dal vivo. Se cerchi un capo preciso, chiamaci prima di partire.',
    chiama: 'Chiama lo showroom',
  },

  contatti: {
    occhiello: 'Dove siamo',
    titolo: { riga: 'Vieni a', corsivo: 'trovarci.' },
    orari: 'Orari',
    orariAssenti: 'Per gli orari di oggi, chiamaci prima di partire.',
    maps: 'Apri in Google Maps',
    copia: 'Copia indirizzo',
    copiato: 'Indirizzo copiato.',
    telefono: 'Telefono',
    email: 'Email',
  },

  /** Didascalie obbligatorie per le immagini generate con IA, per ruolo. */
  didascalieIA: {
    hero: 'Immagine di apertura generata con IA.',
    lookbook: 'Immagini illustrative generate con IA.',
    lookbookUna: 'Immagine illustrativa generata con IA.',
    showroom: 'Interno immaginato, generato con IA.',
    contatti: 'Facciata ricostruita con IA.',
  },

  lightbox: {
    etichetta: 'Lookbook ingrandito',
    chiudi: 'Chiudi',
    precedente: 'Precedente',
    successiva: 'Successiva',
    dove: 'Vedi dove siamo',
    colore: 'Vedi a colori',
    biancoNero: 'Torna al bianco e nero',
    di: 'di',
  },

  footer: {
    etichetta: 'Informazioni legali',
    privacy: 'Privacy',
    cookie: 'Cookie',
    noteLegali: 'Note legali',
    partitaIva: 'P. IVA',
    partitaIvaCf: 'P. IVA e C.F.',
    codiceFiscale: 'C.F.',
  },

  legale: {
    aggiornamento: 'Ultimo aggiornamento',
    torna: 'Torna alla home',
    sezioni: 'Sezioni della home',
    bozza: 'Bozza da rivedere con JRWM S.r.l.',
    sede: 'Sede legale',
    rea: 'REA',
    registro: 'Registro delle Imprese di',
    numero: 'n.',
    capitale: 'Capitale sociale versato',
    socioUnico: 'Società a socio unico',
    inLiquidazione: 'Società in liquidazione',
    direzione: 'Soggetta a direzione e coordinamento di',
    pec: 'PEC',
  },

  nonTrovata: {
    occhiello: 'Errore 404',
    titolo: { riga: 'Pagina', corsivo: 'non trovata.' },
    testo:
      'L’indirizzo potrebbe essere cambiato con il nuovo sito. Dalla home trovi il lookbook, lo showroom e i contatti.',
    home: 'Torna alla home',
    maps: 'Apri in Google Maps',
  },

  anteprima: {
    etichetta: 'Anteprima per la revisione',
    etichettaBreve: 'Anteprima',
    breve: 'Immagini generate con IA, dati in attesa di conferma.',
    brevissimo: 'Immagini IA',
    dettagli: 'Leggi la nota',
    titolo: 'Nota sull’anteprima',
    testo: [
      'Questa è una versione di prova del sito di JRWM Fashion, preparata per la revisione e non indicizzata dai motori di ricerca.',
      'Le fotografie sono generate con l’intelligenza artificiale: i capi sono illustrativi e non rappresentano prodotti reali, l’interno dello showroom è immaginato e la facciata è ricostruita, quindi non va usata per riconoscere l’ingresso.',
      'Logo, recapiti, dati societari e testi legali sono bozze in attesa di conferma da parte di JRWM S.r.l. Le parti da completare sono evidenziate come note di revisione.',
    ],
    simulazione: 'Simulazione del rilascio: compaiono solo le immagini approvate.',
    simulazioneTesto:
      'In questa simulazione compaiono solo le immagini approvate per la pubblicazione: le sezioni senza foto approvate restano in versione solo testo.',
  },

  revisione: 'Da completare',
} as const;

export type Testi = typeof it;
