# Vendesi Causa Decesso: piano di realizzazione

24 dic 2026 · Emanuele

La prima versione si costruisce in sette tappe. Le prime tre affrontano i rischi maggiori: stile disegnato in tempo reale sul portatile, guida e montaggio. Se una tappa non supera il suo criterio di uscita, si corregge prima di passare alla successiva.

Il piano segue le decisioni dell’[ADR-0001](adr/0001-impostazione-del-gioco.md).

## Tappe

| Tappa | Cosa si costruisce | Si passa oltre quando |
| --- | --- | --- |
| 0. Prova di fattibilità | Repository, container, server, client e la scena del bozzetto D in tempo reale, di giorno e di notte | Il portatile raggiunge gli obiettivi di prestazioni e un secondo browser in LAN vede la stessa scena |
| 1. Guida | Una tratta di deserto, l’auto, danni e guasti dei 10 gruppi | Guidare un catorcio per cinque minuti diverte anche senza obiettivi |
| 2. Officina | Smontare, ispezionare e montare in prima persona; pezzi adattati e improvvisati | Si costruisce un’auto da pezzi sparsi senza leggere istruzioni |
| 3. Bazar e vendita | Clienti, difetti dichiarati o nascosti, reputazione, debito | Il giro completo è giocabile e dopo cinque affari viene voglia del sesto |
| 4. Predoni | Agguati, rivettatrice, arpione col verricello, accessori, incontri di strada | Sparare, strappare e scappare sono tutte scelte sensate |
| 5. Partita infinita | Regioni, esattori, pagamento, fuga, salvataggi, ciclo giorno-notte completo | Entrambe le uscite sono raggiungibili e la partita continua dopo ciascuna |
| 6. Pubblicazione | Suono, istruzioni, crediti, verifica di licenze e marchi | Una persona estranea al progetto lo avvia con un solo comando |

La tappa 3 è il punto di verifica principale. Se il giro annoia, si cambia il giro prima di aggiungere predoni e regioni.

Multiplayer e carovana formano la versione 2. Il collegamento di un secondo browser resta comunque in prova in ogni tappa.

## Tappa 0 in dettaglio

1. Creare il repository con `sim`, `server`, `client` e `docs`, le licenze e il controllo automatico delle dipendenze.
2. Preparare il container unico e il Makefile che lo avvia.
3. Portare la scena del bozzetto D in tempo reale, con telecamera libera, e verificare che i contorni restino stabili in movimento.
4. Misurare fotogrammi, memoria e tempi di caricamento sul portatile, con il server attivo.
5. Collegare un secondo dispositivo in LAN e provare il gamepad via HTTPS su Chrome, Firefox e Safari.
6. Registrare i risultati in un ADR e scegliere il livello grafico predefinito.

I bozzetti calcolano ruggine, sabbia e usura a ogni fotogramma. In gioco questi effetti si generano una volta al caricamento e si salvano come texture. È la prima ottimizzazione da fare.

## Obiettivi di prestazioni

Sono obiettivi iniziali, non misure.

| Aspetto | Obiettivo |
| --- | --- |
| Fotogrammi sul portatile, server attivo | 60 al secondo a 1920 × 1080 |
| Computer degli amici, livello grafico basso | 30 al secondo |
| Ritardo tra comando e immagine sul portatile | Meno di 50 ms |
| Primo caricamento in LAN | Meno di 15 secondi |
| Immagine Docker | Meno di 500 MB |

Se i 60 fotogrammi non si raggiungono, si riducono nell’ordine ombre, occlusione ambientale, risoluzione interna e oggetti sullo sfondo. Se non basta, si riduce il dettaglio dei modelli: lo stile disegnato lo consente.

## Prove automatiche

La simulazione funziona senza grafica, quindi si può provare in grandi quantità:

- **Percorsi:** un pilota automatico percorre 1.000 tratte generate e segnala quelle impossibili.
- **Economia:** 1.000 carriere simulate con strategie diverse verificano che pagare e fuggire siano entrambi possibili e che nessuna strategia domini.
- **Salvataggi:** ogni versione apre i salvataggi delle precedenti.
- **Rete:** un secondo client si collega, si scollega e rientra durante la partita.
- **Licenze:** una dipendenza o un file senza licenza ammessa blocca la pubblicazione.

Il divertimento non si prova in automatico. Lo giudica Emanuele alla fine di ogni tappa.

## Rischi

| Rischio | Quando emerge | Contromisura |
| --- | --- | --- |
| Contorni che tremano o sporcano gli oggetti piccoli e lontani | Tappa 0 | Contorni più sottili con la distanza, esclusi per sassi e minuteria; prova in movimento |
| Grafica troppo pesante per il portatile o per gli amici | Tappa 0 | Tre livelli grafici, texture generate al caricamento |
| Guida imprecisa con la fisica sul server | Tappa 1 | Misura del ritardo, poi anticipo del movimento nel client |
| Persone rigide | Tappa 3 | Abiti ampi e poche animazioni curate; si completa un solo venditore prima della folla |
| Ripetitività nella partita infinita | Tappa 3 e 5 | Varietà di clienti, difetti ed eventi, verificata prima di ampliare il mondo |
| Materiale con diritti di terzi | Sempre | Grafica e suoni prodotti dal progetto, registro `ASSETS.md`, controllo automatico |

## Cosa si taglia per primo

Se il lavoro cresce troppo, si rinuncia nell’ordine a terza persona, varietà di regioni e tempeste. Non si tagliano officina, vendita, debito e rivettatrice: senza di loro resta un deserto con un’auto.
