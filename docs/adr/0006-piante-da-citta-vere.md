# ADR-0006: piante da città vere

30 dicembre 2026 · **Stato: in prova sul terzo quartiere, in attesa del giudizio di Emanuele**

## Contesto

I tester trovano noiose le mappe: i cinque quartieri usano la stessa scacchiera di 4 × 4 isolati, con gli isolati in ordine diverso. Emanuele ha già ottenuto un buon risultato in un altro suo gioco partendo dal tracciato di strade vere, e ha chiesto di fare lo stesso con quartieri veri.

Ha scelto Milano, e la Bovisa come primo quartiere, al posto del terzo. Gli altri si decidono dopo che l'ha guidata.

## Decisione

| Tema | Scelta |
| --- | --- |
| Fonte | OpenStreetMap, dalla distribuzione Overture Maps. Licenza ODbL 1.0 |
| Metodo | Dati grezzi nel repository, generatore in Python, un file JSON letto dal gioco |
| Fedeltà | La forma, non le misure. Si riconoscono scalo ferroviario, gasometri e strade principali |
| Nomi | Tutti inventati. Nessuna via, attività o marchio reale |
| Convivenza | Una pianta è facoltativa: i quartieri che non ce l'hanno restano a scacchiera e non cambiano |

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

## Conseguenze

- **Partite salvate.** Il salvataggio registra la versione della pianta. Se è diversa, si conservano denaro, garage, attività, stelle e lavori; si perdono solo le posizioni, e l'auto riparte dall'ingresso. Va aumentata ogni volta che una modifica alla pianta può mettere un'auto dentro un muro.
- **Cortili.** Gli isolati veri sono aperti all'interno. Si attraversano, e lo fa anche chi insegue.
- **Limite di WebGPU.** Ogni materiale può leggere al massimo 16 texture, e quello della strada le usa tutte. Superato il limite, WebGPU non disegna la superficie; WebGL 2 sì, quindi il difetto non si vede provando solo quello. Chi aggiunge una texture alla strada deve unirne altre due.
- **Licenza.** I due file con i dati restano sotto ODbL, con attribuzione in gioco, in `ASSETS.md` e nel README. Il resto del repository non cambia licenza.
- **Costo.** Le chiamate di disegno misurate in otto punti sono 562-837, contro 859-1.124 in cinque punti della scacchiera. I fotogrammi al secondo sulla scheda di Emanuele non sono ancora misurati.

**Misure.** `tools/prova-fuga.ts`, 60 fughe per prova, terzo quartiere, auto con motore 3, gomme 3 e turbo:

| | Scacchiera | Bovisa |
| --- | --- | --- |
| Primo furto | 13 | 16 |
| Quarto furto | 12 | 20 |

## Alternative scartate

- **Google Maps.** Le condizioni d'uso non permettono di ricavarne dati da ridistribuire.
- **Pianta in scala reale.** Percorsi troppo lunghi.
- **Generare griglie irregolari.** Costa meno, ma sarebbe un'altra variazione sullo stesso tema.
- **Tracciare a mano.** Si perde proprio ciò che rende credibile una pianta vera, e ogni correzione riparte da zero.
