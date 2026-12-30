# ADR-0006: piante da città vere

30 dicembre 2026 · **Stato: accettato per tutti e cinque i quartieri (Emanuele, 30 dicembre 2026)**

## Contesto

I tester trovano noiose le mappe: i cinque quartieri usano la stessa scacchiera di 4 × 4 isolati, con gli isolati in ordine diverso. Emanuele ha già ottenuto un buon risultato in un altro suo gioco partendo dal tracciato di strade vere, e ha chiesto di fare lo stesso con quartieri veri.

Ha scelto Milano, e la Bovisa come primo quartiere, al posto del terzo. Dopo averla guidata l'ha promossa e ha chiesto gli altri: Isola (secondo), Cimitero Monumentale (quarto), Milano 2 (quinto) e Navigli (primo), uno alla volta.

## Decisione

| Tema | Scelta |
| --- | --- |
| Fonte | OpenStreetMap, dalla distribuzione Overture Maps. Licenza ODbL 1.0 |
| Metodo | Dati grezzi nel repository, generatore in Python, un file JSON letto dal gioco |
| Fedeltà | La forma, non le misure. Si riconoscono scalo ferroviario, gasometri e strade principali |
| Nomi | Tutti inventati. Nessuna via, attività o marchio reale |
| Convivenza | Una pianta è facoltativa: i quartieri che non ce l'hanno restano a scacchiera e non cambiano. Oggi ce l'hanno tutti: la scacchiera resta come ripiego e nei test di guida |

### Dal vero al gioco

1. `scarica.py` ritaglia strade, binari ed edifici.
2. `costruisci.py` ruota la zona perché le vie principali seguano gli assi, la riduce a circa un terzo e allarga le carreggiate a 11,2 metri. In scala vera gli attraversamenti sarebbero lunghi, difetto già bocciato, oppure i vicoli sarebbero larghi tre metri.
3. Gli edifici veri si adattano all'isolato rimasto e ai moduli di facciata da 3 metri. Dove il fronte resta vuoto se ne aggiungono.
4. I servizi con cui si gioca (Ines, officina, garage, banca) hanno posizioni scelte a mano in `quartieri.json`.

Il terzo quartiere misura 320 × 241 metri, contro 247 × 199 della scacchiera, con 10 isolati e 83 palazzi, 28 dei quali ricavati da edifici veri.

### Che cosa è inventato

- Quattro raccordi, tra cui gli attraversamenti della ferrovia: nella realtà lo scalo divide il quartiere in due, e in una fuga sarebbe un vicolo cieco lungo tutta la mappa.
- I due varchi e la rotatoria davanti a quello di uscita.
- Le recinzioni che chiudono il bordo.

### Navigli, primo quartiere

Misura 279 × 216 metri, con 16 isolati e 69 palazzi, 24 dei quali ricavati da edifici veri. La pianta è ruotata di circa 15 gradi, perché il canale stia in orizzontale, ed è ridotta al 30%.

Dal vero vengono il canale con le due vie che lo accompagnano, il corso a est, la rotonda a sud e le vie principali. Sono inventati la strada sulla riva est, le posizioni dei quattro ponti, i varchi e i nomi.

Il canale è asciutto, largo 27 metri da riva a riva e profondo circa 1,2 metri. Le sponde sono in pendenza: si scende e si risale in qualunque punto, quindi non è una trappola in fuga. Con l'acqua sarebbe stato un muro lungo mezzo quartiere con quattro passaggi.

Il primo quartiere non ha il varco a ovest, perché da lì non si arriva da nessuna parte. L'indirizzo della prima consegna, che non esiste, fa parte della pianta: il prologo lo legge da lì.

Il ricettatore sta sul lato nord. Fra le otto posizioni provate è quella con la difficoltà più vicina alla scacchiera: in altre partiva incastrato e le fughe diventavano facili, in altre ancora erano troppo difficili dal secondo furto in poi.

### Isola, secondo quartiere

Misura 290 × 225 metri, con 18 isolati e 109 palazzi, 58 dei quali ricavati da edifici veri. La pianta non è ruotata ed è ridotta a circa il 44%. Le vie sono molte e corte: il carattere è opposto a quello della Bovisa, che ha poche strade lunghe.

Sono inventati i due varchi, le recinzioni del bordo e i nomi. Sono raddrizzate le due vie su cui stanno i servizi. Le due torri con gli alberi secchi sui balconi sono scenografia fuori dal confine e non riproducono un edificio reale. I cantieri seguono le strade, lontani da incroci, ingressi e cassette.

Il ricettatore sta nella piazza a nord-est. Una prima posizione, in un cortile chiuso, rendeva le fughe molto più facili (28 su 60) perché chi insegue ci restava incastrato.

### Cimitero Monumentale, quarto quartiere

Misura 322 × 233 metri, con 17 isolati e 73 palazzi, 21 dei quali ricavati da edifici veri. Sei isolati sono il cimitero.

Dal vero vengono il perimetro del cimitero, l'asse con la rotonda, il piazzale curvo davanti all'ingresso e le vie attorno. Sono inventati la posizione esatta dei due viali trasversali, il muro a nord, una via a est, i varchi e i nomi. Lo scalo ferroviario a nord-est resta fuori dal confine.

Le tombe sono generate: 51 filari paralleli al viale principale, senza nomi e senza monumenti reali. Sono ostacoli bassi, quindi fermano l'auto ma non la vista. Fra un filare e l'altro si passa.

### Milano 2, quinto quartiere

Misura 299 × 230 metri, con 13 isolati e 99 palazzi, 33 dei quali ricavati da edifici veri. La pianta è ruotata di 90 gradi, perché la strada più lunga e dritta stia in orizzontale e regga i servizi.

È il quartiere in cui si è inventato di più. Quello vero separa auto e pedoni e ha poche strade carrabili, molte a fondo cieco: in una fuga sarebbero trappole. Sono veri la strada curva che lo attraversa, il laghetto che le sta accanto, la rotonda e la direzione delle vie sul bordo. Sono inventati il vialetto interno parallelo alla strada lunga e quasi tutte le traverse, i due bordi a ovest e a est, i varchi e i nomi.

I due laghi sono ingranditi di circa la metà e chiusi da una sponda alta 62 centimetri. L'auto non entra in acqua: la sponda la ferma, ma non copre la vista.

## Conseguenze

- **Partite salvate.** Il salvataggio registra la versione della pianta. Se è diversa, si conservano denaro, garage, attività, stelle e lavori; si perdono solo le posizioni, e l'auto riparte dall'ingresso. Va aumentata ogni volta che una modifica alla pianta può mettere un'auto dentro un muro.
- **Cortili.** Gli isolati veri sono aperti all'interno. Si attraversano, e lo fa anche chi insegue.
- **Limite di WebGPU.** Ogni materiale può leggere al massimo 16 texture, e quello della strada le usa tutte. Superato il limite, WebGPU non disegna la superficie; WebGL 2 sì, quindi il difetto non si vede provando solo quello. Chi aggiunge una texture alla strada deve unirne altre due.
- **Licenza.** I file con i dati, grezzi e generati, restano sotto ODbL, con attribuzione in gioco, in `ASSETS.md` e nel README. Il resto del repository non cambia licenza.
- **Costo.** Le chiamate di disegno misurate in otto punti sono 562-837, contro 859-1.124 in cinque punti della scacchiera. Sul Mac di Emanuele (WebGPU, 2744 × 1343, versione 0.12.0) i cinque quartieri girano a 119-120 fotogrammi al secondo, con la scheda video a 7-8 ms e nessun fotogramma oltre 16,7 ms.

- **Garage aperto.** Sulle piante nuove chi insegue, arrivato sulla soglia, si credeva incastrato e continuava ad andare avanti e indietro senza prendere nessuno. Ora, quando è addosso, si ferma. Vale in tutti i quartieri.
- **Partite salvate nel primo quartiere.** Il rottame mai rimesso in moto torna al suo posto, non all'ingresso. I resti del fuoristrada esploso spariscono. Chi era nel prologo riparte dall'inizio della strada.

**Misure.** `tools/prova-fuga.ts`, 60 fughe per prova, terzo quartiere, auto con motore 3, gomme 3 e turbo:

| | Scacchiera | Bovisa |
| --- | --- | --- |
| Primo furto | 13 | 16 |
| Quarto furto | 12 | 20 |

Secondo quartiere, auto con motore 2 e gomme 2:

| | Scacchiera | Isola |
| --- | --- | --- |
| Primo furto | 19 | 15 |
| Quarto furto | 19 | 19 |

Quarto quartiere, stessa auto:

| | Scacchiera | Monumentale |
| --- | --- | --- |
| Primo furto | 11 | 10 |
| Quarto furto | 14 | 13 |

Quinto quartiere, stessa auto:

| | Scacchiera | Milano 2 |
| --- | --- | --- |
| Primo furto | 12 | 15 |
| Quarto furto | 15 | 17 |

Primo quartiere, con l'auto che si ha in quel momento:

| | Scacchiera | Navigli |
| --- | --- | --- |
| Primo furto, fuoristrada | 28 | 30 |
| Secondo furto, rottame di serie | 5 | 3 |
| Quarto furto, motore 1 e gomme 1 | 15 | 15 |

## Alternative scartate

- **Google Maps.** Le condizioni d'uso non permettono di ricavarne dati da ridistribuire.
- **Pianta in scala reale.** Percorsi troppo lunghi.
- **Generare griglie irregolari.** Costa meno, ma sarebbe un'altra variazione sullo stesso tema.
- **Tracciare a mano.** Si perde proprio ciò che rende credibile una pianta vera, e ogni correzione riparte da zero.
