# ADR-0005: commercio, rivetti e motore spento

25 dic 2026 · Emanuele

**Stato:** proposto. Motore spegnibile, banco nel bagagliaio e rivetti come moneta delle riparazioni
sono richieste di Emanuele; il resto sono scelte da confermare.

## Contesto

La tappa 3 del [piano](../piano.md) chiude il giro: arrivare, vendere, pagare, ricominciare. Il
criterio di uscita è che dopo cinque affari venga voglia del sesto. L'[ADR-0001](0001-impostazione-del-gioco.md)
fissa partita infinita e regole del debito; l'[ADR-0004](0004-officina.md) lasciava aperti i pezzi
avanzati e l'uso commerciale dei difetti.

## Decisioni

### 1. Due monete, due usi

I **rivetti** montano, rattoppano e riparano. Si ottengono smantellando i pezzi che non servono. I
**crediti** pagano rottami e debito. L'unico cambio è dal rigattiere: 12 rivetti per 100 crediti, senza
ritorno. Si comincia con 40 rivetti, che passano da un'auto all'altra; ogni rottame ne porta almeno 20.

### 2. Due banchi

| Banco | Riparazione | Costo | Difetto nascosto | Resa dello smantellamento |
| --- | --- | --- | --- | --- |
| Officina | Fino al 90% | 4 rivetti | Tolto | 2 + 4 × stato |
| Bagagliaio | Fino al 75% | 5 rivetti | Resta | 1 + 3 × stato |

Un pezzo originale rende un rivetto in più. Il banco del bagagliaio sta in un vano chiuso sotto il cofano
posteriore, che si apre a chi si avvicina. Funziona anche con i quattro posti occupati: lungo la strada si
smantella ciò che non si può caricare. Ogni pezzo caricato toglie il 3% di potenza. Ogni tratta ha tre
relitti, ciascuno con due pezzi e un po' di benzina. Un tasto solo carica e scarica il bagagliaio, entro
dodici metri dall'auto.

### 3. Il motore si spegne

Da spento non consuma, non perde liquidi e si raffredda. Ripartire può fallire: dipende da batteria,
motore e temperatura, e ogni tentativo scarica la batteria. La probabilità non scende mai sotto il 12%.
In discesa si può partire a spinta. Un motore distrutto va invece riparato: chi ha finito i rivetti ne
ricava altri smantellando un pezzo. A motore spento i fari si abbassano.

Il motore avvisa quando scotta, prima di rovinarsi. Fermarsi e spegnerlo lo salva.

### 4. Nessun viaggio finisce in un vicolo cieco

Nella prima prova Emanuele ha perso due auto su due prima del bazar: una col motore fuso e i
rivetti finiti, una senza benzina. Le verifiche non lo avevano visto, perché il pilota automatico guidava
troppo bene. Le regole nuove:

- Senza rivetti si ripara col fil di ferro: gratis, lento, solo i pezzi quasi rotti e solo fino al 40%.
- Senza benzina si recupera il fondo della tanica. Dai relitti se ne travasa di più.
- Tenendo premuto `T` il carro attrezzi porta al bazar in qualunque stato, per 800 crediti di debito.
  Sostituisce la rinuncia con cambio d'auto.
- Il primo viaggio consuma i pezzi un terzo in meno rispetto a quanto accadrà dal quinto in poi.

### 5. I clienti si conoscono prima di costruire

Il libretto mostra già in officina i tre clienti del prossimo bazar e i tre gruppi che interessano a
ciascuno. I tipi sono dodici. Così la scelta dei pezzi è una scelta commerciale: la lavandaia paga di
più una lavatrice, l'assicuratore vuole un'auto che si rompa.

### 6. Dichiarare, tacere, mentire

Il cliente chiede dei tre gruppi che gli interessano. Dire la verità abbassa la stima e alza la
fiducia. Tacere e mentire possono essere scoperti subito, secondo il fiuto del cliente, oppure avere
conseguenze che si apprendono al bazar successivo. La reputazione va da −100 a 100 e sposta la fiducia
iniziale. Sotto −50 il cliente più sveglio non si presenta.

### 7. Il debito non chiude la partita

Capitale iniziale 10.000, interesse semplice del 5% sul capitale a ogni arrivo, tetto 20.000. Chi non
può comprare un rottame ne riceve uno in prestito per 1.000 crediti sul debito. Le rate coprono prima gli
interessi. Esattori e pignoramenti arrivano con le tappe successive.

### 8. Il commercio decide sul server

Le regole sono in `sim/trade.ts`. Il client riceve le opzioni disponibili e invia il numero di quella
scelta: non calcola prezzi né esiti. Con il numero viaggia anche la battuta a cui si risponde: un tasto
premuto due volte vale una volta sola. L'auto venduta non si rivende.

Il registro del server riporta viaggi, vendite ed errori del browser: `make log` dice a che punto si era.

## Verifiche

| Prova | Risultato |
| --- | --- |
| Tratte percorse in automatico con un'auto sana | 330 su 330 |
| Primo viaggio, guidatore maldestro e pezzi a caso | 56 su 56 |
| Quinto viaggio, stesso guidatore | 14 su 14, circa undici soste per riparare |
| Senza rivetti: motore fuso, benzina finita | Si riparte, con test dedicati |
| Prezzo mediano di vendita, 6 strategie simulate | 1.180-1.340 crediti |
| Affari per saldare il debito, mediana | 13-16 |
| Reputazione finale: sempre sinceri, sempre bugiardi | circa +95, circa −80 |
| Giro completo con tasti veri in Chromium: vendita, rata, nuovo rottame, pezzi al seguito | Riuscito |

Il guidatore maldestro monta pezzi a caso, corre il 45% più del dovuto, sterza in ritardo e non vede tre
ostacoli su dieci. Con le regole precedenti non arrivava mai: 0 tratte su 40.

La simulazione economica non guida: applica un'usura casuale e suppone che ogni tratta riesca. I tempi
reali per saldare il debito saranno più lunghi.

## Limiti

- Non è verificato se dopo cinque affari venga voglia del sesto: lo giudica Emanuele.
- La partita vive nella memoria del server e si perde riavviandolo. Il salvataggio è previsto dal piano.
- Una volta saldato il debito si continua a commerciare, ma non c'è ancora un obiettivo nuovo.
- Mentire sempre e dire sempre la verità rendono quasi lo stesso: la differenza è nel rischio e nei
  clienti che si presentano. Se nel gioco vero uno dei due domina, si corregge il fiuto.
