# Vendesi Causa Decesso

> Auto usata, unico proprietario. Il proprietario è ancora a bordo, ma non fa storie sul prezzo.

![Un'auto arrugginita nel deserto, con una lama da spazzaneve targata PREGO e una bara sul tetto](docs/img/vedova.jpg)

Il mondo è finito, i debiti no. Lei vende auto usate nel deserto e deve 10.000 crediti all'Ufficio Recupero
Crediti, unica istituzione sopravvissuta all'apocalisse. Nessuno si è stupito.

Il piano industriale: si rimette insieme un rottame, lo si guida fino al bazar prima che cambi idea, lo si
vende a qualcuno che meriterebbe di meglio. Poi se ne compra un altro. È un'economia circolare, nel senso
che si torna sempre al punto di partenza.

- **Si monta** un'auto con quello che c'è: un motore, un tagliaerba o una lavatrice. La lavatrice, sotto
  sforzo, centrifuga.
- **Si guida**, finché i freni non presentano le dimissioni. I freni di scorta sono un'àncora.
- **Si mente** ai clienti. Le bugie riuscite si vengono a sapere al bazar dopo, insieme alla prognosi.
- **Si viene derubati in corsa** da ex impiegati del catasto con arpione, verricello e megafono.
- **Si paga la rata**, e l'Ufficio ringrazia archiviando il versamento accanto alle speranze.

Gira nel browser, con three.js. Modelli, texture, suoni e cattivo gusto sono generati dal codice.

## Avvio

Servono Docker e `make`. L'ottimismo è facoltativo.

```sh
make up
```

Poi aprire <http://localhost:8080> e cliccare sulla scena. La prima costruzione scarica le dipendenze; dopo
si gioca anche senza Internet, requisito minimo per un gioco sulla fine del mondo.

| Comando        | Effetto                                        |
| -------------- | ---------------------------------------------- |
| `make down`    | Ferma tutto                                    |
| `make restart` | Riavvia. Funziona anche con le auto, a volte   |
| `make log`     | Segue viaggi, vendite ed errori                |
| `make lan`     | Apre il gioco alla [rete locale](#rete-locale) |
| `make`         | Elenca tutti i comandi                         |

Porta occupata: `make up HTTP_PORT=9000`.

**La partita non si salva ancora.** `make down` e `make restart` azzerano tutto, debito compreso. L'Ufficio
è al corrente e sta preparando un modulo.

## Come si sopravvive

1. **Montare.** All'auto mancano dei pezzi, e il garage è ben fornito solo la prima volta. Dopo c'è il
   minimo per partire: il resto è per strada, dove l'hanno perso quelli prima.
2. **Leggere il libretto** (`Tab`). Dice chi c'è al prossimo bazar e che cosa cerca. L'assicuratore vuole
   freni rotti. È il cliente ideale.
3. **Arrivare.** Motore bollente: fermarsi e spegnerlo. Rivetti finiti: fil di ferro. Benzina finita: i
   relitti con la bandierina ne hanno ancora, e il proprietario non obietterà.
4. **Vendere.** Ogni difetto si può dichiarare, tacere o negare. I pezzi montati partono con l'auto e fanno
   il prezzo, quelli nel bagagliaio restano a lei.
5. **Pagare qualcosa, ricomprare qualcos'altro.** Il nuovo rottame aspetta nel garage accanto al bazar. Lì
   nessuno lo ricompra: l'hanno visto entrare a spinta.

Quando va tutto storto, `T` premuto chiama il carro attrezzi dell'Ufficio. Arriva sempre. Anche la fattura.

### Il parco auto

| Modello        | Pregio                            | Difetto                                         | Bagagliaio |
| -------------- | --------------------------------- | ----------------------------------------------- | ---------- |
| **Vedova**     | Equilibrata, come chi ha già dato | Nessuno in particolare, quindi tutti            | 4 pezzi    |
| **Cavalletta** | Velocissima                       | Una mutanda di ricambio e il bagagliaio è pieno | 1 pezzo    |
| **Mulo**       | Porta tutto, compresi i rimorsi   | Beve come una betoniera a un matrimonio         | 9 pezzi    |

### Rivetti e accessori

I **rivetti** riparano l'auto e sono anche le munizioni: ogni colpo sparato è una riparazione in meno. Se ne
ottengono altri smantellando i pezzi inutili a un banco, in officina o sotto il cofano posteriore.

Portiere, paraurti, rostri, palle da discoteca e bare da tetto non servono a partire: servono a chiedere di
più. Alcuni funzionano, altri sono **finti**. La mitragliatrice finta è un tubo di stufa con delle ambizioni:
non spara, ma il cliente la paga lo stesso, purché nessuno gliela faccia provare.

### I predoni

Si piazzano davanti e strappano gli accessori con l'arpione. I dieci pezzi essenziali non li toccano, perché
un'auto ferma non è un cliente. Dopo due pezzi sono soddisfatti e tornano in ufficio.

- **Rubare a loro:** `F` una volta, poi **frenare**. L'arpione mira e tira da solo: è l'unico qui che sa fare
  il proprio lavoro.
- **Liberarsi:** sparare. Tre rivetti tagliano il cavo e non serve mirare.
- **Saccheggiare:** se si arrendono, fermarsi e scendere. Il motore fuso non si rivende: conta dove si è mirato.

Per strada si trovano anche un concorrente, un relitto troppo bello per essere incustodito e un autostoppista
che giura di non essere un'esca. Lo dice perché glielo chiedono sempre.

## Comandi

| Tasto           | Al volante                                      | A piedi                                              |
| --------------- | ----------------------------------------------- | ---------------------------------------------------- |
| `WASD` o frecce | Guidare                                         | Camminare; con `Maiusc` si corre                     |
| `E`             | Scendere                                        | Prendere, parlare, salire; premuto, montare/smontare |
| Clic sinistro   | Sparare rivetti (anche `C`)                     | Come `E`                                             |
| Clic destro     | Arpione (anche `F`)                             | Premuto: esaminare un pezzo (anche `Q`)              |
| `X`             | Avviare o spegnere il motore                    | Premuto, al banco: smantellare in rivetti            |
| `R` premuto     | Da fermi: rattoppare, rifornire, raddrizzare    | Al banco: riparare                                   |
| `Spazio`        | Freno a mano                                    |                                                      |
| `G`             |                                                 | Mettere nel bagagliaio o tirare fuori                |
| `F`             |                                                 | Volare: `Spazio` sale, `C` scende. Non fare domande  |
| `V`             | Vista da dentro o da fuori                      |                                                      |
| `T` premuto     | Carro attrezzi fino al bazar, per 800 di debito | Uguale, con più vergogna                             |

Nelle conversazioni si risponde con i numeri, oppure con rotella o frecce e `Invio`. Il silenzio è una
risposta, e di solito costa meno di una bugia.

Sempre disponibili: `Tab` libretto, `B` clacson (non sposta le rocce, ma aiuta), `N` giorno o notte, `U` audio,
`H` nasconde i testi, `1` `2` `3` livello grafico, `M` misura le prestazioni in circa un minuto.

<details>
<summary>Gamepad</summary>

Premere un pulsante per farlo riconoscere. Disposizione standard:

| Comando             | Effetto                                              |
| ------------------- | ---------------------------------------------------- |
| Levette             | Sinistra: sterzare o camminare. Destra: guardare     |
| Grilletti           | Accelerare e frenare                                 |
| Dorsali             | Destro: sparare. Sinistro: arpione                   |
| Pulsante in basso   | Freno a mano; nelle conversazioni conferma           |
| Pulsante a sinistra | Rattoppare, riparare, esaminare                      |
| Pulsante in alto    | Prendere, montare, parlare, salire e scendere        |
| Pulsante a destra   | Vista                                                |
| Croce               | In basso: motore o smantellare. A destra: bagagliaio |
| Menu                | Libretto                                             |

</details>

## Rete locale

Per ora si gioca da soli, come si fallisce. `make lan` serve a usare un altro dispositivo: chi si collega
durante una partita può solo passeggiare nella stessa scena e giudicare.

- Non si collega: consentire a Docker le connessioni in entrata nel firewall ed evitare le reti Wi-Fi per
  ospiti.
- Con una VPN attiva l'indirizzo trovato può essere sbagliato: `make lan LAN_IP=<indirizzo>`.
- Il gamepad da un altro dispositivo può richiedere il link HTTPS. Il certificato è generato in locale, quindi
  il browser protesta. Ha ragione, ma si può ignorare.

## Per chi vuole aprire il cofano

```sh
npm ci
npm run build && npm run dev:server   # simulazione e server, porta 8080
npm run dev:client                    # client con ricarica automatica
make check                            # licenze, stile, tipi e test
LEGS=1000 npm test -- car             # un pilota automatico percorre 1.000 tratte e non si lamenta
```

| Cartella  | Contenuto                                                                       |
| --------- | ------------------------------------------------------------------------------- |
| `sim/`    | Tratte, auto, officina, commercio, incontri: senza dipendenze da rete o browser |
| `server/` | Esegue `sim`, serve i file e parla WebSocket                                    |
| `client/` | Disegna lo stato ricevuto e invia i comandi                                     |
| `docs/`   | [Decisioni](docs/adr/), [piano](docs/piano.md) e bozzetti                       |

`LEG_SEED=<numero> npm run dev:server` parte da una tratta precisa, per riprodurre un problema.

La cartella `dati/` contiene misure e certificato, **compresa una chiave privata**: non va condivisa, nemmeno
con un cliente che sembra onesto.

## Licenza

[AGPL-3.0](LICENSE): si può usare, modificare e pubblicare. Chi fa giocare altri a una versione modificata,
anche solo via rete, deve dare loro i sorgenti: cambiare l'indirizzo nella schermata iniziale (`SOURCE_URL` in
`client/src/hud.ts`) perché punti ai propri.

Grafica e suoni sono [CC BY-SA 4.0](LICENSE-ASSETS), con l'origine in [ASSETS.md](ASSETS.md).
Le licenze delle librerie le serve il gioco stesso, in `/licenze.txt`.

## Garanzia

Nessuna. Vale per il software e, a maggior ragione, per le auto.
