# ADR-0003: comandi e controller

29 dicembre 2026 · **Stato: accettato**

## Contesto

Emanuele ha chiesto quanto sia complesso supportare un controller. Il suo è quello di Xbox Series X, collegato al Mac via cavo.

La guida arcade guadagna molto da sterzo e gas analogici. Un'interfaccia nata per il mouse, invece, è scomoda da adattare in seguito.

## Decisione

1. **Azioni, non tasti.** Il gioco riceve "sterza", "freno a mano", "interagisci". Tastiera, mouse e controller le producono.
2. **Controller nel prototipo.** La guida si prova con entrambi fin dal primo giorno.
3. **Interfaccia senza mouse.** Ogni menu, scambio o montaggio si completa con croce direzionale e tasti. Il mouse resta una comodità.
4. **Simboli corretti.** I suggerimenti a schermo seguono l'ultimo dispositivo usato.

## Mappa iniziale

| Azione | Controller Xbox | Tastiera |
| --- | --- | --- |
| Sterzo | Levetta sinistra | A, D |
| Gas, freno e retromarcia | RT, LT | W, S |
| Freno a mano | A | Spazio |
| Visuale | Levetta destra | Mouse |
| Prima o terza persona | Y | V |
| Interagisci | X | E |
| Schermate del telefono | Croce, destra e sinistra | Q |
| Scegli una voce sul telefono | Croce, su e giù | Z |
| Indietro | B | Esc |
| Pausa e regolazioni | Menu | Esc |
| Rimettiti in strada | Vista | R |
| Contatore e registro delle prestazioni | | F |

Zona morta, curva dello sterzo e aiuto al controsterzo sono parametri modificabili durante il gioco, perché vanno tarati con il controller in mano.

## Conseguenze

- Ogni nuova schermata costa di più: va progettata per il fuoco, non solo per il puntatore.
- Il browser segnala il controller solo dopo la pressione di un tasto: serve un avviso all'avvio.
- La vibrazione dipende da browser e sistema. È un'aggiunta, nessuna informazione passa solo da lì. Sul Mac va provata.
- Gli altri controller funzionano se il browser li riconosce con la mappatura standard. Non si garantisce altro.
