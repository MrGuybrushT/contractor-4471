# ADR-0002: stack e distribuzione

29 dicembre 2026 · **Stato: accettato**

## Contesto

Vincoli confermati da Emanuele: gioco nel browser, un container Docker sul portatile, repository pubblico, giocatore singolo.

## Decisione

| Componente | Scelta |
| --- | --- |
| Linguaggio e build | TypeScript, Vite, Vitest |
| Grafica | three.js, dettagli in ADR-0004 |
| Simulazione | Nel browser, in un modulo che non importa three.js né il DOM |
| Fisica della guida | Modello arcade proprio, a passo fisso (120 Hz). Anche gli urti sono propri: rettangoli e cerchi visti dall'alto, più la quota del suolo |
| Server | Caddy, che distribuisce file statici |
| Container | Dockerfile a due stadi: build con Node, immagine finale con Caddy |
| Comandi | Makefile con obiettivi in inglese |
| Salvataggi | Nel browser, con versione del formato ed esportazione su file |
| GitHub Actions | Nessuna. I controlli si lanciano con `make check` |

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
