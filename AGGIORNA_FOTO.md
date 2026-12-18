# Aggiornare le foto del sito

Guida per chi mantiene il sito. Le foto si cambiano dai file: nessun pannello,
nessun caricamento online. Tutte le foto passano da un solo elenco,
`dati/media.json` (il «manifest»). I componenti non contengono nomi di file.

## In breve

1. Converti l’originale con `npm run foto:converti` (crea i WebP in `media/`).
2. Aggiungi o modifica la voce in `dati/media.json`.
3. Controlla con `npm run verifica:media`.
4. Ricostruisci con `npm run build:demo` e guarda il risultato con `npm run anteprima`.
5. Per sicurezza, esegui `npm run test:layout` se hai cambiato il numero di foto del lookbook.

Gli originali (JPEG, PNG, HEIC, file da fotocamera) **non** vanno in `media/`.
Tienili fuori dal progetto oppure nella cartella `originali/`, che git ignora e il
sito non pubblica mai.

## La voce del manifest

```json
{
  "id": "cappotto",
  "section": "lookbook",
  "order": 50,
  "title": "Il cappotto",
  "alt": "Cappotto cammello lungo con cintura, indossato su maglia avorio.",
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
| `order` | Ordine crescente. Nel lookbook decide la sequenza e quindi la numerazione 01, 02, 03… |
| `title` | Titolo mostrato sotto la foto del lookbook e nel visore. |
| `alt` | Descrizione per chi non vede l’immagine: una frase concreta, senza «foto di…». |
| `src`, `small` | File grande e variante da 720 px (oppure `null` se l’originale era già stretto). |
| `width`, `height` | Dimensioni reali del file grande: le stampa lo script di conversione. |
| `position` | Inquadratura quando la foto è rifilata (`"50% 50%"` = centro; `"50% 20%"` = più in alto; `"70% 50%"` = più a destra). |
| `origin` | `foto` per scatti reali, `ai` per immagini generate. Le immagini `ai` hanno sempre la didascalia di avviso. |
| `preview` | `true` se compare nella demo di revisione. |
| `approvedForLive` | `true` solo dopo l’approvazione scritta di JRWM; `false` se rifiutata; `null` se non ancora valutata. Solo `true` entra nel sito pubblico. |

Nel sito pubblico (rilascio) la copertina e il lookbook mostrano solo voci con
`approvedForLive: true`. Showroom e facciata accettano solo foto reali
(`origin: "foto"`): se manca una foto approvata, la sezione resta in versione
solo testo, senza spazi vuoti.

## Convertire una foto

```bash
npm run foto:converti -- ../originali/cappotto.jpg cappotto --sezione lookbook --titolo "Il cappotto" --alt "Cappotto cammello lungo con cintura, indossato su maglia avorio."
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
originale produce lo stesso risultato.

Per il lookbook servono foto verticali in proporzione 4:5 (per esempio 1122×1402).
Proporzioni diverse vengono rifilate: regola `position` per non tagliare testa o piedi.

## Casi tipici

### Aggiungere un quarto look

Con la foto di riserva già presente (`tessuti`): in `dati/media.json` cambia
`"section": "riserva"` in `"section": "lookbook"` e dai un `order` dopo l’abito
(per esempio `45`). Con una foto nuova: convertila, incolla la voce stampata,
imposta `order`, `title` e `alt`.

La griglia si adatta da sola a qualsiasi numero di foto: su desktop righe da tre;
se ne avanzano due occupano metà riga ciascuna, se ne avanza una sola occupa
tutta l’ultima riga con il titolo accanto. Su telefono la prima è grande, le
altre a coppie, e l’eventuale ultima dispari torna grande. Non restano celle vuote.

### Sostituire la copertina

1. Converti la nuova foto con un id nuovo, per esempio `copertina-2027`, e `--sezione hero`.
2. Nella voce con `"section": "hero"` aggiorna `src`, `small`, `width`, `height`, `alt` e `origin`
   con i valori stampati (oppure aggiungi la nuova voce e sposta la vecchia in `riserva`).
3. Regola `position`: la modella o il soggetto deve stare a destra su desktop e il viso
   deve restare libero dal testo su telefono (il testo sta in basso).
4. Ricostruisci e controlla a 390 e a 1440 px. La prova automatica del viso
   (`npm test`) conosce solo la copertina attuale: con una copertina nuova si salta e
   va fatta a occhio.

Se sostituisci un file tenendo lo stesso nome, il sito aggiunge comunque un codice
diverso all’indirizzo dell’immagine (`?v=…`), quindi i browser non mostrano la
versione vecchia.

### Cambiare l’ordine

Modifica i numeri `order`. La numerazione 01, 02, 03 si aggiorna da sola.

### Togliere una foto

Sposta la voce in `"section": "riserva"`: resta nel progetto ma non viene
pubblicata. Per eliminarla davvero, cancella la voce e i due file in `media/`
(lo segnala `npm run verifica:media` se un file resta senza voce).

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
- `alt` assente o troppo breve, titoli o descrizioni lasciati «DA SCRIVERE»;
- valori di approvazione diversi da `true`, `false`, `null`;
- file non WebP (originali) dentro `media/`.

Segnala come avviso: file in `media/` non collegati al manifest, più voci nella
stessa sezione a foto singola, foto del lookbook lontane da 4:5.

Dopo la build, `npm run verifica:output` controlla che in `dist/` ci siano solo le
immagini ammesse nella modalità scelta (in demo niente riserva, in rilascio solo
approvate) e nessun originale o file interno.
