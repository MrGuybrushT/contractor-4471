# ADR-0003: fisica dell'auto e anticipo dei comandi

24 dic 2026 · Emanuele

**Stato:** proposto. Sostituisce la decisione 3 dell'[ADR-0001](0001-impostazione-del-gioco.md),
che prevedeva Rapier.

## Contesto

L'[ADR-0002](0002-esito-della-prova-di-fattibilita.md) chiede di anticipare nel client il movimento
dell'auto già nella tappa 1. Per farlo il browser deve poter ripartire dallo stato del server e
ripetere i comandi non ancora confermati, più volte al secondo. Lo stato deve quindi essere piccolo,
copiabile e trasmissibile a ogni passo.

Con Rapier lo stato sta nella memoria di un modulo WebAssembly. Ripartire da uno stato ricevuto
significa ricostruire il mondo fisico oppure trasmetterne l'istantanea completa. In questa tappa,
inoltre, l'unico corpo rigido è l'auto.

## Decisioni

### 1. Fisica propria in TypeScript

`sim/car.ts` simula un corpo rigido su quattro molle, con attrito delle gomme, urti contro ostacoli
fissi e contatti della carrozzeria con il terreno. Lo stato è un oggetto semplice e il passo è una
funzione senza orologio né casualità esterna.

| Aspetto | Fisica propria | Rapier |
| --- | --- | --- |
| Copia e ripetizione dello stato | Immediata | Da costruire attorno alla libreria |
| Effetto dei guasti | Ogni gruppo modifica le forze | Limitato ai parametri esposti |
| Peso nel client | Pochi kB | Un modulo WebAssembly in più |
| Collisioni tra corpi mobili, pezzi che si staccano | Da scrivere | Già pronte |

L'ultima riga è il costo della scelta. I pezzi che si staccano sono soltanto scenografia, calcolata
nel client. Gli inseguimenti della tappa 5 e la carovana richiedono urti tra auto: se la fisica
propria non basta, si riapre questa decisione prima di iniziarli.

### 2. L'auto avanza con i comandi di chi guida

Il server esegue un passo di fisica per ogni comando ricevuto, non per ogni passo del proprio
orologio. Client e server applicano così la stessa sequenza e l'anticipo coincide con il risultato.
Se il browser va in pausa, l'auto lo aspetta.

Il conto va rifatto con il multiplayer: un'auto che dipende dalla rete di un giocatore si muove a
scatti per gli altri, e chi manipola il client può rallentare il proprio tempo.

### 3. Dieci gruppi, tre soglie

Ogni gruppo ha una salute tra 0 e 1. Sotto 0,5 compare un sintomo, sotto 0,25 il guasto è grave, a 0
il gruppo è rotto. L'effetto è continuo e agisce sulla guida, sui suoni e sul fumo prima che sui
testi.

| Gruppo | Che cosa succede |
| --- | --- |
| Motore | Meno potenza, colpi mancati, spegnimento definitivo |
| Radiatore | Il motore scalda, perde potenza e si consuma |
| Serbatoio | Perde carburante |
| Batteria | Fari e strumenti tremano, il motore si spegne per qualche secondo |
| Cambio | Marce che non entrano, poi ne restano due |
| Sterzo | Gioco al volante, tira da un lato |
| Freni | Frenata più lunga e storta |
| Sospensioni | Auto bassa e molle, urti a fondo corsa |
| Ruote | Foratura, poi una ruota se ne va |
| Carrozzeria | Si perdono materasso, vasca, bagagli |

Da fermi si rattoppa il gruppo messo peggio con sei rivetti su trentasei, portati a quarantotto dall'[ADR-0004](0004-officina.md). Un pezzo rattoppato rende
meno e si consuma prima.

### 4. La tratta è una funzione del seme

`sim/leg.ts` calcola altezza, asfalto e ostacoli da un numero. Il server trasmette soltanto quello. Le
sezioni sono sette: asfalto, ondulato, buche, sabbia, dossi, pietraia e relitti. Una tratta misura tra
3,5 e 4,3 km.

## Verifiche

| Prova | Risultato |
| --- | --- |
| Tratte percorse in automatico con un'auto sana | 1.002 su 1.002 |
| Tratte percorse con un catorcio casuale e i rattoppi | 205 su 210 |
| Media per tratta con un catorcio | 6 minuti e mezzo, 9 avvisi di guasto, 3 rattoppi |
| Scarto tra anticipo e server su 3,6 km, in Chromium | Meno di un miliardesimo di metro |
| Costo di un passo di fisica | Circa 0,05 ms su 16,7 disponibili |

La prima serie si era fermata a 999 su 1.000. Nella tratta 182 il pilota automatico restava con il muso
contro un relitto fino a fondere il motore: la strada era libera, mancava la retromarcia. Le prove con i
catorci precedono quella correzione.

Sul portatile con Apple M4 Pro, Chrome 159, il gioco tiene 120 fotogrammi al secondo in ogni livello,
cioè il limite dello schermo. Il fotogramma più costoso, livello Alto a 2560 × 1440 sulla strada di
giorno, richiede 6,2 ms. Il ritardo dei comandi confermati dal server è salito da 42 a 75 ms: al volante
l'anticipo lo nasconde, a piedi si sentiva. I comandi restavano in coda sul server. Ora la smaltisce e, misurato
di nuovo sullo stesso portatile, il ritardo mediano è di 41 ms.

## Limiti

- Il terreno è una funzione dell'altezza: non sono possibili ponti, gallerie o sporgenze.
- L'auto urta gli ostacoli come se fossero cilindri verticali.
- Browser diversi possono calcolare seni e coseni con l'ultima cifra diversa. In quel caso l'anticipo
  si corregge da solo, ma la prova automatica usa soltanto Chromium.
