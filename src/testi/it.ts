// Testi del sito in italiano. Per una seconda lingua: duplica questo file
// (es. en.ts), traduci i valori e crea le pagine corrispondenti in src/pages/en/.
// Recapiti e dati societari NON stanno qui: arrivano da dati/azienda.json.

export const it = {
  lingua: 'it',
  locale: 'it_IT',
  saltaContenuto: 'Salta al contenuto',
  esterno: 'si apre in una nuova scheda',

  nav: {
    etichetta: 'Navigazione principale',
    lookbook: 'Lookbook',
    showroom: 'Showroom',
    contatti: 'Contatti',
    comeArrivare: 'Come arrivare',
    menu: 'Menu',
    home: 'JRWM Fashion, pagina iniziale',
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
    occhiello: ['JRWM Fashion', 'Prato'],
    titolo: { riga: 'Pronto moda', corsivo: 'donna.' },
    testo: 'Abbigliamento all’ingrosso per boutique e rivenditori. Scopri i capi dal vivo a Prato.',
    indicazioni: 'Apri indicazioni',
    chiama: 'Chiama ora',
    lookbook: 'Lookbook',
  },

  lookbook: {
    occhiello: 'Lookbook',
    titolo: { riga: 'La', corsivo: 'selezione.' },
    testo: 'Un primo sguardo a linee, volumi e colori. Per conoscere i modelli disponibili, chiamaci prima della visita.',
    ingrandisci: 'ingrandisci',
  },

  showroom: {
    occhiello: 'Lo showroom',
    titolo: { riga: 'Da vedere', corsivo: 'da vicino.' },
    testo:
      'Come cade un abito, quanto pesa una maglia, quali colori funzionano insieme. In showroom puoi confrontare i capi e scegliere quelli che fanno per il tuo negozio.',
    chiama: 'Chiama lo showroom',
  },

  contatti: {
    occhiello: 'Dove siamo',
    titolo: { riga: 'Vieni a', corsivo: 'Prato.' },
    indirizzo: 'Indirizzo',
    telefono: 'Telefono',
    email: 'Email',
    orari: 'Orari',
    orariAssenti: 'Per conoscere gli orari, chiamaci prima di partire.',
    indicazioni: 'Apri indicazioni',
    scheda: 'Scheda Google Maps',
  },

  /** Didascalie obbligatorie per le immagini generate con IA, per ruolo. */
  didascalieIA: {
    hero: 'Immagine di apertura generata con IA.',
    lookbook: 'Immagini IA illustrative dei capi.',
    showroom: 'Interno illustrativo generato con IA.',
    contatti: 'Ricostruzione della facciata con IA.',
  },

  lightbox: {
    etichetta: 'Lookbook ingrandito',
    chiudi: 'Chiudi',
    precedente: 'Precedente',
    successiva: 'Successiva',
    di: 'di',
  },

  footer: {
    showroom: 'Showroom',
    societa: 'Società',
    informazioni: 'Informazioni',
    privacy: 'Privacy',
    cookie: 'Cookie',
    noteLegali: 'Note legali',
    partitaIva: 'P. IVA e C.F.',
    socioUnico: 'Società a socio unico',
    inLiquidazione: 'Società in liquidazione',
    direzione: 'Soggetta a direzione e coordinamento di',
    rea: 'REA',
    registro: 'Registro delle Imprese di',
    numero: 'n.',
    capitale: 'Capitale sociale versato',
    sede: 'Sede legale',
    pec: 'PEC',
  },

  legale: {
    aggiornamento: 'Ultimo aggiornamento',
    torna: 'Torna alla home',
    bozza: 'Bozza da rivedere con JRWM S.r.l.',
  },

  nonTrovata: {
    occhiello: 'Errore 404',
    titolo: { riga: 'Pagina', corsivo: 'non trovata.' },
    testo:
      'L’indirizzo potrebbe essere cambiato con il nuovo sito. Dalla home trovi il lookbook, lo showroom e i contatti.',
    home: 'Torna alla home',
  },

  anteprima: {
    etichetta: 'Anteprima per la revisione',
    breve: 'Immagini generate con IA, dati in attesa di conferma.',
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
