# ADR-0002: esito della prova di fattibilità

24 dic 2026 · Emanuele

**Stato:** accettato per la parte misurata. Gamepad e secondo dispositivo in LAN restano da provare.

## Contesto

La tappa 0 del [piano](../piano.md) doveva stabilire se lo stile disegnato regge in tempo reale sul
portatile, con il server attivo nello stesso computer. La prova usa il bazar completo, con una
telecamera che gira per cinque secondi in ogni combinazione di livello e momento del giorno.

## Misure

Portatile con Apple M4 Pro, Chrome 159, schermo a 120 Hz, una sola esecuzione.

| Livello | Risoluzione | Momento | Fotogrammi al secondo | 95° percentile | Costo per fotogramma |
| --- | --- | --- | --- | --- | --- |
| Basso | 1280 × 720 | Giorno | 120 | 9,1 ms | 3,5 ms |
| Basso | 1280 × 720 | Notte | 120 | 9,0 ms | 3,7 ms |
| Medio | 1920 × 1080 | Giorno | 120 | 9,2 ms | 5,1 ms |
| Medio | 1920 × 1080 | Notte | 120 | 9,1 ms | 4,5 ms |
| Alto | 2560 × 1440 | Giorno | 120 | 9,0 ms | 5,7 ms |
| Alto | 2560 × 1440 | Notte | 120 | 9,1 ms | 5,6 ms |

Il costo per fotogramma si misura senza attendere lo schermo. I 120 fotogrammi al secondo sono il
limite dello schermo, non della GPU.

| Aspetto | Obiettivo | Risultato |
| --- | --- | --- |
| Fotogrammi a 1920 × 1080 | 60 al secondo | 120 |
| Ritardo tra comando e immagine | Meno di 50 ms | 42 ms di mediana, 43 ms al 95° percentile |
| Immagine Docker | Meno di 500 MB | Circa 250 MB |
| Primo caricamento in LAN | Meno di 15 secondi | Non misurato: 0,5 secondi in locale |
| Computer degli amici, livello basso | 30 al secondo | Non misurato |

Un passo della simulazione costa 0,02 ms su 16,7 disponibili, ma per ora calcola solo il movimento a
piedi.

### Limiti

- Una seconda finestra aperta durante la prova non si può escludere. Avrebbe solo peggiorato i numeri,
  quindi le conclusioni reggono in ogni caso.
- Il ritardo si ferma al momento in cui il fotogramma viene disegnato. Lo schermo ne aggiunge altro:
  il margine sotto i 50 ms è sottile.
- Il caricamento locale può aver usato la cache del browser.
- La scena non contiene fisica né mezzi in movimento.

## Decisioni

1. **Lo stile disegnato è confermato.** Nessuna riduzione di ombre, dettagli o risoluzione.
2. **Il livello predefinito è Alto.** Usa circa un terzo del tempo disponibile a 60 fotogrammi al
   secondo. A 120 ne usa circa due terzi: è il margine da sorvegliare nelle prossime tappe.
3. **Il movimento dell'auto si anticipa nel client già nella tappa 1.** A piedi 42 ms sono accettabili,
   al volante si sommerebbero al ritardo dello schermo. Il server resta l'unica autorità.

## Da verificare

- Gamepad reale su Chrome, Firefox e Safari. Nella prova non ne risultava collegato nessuno.
- Un secondo dispositivo in LAN. Non blocca la tappa 1, perché il gioco è per un giocatore.
- Le stesse misure alla fine della tappa 1, con fisica e auto in movimento.
