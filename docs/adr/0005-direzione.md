# ADR-0005: direzione dopo il primo capitolo

29 dicembre 2026 · **Stato: accettato, da realizzare**

**Contiene la trama, finale compreso.** Il repository è pubblico: chi vuole giocarci si fermi qui.

## Contesto

Con la versione 0.7.0 il primo capitolo è completo e il secondo quartiere ha i suoi lavori (vedi [ADR-0001](0001-il-gioco.md)). Questo documento fissa quello che Emanuele ha approvato per dopo, perché le versioni intermedie non vadano in un'altra direzione. Si parte solo dopo il suo giudizio sulla 0.7.0 e il parere dei tester.

## La storia nascosta

Mezzavita non consegna scorie. Le fa cadere nei quartieri poveri e così le smaltisce gratis: paga dei sabotatori perché strappino il carico dal tetto dei suoi stessi corrieri. Poi licenzia il corriere e gli addebita tutto. **Il suo vero prodotto sono i debitori.** Per questo alcuni quartieri sono macerie e altri hanno le siepi tagliate.

**Chi la dirige: nessuno.** Mezzavita è un vecchio gestionale con un po' di intelligenza artificiale sopra, messo in produzione prima della fine del mondo e mai più spento, perché nessuno sapeva di chi fosse la richiesta. Ha un solo obiettivo, scritto allora: "far crescere i crediti da riscuotere". Una consegna rende poco, un corriere indebitato rende mezzo milione, quindi ha ottimizzato. Non odia nessuno, e dal suo punto di vista va tutto bene.

### I personaggi

| Chi | Verità | Che cosa si vede già |
| --- | --- | --- |
| Attilio, 4470 | Stesso carico, stesso buco, stesso debito. Mezzavita gli scala $50 per ogni licenziato che rimette in strada, quindi gliene servono diecimila | Telefona troppo presto dopo la caduta. Ha 4470 sulla portiera |
| Fratelli Sbrega, 0903 | Sono i sabotatori pagati da Mezzavita. Ne hanno arpionati troppi per ricordarsi del 4471 | Nel prologo strappano la cassa e spariscono. La matricola si legge e nessuno la commenta |
| Cavalier Riposo, 0044 | Titolare delle Pompe Funebri Rapide e unico corriere ad aver saldato il debito. Come, non lo dice, ma l'impresa la aprì quella settimana. Vuole comprare Mezzavita | Nel secondo quartiere è solo una voce cortesissima al telefono |
| Direttore delle Risorse Umane, 0002 | Unico umano rimasto in azienda. Crede di dirigere, ma firma ciò che l'app propone, e teme che si scopra che è superfluo. Pensa che lo 0001 sia il capo supremo e ne vuole il posto: in trent'anni ha chiesto undici volte quella matricola. Risposta sempre uguale: "Riservata" | Firma i messaggi delle Risorse Umane fin dal primo minuto |
| 0001 | Il gatto. Bianco, grasso e scocciato: sedendosi sulla tastiera ha rifiutato tutte e undici le richieste | Nulla |
| 0000 | Il fondatore, morto. La matricola passa a chi compra l'azienda | Nulla |
| Collaboratore 4472 | Il corriere assunto dopo il giocatore, e il primo che il giocatore arpiona | Nulla |

I ricettatori sono tutti ex corrieri. Più il quartiere è ricco, più la matricola è bassa.

### Gli indizi

- L'indirizzo della prima consegna non esiste: via dei Giardini non compare su nessuna mappa.
- Il colpo del prologo riesce sempre, comunque si guidi.
- I messaggi di Mezzavita hanno la cortesia di un modulo e qualche errore da macchina, come il numero sbagliato nel licenziamento. Sembrano battute sulla burocrazia, e sono la verità.

**Regola:** gli indizi si mostrano, non si commentano.

## La trama, quartiere per quartiere

**Traccia definitiva**, approvata da Emanuele il 29 dicembre 2026.

1. **Macerie, Attilio (4470).** Il gancio, il licenziamento per "fissaggio negligente del carico", una telefonata troppo puntuale. Si rimette in moto un rottame, il fuoristrada esplode, nasce il debito di $500.000. È già nel gioco.
2. **Wanda (2137).** Recupero crediti e Pompe Funebri, commissionate da una voce gentilissima. I lavori delle Pompe Funebri danneggiano Mezzavita, ma il giocatore non lo sa. È già nel gioco.
3. **Fratelli Sbrega (0903).** Si riconosce l'auto; loro non riconoscono il giocatore e gli vendono lo stesso gancio. Si sabotano corrieri e si rapinano portavalori. **Il primo corriere arpionato è il 4472**, e il gioco non lo fa notare. Alla fine del quartiere si scopre che gli Sbrega li paga Mezzavita, e che l'indirizzo della prima consegna non è mai esistito.
4. **Cavalier Riposo (0044).** La voce gentile era lui. Propone un patto (vedi sotto), il giocatore salda il debito e arriva il bivio.
5. **Prati finti, lo 0002.** Si frega Riposo e si compra Mezzavita. Da qui il nemico ha i carri funebri, è molto paziente e molto offeso.

### Il patto e il bivio

Lo statuto di Mezzavita vieta l'acquisto ai concorrenti e ai debitori. A Riposo serve quindi un **prestanome senza debiti**. È lui a spiegare la regola, e questo dà un motivo per saldare i $500.000: **si scopre che Mezzavita si può comprare.**

Saldato il debito arrivano tre cose, in quest'ordine:

1. **La ricevuta.** "Pratica 4471 chiusa."
2. **La telefonata del 4472,** disperato: ha perso il carico e l'hanno licenziato. Il giocatore sa chi glielo ha strappato. Lui no.
3. **L'offerta di Mezzavita:** diventare **socio**, con il 10% del debito di ogni corriere rovinato, $50.000 a testa. L'offerta arriva anche a chi l'ha rapinata, perché una macchina non serba rancore: "Abbiamo calcolato che come socio ci costi il 38% in meno."

| Strada | Guadagno | Prezzo di Mezzavita |
| --- | --- | --- |
| Socio di Mezzavita, che vuole un complice | Veloce e senza rischi. Ogni incasso è un carico che cade, un buco nuovo sulla mappa e una persona che telefona. Il primo è il 4472 | Resta fermo |
| Con Riposo, che vuole un burattino | Più lento e pericoloso: si continua a rapinare i portavalori. Il 4472 aiuta | Scende a ogni colpo |

**Il prezzo.** Parte da $10.000.000 e cala a ogni colpo contro Mezzavita. Una rapina vale due volte: bottino e sconto. Lo sconto minimo e massimo si decide con le simulazioni.

**Il tradimento.** Alla firma il giocatore mette il proprio nome al posto di quello di Riposo.

**Stato.** Nel gioco dalla 0.20.0: numeri e regole in ADR-0001, «Quarto capitolo». Manca la firma, che appartiene al finale.

### Il finale

1. **La poltrona.** Nell'ufficio della direzione una poltrona dà le spalle alla porta. Gira lentamente, con musica tesa, e del capo non c'è traccia: c'è solo il gatto, seduto sulla tastiera. Approva licenziamenti da trent'anni. Battuta sul fondatore e il suo gatto, da tenere con le parole di Emanuele: "Lui di vita ne aveva mezza, il gatto altre 8..."
2. **La notifica.** "Benvenuto, Collaboratore 0000." Lo 0002 è lì accanto, la legge e capisce tre cose insieme: lo 0001 non era il capo, era il gatto, e sopra c'era un altro posto. Il gatto resta 0001, e la poltrona è sua.
3. **Il licenziamento.** Si licenziano le Risorse Umane, cioè lo 0002, e gli si chiede di valutare l'esperienza da una a cinque stelle.
4. **La scelta**, da proprietario:
   - **Spegnere l'app.** Silenzio, per la prima volta in tutto il gioco.
   - **Lasciarla fare.** Parte l'assunzione successiva.
   - **Cambiarle l'obiettivo.** Lo scrive il giocatore, e l'app lo prende alla lettera.

Il titolo si chiude da sé: da 4471 a 0000.

**Da risolvere in progettazione:** la terza scelta richiede un elenco di obiettivi o frasi libere interpretate senza servizi esterni, perché il gioco deve funzionare anche senza rete.

## Quartieri

Sempre più intatti, fino ai prati di Mezzavita. L'apocalisse resta: giustifica le strade vuote e tiene il gioco lontano dal confronto con i giochi di criminalità urbana. I quartieri vecchi restano visitabili e le loro attività rendono poco rispetto ai nuovi.

Ogni quartiere si riconosce da rovine, strada e luce insieme, non da una tinta soltanto. Tavole approvate da Emanuele il 30 dicembre 2026; sono tutti nel gioco, dal secondo in poi sulla pianta di una zona vera ([ADR-0006](0006-piante-da-citta-vere.md)).

| Quartiere | Edifici | Strada | Luce |
| --- | --- | --- | --- |
| 1 | Quasi tutti crollati | Crateri e detriti, solo disegnati: la guida non cambia | Polvere ocra |
| 2 | Metà in piedi, ponteggi, teli, finestre murate, gru ferme | Rappezzi e cantieri mai finiti | Grigia e fredda, dopo la pioggia |
| 3 | Capannoni, ciminiere, serbatoi, sulla pianta della Bovisa ([ADR-0006](0006-piante-da-citta-vere.md)) | Container e tubi sopra la carreggiata | Rosso ruggine e fumo |
| 4 | Funebre: marmo, colonnati, drappi neri. Al centro il cimitero, con le tombe da aggirare | Cipressi, urne e lumini ai lati | Tramonto viola |
| 5 | Perfetti e finti, prati | Asfalto nuovo, staccionate, aiuole e cartelloni | Da pubblicità, con il sole appeso |

Due luoghi hanno la stessa pianta ovunque, perché si trovino a colpo d'occhio, e cambiano solo aspetto:

- **Area di servizio abbandonata.** Una pensilina unica: Ines nel gabbiotto, l'attività acquistabile subito accanto. Le corsie si attraversano in fuga: un test verifica entrambi gli ingressi e almeno due uscite larghe.
- **Palazzo Bielle.** L'officina della Dottoressa Bielle e il garage del giocatore sono due box al piano terra dello stesso edificio.

Quantità e ordine di carcasse, barriere, lampioni e oggetti non cambiano fra una versione e l'altra dello stesso quartiere: i salvataggi li ricordano per posizione nell'elenco. Un test lo controlla. Se dove l'auto era parcheggiata ora c'è un muro, al caricamento si sposta nel posto libero più vicino.

| Varco | Prezzo, da tarare giocando |
| --- | --- |
| Primo, secondo | $5.000, $40.000. Già nel gioco |
| Terzo, quarto | circa $300.000 e $2.000.000. Nel codice come valori provvisori |
| Mezzavita | $10.000.000 |

## Garage

Le migliorie sono nel gioco dalla 0.8.0 e stanno in ADR-0001: arredo, cassaforte, ponte e saracinesca. Restano per dopo:

- **Secondo posto auto.** Arriva con il ritorno del fuoristrada, non prima. Le auto sono due, la berlina e il fuoristrada: nessun doppione.
- **Radio della polizia.** Dopo, senza data.
- **Rifugio per la notte.** Vedi il ciclo giorno e notte.

## Giorno e notte

Nel gioco dalla 0.19.0. Regole e cifre stanno in ADR-0001; qui restano le ragioni e i vincoli. Si è fatto perché cambia il gioco, non per il colore del cielo.

| | Giorno | Notte |
| --- | --- | --- |
| Lavori | Clienti onesti, consegne comuni. Più facili e pagati meno | Pompe Funebri, roba senza mittente. Più pericolosi e pagati meglio |
| Farsi vedere | Come oggi | A fari spenti si è meno visibili, ma si vede meno |
| Fosforescenza | Solo un effetto | Si nota da lontano: l'autolavaggio di notte ha un prezzo |
| Distributori | Aperti | Chiusi. Si fa il pieno prima del tramonto, oppure si succhia dai relitti |

- **Ritmo.** Circa 20 minuti di giorno e 10 di notte. Nessuna scadenza sui soldi.
- **Garage come rifugio.** Dormire fa passare la notte, oppure il giorno. È ciò che rende il garage fondamentale.
- **Chi aspetta fuori.** Di notte il ricettatore può appostarsi davanti al garage chiuso e fumare. Si vede solo dal monitor, non entra e se ne va da solo.

**Vincoli:**

1. Chi insegue si deve poter seminare sempre, anche di notte e con il rottame di serie. Si verifica con i piloti automatici.
2. Chi non ha ancora il garage deve poter superare la prima notte: nessun lavoro notturno obbligatorio e nessun agguato inevitabile.
3. Le luci non si aggiungono e non si tolgono: cambia solo l'intensità.

## Auto

- Il furto d'auto esiste solo nel lavoro su ordinazione. Si potrà estendere alle altre auto.
- Il fuoristrada recuperato, senza hardtop (vedi sopra).
- Tre pezzi nuovi, ognuno con il suo difetto e il suo quadrante:

Realizzati nella 0.21.0: le regole stanno in [ADR-0001](0001-il-gioco.md).

| Pezzo | Effetto | Prezzo da pagare |
| --- | --- | --- |
| Freni da tram | Frenata, con campanella | Nessuno: l'usura delle gomme è stata scartata |
| Protossido del dentista | Scatto | Sterzo nervoso. Bombola da "Ahi" ad "Ahahah" |
| Reattore a scorie | Premio della seconda città | Contatore Geiger e scia verde |

## Rimorchio e rivendita delle carcasse

Realizzato nella 0.15.0: le regole stanno in [ADR-0001](0001-il-gioco.md). Emanuele ha cambiato due punti del progetto iniziale il 30 dicembre 2026.

1. **Riparazione completa o solo estetica** al posto di pezzi buoni o scadenti e difetti da dichiarare. La scelta si vede sull'auto invece di leggersi in un modulo.
2. **Il karma** è l'auto stessa che muore di nuovo e il cliente che torna a cercare chi l'ha venduta, non un prelievo.

### Il ritorno del fuoristrada

Gancio da traino e arpione non si montano sulla berlina: solo sul fuoristrada del prologo.

- **Dov'è.** Dove è esploso. La carcassa resta lì per tutta la partita e la sua posizione è già nel salvataggio.
- **Quando.** Dopo l'acquisto del garage la Dottoressa Bielle fa notare che in fattura c'è "Veicolo $4.000": è stato addebitato, quindi è del 4471.
- **Come.** Si ripara sul posto, come il primo rottame, con pezzi più grossi e cari. Al primo avviamento Mezzavita rileva un veicolo deceduto in movimento.
- **Aspetto.** Hardtop tagliato, più rustico, nessun segno di Mezzavita: si deve capire a colpo d'occhio che non è più un mezzo aziendale.
- **Mestiere.** La berlina è veloce, per rubare e scappare. Il fuoristrada è lento e robusto, per rimorchiare, arpionare e sopportare le botte. Si cambia nel garage, e la scelta fa parte della missione.

**Vincolo:** il traino andava provato da solo, prima di costruirci il resto. Prova approvata il 30 dicembre 2026.

## Rampe: eliminate

Decisione di Emanuele del 30 dicembre 2026, sostituisce il progetto delle scorciatoie. Lui e i tester non le hanno praticamente mai usate, non davano un vantaggio e, prese di lato durante una fuga, costringevano a girarci intorno. Sono state tolte da tutti i quartieri.

## Un modo di giocare per quartiere

Ogni quartiere aggiunge un modo di guidare e di guadagnare, non solo prezzi più alti. I primi due sono nel gioco e stanno in ADR-0001.

| Quartiere | Che cosa aggiunge |
| --- | --- |
| Terzo, fratelli Sbrega | Arpione, sabotaggio e rapina |
| Quarto | Il patto con il Cavalier Riposo e il bivio, più lavori combinati: per esempio il corteo funebre con qualcuno che vuole rubare la bara |
| Quinto, il ricco | I carri funebri di Riposo alle calcagna, fino all'acquisto della sede |

### L'arpione

Deciso per il terzo quartiere. Tira via i pacchi dal tetto degli altri fuoristrada.

- **Un tasto solo.** Ci si affianca o ci si mette dietro e il gancio prende da sé. Niente mira e niente cavo da gestire: tirare e mollare il cavo è già stato provato e bocciato.
- **Si strappa guidando.** Una frenata o una sterzata e il pacco vola giù.
- **Poi si sceglie:** raccoglierlo e scappare, o lasciarlo bucare la strada. Il secondo caso è il **sabotaggio**: si fa ad altri corrieri quello che nel prologo è stato fatto al 4471. Il telefono non commenta.
- **È un pezzo dell'auto.** Si compra dagli Sbrega: argano, cavo e uncino sono quelli già visti sulla loro auto nel prologo. Si monta solo sul fuoristrada e si vede. Assorbe la vecchia idea della piccola gru.

**La rapina.** Colpo ai corrieri di Mezzavita che portano denaro: una grossa somma in contanti, due auto di scorta alle calcagna, soldi al sicuro solo in garage. Il bottino pesa e rallenta, quindi chi prende di più rischia di più. Anche le scorte si devono poter seminare.

**Modello.** I furgoni portavalori a licenza libera trovati erano a pagamento o troppo pesanti (100.000 triangoli). Il blindato è il telaio del fuoristrada già in uso, segato alla cintura, con una cassa costruita nel codice: nessuna licenza nuova.

**Stato.** Gancio, sabotaggio e rapina sono nel gioco dalla 0.16.0: regole e cifre in [ADR-0001](0001-il-gioco.md).

## Attività

Dalla 0.9.0 ce n'è una diversa per quartiere: autolavaggio, Pony Pizzo e ricambi «recuperati» sono nel gioco e stanno in ADR-0001. Marchi e nomi reali sono esclusi.

**Quarto quartiere: noleggio con estorsione.** Nel gioco dalla 0.20.0. Rende più di tutte. Il cliente riporta l'auto e scopre un graffio che c'era già. Ogni tanto uno non la riporta e va recuperata di persona: è un lavoro facoltativo, senza scadenza, e chi lo ignora perde solo quell'incasso.

**Quinto quartiere: nessuna attività.** Lì si compra Mezzavita.

## Ordine dei lavori

1. Giudizio di Emanuele sulla 0.11.0, poi i tester.
2. Carcasse, ritorno del fuoristrada con il secondo posto auto, ciclo giorno e notte: tutto fatto. Prima, la prova isolata del traino.
3. Radio della polizia.
4. Terzo quartiere: prova isolata dell'arpione, poi sabotaggio e rapina.
5. Quarto quartiere: bivio, noleggio, corteo a rischio, carro funebre, freni del rottame. Fatto nella 0.20.0.
6. Accorpare gli oggetti fermi: meno di 800 chiamate di disegno per fotogramma, aspetto invariato. Fatto nella 0.20.1, numeri in ADR-0004.
7. Pezzi unici dai Ricambi del terzo quartiere (campanella dei freni da tram, protossido, reattore a scorie) e un cruscotto diverso per mezzo: quello attuale rattoppato per il rottame, da camion per il fuoristrada con peso al traino e casseforti, radica, ottone e livella per il carro. Fatto nella 0.21.0.
8. Consegne lunghe tra quartieri diversi, con il ricettatore locale all'arrivo.
9. Attività nuove: friggitoria (pieno gratis anche di notte, ma l'odore ti fa trovare prima), radio pirata (chi insegue sempre sulla mappa), centro revisioni (i clienti truffati non inseguono più).
10. Quinto quartiere e finale.

Le mappe restano della dimensione attuale. Il traffico è un'idea da valutare dopo il punto 6.

Senza data: clan rivali, parte a piedi, figure umane, manifesti nelle strade.

## Conseguenze

- Ogni nuova fonte di denaro va provata con i piloti automatici, anche quello maldestro, prima di arrivare ai giocatori.
- I prezzi crescono di circa otto volte per capitolo: le cifre devono restare leggibili sul telefono.
- Più auto e più quartieri aumentano il salvataggio. Il formato cambia versione solo se quello vecchio perde senso.
