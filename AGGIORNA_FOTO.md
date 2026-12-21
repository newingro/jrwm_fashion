# Aggiornare le foto del sito

Guida per chi mantiene il sito. Le foto si cambiano dai file: nessun pannello,
nessun caricamento online. Tutte passano da un solo elenco, `dati/media.json`
(il «manifest»). I componenti non contengono nomi di file: copertina, lookbook,
showroom e facciata leggono solo il manifest.

## In breve

1. Converti l’originale con `npm run foto:converti` (crea i WebP in `media/`).
2. Aggiungi o modifica la voce in `dati/media.json`.
3. Controlla con `npm run verifica:media`.
4. Ricostruisci con `npm run build:demo` e guarda il risultato con `npm run anteprima`.
5. Se hai cambiato il numero di foto del lookbook, esegui anche `npm run test:layout`.

Gli originali (JPEG, PNG, HEIC, file da fotocamera) **non** vanno in `media/` e
non vanno mai pubblicati. Tienili fuori dal progetto oppure nella cartella
`originali/`, che git ignora e il sito non pubblica.

## Bianco e nero

Il sito mostra **tutte** le foto in bianco e nero: ogni immagine ha la classe
`jrwm-photo`, che applica il filtro anche al passaggio del mouse. Non serve
preparare file in bianco e nero: si convertono le foto così come sono.

Nell’ingrandimento del lookbook compare «Vedi a colori» / «Torna al bianco e
nero» solo se tutte e tre queste condizioni sono vere:

- la foto è uno scatto reale di un capo (`"origin": "foto"`);
- JRWM l’ha approvata per iscritto (`"approvedForLive": true`);
- l’originale è davvero a colori. La build lo misura da sola: su uno scatto già
  monocromatico il pulsante non compare, e il sito non colora mai una foto.

Sulle immagini generate con IA il pulsante non compare mai.
`npm run verifica:media` mostra nella colonna `originale` se ogni file è a colori
(`colori`) o monocromatico (`b/n`).

## La voce del manifest

```json
{
  "id": "cappotto",
  "section": "lookbook",
  "order": 50,
  "title": "La linea",
  "alt": "Cappotto lungo con cintura, indossato su una maglia chiara.",
  "description": "Guarda come cade il cappotto quando è chiuso dalla cintura.",
  "src": "media/cappotto.webp",
  "small": "media/cappotto-720.webp",
  "width": 1122,
  "height": 1402,
  "position": { "desktop": "50% 50%", "mobile": "50% 30%" },
  "origin": "foto",
  "preview": true,
  "approvedForLive": null
}
```

| Campo | Significato |
| --- | --- |
| `id` | Nome unico, solo minuscole, numeri e trattini. |
| `section` | `hero` (copertina), `lookbook`, `showroom`, `contatti` (facciata) oppure `riserva` (tenuta da parte, mai pubblicata). |
| `order` | Ordine crescente. Nel lookbook decide la sequenza delle foto e del visore. |
| `title` | Nome del dettaglio, sotto la foto e nel visore (per esempio «Il taglio», «La trama», «Il movimento»). |
| `alt` | Descrizione per chi non vede l’immagine: una frase concreta, senza «foto di…». |
| `description` | Solo lookbook: il testo dell’ingrandimento, una frase su cosa osservare. Senza JavaScript compare sotto la foto. |
| `src`, `small` | File grande e variante da 720 px (oppure `null` se l’originale era già stretto). |
| `width`, `height` | Dimensioni reali del file grande: le stampa lo script di conversione. |
| `position` | Inquadratura quando la foto è rifilata (`"50% 50%"` = centro; `"50% 20%"` = più in alto; `"70% 50%"` = più a destra). |
| `origin` | `foto` per scatti reali, `ai` per immagini generate. Le immagini `ai` hanno sempre la didascalia di avviso in demo e non entrano mai nei metadati social. |
| `preview` | `true` se compare nella demo di revisione. |
| `approvedForLive` | `true` solo dopo l’approvazione scritta di JRWM; `false` se rifiutata; `null` se non ancora valutata. Solo `true` entra nel sito pubblico. |

Le approvazioni si cambiano **solo** con un riscontro scritto di JRWM, mai per far
passare un controllo.

Nel sito pubblico (rilascio) la copertina e il lookbook mostrano solo voci con
`approvedForLive: true`. Showroom e facciata accettano solo foto autentiche
(`origin: "foto"`): finché manca una foto reale approvata, la sezione resta in
versione solo testo, senza spazi vuoti. Se nel lookbook non c’è nessuna foto
approvata, la sezione e la sua voce di menu spariscono e le sezioni successive si
rinumerano (01 Showroom, 02 Dove siamo). Si vede in anticipo con
`npm run build:simulazione`.

## Convertire una foto in WebP

```bash
npm run foto:converti -- ../originali/cappotto.jpg cappotto --sezione lookbook --titolo "La linea" --alt "Cappotto lungo con cintura, indossato su una maglia chiara." --descrizione "Guarda come cade il cappotto quando è chiuso dalla cintura."
```

Lo script:

- ruota l’immagine secondo l’orientamento della fotocamera;
- elimina **tutti** i metadati (EXIF, coordinate GPS, modello della fotocamera, XMP);
- riduce solo se serve (1200 px di larghezza per lookbook, 1920 per le altre sezioni), mai ingrandisce;
- crea la variante da 720 px solo se l’originale è più largo;
- controlla che nel file finale non siano rimasti metadati;
- stampa la voce da incollare nel manifest, con `approvedForLive: null`.

Opzioni: `--larghezza 1600` per cambiare il limite, `--qualita 80` (predefinita 82),
`--origine ai` per immagini generate. Rilanciare lo stesso comando sullo stesso
originale dà lo stesso risultato. Se mancano titolo, alt o descrizione, la voce
stampata contiene «DA SCRIVERE» e il controllo la rifiuta finché non li scrivi.

Proporzioni: lookbook verticale 4:5 (per esempio 1122×1402); copertina quadrata
(per esempio 1254×1254); showroom e facciata orizzontali 3:2 (per esempio
1536×1024). Proporzioni diverse vengono rifilate: regola `position` per non
tagliare testa, mani o piedi.

## Esempi

### Aggiungere un quarto look

Con la foto di riserva già presente (`tessuti`): in `dati/media.json` cambia
`"section": "riserva"` in `"section": "lookbook"`, dai un `order` dopo l’abito
(per esempio `45`) e scrivi `title` e `description`. Con una foto nuova:
convertila, incolla la voce stampata e imposta `order`, `title`, `alt` e
`description`.

L’introduzione si adatta da sola: con tre foto dice «Tre dettagli da osservare…»,
con un altro numero «I dettagli da osservare…». La griglia accetta qualsiasi
numero di foto senza celle vuote. Su desktop va a righe da tre; se ne avanzano due,
occupano metà riga ciascuna. Se ne avanza una sola, ha la stessa misura delle altre,
con titolo e descrizione accanto. Su telefono la prima foto è grande e le altre
vanno a coppie; un’eventuale ultima spaiata torna grande. La prova automatica
(`npm run test:layout`) verifica 1, 2, 4 e 7 foto.

### Sostituire la copertina

1. Converti la nuova foto con un id nuovo, per esempio `copertina-2027`, e `--sezione hero`.
2. Nella voce con `"section": "hero"` aggiorna `src`, `small`, `width`, `height`, `alt` e `origin`
   con i valori stampati (oppure aggiungi la nuova voce e sposta la vecchia in `riserva`).
3. Regola `position`. Su desktop la foto sta a destra del testo, che non le va mai sopra.
   Su telefono la foto sta sopra il testo, alta circa 304 px a 390×844. Controlla che
   viso, mano e risvolto restino interi a 390 e a 1440 px.
4. Ricostruisci e guarda il risultato. La prova automatica del ritaglio (`npm test`)
   conosce solo la copertina attuale: con una copertina nuova va fatta a occhio, e
   la composizione definitiva va approvata anche su smartphone.

Se sostituisci un file tenendo lo stesso nome, il sito aggiunge comunque un codice
diverso all’indirizzo dell’immagine (`?v=…`), quindi i browser non mostrano la
versione vecchia.

### Sostituire showroom o facciata con foto reali

Le scene attuali sono immagini generate per la demo: online non vanno. Converti lo
scatto reale (`--sezione showroom` oppure `--sezione contatti`), aggiorna la voce
con `"origin": "foto"` e, dopo l’approvazione scritta, `"approvedForLive": true`.
Senza foto reale approvata la sezione esce in versione solo testo.

### Cambiare l’ordine

Modifica i numeri `order`: la sequenza nella griglia e nel visore si aggiorna da sola.

### Togliere una foto

Sposta la voce in `"section": "riserva"`: resta nel progetto ma non viene
pubblicata. Per eliminarla davvero, cancella la voce e i due file in `media/`
(se un file resta senza voce, `npm run verifica:media` lo segnala).

### Ripristinare una foto

Se era in riserva, rimetti la sezione di prima. Se era stata cancellata,
recuperala dalla cronologia di git, per esempio:

```bash
git log --oneline -- media/cappotto.webp
```

```bash
git checkout <codice-commit> -- media/cappotto.webp media/cappotto-720.webp
```

e poi reinserisci la voce nel manifest.

## Controlli

`npm run verifica:media` ferma il lavoro (e anche la build) in caso di:

- `id` doppi, sezione o origine sconosciute, `order` non numerico;
- file mancanti, dimensioni nel manifest diverse da quelle reali;
- variante piccola più larga di 720 px, ingrandita o con proporzioni diverse;
- metadati rimasti nel file (EXIF, GPS, XMP);
- `alt` assente o troppo breve, `description` vuota, titoli, alt o descrizioni lasciati «DA SCRIVERE»;
- valori di approvazione diversi da `true`, `false`, `null`;
- file non WebP (originali) dentro `media/`.

Segnala come avviso: file in `media/` non collegati al manifest, foto del lookbook
senza `description`, più voci nella stessa sezione a foto singola, foto del
lookbook lontane da 4:5, scatti reali del lookbook già monocromatici (niente
«Vedi a colori»).

Dopo la build, `npm run verifica:output` controlla che in `dist/` ci siano solo le
immagini ammesse nella modalità scelta (in demo niente riserva, in rilascio solo
approvate) e nessun originale né file interno. Il JSON delle approvazioni non
finisce mai nel sito pubblicato. Controlla anche che colori e stili restino in
bianco e nero.

`npm run test:sostituzione` ripete da capo la sostituzione della copertina e la
regola di «Vedi a colori» con file di prova, poi li cancella.
