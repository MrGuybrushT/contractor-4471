import type { PartName } from '../../sim/parts.ts';
import type { ClientId, Reaction } from '../../sim/trade.ts';

/** I testi del bazar: clienti, rigattiere e Ufficio Recupero Crediti. */

export interface ClientText {
  name: string;
  /** Come si presenta e che cosa cerca. */
  greeting: string;
  /** Promemoria per il libretto. */
  need: string;
}

export const CLIENT_TEXT: Record<ClientId, ClientText> = {
  becchino: {
    name: 'Becchino',
    greeting:
      'Mi serve per lavoro. Il cliente sta sdraiato, ma i parenti si lamentano delle buche.',
    need: 'Viaggio morbido, tetto dignitoso, frenate dolci',
  },
  dentista: {
    name: 'Dentista ambulante',
    greeting: 'Trapano mentre guido. Voglio precisione, corrente e niente sorprese.',
    need: 'Sterzo preciso, freni veri, batteria',
  },
  suocera: {
    name: 'Suocera in visita',
    greeting: 'Resto solo tre mesi. Mi faccia vedere bene, che di mio genero non mi fido.',
    need: 'Tetto, sospensioni, ruote. E la verità',
  },
  contrabbandiere: {
    name: 'Contrabbandiere d’acqua',
    greeting: 'Trasporto bagnato. Non faccia domande, le faccio io.',
    need: 'Motore, serbatoio, ruote',
  },
  sposi: {
    name: 'Sposa in fuga',
    greeting: 'Lo sposo è ancora all’altare. Parte subito, vero? Mi dica solo che parte.',
    need: 'Motore, cambio, batteria. Subito',
  },
  predicatore: {
    name: 'Predicatore',
    greeting: 'La fine è già venuta, ma ho gli altoparlanti pagati e vorrei annunciarla.',
    need: 'Batteria, tetto per gli altoparlanti, radiatore',
  },
  lavandaia: {
    name: 'Lavandaia',
    greeting: 'Se ha qualcosa che centrifuga, parliamone. Il resto della macchina è un accessorio.',
    need: 'Una lavatrice come motore, un termosifone per asciugare',
  },
  antiquario: {
    name: 'Antiquario',
    greeting: 'Solo pezzi originali. Le imitazioni le riconosco dall’odore, e qui c’è odore.',
    need: 'Motore, volante e tetto originali',
  },
  capraio: {
    name: 'Capraio',
    greeting: 'Le capre viaggiano dietro. Quella davanti è mia moglie, e soffre l’auto.',
    need: 'Sospensioni, ruote, serbatoio',
  },
  assicuratore: {
    name: 'Assicuratore',
    greeting: 'Cerco un sinistro con quattro ruote. Se frena bene non mi serve.',
    need: 'Freni, sterzo e sospensioni il più rotti possibile',
  },
  cuoca: {
    name: 'Cuoca da campo',
    greeting: 'Guido e cucino. Se il cambio non è un mestolo devo tenerne due.',
    need: 'Mestolo, coperchio di pentola, batteria di limoni',
  },
  marinaio: {
    name: 'Marinaio',
    greeting: 'Il mare l’hanno tolto. Io sono rimasto. Ha qualcosa con un’àncora?',
    need: 'Àncora, timone, un telo da vela o da spiaggia',
  },
};

/** Le domande, una per gruppo. */
export const QUESTIONS: Record<PartName, readonly string[]> = {
  motore: ['E il motore? Gira o fa finta?', 'Sotto il cofano che cosa c’è, onestamente?'],
  radiatore: ['Scalda?', 'Il radiatore tiene, o ci si cuoce la pasta?'],
  serbatoio: ['Il serbatoio perde?', 'Quanta benzina arriva al motore e quanta alla strada?'],
  batteria: ['La batteria è viva?', 'Se la spengo di notte, riparte?'],
  cambio: ['Le marce ci sono tutte?', 'Il cambio entra o va convinto?'],
  sterzo: ['Se giro a destra, va a destra?', 'Lo sterzo è suo o è in prestito?'],
  freni: ['Frena?', 'Con questi freni ci si ferma o ci si rassegna?'],
  sospensioni: ['Come sta di sospensioni?', 'Le buche si sentono molto?'],
  ruote: ['Le ruote sono quattro in che senso?', 'Quanta strada hanno ancora le ruote?'],
  carrozzeria: ['E sopra la testa?', 'Il tetto regge, se piovono opinioni?'],
};

export const REACTIONS: Record<Reaction, readonly string[]> = {
  greets: [''],
  believes: ['Bene.', 'Mi fido. È un periodo così.', 'Se lo dice lei.'],
  appreciates: [
    'Almeno lo dice. L’ultimo venditore l’hanno trovato in due posti.',
    'Apprezzo. Non lo pago, ma lo apprezzo.',
    'Onesto. Deve andarle malissimo.',
  ],
  notices: [
    'Lei ha cambiato discorso. Io ho guardato lo stesso.',
    'Che silenzio. Si sente benissimo il guasto.',
  ],
  caught: [
    'Sta mentendo. Si vede da qui, e vedo da un occhio solo.',
    'Questa la racconti all’auto. Lei non può ribattere.',
    'No. E adesso lo dico anche in giro.',
  ],
  raises: [
    'E va bene. Ma solo perché ho fretta di pentirmene.',
    'Aggiungo qualcosa. Erano i soldi per il funerale.',
  ],
  refuses: ['A quel prezzo la compro funzionante.', 'No. E non faccia quella faccia.'],
  leaves: ['Buona giornata a lei e a ciò che ne resta.'],
};

export const OFFERS = [
  'Le do % crediti, e l’odore lo tiene lei.',
  'Facciamo % crediti, prima che si stacchi qualcosa.',
  '% crediti. Sono quasi tutti veri.',
];

/** Un cliente a cui, per una volta, si compra qualcosa. */
export const HAGGLERS = [
  'La sua auto qui non la vuole nessuno: l’hanno vista entrare nel garage a spinta. Però le vendo io qualcosa: % Praticamente nuovo.',
  'Comprare da lei? Ho visto da dove viene quell’auto. Le cedo invece questo: % Mai un problema. Non lo guardi da vicino.',
  'Vende? No, oggi vendo io. % Garantisco sulla parola, che è l’unica cosa rimasta intera.',
];

export const LEFT = [
  'Il cliente se ne va a piedi. Con quella macchina, sarebbe andata uguale.',
  'Cliente perso. La reputazione invece l’ha trovata, e non è bella.',
];

export const SOLD = [
  'Venduta. Allontanarsi con calma, senza correre.',
  'Venduta. La garanzia scade quando il cliente gira la chiave.',
];

export const DEALER = {
  name: 'Rigattiere',
  selling: 'Ho tre rottami. Uno è quasi un’auto, due sono quasi rottami.',
  broke: 'Niente soldi? L’ufficio presta un catorcio a chi non può permettersi nemmeno questo.',
  buying: 'Se nessuno la vuole la compro a peso. La ruggine la peso a parte.',
  bought: 'Quella gliel’ho appena venduta: non la ricompro, la conosco. Se vuole, ho dei ricambi.',
  shelf: 'Ricambi garantiti fino alla porta. Che non c’è.',
  tooDear: 'Per questi servono crediti. Lo sguardo triste lo accetto solo il martedì.',
};

export const OFFICE = {
  name: 'Ufficio Recupero Crediti',
  greeting:
    'Benvenuto. Lei è il numero 1 in coda. Prima di lei c’è una persona, deceduta in attesa.',
  paid: [
    'Pagamento ricevuto. L’ufficio non ha una procedura per la gratitudine.',
    'Grazie. Il suo versamento è stato archiviato accanto alle speranze.',
  ],
  penniless: 'Non risultano crediti. Risultano solo debiti. L’ufficio ringrazia per la visita.',
  free: 'Saldo zero. Errore. Saldo zero. Un operatore la contatterà, se ne troviamo uno vivo.',
};

/** Che cosa si viene a sapere dell'ultimo cliente dopo una bugia. */
export const CONSEQUENCES: Record<PartName, string> = {
  motore: 'il motore si è fermato al primo dosso, per sempre',
  radiatore: 'ha bollito in macchina, con contorno',
  serbatoio: 'ha lasciato una riga di benzina lunga tre chilometri e poi una fiammata',
  batteria: 'è rimasto al buio, a chiedersi se fosse già morto',
  cambio: 'la leva gli è rimasta in mano. La usa per cercarla',
  sterzo: 'ha preso l’unica curva della regione, dritto',
  freni: 'si è fermato. Contro un altro cliente',
  sospensioni: 'è arrivato più basso di quando è partito',
  ruote: 'una ruota è arrivata prima di lui',
  carrozzeria: 'il tetto lo stanno ancora cercando',
};
/** Quando qualcuno prova a usare un accessorio che non era un accessorio. */
export const FAKE_NEWS = [
  'si è fidato della sua %. Era una scenografia, e lui adesso ne fa parte',
  'ha scoperto di che cos’è fatta la %. Lo ha scoperto sotto la pioggia',
];
export const PRAISES = [
  'è arrivato a casa. Lo racconta a tutti, nessuno gli crede',
  'dice che l’auto era proprio come descritta. Qui è una bestemmia',
];
