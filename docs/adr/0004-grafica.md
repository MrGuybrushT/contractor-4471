# ADR-0004: grafica

29 dicembre 2026 · **Stato: accettato**

## Contesto

Emanuele vuole una resa realistica, con riflessi, ombre e dettagli, senza cel shading. Ha stabilito l'ordine: prima grafica e dettaglio, poi le prestazioni sulla sua scheda, poi il prototipo.

I bozzetti sono fotogrammi della stessa scena three.js, senza ritocchi.

| | |
| --- | --- |
| ![Strada](../bozzetti/5-strada-v2.jpg) | ![Auto](../bozzetti/6-auto-v2.jpg) |
| ![Abitacolo](../bozzetti/7-abitacolo-v2.jpg) | ![Notte](../bozzetti/8-notte-v2.jpg) |

## Decisione

| Tema | Scelta |
| --- | --- |
| Materiali | Fisicamente basati, con texture fotografiche |
| Illuminazione | Cielo fotografico, un sole con ombre, luci locali di notte |
| Strada bagnata | Riflesso planare, pieno nelle pozzanghere e sfocato sull'asfalto umido |
| Rifinitura | Occlusione ambientale, antialiasing temporale, alone sulle luci, foschia |
| Ambiente | Moduli e oggetti Poly Haven, licenza CC0 |
| Auto | Modelli CC BY 4.0 di Daniel Zhabotinsky, con ruggine, lamiere e muso rifatti dal progetto |
| Insegne e marchi | Originali, disegnati dal progetto |
| Motore | `WebGPURenderer` di three.js: WebGPU predefinito, WebGL 2 di ripiego con gli stessi materiali |

## Prestazioni

Obiettivo: 60 fotogrammi al secondo a 1440p sul Mac di Emanuele (M4 Pro), cioè meno di 16,7 ms per fotogramma. Misure sulla scena dei bozzetti, 29 dicembre 2026, in millisecondi, di giorno e di notte.

| Livello | WebGPU | WebGL 2 |
| --- | --- | --- |
| Basso, 720p | 6,1 / 7,5 | 8,3 / 10,4 |
| Medio, 1080p | 6,9 / 8,1 | 8,9 / 10,5 |
| Alto, 1440p ricostruito | 8,3 / 9,6 | 11,2 / 13,0 |
| Alto con 240 auto in più | 9,9 / 12,0 | 12,9 / 15,9 |
| 4K ricostruito | 11,0 / 12,3 | 15,2 / 17,1 |
| Alto, 1440p nativo | - / 12,4 | - / 17,8 |

"Ricostruito" significa disegnato a due terzi della risoluzione e completato con i fotogrammi precedenti: i dettagli sottili, come i cavi, possono apparire tratteggiati.

**Valori predefiniti: Alto a 1440p, nativo con WebGPU e ricostruito con WebGL 2.** La ricostruzione resta la prima riserva se traffico, persone e fisica consumano il margine.

Costo dei singoli effetti a 1440p, di notte, con WebGPU: riflessi 2,0 ms, ombre 1,5 ms, occlusione 0,8 ms, alone 0,5 ms.

I materiali trasparenti (vetri, polvere) non scrivono normale e velocità nei buffer della scena, come già non scrivono la profondità. Altrimenti l'occlusione combina la distanza della strada con l'inclinazione del parabrezza e la annerisce, e la ricostruzione temporale usa il movimento del vetro invece di quello della strada.

A 1440p nativo, di notte, si è passati da 43,9 a 12,4 ms senza cambiare l'aspetto. Le scelte che contano: rumore letto da una texture 3D precalcolata, luci fisse raccolte in due texture 3D, muri senza scarto di pixel dove non ci sono crolli, meno triangoli in ombre e riflessi.

La risoluzione scelta indica un'immagine in 16:9. Se la finestra è più larga si abbassano le righe, così il numero di pixel resta quello previsto. Misura di riferimento sul Mac di Emanuele a 2942x1440, di giorno: 9,1 ms di scheda video per fotogramma contro gli 8,3 disponibili a 120 Hz, con l'11% dei fotogrammi in ritardo. L'obiettivo di 60 fps resta rispettato.

## Quartiere

- I moduli di facciata esistono in tre dimensioni entro 44 metri dalla camera. Oltre, sono immagini degli stessi moduli.
- Erba, macerie minute e oggetti sono disegnati solo vicino alla camera.
- Prova su Mac M4 Pro, 29 dicembre: 119-120 fps, il limite dello schermo, con due cali momentanei a 89-91. Da rimisurare con personaggi e inseguimento.
- Gli shader si compilano prima di partire, pochi materiali alla volta e con avanzamento visibile. L'elenco delle luci non cambia mai durante il gioco: spegnerne una la porta a zero, perché toglierla farebbe ricompilare tutto.
- Pezzi dell'auto, buco, esplosione, garage e autolavaggio si preparano all'avvio anche se non si vedono. Verificato il 29 dicembre con WebGL 2: 158 programmi all'inizio e nessuno nuovo durante tutto il primo capitolo, 161 passando alla notte. Il validatore WebGPU accetta tutti gli shader.
- Di notte sul Mac di Emanuele (WebGPU, 2744 × 1343, versione 0.19.0, 30 secondi con una fuga): 114 fotogrammi al secondo medi, scheda video a 8,5 ms, fotogramma peggiore 17,6 ms.
- Ciò che non si muove si fonde per materiale: sportelli, cassette, officina, garage, autolavaggio e varchi, più insegne e cavi di tutto il quartiere. I disegni per fotogramma nella vista più pesante sono passati da 2.094 a 1.050 (versione 0.7.0), con lo stesso aspetto. Dalla 0.8.0 anche le tinte unite si fondono tra loro, con colore e finitura nei vertici (`src/render/fuse.ts`): il garage al completo e il nuovo autolavaggio costano quanto quelli di prima. L'effetto sui fotogrammi va ancora misurato sul Mac.
- I muri interni dei palazzi crollati si tagliano attorno ai crolli quando si costruisce la scena (`src/render/carve.ts`): la maschera che scarta pixel resta solo sul bordo, e le ombre usano una sagoma apposita su un livello che vede soltanto il sole. Con quasi tutti gli edifici crollati la maschera nella mappa delle ombre costava più del resto della scena: con un disegnatore software, nel primo quartiere, un fotogramma è passato da 3,7 a 1,3 secondi, contro 1,6 della 0.9.2. Sul Mac va ancora misurato.
- Due superfici visibili non stanno mai alla stessa quota: si contendono i pixel e sfarfallano. Distanza minima 5 cm.

## Limiti

- Le persone non ci sono ancora. Sono il rischio visivo maggiore: servono personaggi con licenza adatta, oppure caschi, maschere e figure dietro uno sportello.
- Gli specchietti non riflettono la strada.

## Conseguenze

- Il materiale di terzi entra nel repository: ogni file va registrato in `ASSETS.md` con origine e licenza. Si accettano materiali originali, CC0 e CC BY con attribuzione.
- Il quartiere scarica circa 37 MB, che entrano nel repository.
- I moduli Poly Haven sono usati anche da altri: carattere e riconoscibilità devono venire da auto, insegne e disposizione.
