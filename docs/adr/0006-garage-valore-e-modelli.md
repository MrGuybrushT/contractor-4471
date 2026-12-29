# ADR-0006: garage al bazar, valore dei pezzi, tre modelli

25 dic 2026 · Emanuele

**Stato:** richieste di Emanuele dopo la prova della tappa 3. Numeri e soluzioni tecniche sono da confermare.

## Contesto

Il giro funziona, ma comprare il rottame riportava di colpo a un'officina isolata. Inoltre non si capiva
se convenisse sostituire un pezzo montato con uno trovato, e l'auto era sempre la stessa.

## Decisioni

### 1. La tratta comincia dove finisce la precedente

Accanto a ogni bazar c'è un garage con banco e morsa. Comprato il rottame si resta sul posto: il bazar di
arrivo diventa quello di partenza della tratta nuova. Persone, giocatore e pezzi a terra entro 45 metri
vengono traslati insieme, quindi le distanze reciproche non cambiano. Il client copre il cambio con una
chiusura di palpebre.

- I pezzi nel bagagliaio seguono l'auto nuova. Quelli in eccesso si trovano fuori dal garage.
- L'auto appena comprata non si vende né si fonde in quel bazar.
- Rigattiere e clienti vendono ricambi. Il rigattiere ne ha tre, sani, dichiarati e cari. Ogni cliente ne
  ha uno, più economico e di stato ignoto.
- Il bazar di partenza scompare arrivando a quello successivo: indietro non si torna.

### 2. Un solo valore, in crediti

Ogni gruppo ha un prezzo di listino, ridotto per adattamento (originale 100%, adattato 66%, ripiego 42%),
stato e difetti. Il cartellino mostra il valore e la differenza rispetto al pezzo montato, e segnala i
clienti in arrivo a cui il gruppo interessa. In alto si legge il valore dell'auto.

Per un pezzo mai esaminato il valore è **presunto**: stato medio e nessun difetto. Il gioco non rivela
così ciò che il giocatore non ha ancora scoperto.

Le offerte partono dallo stesso listino. Un cliente paga 1,6 volte i gruppi che cerca e 0,8 gli altri,
poi pesano borsa, fiducia e risposte. Se l'auto cambia a trattativa aperta, l'offerta cambia.

### 3. Tre modelli dallo stesso rigattiere

| | Vedova | Cavalletta | Mulo |
| --- | --- | --- | --- |
| Carattere | Equilibrata | Veloce | Da carico |
| Massa | 1.100 kg | 760 kg | 1.550 kg |
| Velocità massima | 119 km/h | 171 km/h | 105 km/h |
| Da 0 a 80 km/h | 6,0 s | 4,0 s | 6,8 s |
| Consumo relativo | 1 | 1,15 | 1,9 |
| Bagagliaio | 4 pezzi | 1 pezzo | 9 pezzi |

Il rigattiere ha sempre un esemplare di ciascun modello; a sorte cambia quale è quasi completo (mancano
3 pezzi) e quale no (5 o 7). I pezzi sono comuni ai tre: un motore trovato oggi si monta domani. Modelli e
nomi sono originali.

Il fisico è uno solo, in `sim/models.ts` stanno i parametri. Sospensioni, freni e resistenza agli urti
scalano con la massa. La Cavalletta ha più aderenza dietro: con quella della Vedova un guidatore
maldestro si girava di continuo.

## Verifiche

Guidatore maldestro e pezzi a caso, come nell'[ADR-0005](0005-commercio-e-rivetti.md).

| Prova | Vedova | Cavalletta | Mulo |
| --- | --- | --- | --- |
| Primo viaggio | 14 su 14 | 8 su 8 | 8 su 8 |
| Quinto viaggio | 10 su 10 | 8 su 8 | 7 su 8, uno incagliato |
| Tempo mediano, primo viaggio | 325 s | 294 s | 359 s |

| Economia simulata, 8 strategie per 24 partite | Risultato |
| --- | --- |
| Prezzo mediano di vendita | 1.220-1.690 crediti |
| Affari per saldare il debito, mediana | 10-18 |
| Partite con debito saldato entro 40 affari | 189 su 192 |

Giro in Chromium con tasti veri: vendita, acquisto del Mulo, ricambio comprato e portato in garage.

## Limiti

- La simulazione economica non guida, come nell'ADR-0005: i tempi reali saranno più lunghi.
- Il rottame a cui mancano sette pezzi è il più redditizio per chi ha pazienza. È voluto, ma va osservato.
- I ricambi del rigattiere costano più del loro valore: convengono solo per un gruppo che un cliente cerca
  o per un pezzo mancante.
