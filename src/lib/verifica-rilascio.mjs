// Controllo di pre-pubblicazione. Non modifica nulla: legge i dati e
// restituisce l'elenco dettagliato di ciò che manca per andare online.
// Le approvazioni si cambiano solo con un riscontro scritto di JRWM.

import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import {
  caricaManifest,
  validaStruttura,
  validaFile,
  ordina,
  ammessaInRilascio,
  SEZIONI_SEDE,
} from './media-core.mjs';

const leggiJson = (radice, rel) => JSON.parse(readFileSync(path.resolve(radice, rel), 'utf8'));

const APPROVAZIONI = {
  recapiti: 'indirizzo, telefono ed email da pubblicare',
  datiSocietari: 'dati societari da visura aggiornata',
  logo: 'marchio ufficiale al posto della bozza',
  testiLegali: 'testi di privacy, cookie e note legali',
  verificaHosting: 'verifica di rete, cookie e intestazioni sull’hosting definitivo',
  media: 'selezione complessiva delle immagini',
};

const SOCIETA = {
  sedeLegale: ['Sede legale', 'Indirizzo della sede legale da visura (non dedurlo dallo showroom).'],
  registroImpreseUfficio: ['Ufficio del Registro delle Imprese', 'Ufficio presso cui la società è iscritta (art. 2250 c.c.).'],
  numeroIscrizione: ['Numero di iscrizione al Registro delle Imprese', 'Di norma coincide con il codice fiscale: confermarlo da visura.'],
  rea: ['Numero REA', 'Campo distinto da verificare in visura.'],
  capitaleVersatoDaBilancio: ['Capitale sociale effettivamente versato', 'Importo risultante dall’ultimo bilancio approvato (art. 2250 c.c.).'],
  socioUnico: ['Socio unico', 'true se la società ha un unico socio, false in caso contrario.'],
  inLiquidazione: ['Stato di liquidazione', 'true se in liquidazione, false in caso contrario.'],
  direzioneCoordinamento: ['Direzione e coordinamento', 'Nome della società controllante se applicabile, altrimenti false.'],
  pec: ['PEC', 'Indirizzo PEC da visura, campo distinto da verificare.'],
  contattoPrivacy: ['Contatto per la privacy', 'Email o recapito a cui inviare le richieste sui dati personali (può coincidere con info@).'],
};

const LEGALE = [
  ['privacy.dpo', 'Responsabile della protezione dei dati (DPO)', 'false se non nominato, altrimenti { "nome": …, "email": … }.'],
  ['privacy.hosting.fornitore', 'Fornitore di hosting e CDN', 'Nome e sede del fornitore che ospiterà il sito.'],
  ['privacy.hosting.ubicazioneDati', 'Ubicazione dei server', 'Paese o area (es. Unione europea) in cui sono trattati log e dati.'],
  ['privacy.hosting.datiNeiLog', 'Dati registrati nei log', 'Campi effettivamente registrati dall’hosting (IP, data, pagina, user agent…).'],
  ['privacy.hosting.conservazioneLog', 'Conservazione dei log', 'Durata o criterio indicati dal fornitore.'],
  ['privacy.posta.fornitore', 'Fornitore della posta', 'Servizio che gestisce la casella info@jrwmfashion.com.'],
  ['privacy.posta.conservazioneRichieste', 'Conservazione delle richieste', 'Per quanto JRWM conserva email e note delle telefonate.'],
  ['privacy.altriDestinatari', 'Altri destinatari', 'false se nessuno, altrimenti elenco (consulenti, gestionali…).'],
  ['privacy.trasferimentiExtraSEE', 'Trasferimenti fuori dallo SEE', 'false se nessuno, altrimenti paesi e garanzie adottate.'],
  ['privacy.decisioniAutomatizzate', 'Decisioni automatizzate', 'false se non previste, altrimenti descrizione.'],
  ['cookie.verificaAmbienteFinale', 'Verifica cookie sull’ambiente finale', 'Data ed esito di npm run verifica:ambiente sull’URL definitivo.'],
  ['cookie.strumentiHosting', 'Cookie impostati da hosting/CDN', '[] se nessuno, altrimenti { nome, finalita, durata, fornitore } per ciascuno.'],
  ['noteLegali.titolaritaContenuti', 'Titolarità dei contenuti', 'Chi detiene i diritti su testi, marchio e fotografie pubblicate.'],
];

const MIGRAZIONE = {
  dominioCanonico: 'Dominio definitivo approvato (con o senza www) da usare per canonici e sitemap.',
  versioneInglese: 'Decisione approvata su /en/: aggiornarla con i nuovi recapiti o concordare la destinazione equivalente.',
  redirectVecchieRotte: 'Elenco delle vecchie rotte e dei soli redirect corrispondenti approvati.',
  backupSitoAttuale: 'Backup ripristinabile del sito attuale eseguito prima del passaggio.',
  verificaIndicazioniTelefono: 'Prova del link indicazioni da iPhone, Android e computer: destinazione JRWM, civico 140/17.',
};

function valore(obj, chiave) {
  return chiave.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);
}

export function verificaRilascio({ radice = process.cwd(), ambiente }) {
  const bloccanti = [];
  const avvisi = [];
  const manuali = [];
  const ok = [];
  const blocca = (area, testo, azione) => bloccanti.push({ area, testo, azione });
  const avvisa = (area, testo, azione) => avvisi.push({ area, testo, azione });

  let azienda;
  let legale;
  let migrazione;
  try {
    azienda = leggiJson(radice, 'dati/azienda.json');
    legale = leggiJson(radice, 'dati/legale.json');
    migrazione = leggiJson(radice, 'dati/migrazione.json');
  } catch (e) {
    blocca('Dati', `Impossibile leggere i file in dati/: ${e.message}`);
    return { bloccanti, avvisi, manuali, ok };
  }

  // Ambiente
  if (!ambiente.sito) {
    blocca('Ambiente', 'Dominio definitivo non impostato (JRWM_SITO).', 'Imposta JRWM_SITO=https://… con il dominio approvato prima di npm run build:rilascio.');
  } else ok.push(`Dominio canonico: ${ambiente.sito}`);

  // Approvazioni
  const appr = azienda.approvazioni || {};
  for (const [k, descr] of Object.entries(APPROVAZIONI)) {
    if (appr[k] === true) ok.push(`Approvato: ${descr}`);
    else blocca('Approvazioni', `${k}: ${appr[k] === false ? 'non ancora approvato' : 'valore assente'} (${descr}).`, 'Serve un riscontro scritto di JRWM prima di impostarlo a true.');
  }

  // Recapiti
  const s = azienda.showroom || {};
  for (const k of ['via', 'cap', 'citta', 'provincia', 'telefono', 'tel', 'email', 'maps', 'indicazioni']) {
    if (!s[k]) blocca('Recapiti', `showroom.${k} mancante.`);
  }
  if (s.tel && s.telefono) {
    const cifre = s.telefono.replace(/\D/g, '');
    if (s.tel !== `tel:+39${cifre}`) blocca('Recapiti', `Il link telefonico ${s.tel} non corrisponde al numero ${s.telefono}.`, 'Il link deve essere tel:+39 seguito dal numero completo di prefisso con lo zero.');
  }
  if (s.indicazioni && !/^https:\/\/www\.google\.com\/maps\/dir\/\?api=1&destination=/.test(s.indicazioni)) {
    blocca('Recapiti', 'showroom.indicazioni non è un URL di indicazioni Google Maps (maps/dir/?api=1&destination=…).');
  }
  if (s.indicazioni && !/140%2F17|140\/17/.test(s.indicazioni)) blocca('Recapiti', 'Il link indicazioni non contiene il civico 140/17.');
  if (s.orari === null) avvisa('Recapiti', 'Orari non forniti: il sito mostra “Per gli orari di oggi, chiamaci prima di partire.”', 'Se JRWM fornisce gli orari, inseriscili in showroom.orari come elenco di righe.');
  if (s.modalitaVisita === null) avvisa('Recapiti', 'Modalità di visita non confermata: il sito non indica appuntamenti o requisiti di accesso.');
  const testoDati = JSON.stringify(azienda);
  if (/barcellona/i.test(testoDati) || /752025/.test(testoDati)) blocca('Recapiti', 'Nei dati compaiono il vecchio indirizzo o il vecchio numero.');

  // Dati societari (art. 2250 c.c., art. 35 DPR 633/1972)
  const soc = azienda.societa || {};
  if (!azienda.partitaIva) blocca('Dati societari', 'Partita IVA mancante (art. 35 DPR 633/1972).');
  for (const [k, [nome, aiuto]] of Object.entries(SOCIETA)) {
    if (soc[k] === null || soc[k] === undefined || soc[k] === '') blocca('Dati societari', `${nome}: da fornire.`, aiuto);
  }

  // Scheda privacy, cookie, note legali
  for (const [k, nome, aiuto] of LEGALE) {
    const v = valore(legale, k);
    if (v === null || v === undefined || v === '') blocca('Testi legali', `${nome}: da completare con il titolare.`, aiuto);
  }
  if (legale.privacy?.basiGiuridiche?.stato !== 'confermata') {
    blocca('Testi legali', 'Basi giuridiche presenti come proposta, non ancora confermate.', 'Il titolare o il suo consulente confermano o correggono i testi in dati/legale.json e impostano stato: "confermata".');
  }
  for (const [pagina, data] of Object.entries(legale.aggiornamento || {})) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(data)) || Number.isNaN(Date.parse(data))) blocca('Testi legali', `Data di aggiornamento di ${pagina} non valida.`);
    else if (Date.parse(data) > Date.now()) blocca('Testi legali', `Data di aggiornamento di ${pagina} nel futuro.`);
  }

  // Marchio
  const marchioTs = path.resolve(radice, 'src/config/marchio.ts');
  if (existsSync(marchioTs) && /bozza/.test(readFileSync(marchioTs, 'utf8'))) {
    blocca('Marchio', 'Il sito usa ancora i loghi provvisori (jrwm-bozza-*.svg).', 'Copia il marchio ufficiale in brand/ e aggiorna gli import in src/config/marchio.ts.');
  }

  // Foto
  let voci = [];
  try {
    voci = caricaManifest(radice, ambiente.manifest);
  } catch (e) {
    blocca('Foto', e.message);
  }
  const str = validaStruttura(voci);
  for (const e of str.errori) blocca('Foto', e);
  if (!str.errori.length) {
    const fil = validaFile(voci, radice);
    for (const e of fil.errori) blocca('Foto', e);
    for (const a of [...str.avvisi, ...fil.avvisi]) avvisa('Foto', a);
  }
  if (!str.errori.length) {
    const online = ordina(voci).filter(ammessaInRilascio);
    for (const v of ordina(voci)) {
      if (v.section === 'riserva') continue;
      if (ammessaInRilascio(v)) {
        ok.push(`Foto online: ${v.id} (${v.section}${v.origin === 'ai' ? ', con dicitura IA' : ''})`);
        continue;
      }
      if (SEZIONI_SEDE.includes(v.section) && v.origin !== 'foto') {
        if (v.approvedForLive === true) {
          blocca('Foto', `${v.id}: scena della sede generata con IA segnata come approvata.`, 'Le scene di sede online devono essere foto autentiche autorizzate: sostituisci il file e imposta origin "foto", oppure rimuovi la voce.');
        } else {
          avvisa('Foto', `${v.id} (${v.section}): immagine IA della sede, esclusa dal rilascio. La sezione verrà mostrata senza foto.`, 'Per mostrarla serve una foto autentica autorizzata (vedi AGGIORNA_FOTO.md).');
        }
        continue;
      }
      const motivo = v.approvedForLive === false ? 'non approvata per la pubblicazione' : 'in attesa di valutazione';
      avvisa('Foto', `${v.id} (${v.section}): ${motivo}, esclusa dall’output pubblico.`);
    }
    const hero = online.filter((v) => v.section === 'hero');
    const look = online.filter((v) => v.section === 'lookbook');
    if (!hero.length) blocca('Foto', 'Nessuna copertina approvata per l’apertura.', 'Serve uno scatto autorizzato in formato quadrato, con viso, mano e risvolto leggibili a 390 e a 1440 px (o un’immagine IA autorizzata come ispirazione, che resterà etichettata). Senza copertina l’apertura esce solo testo.');
    if (!look.length) blocca('Foto', 'Nessuno scatto approvato per il lookbook.', 'Servono capi reali in verticale 4:5 (la griglia accetta qualsiasi numero), oppure immagini IA autorizzate come ispirazione. Senza foto approvate la sezione e la sua voce di menu vengono omesse.');
    else if (look.length < 3) avvisa('Foto', `Solo ${look.length} scatti approvati per il lookbook (consigliati almeno 3).`);
    if (online.some((v) => v.origin === 'ai')) {
      manuali.push('Le immagini IA approvate restano etichettate come illustrative: conferma scritta di JRWM che sono autorizzate come ispirazione e non rappresentano prodotti.');
    }
  }

  // Migrazione
  for (const [k, descr] of Object.entries(MIGRAZIONE)) {
    if (migrazione[k] === null || migrazione[k] === undefined || migrazione[k] === '') blocca('Migrazione', `${k}: ${descr}`);
    else ok.push(`Migrazione, ${k}: ${migrazione[k]}`);
  }

  manuali.push(
    'Eseguire npm run verifica:ambiente -- <URL di prova sull’hosting definitivo> e riportare l’esito in dati/legale.json (cookie.verificaAmbienteFinale).',
    'Controllare che dominio, record DNS e caselle email restino invariati durante il passaggio.',
    'Ricontrollare i testi legali con i riferimenti: Reg. UE 2016/679 artt. 12–13; Garante, FAQ cookie e linee guida del 10 giugno 2021; art. 2250 c.c.; art. 35 DPR 633/1972.',
    'Far approvare la composizione definitiva anche su smartphone, verificando il volto e il testo su ogni nuova copertina.',
  );

  return { bloccanti, avvisi, manuali, ok };
}

export function rapportoMarkdown(esito, { titolo = 'Conferme necessarie per il rilascio', data = new Date() } = {}) {
  const righe = [`# ${titolo}`, '', `Documento interno, non pubblicato. Generato il ${data.toISOString().slice(0, 10)} con \`npm run conferme\`.`, ''];
  const perArea = (lista) => {
    const gruppi = new Map();
    for (const x of lista) {
      if (!gruppi.has(x.area)) gruppi.set(x.area, []);
      gruppi.get(x.area).push(x);
    }
    return gruppi;
  };
  righe.push(`## Bloccanti (${esito.bloccanti.length})`, '');
  if (!esito.bloccanti.length) righe.push('Nessuno.', '');
  for (const [area, lista] of perArea(esito.bloccanti)) {
    righe.push(`### ${area}`, '');
    for (const x of lista) righe.push(`- [ ] ${x.testo}${x.azione ? `  \n  ${x.azione}` : ''}`);
    righe.push('');
  }
  righe.push(`## Da valutare (${esito.avvisi.length})`, '');
  for (const x of esito.avvisi) righe.push(`- ${x.area}: ${x.testo}${x.azione ? ` ${x.azione}` : ''}`);
  righe.push('', '## Controlli manuali', '');
  for (const m of esito.manuali) righe.push(`- [ ] ${m}`);
  righe.push('', `## Già a posto (${esito.ok.length})`, '');
  for (const o of esito.ok) righe.push(`- ${o}`);
  righe.push('');
  return righe.join('\n');
}
