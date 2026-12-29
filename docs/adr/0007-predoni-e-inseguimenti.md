# ADR-0007: predoni, inseguimenti e bottino

25 dic 2026 · Emanuele

**Stato:** in parte sostituito. Il casello (punto 3) è stato bocciato da Emanuele il 28 dicembre e tolto dal
gioco: al suo posto valgono arpione e incontri dell'[ADR-0008](0008-accessori-arpione-e-incontri.md).
Restano validi fisica, bottino e danno mirato. Numeri e soluzioni tecniche sono da confermare.

## Contesto

L'[ADR-0003](0003-fisica-dell-auto.md) chiedeva di rivalutare la fisica propria prima degli inseguimenti.
L'[ADR-0001](0001-impostazione-del-gioco.md) prevedeva predoni che fingono un pedaggio. Il criterio della
tappa è che sparare, pagare e scappare siano tutte scelte sensate.

## Decisioni

### 1. La fisica resta propria

Mancavano solo gli urti tra auto. `bump` in `sim/car.ts` confronta i cerchi d'ingombro delle due auto,
scambia la quantità di moto e distribuisce il danno in base alle masse. Adottare Rapier avrebbe
richiesto di rifare l'anticipo dei comandi per ottenere una sola funzione in più.

L'auto dei predoni è un secondo `CarState`: stessi modelli, stessi guasti, stesso passo di fisica. La
guida il pilota automatico usato per le prove, con una corsia e una velocità bersaglio.

### 2. I predoni avanzano con chi guida

Il server calcola un passo dei predoni per ogni comando di guida. Se il browser va in pausa si fermano
anche loro. Con l'auto vuota avanzano con l'orologio del server.

Il client non anticipa l'altra auto: la interpola. Un urto viene quindi corretto dallo stato del server, con il
ritardo del collegamento. Lo stesso limite varrà per la carovana.

### 3. Il casello (sostituito dall'ADR-0008)

Uno per tratta, su un rettilineo d'asfalto lontano dai relitti con i ricambi. Il pedaggio cresce con i
viaggi fino a 260 crediti. Le vie d'uscita sono quattro:

| Scelta | Costo | Rischio |
| --- | --- | --- |
| Pagare | Crediti, o debito con rincaro del 40% | Nessuno |
| Dichiararsi residente | Nessuno | Se non funziona il pedaggio sale del 50% |
| Scappare | Danni all'auto | Essere raggiunti e derubati |
| Sparare | Rivetti, gli stessi delle riparazioni | Danni e furto |

La ricevuta costa 20 crediti e vale il 30% di sconto al casello seguente.

L'inseguimento dura al massimo 70 secondi e finisce prima oltre 150 metri di distanza o a 250 metri dal
bazar. Chi resta fermo vicino a loro per 4 secondi viene derubato una volta sola. A chi non ha nulla
lasciano 4 rivetti, così la partita non si blocca.

### 4. Si mira ai gruppi

Il raggio parte dal tetto e colpisce il gruppo più vicino alla linea di mira, altrimenti la carrozzeria.
Colpire chi spara lo costringe ad abbassarsi. L'auto si ferma se cede motore, serbatoio, batteria o
ruote, oppure se finisce il morale.

Cadono a terra i pezzi rimasti interi, al massimo i quattro di maggior valore, con il loro stato reale.
Un gruppo distrutto non cade. Sparare alle ruote salva i gruppi costosi, ma per 7 secondi i predoni
mirano meglio e alle ruote del giocatore.

Rivetti, tanica e cassa si raccolgono a piedi. Con gli accessori dell'ADR-0008 cadono anche quelli. La
tanica richiede l'auto entro 16 metri.

## Verifiche

Misure prese con il casello, prima dell'ADR-0008.

Guidatore maldestro, pezzi a caso, mira con errore casuale fino a 0,08 radianti. Poche partite per
casella: indicano la tendenza, non una percentuale affidabile.

| Prova | Vedova | Cavalletta | Mulo |
| --- | --- | --- | --- |
| Spara alle ruote, primo viaggio: predoni battuti | 3 su 4 | 2 su 4 | 3 su 4, un furto |
| Scappa, primo viaggio: sfugge | 4 su 4 | 4 su 4 | 4 su 8 |
| Scappa, quinto viaggio: sfugge | 3 su 4 | 4 su 4 | 3 su 8 |
| Arrivi al bazar, tutte le prove | 12 su 12 | 12 su 12 | 20 su 20 |

Chi vince spara circa 15 rivetti e ne recupera altrettanti. I pezzi a terra valgono in mediana tra 380 e
500 crediti, la cassa intorno a 100.

In Chromium: casello, dialogo, spari con la tastiera, resa e raccolta di cassa, rivetti e tanica.

## Limiti

- Chi scappa e si ferma a riparare viene quasi sempre raggiunto.
- Il pilota dei predoni non aggira gli ostacoli con astuzia: se si incaglia per 5 secondi si arrende.
- Gamepad reale e fotogrammi al secondo durante l'inseguimento non sono stati misurati.
