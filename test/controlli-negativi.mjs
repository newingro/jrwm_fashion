#!/usr/bin/env node
// I controlli devono fallire quando devono: questa prova sporca di proposito
// una copia della build e verifica che il controllo dell'output se ne accorga,
// poi verifica che la build di rilascio resti bloccata finché mancano conferme.
// Non tocca dist/ né i dati reali.
//
// Uso: npm run build && npm run test:negativi

import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { eseguiBuild, registro, verifica } from './lib/server.mjs';

const RIS = 'test-risultati/negativi';
rmSync(RIS, { recursive: true, force: true });
mkdirSync(RIS, { recursive: true });
const r = registro('Controlli negativi');

function controlla(cartella, modalita = 'anteprima') {
  const p = spawnSync(process.execPath, ['scripts/verifica-output.mjs', cartella, '--modalita', modalita], { encoding: 'utf8' });
  return { codice: p.status, testo: p.stdout + p.stderr };
}

r.sezione('Controllo dell’output su copie sporcate');
await r.prova('la build pulita passa', async () => {
  const { codice, testo } = controlla('dist');
  verifica(codice === 0, testo);
});

const sporcature = [
  ['vecchio indirizzo', (d) => ins(d, 'index.html', '<p>Via Barcellona 5</p>'), /vecchio indirizzo/],
  ['vecchio telefono', (d) => ins(d, 'index.html', '<a href="tel:0574752025">0574 752025</a>'), /vecchio numero|telefonico inatteso/],
  ['riferimento MetaCraft', (d) => ins(d, 'privacy/index.html', '<p>Realizzato da MetaCraft</p>'), /MetaCraft/],
  ['cifre commerciali', (d) => ins(d, 'index.html', '<p>590 € una tantum, 49 € al mese</p>'), /commerciali/],
  ['mappa incorporata', (d) => ins(d, 'index.html', '<iframe src="https://www.google.com/maps/embed?pb=x"></iframe>'), /incorporamenti|esterno/],
  ['WhatsApp', (d) => ins(d, 'index.html', '<a href="https://wa.me/39000">WhatsApp</a>'), /WhatsApp/],
  ['secondo H1', (d) => ins(d, 'cookie/index.html', '<h1>Altro titolo</h1>'), /h1/],
  ['noindex rimosso', (d) => sost(d, 'note-legali/index.html', '<meta name="robots" content="noindex, nofollow">', ''), /noindex/],
  ['archiviazione nel browser', (d) => ins(d, 'index.html', '<script>localStorage.setItem("x","1")</script>'), /archiviazione/],
  ['segnaposto', (d) => ins(d, 'index.html', '<p>Orari: DA SCRIVERE</p>'), /segnaposto/],
  ['dati interni di approvazione', (d) => ins(d, 'index.html', '<script>var a={"approvedForLive":false}</script>'), /approvazione/],
  ['file di dati pubblicato', (d) => cpSync('dati/media.json', `${d}/dati/media.json`), /File vietato/],
  ['originale pubblicato', (d) => writeFileSync(`${d}/media/originale.jpg`, 'x'), /File vietato/],
  ['foto non ammessa', (d) => cpSync('media/tessuti.webp', `${d}/media/tessuti.webp`), /non ammessa/],
  ['link interno rotto', (d) => ins(d, 'index.html', '<a href="/pagina-inesistente/">x</a>'), /inesistent|rott|non trovat/i],
  ['font remoto', (d) => ins(d, 'index.html', '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=X">'), /font remoti|esterno/],
  ['colore fuori palette nel CSS', (d) => css(d, '.x{color:#531827}'), /fuori palette/],
  ['grigio non previsto in rgb()', (d) => css(d, '.x{border-color:rgb(120 120 120)}'), /fuori palette/],
  ['trasparenza decorativa', (d) => css(d, '.x{background:rgba(0,0,0,.4)}'), /trasparenza/],
  ['sfumatura', (d) => css(d, '.x{background:linear-gradient(#fff,#000)}'), /sfumatura/],
  ['ombra', (d) => css(d, '.x{box-shadow:0 2px 4px #000}'), /ombra/],
  ['angolo arrotondato', (d) => css(d, '.x{border-radius:8px}'), /arrotondato/],
  ['filtro seppia', (d) => css(d, '.x{filter:sepia(1)}'), /filtro/],
  ['stile in linea colorato', (d) => ins(d, 'index.html', '<p style="color:#c0392b">x</p>'), /fuori palette/],
  ['theme-color colorato', (d) => sost(d, 'index.html', '<meta name="theme-color" content="#ffffff">', '<meta name="theme-color" content="#fbf8f3">'), /theme-color/],
];

function css(d, regola) {
  const nome = readdirSync(`${d}/_astro`).find((n) => n.endsWith('.css'));
  const f = `${d}/_astro/${nome}`;
  writeFileSync(f, readFileSync(f, 'utf8') + regola);
}

function ins(d, file, html) {
  const f = `${d}/${file}`;
  writeFileSync(f, readFileSync(f, 'utf8').replace('</main>', `${html}</main>`));
}
function sost(d, file, da, a) {
  const f = `${d}/${file}`;
  const t = readFileSync(f, 'utf8');
  if (!t.includes(da)) throw new Error(`testo da sostituire assente in ${file}`);
  writeFileSync(f, t.replace(da, a));
}

for (const [nome, sporca, atteso] of sporcature) {
  await r.prova(`rilevato: ${nome}`, async () => {
    const d = `${RIS}/copia`;
    rmSync(d, { recursive: true, force: true });
    cpSync('dist', d, { recursive: true });
    mkdirSync(`${d}/dati`, { recursive: true });
    sporca(d);
    const { codice, testo } = controlla(d);
    verifica(codice !== 0, 'il controllo è passato lo stesso');
    const riga = testo.split('\n').find((l) => atteso.test(l));
    verifica(riga, `messaggio atteso assente:\n${testo}`);
    return riga.trim().replace(/^✗\s*/, '').slice(0, 110);
  });
}
rmSync(`${RIS}/copia`, { recursive: true, force: true });

r.sezione('Rilascio bloccato finché mancano le conferme');
await r.prova('npm run verifica:rilascio esce con errore e spiega cosa manca', async () => {
  const p = spawnSync(process.execPath, ['scripts/verifica-rilascio.mjs'], { encoding: 'utf8', env: { ...process.env, JRWM_SITO: 'https://www.esempio.it' } });
  verifica(p.status === 1, `codice ${p.status}`);
  const bloccanti = (p.stdout.match(/^\s*✗/gm) || []).length;
  verifica(/approv/i.test(p.stdout) && bloccanti > 0, p.stdout.slice(0, 500));
  return `${bloccanti} punti bloccanti elencati`;
});
await r.prova('la build in modalità rilascio si ferma prima di scrivere', async () => {
  let log = '';
  try {
    await eseguiBuild({ JRWM_MODALITA: 'rilascio', JRWM_SITO: 'https://www.esempio.it', JRWM_OUTDIR: `${RIS}/dist-rilascio` });
  } catch (e) {
    log = e.log || e.message;
  }
  verifica(log && /rilascio/i.test(log), 'la build di rilascio non si è fermata');
  verifica(!existsSync(`${RIS}/dist-rilascio/index.html`), 'output di rilascio scritto comunque');
});
await r.prova('la modalità rilascio senza dominio canonico è rifiutata', async () => {
  const p = spawnSync(process.execPath, ['scripts/verifica-rilascio.mjs'], { encoding: 'utf8', env: { ...process.env, JRWM_SITO: '' } });
  verifica(p.status === 1 && /JRWM_SITO/.test(p.stdout + p.stderr), (p.stdout + p.stderr).slice(0, 400));
});

const { ko } = r.fine();
process.exit(ko.length ? 1 : 0);
