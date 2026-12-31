# ADR-0001: il gioco

29 dicembre 2026 · **Stato: accettato** · Aggiornato con la versione 0.9.1

Il gioco si chiama **Contractor 4471**. Il titolo è la matricola del protagonista. Disponibilità del nome, marchi e domini non sono stati verificati.

Questo documento descrive il gioco com'è. La direzione futura e la parte di storia non ancora raccontata sono in [ADR-0005](0005-direzione.md).

## Contesto

Il gioco parte da quattro vincoli, nati dalle prove di un primo esperimento oggi abbandonato: grafica realistica, percorsi brevi, guida divertente anche senza obiettivo, niente combattimenti.

## Il gioco in breve

Il giocatore è il Collaboratore 4471 di Mezzavita, un'app di consegne che è anche una banca. Perde un carico di scorie, viene licenziato e si ritrova con un debito che non può pagare. Rimette in moto un rottame, lo migliora, mette insieme i contanti per corrompere una guardia e cambia quartiere.

Il tono è commedia nera. Il protagonista è muto, senza nome e di sesso non dichiarato. Tutti gli danno del tu, Mezzavita compresa: la sua freddezza sta nel tono, non nel pronome (Emanuele, 30 dicembre 2026, su segnalazione dei tester; prima alcuni usavano il Lei). Vale per messaggi, menu, insegne e README. Mezzavita scrive "Collaboratore", al maschile, a chiunque: il modulo prevede un campo solo.

## Regole generali

| Tema | Decisione |
| --- | --- |
| Mondo | Quartieri post-apocalittici piccoli e fitti. Il primo è fatto a mano e uguale per tutti, gli altri nascono da un seme e sono un po' più intatti |
| Giocatori | Uno |
| Guida e visuale | Arcade, con traversi al freno a mano. Prima o terza persona, a scelta |
| Negozi | Si compra senza scendere dall'auto: sportello su strada, oppure garage in cui si entra |
| Telefono | Quello aziendale, mai disattivato: mappa, lavori, banca, stato dell'auto, messaggi. In un angolo dello schermo e, identico, sul cruscotto |
| Orientamento | Mappa sul telefono, che ruota con l'auto; mappa intera con i nomi delle vie nel menu. Chi insegue compare solo se è in vista |
| Combattimenti | Nessuno. Gli unici strumenti sono paraurti e strada |
| Scadenze | Nessuna sui soldi: né interessi né prelievi né conti alla rovescia. Solo le singole consegne hanno un tempo |
| Istruzioni | Una riga alla volta, su quello che si sta facendo. Spariscono quando non servono e si possono spegnere |

## Primo capitolo

1. **La consegna.** Si parte sul fuoristrada aziendale con una cassa di scorie sul tetto e un indirizzo sul telefono. Un'auto si incolla dietro, aggancia la cassa con un arpione, sorpassa e sparisce: riesce sempre, comunque si guidi, anche da fermi (`tools/prova-prologo.ts`). Sulla portiera si legge 0903 e nessuno lo commenta. La cassa apre un buco che resta nella strada per tutta la partita. Lo scoppio spegne il motore: si riparte con lo stesso gioco di tempo del rottame, ma mai prima che gli Sbrega siano fuori vista. Chi non ci riesce riparte da solo dopo 18 secondi. Intanto arriva il licenziamento.
2. **Il licenziamento.** Mezzavita sbaglia matricola e poi si corregge. Attilio telefona subito: ha un'auto da indicare e due pezzi da vendere.
3. **Il rottame.** Servono batteria e carburatore. Attilio li ha entrambi, da pagare o da rubare; Ines vende il carburatore. All'inizio i soldi bastano per un pezzo solo.
4. **Il botto.** Quando il rottame parte e si allontana, Mezzavita fa esplodere il fuoristrada e manda la fattura: $500.000.
5. **La gavetta.** Consegne, furti, pezzi, garage, autolavaggio.
6. **Il varco.** La guardia vuole $5.000 in contanti. Pagata una volta, il cancello resta aperto nei due sensi.

## Economia

I numeri stanno in `src/sim/trade.ts` e `src/sim/parts.ts`.

| Tema | Regola |
| --- | --- |
| Debito | $500.000: veicolo 4.000, buco 96.000, scorie 150.000, danno d'immagine 249.999, messaggio 1. È fatto per non essere estinto con il lavoro. Non blocca nulla |
| Prelievo | $100, $500, $1.000, $5.000 e $10.000, secondo il quartiere. Un tasto preleva solo quello che manca per la guardia, e se il conto non basta dice quanto manca |
| Contanti | Non lasciano traccia. Dal secondo inseguimento col rottame, chi viene preso ne perde un terzo, un sesto con le grate |
| Conto | Unico in tutti i quartieri e al sicuro. Mezzavita trattiene il 10% su paghe accreditate e versamenti |
| Onesto o no | Garage e attività si pagano solo dal conto. Guardia, ricettatori e officina solo in contanti |
| Consegna | Paga media circa $115 nel primo quartiere, tempo dal ritiro circa 50 secondi. In ritardo vale la metà; ogni urto toglie il 10%, fino a metà |
| Vendere il pacco | Ines lo paga 1,8 volte una consegna normale, qualunque sia il sovrapprezzo del lavoro. Conta come consegna disonesta |
| Garage | $500 dal conto. I contanti lasciati lì non li ruba nessuno, entro un limite, e dormendo si segna un momento a cui tornare. Il salvataggio automatico resta attivo ovunque |
| Limite in garage | Metà del prezzo del varco del quartiere; una volta e mezza con la cassaforte. Primo quartiere $2.500 e $7.500, secondo $20.000 e $60.000. Riguarda solo ciò che si lascia lì, mai i contanti addosso né il conto |
| Autolavaggio | $800 dal conto. Incassa $100 al minuto fino a $800, poi aspetta. Si ritira passandoci. Chi lo attraversa esce fosforescente per un minuto: è solo un effetto, chi insegue non ne tiene conto |
| Attività | Una diversa per quartiere, sempre accanto a Ines nell'area di servizio. Lavorano mentre si gioca, anche dove non si è. Dettagli sotto |
| Varchi | $5.000 dal primo quartiere, $40.000 dal secondo. Gli altri sono in ADR-0005 |
| Secondo quartiere | Paghe, refurtiva e attività valgono 6 volte quelle del primo. I pezzi costano uguale |

Ogni quartiere conserva garage con migliorie e scaffale, attività, ricettatore e buchi. Seguono il giocatore auto, contanti, conto, debito e stelle.

### Attività

Le regole stanno in `src/sim/business.ts`. Prezzo, incasso e tetto seguono il costo della vita; la cassa si riempie in otto minuti di gioco, poi aspetta senza scadenze.

| Quartiere | Attività | Prezzo | Al minuto | Cassa piena | Effetto proprio |
| --- | --- | --- | --- | --- | --- |
| 1 | Autolavaggio radioattivo | $800 | $100 | $800 | L'auto brilla per un minuto |
| 2 | Pony Pizzo | $4.800 | $600 | $4.800 | Svuota le casse al posto del giocatore |
| 3 | Ricambi «recuperati» | $36.000 | $4.500 | $36.000 | Ogni dieci minuti mette da parte un pezzo |
| 4 | Autonoleggio, «il graffio c'è già» | $360.000 | $45.000 | $360.000 | Ogni tanto un cliente si tiene Berto, l'auto che parla |
| 5 | Nessuna | | | | Lì si compra Mezzavita |

- **Pony Pizzo** trattiene il 20% e versa il resto sul conto. Nei quartieri superati passa da solo quando la cassa è piena, ovunque si trovi il giocatore, ma non durante una fuga. Nel quartiere più avanzato raggiunto passa solo quando si conclude un lavoro, e prende ciò che c'è in cassa. Chi ritira prima, di persona, prende tutto in contanti.
- **Perché due regole.** Il quartiere più avanzato è quello di cui si sta pagando il varco: lì il denaro deve venire dal gioco, non dall'attesa. Gli incassi dei quartieri superati sono piccoli rispetto al varco successivo: nel terzo, al massimo $560 al minuto contro $300.000.
- **Il pezzo da parte** è al massimo della qualità, sceglie ciò che manca e si monta gratis. Vale in alternativa $13.500 in contanti; a chi ha già tutto tocca una rarità da rivendere. Ne aspetta uno alla volta e bisogna andare a prenderlo.
- **Partite precedenti alla 0.9.0.** Gli autolavaggi del secondo e del terzo quartiere diventano l'attività nuova, con la cassa intatta. Nel quinto si rimborsano prezzo e incasso sul conto.

### Migliorie del garage

Si pagano dal conto, una alla volta, senza scendere dall'auto, e si vedono tutte. Nei quartieri successivi i prezzi seguono il costo della vita e si riparte da un arredo migliore. Le regole stanno in `src/sim/den.ts`.

| Miglioria | Prezzo | A che cosa serve | Che cosa si vede |
| --- | --- | --- | --- |
| Arredo, tre passi | $300, $800, $1.500 | A niente | Dal materasso per terra al divano, alle luci, al neon "4471" |
| Cassaforte | $900 | Triplica i contanti che il garage può tenere | Dal barattolo del caffè alla bara con lo sportello blindato, portata dal Cavaliere. Nessuno chiede che cosa contenesse |
| Ponte | $1.200 | Si montano e smontano i pezzi in casa. Quelli tolti restano sullo scaffale di quel garage | Ponte, attrezzi alla parete, pezzi sullo scaffale |
| Saracinesca blindata | $1.800 | In fuga si chiude da sola alle spalle e chi insegue resta fuori a bussare | Da lamiera storta a porta blindata |

- **La saracinesca non vince da sola.** Comincia a scendere solo se chi insegue è ad almeno 10 metri e impiega poco più di un secondo. Se arriva prima si blocca aperta, e il garage diventa una trappola. Fuori dal garage gli inseguitori non cambiano.
- **Da calmi si chiude sempre.** Con qualunque serranda, mezzo secondo dopo essersi fermati lì dentro; un pedale la riapre. Da chiusi si guarda un monitor: una telecamera a infrarossi sopra l'ingresso mostra la strada vera, a otto fotogrammi al secondo e con pochi disturbi: bianche le auto col motore acceso, tiepidi i relitti, scuro l'asfalto. Si deve capire a colpo d'occhio chi c'è fuori. Serve a non uscire mentre passa qualcuno. Con la serranda di serie, se comincia una fuga, si riapre: la sicurezza è solo un'impressione. La ripresa si disegna solo da chiusi, con un materiale solo e senza luci.
- **La cassaforte non blocca nessuno.** Un test verifica, per ogni quartiere, che con la cassaforte ci stiano almeno il prezzo del varco e quello di qualunque acquisto in contanti. Un salvataggio con più contanti del limite non perde niente: non ne entrano altri.

**Misure.** Con `tools/prova-fuga.ts` le fughe vinte sono 18 e 15 su 60 nelle due prove di riferimento, contro 17 e 16 della 0.7.0: la differenza viene da una rampa spostata in piazza, non dal garage. Con `tools/prova-porta.ts` la porta si chiude nella maggior parte degli ingressi con più di 14 metri di vantaggio e quasi mai sotto i 10.

**Durata misurata con piloti automatici.** Primo varco (`tools/prova-partita.ts`): 58-111 minuti di gioco e 43-67 consegne, sei partite su sei concluse. Secondo varco (`tools/prova-secondo.ts`): 27-42 minuti e 35-45 lavori, con strategie oneste, disoneste e miste, sei su sei. Onesto e disonesto si equivalgono. Non sono misure su persone, che di solito impiegano di più.

## Orientarsi

C'è sempre al massimo una destinazione. La decide il lavoro in corso: il punto di ritiro o di consegna, l'officina se si traina una carcassa, il garage se si trasporta una cassaforte. Senza lavori la sceglie il giocatore dal telefono, nella pagina della mappa, e si spegne all'arrivo. Durante una fuga resta solo quella di un pacco da consegnare.

- **Percorso sulla mappa**, lungo le strade, con i metri che mancano.
- **Il punto d'arrivo non sparisce mai**: fuori dal riquadro resta sul bordo, nella direzione giusta.
- **Un fumogeno sul posto**, più alto dei tetti. Non aggiunge luci e si dirada sotto i cinquanta metri. Le auto in movimento non ce l'hanno.
- Niente frecce a schermo: provate e bocciate.

## Giorno e notte

| | |
| --- | --- |
| Durata | 20 minuti di giorno (7-19), 10 di notte (19-7), passaggio graduale di circa due minuti e mezzo |
| Quando comincia | Alle 14 del giorno in cui ci si può permettere il garage. Prima è sempre giorno |
| Orologio | Accanto alla batteria, rosso negli ultimi due minuti e mezzo prima del buio |
| Lavori notturni | Due su tre, dal ricettatore alle Pompe Funebri: pagano la metà in più. Quello tranquillo di Mezzavita c'è sempre, a prezzo normale |
| Roba senza mittente | Di notte non ha scadenza, ma al ritiro parte un inseguimento. Chi si fa prendere perde il pacco, non i soldi |
| Fari spenti | Si è visti al 43% della distanza |
| Autolavaggio | Di notte chi brilla è visto al 125% della distanza, a fari accesi o spenti |
| Distributore | Chiuso di notte. Resta il tubo |
| Dormire | In garage, fino al prossimo cambio di luce. Le attività non incassano |
| Chi aspetta fuori | A garage chiuso: la prima notte di sicuro, poi una su due. Fuma da 38 a 62 secondi. A uscire subito insegue, ma è stanco |

Nessuna scadenza sui soldi e nessun lavoro notturno obbligatorio.

La batteria del telefono misura il completamento del gioco, dal 3% al 100%: rottame in moto 5, per ognuno dei primi quattro quartieri garage 2, attività 2 e varco 8, fuoristrada 4, gancio 4, debito fino a 16 in proporzione, acquisto di Mezzavita 20. Finché il finale non c'è, si ferma prima. Con il ciclo giorno/notte le si affiancherà un orologio.

## Reputazione

Stelle da corriere, sempre visibili sul telefono, disegnate a mezze stelle. Si comincia da due e mezza. La reputazione è una sola: segue il giocatore in tutti i quartieri, in avanti e all'indietro, e non si azzera mai. Da lei dipendono gli incarichi, e un azzeramento a ogni varco toglierebbe valore a come si è giocato.

- **È simmetrica.** Una consegna vale mezza stella e un contratto una intera: in su se è onesto, in giù se non lo è. Ogni lavoro concluso si vede, da qualunque punto si parta.
- **Due strade che rendono uguale.** Ogni fascia ha un vantaggio e un prezzo, e lo dice una riga di conti, non una predica.
- **Si legge prima.** Ogni offerta mostra le stelle che sposta; scegliendola, il telefono dice che cosa si apre o si perde. Al cambio di fascia arriva un messaggio.

| Stelle | Che cosa si apre |
| --- | --- |
| Da 4 in su | Clienti fidati: pagano il doppio, solo sul conto. Mancia del 15% su ogni consegna intera e puntuale. Pieno scontato del 20% |
| In mezzo | Clienti comuni |
| Da 1 in giù | Lavori senza mittente al doppio, solo in contanti; dal secondo quartiere le Pompe Funebri Rapide. Il ricettatore vende con lo sconto e la refurtiva vale il 30% in più, come i pacchi venduti a Ines. La benzina costa il 25% in più |

- Una consegna di Mezzavita c'è sempre, per chiunque.
- Rubare a un ricettatore non muove le stelle. Nemmeno andare male: un pacco esploso o perso costa la paga, non la reputazione.
- Chi alterna onesto e disonesto resta nel mezzo e non apre nessuna delle due porte. È l'unico freno previsto, e lo controlla una prova automatica.

## Lavori

Il telefono ne propone tre, mai due dello stesso tipo: uno tranquillo di Mezzavita, uno storto o speciale, uno che dipende dalle stelle. Il lavoro speciale appena fatto non torna subito, nemmeno quello che dipende dalle stelle. Una riga sotto le offerte dice che cosa si apre salendo e scendendo.

Ogni lavoro chiede di guidare in modo diverso, si fa senza scendere dall'auto e mostra al massimo una barra.

| Lavoro | Dove | Come si gioca |
| --- | --- | --- |
| Pacco fragile | Primo quartiere, dopo tre consegne | Nitroglicerina o torta della nonna. La paga, circa doppia, cala con botte, frenate e curve secche. La nitroglicerina può finire male |
| Destinatario che cambia | Come sopra, senza preavviso | A metà strada un altro indirizzo offre il doppio. È la scelta tra onesto e disonesto |
| Pacco conteso | Dopo la prima fuga riuscita | Il ricettatore lo vuole e attacca per primo. Insegue con meno impegno di quando si ruba a lui |
| Recupero crediti | Secondo quartiere, subito | Tre tamponamenti al debitore, che ha lo stesso debito del giocatore. Poi si sceglie: riscuotere per Mezzavita, tenere la mancia (una stella in meno) o lasciarlo andare (una in più). Mezzavita non recensisce: riscuotere non muove le stelle |
| Pompe Funebri Rapide | Secondo quartiere, da una stella in giù | Spingere un'auto contro la città senza che sembri voluto. Le cariche violente riducono il compenso |
| Trasporto del caro estinto | Secondo quartiere, dopo tre contratti | Bara sul tetto e due auto di parenti dietro. Sotto i 45 km/h e senza inchiodare. Con il V8 da carro funebre il 30% in più |
| Auto su ordinazione | Secondo quartiere, dopo tre contratti | Rubare un fuoristrada di Mezzavita e portarlo intero al ricettatore. L'antifurto lo spegne se resta a lungo sotto i 30 km/h. In alternativa si vende a pezzi da Bielle o si tiene in garage |

| Corteo a rischio | Quarto quartiere | Come il caro estinto, con una sola auto di parenti. A un quarto di strada la concorrenza prova a portarsi via la bara: durante la fuga il limite di velocità è sospeso, i parenti si fermano e poi raggiungono |
| Recupero di Berto | Quarto quartiere, facoltativo | Riprendersi l'auto a noleggio dal cliente e riportarla. Non scade; finché manca, l'attività incassa lo stesso ma non ne presta un'altra |
| Carro funebre | Quarto quartiere, dal Cavaliere | Tre carichi in un giro. Vedi «Quarto capitolo» |

Chi insegue deve potersi seminare anche con il rottame di serie. Dal secondo quartiere il ricettatore migliora l'auto insieme al giocatore: ogni miglioria oltre il minimo richiesto per la fuga gli dà un po' di velocità, spinta e intuito, fino a quattro passi. Attilio non cambia. I piloti automatici con l'auto al massimo si salvano con frequenza simile nei due casi. Il pacco conteso e la caccia a chi ha in tasca i soldi del varco sono gli unici casi in cui il ricettatore attacca per primo.

## L'auto

Il rottame parte lento e cresce. Ogni pezzo montato si vede sulla carrozzeria e quelli grossi portano il proprio quadrante nell'abitacolo.

| Pezzo | Effetto |
| --- | --- |
| Motore, gomme, ammortizzatori, freni | Quattro gradi. Il massimo di gomme e ammortizzatori arriva dal secondo quartiere |
| Freni | Di serie, di un'altra marca, da autobus, da tram: 14.500, 17.500, 21.000 e 26.000 N. Il primo grado è il rottame di sempre, la guida approvata non cambia. Quelli da tram non si comprano: li recuperano i Ricambi del terzo quartiere |
| V6 da ambulanza | Spinta. Si scalda e va lasciato riposare. L'elettrocardiografo accelera quando chi insegue è vicino |
| V8 da carro funebre | Velocità massima, peso. Contagiri con zona rossa "eterno riposo" |
| Turbo da macchina per espresso | Allungo in ritardo. Manometro da bar |
| Rollbar, grate, paraurti davanti e dietro | Rigidità, meno contanti persi, meno danni subiti e più danni fatti |

### Benzina

Restare in un quartiere costa, ma non lascia mai a piedi. Le cifre stanno in `src/sim/fuel.ts`.

| Situazione | Regola |
| --- | --- |
| Pieno | Dura 15-20 minuti di guida normale. Meno correndo, molto meno con il V8 e il turbo |
| Prezzo | Mezza consegna, circa $55 nel primo quartiere, e cresce con le paghe; varia con le stelle. Da Ines, in contanti o dal conto, senza commissione. Se i soldi non bastano si mette ciò che c'è |
| Riserva | Sotto il 20%: spia e messaggio di Mezzavita. Basta per un lavoro e per arrivare al distributore |
| Serbatoio vuoto | L'auto procede piano e tossendo, ma non si ferma. Durante una fuga il vuoto non ha effetto |
| Senza soldi | Con il tubo si succhia gratis dai relitti, solo in riserva e una volta per relitto |
| Cambio di quartiere | Si arriva sempre in riserva, in entrambi i versi: tornare al primo quartiere per il pieno a poco prezzo non conviene |
| Fuoristrada | Nel primo quartiere la benzina è di Mezzavita. Quello rubato consuma come le altre auto |

Una partita salvata prima di questa regola riparte con il pieno.

## Fuoristrada recuperato, traino e carcasse

La prova isolata del traino è stata approvata da Emanuele il 30 dicembre 2026.

| Regola | Valore |
| --- | --- |
| Recupero | Nel primo quartiere, dopo l'acquisto del garage. Tre pezzi da Bielle, $850 in tutto (motore $450, ruote $250, impianto $150), da montare dove il fuoristrada è esploso |
| Appena resuscitato | Resta bruciato e fumante, va intorno ai 60 km/h e non ha il gancio. Bielle lo ripara in accettazione per $400 (nel primo quartiere), contanti o conto, e il gancio lo monta lei. Il navigatore porta lì da solo |
| Aspetto | Hardtop segato alla linea di cintura, rollbar, lamiera cotta, gancio |
| Aggancio | Un tasto, da quasi fermi e di coda, entro circa tre metri da una carcassa. Lo stesso tasto sgancia, anche in corsa |
| Guida | La carcassa è un rimorchio vero: pesa, spinge in frenata, si piega in retromarcia, urta. Velocità massima circa 110 km/h contro 158 |
| Consumo | 35% in più, solo mentre si traina |

Il traino non si salva: al caricamento la carcassa è sganciata dov'era.

### Accettazione

Davanti all'officina è dipinto un rettangolo in strada. Ci si ferma lì con la carcassa dietro, senza entrare nel garage. Più avanti c'è il posto «Vendesi, causa decesso», dove l'auto riparata resta esposta. Entrambi sono calcolati dalla pianta (`findDesk` e `findStand` in `ward.ts`).

| Scelta | Quanto costa | Quanto rende | Stelle |
| --- | --- | --- | --- |
| Lasciarla a Bielle | Niente | $50 più $0,80 per metro in linea d'aria dal punto di aggancio; il 60% se non ha pezzi da smontare | Nessun effetto |
| Ripararla tutta | $120 | 1,6 volte quanto pagherebbe Bielle, più $120 | Mezza in più |
| Solo stucco e vernice | $30 | Lo stesso prezzo: da fuori non si distingue | Mezza in meno |

Le cifre si moltiplicano per il quartiere. Si espone un'auto alla volta. Si vende dopo circa un minuto, quando nessuno la guarda, e i contanti aspettano da Bielle senza scadenze.

**Il karma.** Due o tre minuti dopo la vendita di un'auto solo truccata, appena non ci sono lavori in corso, il cliente viene a cercare chi l'ha venduta. Sulla mappa è la K, di karma. Si semina come gli altri, con un'auto più debole di quella dei ricettatori. La sua è morta per strada: è di nuovo una carcassa, da rimorchiare e rivendere. Dal conto non si preleva niente.

**Le carcasse non finiscono.** Per ognuna portata via, dopo sette minuti ne compare un'altra allo stesso posto, mai in vista e mai più di quante ce n'erano all'inizio. È l'auto di un altro corriere rovinato da Mezzavita, con la matricola sulla portiera e un messaggio che dice in che via si trova.

### Cambio auto

| Dove | Prezzo |
| --- | --- |
| Garage di proprietà | Gratis, sempre |
| Accettazione, l'altra auto è nello stesso quartiere | $20, moltiplicati per il quartiere |
| Accettazione, l'altra auto è in un altro quartiere | Il doppio, una volta sola: da lì in poi l'auto sta nel quartiere nuovo |

Si paga in contanti o, se non bastano, dal conto. Il prezzo serve a rendere desiderabile il garage. Al varco si passa sempre con il rottame.

### Gancio da tetto

La prova isolata è stata superata il 30 dicembre 2026. Tutto sta in `src/sim/claw.ts`.

Lo vendono i fratelli Sbrega a $27.000 (600 per il quartiere) a chi ha rimesso in piedi il fuoristrada. Funziona dal terzo quartiere in poi. Entro 17 metri, davanti o di fianco, un tasto lancia e il gancio prende da sé; lo stesso tasto molla. Il carico si strappa guidando: una frenata o una sterzata.

| Uso | Come va | Rende (terzo quartiere) | Stelle |
| --- | --- | --- | --- |
| Corriere qualunque | Ne passa uno alla volta. Il pacco si raccoglie e si semina chi lo portava, oppure si lascia lì e buca la strada | $7.650 se si raccoglie, niente se si lascia | Mezza in meno |
| Sabotaggio, dal telefono | Il pacco va lasciato per terra: gli Sbrega pagano il buco. Raccogliendolo il lavoro salta e resta il pacco | $13.500 | Una in meno |
| Il blindato, dal telefono | Ogni strappo stacca una cassaforte, fino a tre. Due auto di scorta inseguono dal primo aggancio | $18.000 a cassaforte | Una in meno |

**Il blindato.**

- Ogni cassaforte pesa 220 kg e toglie il 14% della potenza: la terza è una scelta, non un regalo.
- Le scorte si seminano una alla volta, restando fuori vista tre secondi e mezzo. Fermarsi con loro addosso per due secondi e mezzo costa le casseforti, mai i contanti in tasca.
- Il bottino si incassa nel proprio garage. Senza garage lo aprono gli Sbrega, che ne danno il 70%.
- Finché si scappa non si salva, non si rinuncia e non si accettano altri lavori.
- Con i piloti di `tools/prova-rapina.ts` si torna a casa 5 volte su 6 puntando a una cassaforte e 2 su 6 puntando a due o tre. Sono poche prove: indicano l'ordine di grandezza.

**Trama.** Il corriere col 4472 sulla portiera è il primo che si incontra finché non gli si strappa il carico, e il gioco non lo commenta. Nelle prime due rapine portate a termine si trovano due fogli: la fattura degli Sbrega a Mezzavita e la nota sull'indirizzo che non esiste.

**Sabotaggio e carcasse.** L'auto del corriere rovinato anticipa la prossima carcassa che deve ricomparire.

Una voce del menu porta subito alla rapina: è temporanea e va tolta prima dei tester.

Strumenti: `prova-traino.ts` traina le carcasse fino all'officina, `prova-gancio.ts` prova il gancio, `prova-rapina.ts` la rapina, `prova-fuga.ts` con `CLIENTE=1` prova il cliente truffato.

### Telefono: auto e lavori

- La pagina «Auto» mostra lo stato del rottame, anche mentre si guida il fuoristrada: tre tacche per motore, gomme, ammortizzatori e freni, gli accessori montati o mancanti e il prossimo pezzo, con il prezzo. Consiglia il meno caro fra quelli che il quartiere vende, oppure ricorda che c'è di meglio sullo scaffale.
- Nella pagina «Lavori» ogni offerta ha un'icona, diversa per ogni tipo e riconoscibile dalla forma: `src/ui/jobIcons.ts`.

### Cruscotto e messaggi

- Il cruscotto sostituisce la velocità in cifre, in basso a destra: lancetta della velocità, contachilometri, benzina e tre spie. Ogni mezzo ha il suo, nello stesso spazio (`src/ui/cluster.ts`). Il contagiri resta nell'abitacolo, con il V8.
- Le spie seguono le ammaccature: carrozzeria dal 30%, gomme dal 55%, motore dall'80%. Quella del motore lampeggia se il V6 è surriscaldato. Una quarta spia, verde, dice se i fari sono accesi: si spengono anche di giorno, ma solo di notte cambia quanto ti vedono. Le gomme non hanno un'usura propria.
- Rottame: quello originale, con nastro e lamiera di recupero. Il protossido aggiunge la bombola, da «Ahi» ad «Ahahah»; il reattore mette il Geiger al posto della benzina.
- Fuoristrada: lamiera e rivetti, benzina a tacche, peso al traino in chili e tre caselle per le casseforti a bordo. Finché è di Mezzavita, una targa lo ricorda.
- Carro funebre: radica e ottone, un segno rosso sulla velocità oltre la quale si viene notati e una livella che si sposta in curva. La livella è solo un'indicazione.
- Auto degli altri (Berto e quelle su ordinazione): il cruscotto di serie, senza niente di personale.
- La spia dei fari è la stessa funzione per tutti.
- I messaggi compaiono in alto al centro, uno alla volta. Non coprono la mappa e durante una fuga aspettano. Lo storico è nel telefono.

I tre pezzi unici non si comprano. Li mettono da parte i Ricambi del terzo quartiere, uno ogni dieci minuti e in quest'ordine: freni da tram, protossido, reattore. Regole in `parts.ts`, `job.ts` e `fuel.ts`.

| Pezzo | Che cosa fa | Che cosa costa |
| --- | --- | --- |
| Freni da tram | Frenano più di tutti gli altri e suonano la campanella nelle frenate forti, al massimo una volta ogni sei secondi | Niente: l'usura delle gomme prevista in ADR-0005 non c'è, perché le frenate sono già state approvate così |
| Protossido del dentista | Tasto X o LB: tre secondi con il 50% di potenza e il 25% di spinta in più. Quattro dosi a bombola | Lo sterzo trema per tutta la dose. La ricarica è dalla Dottoressa Bielle, $40 per il costo della vita |
| Reattore a scorie | Il rottame non consuma più benzina | Lascia una scia verde: chi insegue ti tiene per 5,25 secondi dopo averti perso di vista, invece di 3,5. Di notte ti vedono anche a fari spenti. Pesa 120 kg e si smonta solo con il ponte del garage |

Il contatore Geiger ticchetta di più sotto sforzo e con l'auto ammaccata. È un indicatore, non un danno.

I motori e il turbo si montano solo dalla Dottoressa Bielle, ex veterinaria. Tutte le combinazioni devono restare guidabili: lo controlla un test.

## Quarto capitolo

Regole in `src/sim/patto.ts`, `carro.ts` e `berto.ts`.

### Il bivio

Saldato il debito, Riposo spiega che Mezzavita si può comprare e che gli serve un nome pulito; subito dopo Mezzavita offre di diventare soci. Si sceglie una volta sola, dal Cavaliere o in banca.

| Strada | Effetto |
| --- | --- |
| Con Riposo | Mezzavita parte da $10.000.000 e cala di $100.000 per cassaforte e di $40.000 per corriere rimasto senza carico, fino a $7.000.000. Nelle rapine il 4472 ferma una delle due scorte |
| Socio | Ogni lavoro concluso rovina tre colleghi: $150.000 sul conto, un cratere nuovo e una telefonata. I blindati e i corrieri non si toccano più, e il prezzo resta fermo |

Stima sulla carta, non ancora provata giocando: circa due ore per entrambe le strade.

### Il carro funebre

Terzo mezzo, prestato dal Cavaliere a chi arriva col rottame. La berlina scappa, il fuoristrada traina, il carro passa inosservato.

- Porta tre carichi chiusi: botte e curve non li rovinano. Ogni consegna si paga in contanti, poi si restituisce il carro.
- Un controllo di Mezzavita gira per il quartiere, visibile sulla mappa con la E. Sotto i 45 km/h guarda e basta; se vede correre, la copertura cala e in un paio di secondi salta. Fuori dalla sua vista si può correre.
- Di notte un funerale insospettisce anche piano.
- Pesa 1.950 kg, frena e gira peggio del rottame. Se scappa e viene preso si perdono i carichi rimasti, non il rottame.
- È la stessa berlina delle altre, con la cassa costruita in codice (`src/render/hearseView.ts`). Occupa il posto del fuoristrada nella simulazione: non servono altre auto né altre luci.

Piloti automatici di giorno (`prova-carro.ts`): sempre piano da 53 a 422 secondi, correndo solo fuori vista da 119 a 224, sempre a tavoletta un giro su tre finisce in fuga. Di notte finisce sempre in fuga.

### Berto

L'auto a noleggio commenta la guida per iscritto, al massimo una frase ogni sei secondi e mezzo. Durante una fuga parla meno.

## Ricettatori

Uno per quartiere, sempre una persona diversa, con merce e auto migliori del precedente. Attilio, matricola 4470, poi Wanda, 2137, poi i fratelli Sbrega, 0903, e il Cavalier Riposo, 0044, titolare delle Pompe Funebri Rapide. Il numero si legge sulla portiera e nel gioco nessuno lo commenta.

Dopo ogni furto riuscito la loro auto migliora, in modo visibile e fino a un tetto. I due pezzi del rottame non contano, perché si affrontano col fuoristrada. Per l'autoradio serve un'auto già preparata, e il gioco lo dice prima. Chi arriva ad avere in tasca i soldi per la guardia viene cercato una volta.

## Domande del prototipo

1. Guidare è divertente anche senza un obiettivo? **Sì** (Emanuele, 29 dicembre 2026).
2. Dopo la fuga viene voglia di rifarla? **Sì** (Emanuele, 29 dicembre 2026).
3. Rimettere in moto il rottame dà soddisfazione? Aperta.

## Conseguenze

- Il debito non è più un obiettivo ma il movente. L'obiettivo leggibile è la cifra della guardia.
- Senza scadenze la pressione viene da chi insegue e dalle stelle. Se risultano deboli serve un'altra leva, non un conto alla rovescia.
- Un lavoro che alla prova non diverte si toglie. Non gli si aggiungono regole.
- I salvataggi della 0.6 si caricano: la reputazione conserva il valore che aveva.
- Il cambio di quartiere ricarica la pagina, perché la scena si costruisce una volta sola. Il caricamento si vede.
- I salvataggi della 0.5 non si convertono: vengono riconosciuti, messi da parte e si ricomincia da capo.
