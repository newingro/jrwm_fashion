// UNICO PUNTO DI SOSTITUZIONE DEL MARCHIO.
// I loghi attuali sono bozze ricavate dall'insegna. Quando arriva il marchio
// ufficiale: copia i file in brand/, cambia i tre import qui sotto e aggiorna
// le proporzioni. Il resto del sito (intestazione, footer, favicon) si adegua.
import logoScuro from '../../brand/jrwm-bozza-nero.svg?url';
import logoChiaro from '../../brand/jrwm-bozza-bianco.svg?url';
import favicon from '../../brand/favicon.svg?url';

export const marchio = {
  nome: 'JRWM Fashion',
  /** Logo per fondi chiari (intestazione). */
  logoScuro,
  /** Logo per fondi scuri (footer vino). */
  logoChiaro,
  favicon,
  faviconTipo: 'image/svg+xml',
  /** Larghezza e altezza del viewBox: servono per riservare lo spazio ed evitare spostamenti. */
  larghezza: 287.45,
  altezza: 109.51,
};
