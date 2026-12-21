// UNICO PUNTO DI SOSTITUZIONE DEL MARCHIO.
// I loghi attuali sono ricostruzioni provvisorie dall'insegna (lettere nere JRWM
// e firma “fashion”). Quando arriva il marchio ufficiale: copia i file in brand/,
// cambia i tre import qui sotto e aggiorna le proporzioni. Intestazione, footer,
// pagine legali e favicon si adeguano da soli.
import logoScuro from '../../brand/jrwm-bozza-nero.svg?url';
import logoChiaro from '../../brand/jrwm-bozza-bianco.svg?url';
import favicon from '../../brand/favicon.svg?url';

export const marchio = {
  nome: 'JRWM Fashion',
  /** Logo nero per i fondi bianchi (intestazione, footer). */
  logoScuro,
  /** Logo bianco per i fondi neri, se servisse. */
  logoChiaro,
  favicon,
  faviconTipo: 'image/svg+xml',
  /** Larghezza e altezza del viewBox: servono per riservare lo spazio ed evitare spostamenti. */
  larghezza: 287.45,
  altezza: 109.51,
};
