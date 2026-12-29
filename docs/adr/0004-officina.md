# ADR-0004: officina, pezzi e difetti

24 dic 2026 · Emanuele

**Stato:** proposto.

## Contesto

La tappa 2 del [piano](../piano.md) chiede di costruire un'auto da pezzi sparsi senza leggere
istruzioni. L'[ADR-0001](0001-impostazione-del-gioco.md) fissa dieci gruppi montabili ed esclude il
simulatore di officina. I difetti nascosti servono alla tappa 3, dove si dichiarano o si tacciono.

## Decisioni

### 1. Un gesto per ogni pezzo

Si prende un pezzo per volta e si monta tenendo premuto un tasto davanti al suo posto. Niente viti,
attrezzi da scegliere o ordine obbligato. Montare su un posto occupato scambia i due pezzi. Un'ombra
gialla mostra dove va il pezzo in mano: sostituisce le istruzioni.

### 2. Ogni gruppo esiste in tre versioni

| Versione | Rivetti | Resa massima | Usura | Carattere |
| --- | --- | --- | --- | --- |
| Originale | 0 | 100% | Bassa | Nessuno |
| Adattato | 2 | 92% | Media | Nessuno |
| Improvvisato | 4 | 80% | Alta | Un comportamento proprio |

I rivetti sono quarantotto (quaranta dall'[ADR-0005](0005-commercio-e-rivetti.md)) e servono anche ai rattoppi in viaggio: un'auto di ripieghi parte con meno
margine. Ogni pezzo improvvisato conserva qualcosa della vita precedente. La lavatrice passa alla
centrifuga, l'àncora frena forte e molla tardi, i limoni si spostano con le botte.

### 3. I difetti agiscono anche se non si conoscono

Un pezzo può avere un difetto nascosto. L'effetto è reale dal primo metro; il nome compare soltanto
esaminando il pezzo o quando si guasta. Il libretto riporta ciò che il giocatore sa, non ciò che il
server sa. I messaggi verso il client, per ora, contengono anche i difetti non scoperti: in single
player chi li legge imbroglia sé stesso, con il multiplayer andranno filtrati.

### 4. Si può sempre partire

All'auto mancano cinque gruppi, tra cui sempre le ruote o il motore. Per ognuno l'officina contiene
almeno un pezzo senza difetti nascosti. Senza motore, serbatoio, batteria, cambio, sterzo o ruote
l'auto non si muove e il gioco dice che cosa manca. Senza gli altri si parte a proprio rischio.

### 5. L'officina decide sul server

Mira, distanza, tempi e costi sono calcolati in `sim/workshop.ts`, eseguito dal server. Il client usa
la stessa funzione solo per mostrare in anticipo che cosa si sta guardando.

## Verifiche

| Prova | Risultato |
| --- | --- |
| Tratte percorse in automatico con un'auto sana | 1.002 su 1.002 |
| Tratte percorse con i pezzi migliori dell'officina e i rattoppi | 180 su 200 |
| Durata media di una tratta riuscita | 6 minuti |
| Primo catorcio montato e guidato con tasti veri, in Chromium | Riuscito, 14 rivetti spesi |

Il pilota automatico sceglie sempre i pezzi migliori e conosce i difetti: una persona arriverà meno
spesso. Con trentasei rivetti e pezzi improvvisati più capricciosi si fermava una volta su tre: sono stati
corretti entrambi. Quando non arriva, di
solito è finito il motore.

## Limiti

- Non è verificato con una persona che si capisca senza istruzioni: lo giudica Emanuele.
- I pezzi non rotolano e non si urtano. Posati, restano dove sono.
- I pezzi avanzati si perdevano cambiando catorcio: risolto nell'[ADR-0005](0005-commercio-e-rivetti.md).
