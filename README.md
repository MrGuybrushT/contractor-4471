# Contractor 4471

> Scorie nucleari in trenta minuti. Al trentunesimo, il licenziamento.

![Un fuoristrada arrugginito con una cassa radioattiva sul tetto, tra palazzi sventrati](docs/bozzetti/6-auto-v2.jpg)

Sei il Collaboratore 4471. Avevi una cassa di scorie sul tetto, un indirizzo e un'auto un po' troppo vicina. Ora c'è un
buco nella strada, un licenziamento sul telefono e un debito di $500.000, di cui uno per il messaggio che te lo comunica.

Il piano di rientro:

1. **Trovare un'auto.** Ce n'è una di nessuno. Le mancano solo i pezzi che la fanno andare.
2. **Trovarle i pezzi.** Di solito sono ancora attaccati a qualcun altro.
3. **Migliorarla.** Una ex veterinaria trapianta motori di ambulanza e di carro funebre. Il paziente scalcia.
4. **Fare consegne.** Il pacco va da A a B. Oppure non arriva affatto, ed è un modello di business.
5. **Investire.** Un garage, vendesi causa decesso. Un autolavaggio con l'acqua che brilla. Una pizzeria col forno spento. Il mattone, insomma.
6. **Corrompere una guardia.** $5.000 in contanti. Di là pagano di più, ma la tua reputazione è già arrivata: lei non si ferma al varco.

Il debito non fa interessi e non scade. Aspetta. È molto più inquietante.

## Stato dei lavori

**Il primo capitolo si gioca dall'inizio alla fine**, dalla cassa sul tetto al varco. Oltre il varco c'è lavoro, purtroppo.

| | Stato |
| --- | --- |
| Guida, tastiera e controller Xbox | C'è |
| Prologo, rottame, esplosione | Ci sono. L'ultima una volta sola |
| Furti e fughe, con un ricettatore per quartiere | Ci sono, e si offendono |
| Officina, motori sbagliati, rollbar, grate, paraurti | Ci sono e si vedono |
| Consegne e banca | Ci sono. Il debito prova te |
| Attività, una per quartiere | Autolavaggio radioattivo, Pony Pizzo, ricambi «recuperati», autonoleggio. Il graffio c'era già |
| Garage da migliorare | Dal materasso al neon. La cassaforte era di qualcuno |
| Nitroglicerina, torte della nonna, pacchi contesi | Ci sono. Le prime due non vanno confuse |
| Recupero crediti, Pompe Funebri Rapide, cortei, auto su ordinazione | Nel secondo quartiere. Curriculum non richiesto |
| Terzo quartiere | La pianta è di un quartiere vero di Milano, rimpicciolito in lavaggio. I nomi delle vie sono nostri: quelli veri erano meno sinceri |
| Quarto quartiere | Un Cavaliere delle onoranze funebri, un'auto a noleggio che non sta zitta e un carro da guidare piano. Anche una scelta morale: una sola, non esageriamo |
| Quinto quartiere | Si visita. Per ora è molto tranquillo |
| Salvataggi | Automatici, nel browser. In incognito muoiono con la finestra: c'è l'esportazione su file |

Il perché delle scelte sta nelle [decisioni](docs/adr/). La numero 5 racconta anche il finale: poi non dire che nessuno l'aveva scritto.

## Si parte

Serve Docker. Poi:

```
make up
```

Il gioco è su <http://localhost:8080>. Per gli altri comandi, `make` da solo li confessa tutti.

| | Controller | Tastiera |
| --- | --- | --- |
| Gas, freno e retromarcia | RT, LT | W, S |
| Sterzo | Levetta sinistra | A, D |
| Freno a mano | A | Spazio |
| Parla, monta, conferma | X | E |
| Visuale | Levetta destra | Mouse |
| Prima o terza persona | Y | V |
| Rimettiti in strada | Vista | R |
| Pausa e regolazioni | Menu | Esc |
| Schermate del telefono: mappa, lavori, banca, auto, messaggi | Croce, destra e sinistra | Q |
| Sceglie una voce sul telefono | Croce, su e giù | Z |
| Contatore e registro delle prestazioni | | F |

I lavori si accettano dal telefono, si ritirano alla cassetta con il lume acceso e si consegnano prima che scada il tempo.
Il pacco si può anche vendere a Ines: rende quasi il doppio e costa mezza stella, esattamente quanta ne darebbe consegnarlo. In
cima alla scala ci sono clienti che si fidano, in fondo clienti che non esistono. Pagano bene entrambi. La mappa intera, con i nomi delle
vie, è nel menu di pausa. Un indirizzo non lo troverai: non insistere.

La benzina finisce. Si compra da Ines, alla I, in contanti o dal conto. Chi non ha né gli uni né l'altro ha comunque un tubo e dei
relitti che non protestano. A ogni cambio di quartiere si arriva in riserva: la strada in mezzo è più lunga di quanto Mezzavita ammetta.

Il traverso si fa così: freno a mano, sterzo, gas. Se finisci contro un lampione, il lampione cede. Il muro no.

**F** mostra il contatore e registra in memoria. **F** di nuovo salva gli ultimi 30 secondi, fotogramma per fotogramma, nei
Download del browser. Nel file ci sono solo misure, il modello del browser e nessun segreto.

## Rifare la pianta di un quartiere

I quartieri non sono inventati: sono i Navigli (senz'acqua: era in arretrato anche lei), l'Isola, la Bovisa, il Cimitero Monumentale e Milano 2, dopo un trattamento che nessun urbanista firmerebbe. I dati grezzi sono già nel repository,
quindi per giocare non serve niente. Per cambiare qualcosa:

```
pip install -r tools/pianta/requirements.txt
python3 tools/pianta/costruisci.py navigli isola bovisa monumentale milano2
npx vite-node tools/prova-luoghi.ts
```

Il primo comando utile legge `tools/pianta/quartieri.json` e rifà la pianta. Il secondo controlla che si possa ancora arrivare dappertutto:
murare viva la clientela fa scendere le stelle. Per un'altra città c'è `scarica.py`, che si prende i dati e il suo tempo.

## Licenza

Il codice è sotto [AGPL-3.0](LICENSE): chi lo modifica e lo mette in rete deve pubblicare i sorgenti. I materiali originali
sono sotto [CC BY-SA 4.0](LICENSE-ASSETS). Le piante dei quartieri vengono da
OpenStreetMap, © OpenStreetMap contributors, e restano sotto [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). I materiali di terzi sono elencati, con nome e cognome, in [ASSETS.md](ASSETS.md).
