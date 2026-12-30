# ADR-0002: stack e distribuzione

29 dicembre 2026 · **Stato: accettato**

## Contesto

Emanuele ha chiesto di rifare tutto, lasciando aperta la possibilità di tenere stack e Dockerfile. Vincoli confermati: gioco nel browser, un container Docker sul portatile, repository pubblico, giocatore singolo.

La versione precedente aveva un server Node autoritativo, pensato per più giocatori che non sono mai arrivati.

## Decisione

| Componente | Scelta | Rispetto a prima |
| --- | --- | --- |
| Linguaggio e build | TypeScript, Vite, Vitest | Invariato |
| Grafica | three.js, dettagli in ADR-0004 | Invariato |
| Simulazione | Nel browser, in un modulo che non importa three.js né il DOM | Era sul server |
| Fisica della guida | Modello arcade proprio, a passo fisso (120 Hz). Anche gli urti sono propri: rettangoli e cerchi visti dall'alto, più la quota del suolo | Da rifare |
| Server | Caddy, che distribuisce file statici | Sostituisce Node |
| Container | Dockerfile a due stadi: build con Node, immagine finale con Caddy | Cambia lo stadio finale |
| Comandi | Makefile con obiettivi in inglese | Invariato |
| Salvataggi | Nel browser, con versione del formato ed esportazione su file | Nuovo |
| GitHub Actions | Nessuna. I controlli si lanciano con `make check` | Rimosse |

## Motivi

- Con un solo giocatore, un server autoritativo aggiunge latenza, certificati e codice da mantenere senza dare nulla in cambio.
- Caddy gestisce compressione, cache e HTTPS con poche righe di configurazione.
- La separazione tra simulazione e grafica permette di provare le regole senza browser e di spostarle su un server se arriverà il multigiocatore.

## Conseguenze

- Chi gioca può alterare i propri salvataggi. Con un solo giocatore è accettabile.
- I salvataggi appartengono al browser: cancellarne i dati, o giocare in una finestra in incognito, cancella la partita. Da cui l'esportazione.
- La partita si salva da sola ogni 5 secondi, negli eventi importanti e in pausa. Mai durante una fuga, un avviamento o un acquisto: si riprende dall'ultimo momento tranquillo. Dormendo nel garage si conserva una seconda copia, a cui si torna dal menu.
- Un salvataggio illeggibile o di un formato precedente non viene mai sovrascritto: resta da parte e il menu ne spiega il motivo.
- In rete locale serve HTTPS: WebGPU richiede un contesto sicuro, e per il controller lo stesso vincolo dipende dal browser. Il certificato interno di Caddy va accettato una volta su ogni dispositivo. Su `localhost` il problema non si pone.
- Aggiungere il multigiocatore richiederà un server vero. Il costo è rimandato, non eliminato.
- Nessuna libreria di fisica. Per edifici ad angolo retto, relitti e oggetti cilindrici bastano circa 100 righe provate con i test. Il limite è noto: niente ribaltamenti e niente ponti sopra le strade. Se serviranno, si rivaluta una libreria.
