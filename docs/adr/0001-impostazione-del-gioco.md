# ADR-0001: impostazione del gioco

24 dic 2026 · Emanuele

**Stato: accettato il 24 dicembre 2026**. La partita senza fine è una richiesta di Emanuele. Le regole che la rendono sostenibile, nella sezione sul debito, sono una proposta da confermare. Nelle tabelle, “Richiesta” indica le voci volute da Emanuele e “Proposta” quelle suggerite e poi approvate.

## Contesto

Il gioco è un titolo originale per browser, in three.js, in cel shading con proporzioni realistiche. In un futuro post-apocalittico un commerciante assembla catorci, li guida fino a un bazar nel deserto, li vende e ricomincia con un altro rottame.

Il rischio principale è la ripetitività. Ogni decisione di gioco qui sotto serve a cambiare il problema da un giro all’altro, non solo i numeri.

Vincoli dati:

- Prima versione per giocatore singolo; più giocatori e carovana in seguito.
- Un container Docker sul portatile; gli amici si collegano in LAN dal browser.
- Repository pubblico, quindi nessun materiale coperto da diritti di terzi.
- Commedia nera, senza imitare opere post-apocalittiche esistenti.

## Decisioni di gioco

| Tema | Decisione | Origine |
| --- | --- | --- |
| Giocatori | Uno nella v1. Gli altri entrano nella v2, con la carovana | Richiesta |
| Veicoli | Un’auto alla volta nella v1. Collisioni tra veicoli già simulate, perché servono ai predoni e poi alla carovana | Richiesta |
| Obiettivo | Debito enorme: si può saldare o abbandonare fuggendo, quando si vuole | Richiesta |
| Durata | Partita senza fine, con bazar e percorsi procedurali. Il giocatore decide se e quando pagare o fuggire, e poi continua | Richiesta |
| Meccanica | 10 gruppi montabili a mano, senza bulloni singoli | Richiesta (il numero esatto è una proposta) |
| Combattimento | Si spara ai predoni | Richiesta (il modo è una proposta) |
| Visuale | Prima persona in officina e a bordo, terza persona opzionale alla guida | Richiesta |

### Il debito, la fuga e il dopo

Il creditore è un ufficio recupero crediti automatico, unica istituzione sopravvissuta alla fine del mondo. Il personale è morto da decenni, i solleciti continuano a partire.

Valori iniziali, da correggere giocando:

- Capitale iniziale di 10.000 crediti. Un affare normale rende tra 500 e 1.500 crediti.
- Interesse del 5% a ogni bazar, calcolato solo sul capitale residuo: al massimo 500 crediti. Gli interessi non producono altri interessi.
- I pagamenti sono liberi e coprono prima gli interessi, poi il capitale.
- Il debito totale non supera 20.000 crediti. Al limite gli interessi si fermano e l’ufficio manda esattori a pignorare pezzi: la pressione diventa un evento, non un numero.
- Versando 1.000 crediti a ogni bazar il debito si estingue in circa 15 affari; versandone 1.500, in circa 9.
- Se l’auto è distrutta, l’ufficio presta un rottame e aggiunge 1.000 crediti agli interessi, entro il limite. La partita non termina mai.

Nessuna delle due uscite conclude il gioco:

| Scelta | Cosa si ottiene | Cosa si perde | Cosa spinge a continuare |
| --- | --- | --- | --- |
| Pagare | Officina propria, clienti migliori, reputazione intatta | I crediti accumulati | I predoni puntano chi ha denaro; l’ufficio, senza una procedura per chi paga, propone un prestito più grande |
| Fuggire | Nuova regione, reputazione azzerata, interessi sospesi per cinque bazar | Tutto ciò che non sta nell’auto | Clima, strade, pezzi e clienti diversi; poi il credito viene ceduto a un ufficio locale |

La fuga è sempre disponibile e ripetibile. È una tratta lunga, senza officina e senza bazar: richiede un’auto affidabile, non denaro. Pagare conviene a chi ha una buona reputazione, fuggire a chi l’ha rovinata.

La tensione nasce dai pezzi. Un buon radiatore fa salire il prezzo dell’auto da vendere, ma è lo stesso che serve per fuggire. Il giocatore può trattenere fino a quattro pezzi, che viaggiano nel rottame successivo e ne aumentano il peso.

### Meccanica

I gruppi sono motore, radiatore, serbatoio, batteria, cambio, sterzo, freni, sospensioni, ruote e carrozzeria. Ogni pezzo ha tre proprietà:

- **Usura:** peggiora con strada, calore e urti.
- **Adattamento:** originale, adattato o improvvisato. I pezzi improvvisati provengono da oggetti non automobilistici e si guastano in modi propri.
- **Difetto nascosto:** emerge ispezionando o guidando.

I guasti si manifestano con suoni, fumo e comportamento dell’auto prima che con un indicatore.

### Vendita

Per ogni difetto noto il giocatore può dichiararlo, tacerlo o mentire. Le bugie aumentano il prezzo e il rischio. La reputazione arriva al bazar successivo, a volte insieme al cliente. Ogni colono ha un’esigenza diversa, che cambia quale auto conviene costruire.

### Predoni

L’arma è la **rivettatrice**, lo stesso attrezzo usato per riparare. I rivetti sono sia munizioni sia materiale di riparazione: ogni colpo sparato è una riparazione in meno.

- Si guida con la tastiera e si mira con il mouse, senza cambiare posto.
- I colpi danneggiano singoli gruppi del mezzo avversario, compresi quelli che si potrebbero recuperare e vendere.
- Anche i predoni colpiscono i gruppi dell’auto del giocatore.
- Pagare il pedaggio o seminarli resta possibile.
- Fermato il mezzo, i predoni proseguono a piedi e possono ricomparire al bazar come clienti.

## Decisioni tecniche

### 1. La simulazione gira sul server dal primo giorno

Il giocatore singolo è una partita LAN con un solo client. Il container è comunque acceso, quindi il server non aggiunge un componente. Aggiungerlo dopo obbligherebbe a riscrivere fisica, salvataggi e interazioni.

- **`sim`**: regole e fisica, in TypeScript, senza dipendenze da rete o browser.
- **`server`**: Node.js, esegue `sim`, serve i file statici e parla WebSocket.
- **`client`**: three.js, invia comandi e disegna lo stato ricevuto.

Il modello dati prevede da subito più giocatori, più veicoli e più posti per veicolo. Un secondo browser collegato come spettatore fa parte dei test fin dalla prima versione: se smette di funzionare, il multiplayer è già compromesso.

La simulazione procede a 60 passi al secondo. L’obiettivo è meno di 50 ms tra comando e immagine sul portatile. Se in Wi-Fi la guida risulta imprecisa, `sim` può girare anche nel client per anticipare il movimento della propria auto.

### 2. TypeScript anche sul server

Python è lo stack abituale, ma qui obbligherebbe a mantenere due versioni di regole e fisica. Un solo linguaggio permette di condividere `sim`.

### 3. Fisica con Rapier

**Sostituita dall'[ADR-0003](0003-fisica-dell-auto.md):** la fisica dell'auto è scritta nel progetto.

Rapier è disponibile per JavaScript con [licenza Apache 2.0](https://rapier.rs/docs/). La variante deterministica tra piattaforme [è meno ottimizzata](https://cdn.jsdelivr.net/npm/@dimforge/rapier3d-deterministic@0.19.3/README.md) e non serve, perché lo stato valido è solo quello del server.

### 4. WebGL 2, non WebGPU

I browser limitano alcune funzioni alle origini sicure, cioè HTTPS o localhost. Un amico che apre `http://192.168.x.x` non le ha. Secondo [MDN](https://developer.mozilla.org/docs/Web/Security/Secure_Contexts/features_restricted_to_secure_contexts) l’elenco comprende WebGPU, WebTransport e Gamepad. Non comprende WebGL, WebSocket e Pointer Lock, che bastano per giocare con mouse e tastiera.

### 5. HTTP predefinito, HTTPS per chi usa il gamepad

Il server espone HTTP sulla porta 8080 e HTTPS sulla 8443, con un certificato generato al primo avvio e conservato nel volume. Chi usa il gamepad accetta una volta l’avviso del browser. Va verificato su Chrome, Firefox e Safari che il gamepad funzioni dopo quell’avviso.

Caddy offre una [CA interna](https://caddyserver.com/docs/automatic-https) che non dipende da servizi esterni, ma la sua radice va comunque installata su ogni dispositivo. Aggiungerebbe un processo senza eliminare il problema.

### 6. Un container, nessuna dipendenza da Internet

- Librerie, font e suoni sono inclusi nell’immagine: nessuna CDN, telemetria o servizio esterno.
- I salvataggi sono file JSON con numero di versione, in un volume. Il gioco salva a ogni bazar e conserva le ultime tre copie, perché una partita può durare mesi. Non serve un database.
- Il container non conosce l’indirizzo LAN del portatile. `make lan` lo rileva e mostra il link da condividere; `make up` espone il gioco solo sul portatile.
- Firewall del portatile e reti Wi-Fi con isolamento dei client possono bloccare gli amici. Le istruzioni includono una verifica.

### 7. Regole per il repository pubblico

| Materiale | Ammesso | Escluso |
| --- | --- | --- |
| Librerie | MIT, BSD, ISC, Zlib, Apache 2.0 | Licenze non commerciali, proprietarie o assenti |
| Font | SIL OFL 1.1, con il testo della licenza | Font di sistema o “gratuiti per uso personale” |
| Modelli e texture | Prodotti per il progetto, preferibilmente generati da codice; CC0 | Modelli estratti da giochi, scansioni di auto reali |
| Suoni e musica | Sintetizzati o registrati per il progetto; CC0 | Raccolte “royalty-free” che vietano la ridistribuzione |

Ogni file non prodotto dal progetto ha una riga in `ASSETS.md` con origine, autore e licenza. La CI blocca dipendenze con licenze non ammesse.

I veicoli possono richiamare un tipo, come utilitaria, furgone o berlina. Non riproducono frontali, proporzioni distintive, nomi o marchi di modelli reali.

## Alternative scartate

| Alternativa | Vantaggio | Motivo dello scarto |
| --- | --- | --- |
| Tutto nel browser, server in seguito | Avvio più rapido, pubblicabile come sito statico | Il passaggio al multiplayer diventa una riscrittura |
| Un giocatore ospita la partita nel proprio browser | Nessuna simulazione sul server | La partita finisce quando chiude o sospende la scheda |
| Server in Python | Stack già noto | Regole e fisica duplicate |
| Armi e munizioni separate | Più varietà | Aggiunge un’economia parallela e allontana il gioco dalle auto |
| Solo fuga dai predoni | Meno lavoro | Contrasta con la richiesta di poter sparare |

## Conseguenze

- La prima versione giocabile richiede più lavoro iniziale, per separare simulazione, server e client.
- Il portatile simula per tutti e disegna per chi lo usa. Il carico va misurato già con un giocatore.
- Senza server acceso non si gioca. Una demo statica resta possibile eseguendo `sim` nel browser, ma non è prevista.
- Lo stile disegnato regge modelli semplici, ma i contorni devono restare stabili in movimento. La resa va misurata sul portatile prima di costruire il resto.
- La partita senza fine richiede varietà combinabile: regioni, clienti, difetti ed eventi. I numeri da soli non bastano.
- Ogni tratta è una mappa separata, generata da un seme. Così le distanze non crescono all’infinito e la fisica resta precisa.

## Scelte fatte e punti aperti

- **Stile visivo (deciso il 24 dicembre 2026):** disegnato, con giorno e notte, come nel [bozzetto D](../bozzetti/d-disegnato-bazar.jpg). Proporzioni, ruggine e materiali sono realistici; contorni scuri e luce a gradini vengono dal cel shading.
- **Nome (deciso il 24 dicembre 2026):** *Vendesi Causa Decesso*. Una ricerca web rapida non ha trovato videogiochi con questo titolo, ma i marchi restano da verificare prima di rendere pubblico il repository.
- **Licenza del progetto:** AGPL 3.0 per il codice, così chi ospita una versione modificata deve pubblicarne i sorgenti, e CC BY-SA 4.0 per grafica e suoni.
- **Valori del debito:** da correggere con la prima versione giocabile.
