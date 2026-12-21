// Accesso ai dati per i componenti. Gira solo in fase di build (lato server):
// i JSON di dati/ e le approvazioni non finiscono mai negli script del browser.
// I componenti ricevono oggetti già pronti, senza nomi di file scritti a mano.

import path from 'node:path';
import { caricaManifest, selezionaVoci, impronta, leggiWebp } from './media-core.mjs';
import { aColori } from './croma.mjs';
import aziendaJson from '../../dati/azienda.json';
import legaleJson from '../../dati/legale.json';

export const ambiente = __JRWM_AMBIENTE__;
const radice = process.cwd();

// ---------- Azienda ----------

type Valore<T> = T | null;
export interface Azienda {
  brand: string;
  ragioneSociale: string;
  partitaIva: string;
  codiceFiscale: string;
  showroom: {
    via: string;
    cap: string;
    citta: string;
    provincia: string;
    paese: string;
    telefono: string;
    tel: string;
    email: string;
    maps: string;
    indicazioni: string;
    orari: Valore<string[]>;
    modalitaVisita: Valore<string>;
  };
  societa: {
    sedeLegale: Valore<string>;
    registroImpreseUfficio: Valore<string>;
    numeroIscrizione: Valore<string>;
    rea: Valore<string>;
    capitaleVersatoDaBilancio: Valore<string>;
    socioUnico: Valore<boolean>;
    inLiquidazione: Valore<boolean>;
    direzioneCoordinamento: Valore<string | false>;
    pec: Valore<string>;
    contattoPrivacy: Valore<string>;
  };
}

// Le approvazioni restano fuori dall'oggetto esposto ai componenti.
const { approvazioni: _approvazioni, sitoEsistente: _vecchio, ...pubblici } = aziendaJson as Record<string, unknown>;
export const azienda = pubblici as unknown as Azienda;

export const indirizzoBreve = `${azienda.showroom.via} · ${azienda.showroom.cap} ${azienda.showroom.citta} (${azienda.showroom.provincia})`;
/** Indirizzo completo, copiato da “Copia indirizzo”. */
export const indirizzoCompleto = `${azienda.showroom.via}, ${azienda.showroom.cap} ${azienda.showroom.citta} (${azienda.showroom.provincia})`;
export const mailto = `mailto:${azienda.showroom.email}`;

export const legale = legaleJson;

// ---------- Immagini ----------

export type Sezione = 'hero' | 'lookbook' | 'showroom' | 'contatti';
export interface Immagine {
  id: string;
  sezione: Sezione;
  titolo: string;
  /** Testo mostrato solo nell'ingrandimento del lookbook. */
  descrizione: string | null;
  alt: string;
  src: string;
  srcset: string;
  larghezza: number;
  altezza: number;
  posizioneDesktop: string;
  posizioneMobile: string;
  ia: boolean;
  /** Foto autentica approvata: nell'ingrandimento si può vedere a colori. */
  colore: boolean;
}

interface VoceManifest {
  id: string;
  section: string;
  order: number;
  title: string;
  description?: string | null;
  alt: string;
  src: string;
  small: string | null;
  width: number;
  height: number;
  position: { desktop: string; mobile: string };
  origin: 'ai' | 'foto';
  preview: boolean;
  approvedForLive: boolean | null;
}

function url(rel: string) {
  // ?v= cambia quando cambia il file: niente immagini vecchie in cache dopo una sostituzione.
  return `/${rel}?v=${impronta(path.resolve(radice, rel))}`;
}

function preparaImmagine(v: VoceManifest, conColori: Set<string>): Immagine {
  const grande = url(v.src);
  let srcset = `${grande} ${v.width}w`;
  if (v.small) {
    const info = leggiWebp(path.resolve(radice, v.small));
    if (info) srcset = `${url(v.small)} ${info.width}w, ${srcset}`;
  }
  return {
    id: v.id,
    sezione: v.section as Sezione,
    titolo: v.title,
    descrizione: v.description ?? null,
    alt: v.alt,
    src: grande,
    srcset,
    larghezza: v.width,
    altezza: v.height,
    posizioneDesktop: v.position.desktop,
    posizioneMobile: v.position.mobile,
    ia: v.origin === 'ai',
    // «Vedi a colori» solo per foto autentiche, approvate e con un originale davvero a colori.
    colore: conColori.has(v.id),
  };
}

const voci = caricaManifest(radice, ambiente.manifest) as VoceManifest[];
const scelte = selezionaVoci(voci, ambiente.selezioneImmagini) as VoceManifest[];
const conColori = new Set(
  (
    await Promise.all(
      scelte
        .filter((v) => v.origin === 'foto' && v.approvedForLive === true)
        .map(async (v) => ((await aColori(path.resolve(radice, v.src))) ? v.id : null)),
    )
  ).filter((id): id is string => id !== null),
);
const selezionate: Immagine[] = scelte.map((v) => preparaImmagine(v, conColori));

export const immagini = {
  copertina: selezionate.find((i) => i.sezione === 'hero') ?? null,
  lookbook: selezionate.filter((i) => i.sezione === 'lookbook'),
  showroom: selezionate.find((i) => i.sezione === 'showroom') ?? null,
  facciata: selezionate.find((i) => i.sezione === 'contatti') ?? null,
};

/** Immagine per Open Graph: solo in rilascio e solo foto autentiche approvate. */
export const immagineSocial =
  ambiente.modalita === 'rilascio'
    ? ([immagini.copertina, ...immagini.lookbook].find((i) => i && !i.ia) ?? null)
    : null;

// ---------- Navigazione ----------

export const sezioniPresenti = {
  lookbook: immagini.lookbook.length > 0,
  showroom: true,
  contatti: true,
};

/** Numeri delle sezioni (01, 02, 03): si adattano se il lookbook manca. */
export const numeriSezioni = (() => {
  const ordine = (['lookbook', 'showroom', 'contatti'] as const).filter((k) => sezioniPresenti[k]);
  return Object.fromEntries(ordine.map((k, i) => [k, String(i + 1).padStart(2, '0')])) as Record<'lookbook' | 'showroom' | 'contatti', string>;
})();

// ---------- Utilità ----------

export function dataEstesa(iso: string) {
  return new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Rome' }).format(
    new Date(`${iso}T12:00:00Z`),
  );
}

export function numero(n: number) {
  return String(n).padStart(2, '0');
}
