/// <reference types="astro/client" />

declare const __JRWM_AMBIENTE__: {
  modalita: 'anteprima' | 'simulazione' | 'rilascio';
  sito: string | null;
  manifest: string;
  selezioneImmagini: 'anteprima' | 'approvate';
  indicizzabile: boolean;
  noteRevisione: boolean;
};
