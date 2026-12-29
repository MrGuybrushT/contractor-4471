# ADR-0008: accessori, arpione e incontri di strada

28 dic 2026 · Emanuele

**Stato:** approvati da Emanuele accessori, garage ridotto, arpione con verricello e incontri variabili.
Numeri e soluzioni tecniche sono da confermare. Sostituisce il casello dell'[ADR-0007](0007-predoni-e-inseguimenti.md).

## Contesto

Dopo la tappa 4 il giudizio è stato: piace, ma annoia. Le cause indicate sono il garage sempre pieno, il
casello dei predoni, i cruscotti identici e il poco da trovare per strada.

## Decisioni

### 1. Gli accessori sono pezzi, ma non fanno partire l'auto

Dieci tipi in sei posti: cofano, davanti, dietro, le due fiancate, tetto. Un accessorio usa lo stesso stato
(`Part`) dei dieci gruppi, con indici da 10 in su, quindi trasporto, bagagliaio, prezzo e smantellamento
restano unici. `flaw` significa finto: si scopre esaminandolo o quando un colpo lo attraversa.

| Accessorio | Effetto se vero | Finto |
| --- | --- | --- |
| Cofano, portiera, paraurti | Parano colpi; il paraurti dimezza i danni d'urto | Mai |
| Presa d'aria | Raffredda di più | 40% |
| Rostro | Vince gli urti | 35% |
| Portiera blindata | Para molti colpi | 35% |
| Mitragliatrice | Cadenza alta, un rivetto a colpo | 50% |
| Sirena, palla da discoteca, bara | Solo prezzo | Mai |

Tutti pesano, e il peso entra nella fisica. I clienti pagano secondo i gusti e possono scoprire i finti.

Un accessorio occupa un posto vero dell'auto, non ci si appoggia sopra. La fiancata ha un vano: senza
portiera resta aperto. Portiere e cofani sono generati dalle stesse formule della carrozzeria
(`client/src/models/shape.ts`), uno per modello d'auto. Montando un paraurti sparisce quello di serie; senza
un tetto di lamiera l'accessorio sul tetto porta con sé un castello di tubi.

### 2. Il garage è pieno una volta sola

La prima officina è ben fornita. Nelle altre c'è un pezzo utilizzabile per ogni posto vuoto, di qualità
scadente, più due ricambi e un accessorio. Il resto si trova ai relitti e sul ciglio. La regola «si può
sempre partire» dell'[ADR-0004](0004-officina.md) resta valida.

### 3. Che cosa si vende

I pezzi montati vanno col cliente e fanno il prezzo; il bagagliaio passa all'auto nuova. Il gioco lo
scrive all'arrivo al bazar e durante la trattativa.

### 4. Arpione e verricello

Il cavo è un vincolo elastico tra due `CarState`, in `sim/cable.ts`. Applica alle due auto la stessa forza,
quindi conta la massa.

**Revisione del 28 dicembre.** La prima versione chiedeva di guidare, mirare e dosare la tensione col tasto.
Alla prova è risultata incomprensibile, anche con una lezione passo per passo. Ora:

- una pressione aggancia l'accessorio sotto il mirino o, se non ce n'è, quello di maggior valore entro 28
  metri; il verricello tira da solo e il cavo di chi guida non si spezza;
- a cavo molle il pezzo cede in circa 20 secondi, a cavo teso in circa 2: vince chi frena o sterza via;
- sparare è facoltativo e allenta i pezzi. Col cavo dei predoni addosso ogni colpo va al cavo, e tre bastano;
- i predoni partono quando la preda è a 100 metri e restano 8 metri davanti. Hanno una spinta in più, perché
  col solo motore restavano fuori vista per gran parte dell'inseguimento;
- senza più accessori si arrendono;
- durante l'inseguimento una sola riga dice che cosa fare, e l'accessorio da prendere si illumina.

Si strappano solo gli accessori. I dieci gruppi restano dove sono, così nessuno resta a piedi per un
inseguimento. I predoni mirano al pezzo di maggior valore, lo annunciano 1,4 secondi prima e se ne vanno dopo
due pezzi. Al primo viaggio aspettano 10 secondi prima di lanciare. Se vengono battuti restituiscono tutto.

Lo specchietto è un secondo disegno della scena, 640×184 pixel ogni due fotogrammi: circa un terzo dei
triangoli della vista principale.

La forza del cavo è calcolata solo dal server. Il client anticipa la guida senza cavo e assorbe la
differenza con la correzione già esistente.

### 5. Incontri

Una tratta ne ha al massimo due, diversi tra loro; a volte nessuno. La prima ha sempre un solo agguato,
circa a metà strada.

| Incontro | Che cosa succede |
| --- | --- |
| Agguato | I predoni partono quando si passa accanto a loro |
| Relitto sorvegliato | Accessori più rari della media; toccarli sveglia i proprietari |
| Autostoppista | Tre risposte e cinque esiti: esca, ladro, pagante, generoso, nessuno |
| Rivale | Corre allo stesso bazar; se arriva primo un cliente se ne va |

Un incontro alla volta: finito uno, si prepara il successivo nello stesso oggetto `Raid`.

## Verifiche

Guidatore maldestro, accessori a caso, mira imprecisa. Poche partite per casella: indicano la tendenza.

| Prova | Vedova | Cavalletta | Mulo |
| --- | --- | --- | --- |
| Quinto viaggio, spara e strappa: arrivi | 6 su 6 | 6 su 6 | 6 su 6 |
| Quinto viaggio, spara e strappa: presi / persi | 1,2 / 0,3 | 1,7 / 0,5 | 1,5 / 0,5 |
| Quinto viaggio, solo fuga: arrivi | 6 su 6 | 6 su 6 | 5 su 6 |
| Quinto viaggio, solo fuga: persi su 3 | 2,0 | 1,3 | 2,0 |
| Garage ridotto, senza predoni, secondo viaggio: arrivi | 10 su 10 | 10 su 10 | 8 su 10 |
| Garage ridotto, senza predoni, quinto viaggio: arrivi | 10 su 10 | 10 su 10 | 7 su 10 |

Dei cinque mancati arrivi del Mulo ne sono stati esaminati due: in entrambi il pilota automatico
insisteva contro lo stesso relitto, mentre l'auto poteva fare retromarcia. Chi tira sempre senza allentare
prima il pezzo spezza il cavo in quasi metà dei lanci. In una simulazione delle sole vendite il debito si
estingue in 8-17 affari, a seconda di accessori e strategia.

## Limiti

- Durante uno strappo il client corregge la posizione dell'auto: con molto ritardo di rete si vedrebbe.
- Fotogrammi al secondo in inseguimento e gamepad reale non sono stati misurati.
