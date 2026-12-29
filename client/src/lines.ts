import type { ModelId } from '../../sim/models.ts';
import { gearName, isGear, type GearName } from '../../sim/gear.ts';
import { PARTS, type Fit, type Part, type PartName } from '../../sim/parts.ts';

/** Tutti i testi che commentano il viaggio. */

/** Come si presenta ogni gruppo: originale, adattato, improvvisato. */
export const PART_NAMES: Record<PartName, readonly [string, string, string]> = {
  motore: ['Motore', 'Motore di un tagliaerba', 'Lavatrice'],
  radiatore: ['Radiatore', 'Serpentina di un frigo', 'Termosifone di ghisa'],
  serbatoio: ['Serbatoio', 'Serbatoio di un camper', 'Taniche e imbuto'],
  batteria: ['Batteria', 'Batteria di un ascensore', 'Batteria di limoni'],
  cambio: ['Cambio', 'Cambio di un trattore', 'Cambio con mestolo'],
  sterzo: ['Volante', 'Timone di un pedalò', 'Coperchio di pentola'],
  freni: ['Freni', 'Freni di una bicicletta', 'Àncora'],
  sospensioni: ['Sospensioni', 'Balestre di un camion', 'Molle di un materasso'],
  ruote: ['Ruote', 'Ruote di un carretto', 'Tavolini da bar'],
  carrozzeria: ['Tetto', 'Tenda di un gelataio', 'Ombrellone'],
};

export const partName = (part: PartName, fit: Fit) => PART_NAMES[part][fit];

/** Gli accessori: nome, a che cosa servono e che cosa si scopre guardando meglio. */
export const GEAR_TEXT: Record<GearName, { name: string; use: string; fake?: string }> = {
  cofano: { name: 'Cofano', use: 'Copre il motore. Più che altro alla vista.' },
  presa: {
    name: 'Presa d’aria',
    use: 'Raffredda meglio. Il motore, non chi guida.',
    fake: 'La griglia è dipinta. L’aria ci sbatte contro e si offende.',
  },
  paraurti: { name: 'Paraurti', use: 'Dimezza le botte. Le altre restano intere.' },
  rostro: {
    name: 'Rostro',
    use: 'Chi viene spinto si fa più male. Pesa come una suocera.',
    fake: 'È polistirolo. Sposta solo le aspettative.',
  },
  portiera: { name: 'Portiera', use: 'Ferma qualche rivetto. Poi basta.' },
  blindata: {
    name: 'Portiera blindata',
    use: 'Ferma quasi tutto, compresa l’accelerazione.',
    fake: 'Cartone, tre mani di vernice. Ferma gli sguardi.',
  },
  mitragliatrice: {
    name: 'Mitragliatrice',
    use: 'Spara da sola, finché ci sono rivetti. Cioè poco.',
    fake: 'Un tubo di stufa e un imbuto. Da lontano fa paura, da vicino fa la polenta.',
  },
  sirena: { name: 'Sirena', use: 'Nessuno si è mai spostato. Però piace.' },
  palla: { name: 'Palla da discoteca', use: 'Non serve a niente, e brilla mentre non serve.' },
  bara: { name: 'Bara da tetto', use: 'Usata una volta. L’inquilino non ha lamentato nulla.' },
};

/** Il nome di qualunque cosa si possa tenere in mano. */
export function nameOf(index: number, state?: Part): string {
  if (!isGear(index)) return PART_NAMES[PARTS[index]!][state?.fit ?? 0];
  const { name } = GEAR_TEXT[gearName(index)];
  return state?.known && state.flaw ? `${name} finta` : name;
}

/** Le tre auto, e perché pentirsi di ciascuna. */
export const MODEL_TEXT: Record<ModelId, { name: string; article: string; trait: string }> = {
  vedova: { name: 'Vedova', article: 'La', trait: 'equilibrata' },
  cavalletta: {
    name: 'Cavalletta',
    article: 'La',
    trait: 'velocissima, bagagliaio da una mutanda',
  },
  mulo: { name: 'Mulo', article: 'Il', trait: 'porta tutto, beve come una betoniera' },
};

/** Lo stato si dice a parole: chi vende auto non lo dà mai in numeri. */
export function condition(health: number): string {
  if (health <= 0.001) return 'Pace all’anima sua';
  if (health < 0.25) return 'In estrema unzione';
  if (health < 0.5) return 'Fa un rumore';
  if (health < 0.7) return 'Usato con affetto';
  if (health < 0.9) return 'Quasi onesto';
  return 'Sospettosamente buono';
}

/** Ciò che si scopre esaminando un pezzo difettoso. */
export const FLAWS: Record<PartName, string> = {
  motore: 'Beve olio e scalda. Praticamente un parente.',
  radiatore: 'Tappato con gomma da masticare. Alla menta.',
  serbatoio: 'C’è una crepa. Sudava, dicevano.',
  batteria: 'Contatti ossidati: ogni tanto perde conoscenza.',
  cambio: 'La terza è stata donata alla scienza.',
  sterzo: 'Ha gioco. Si diverte solo lui.',
  freni: 'Le pastiglie sono di cartone, e nemmeno buono.',
  sospensioni: 'Una molla è un cavatappi.',
  ruote: 'C’è un bozzo. Sta crescendo.',
  carrozzeria: 'Sotto la vernice c’è dello stucco. Sotto lo stucco, niente.',
};

/** Che cosa aspettarsi da un pezzo improvvisato. */
export const HABITS: Record<PartName, string> = {
  motore: 'Sotto sforzo passa alla centrifuga.',
  radiatore: 'Fa bolle d’aria: ogni tanto la temperatura sale di colpo.',
  serbatoio: 'Sulle botte forti ne versa un po’.',
  batteria: 'Se i limoni rotolano, si spegne tutto.',
  cambio: 'Non tutte le marce arrivano in tavola.',
  sterzo: 'In curva, a volte, gira solo lui.',
  freni: 'Frena forte e molla tardi.',
  sospensioni: 'Comode. Troppo: l’auto dondola.',
  ruote: 'Tengono poco la strada. Il bicchiere, benissimo.',
  carrozzeria: 'Fa ombra. Non chiedere altro.',
};

/** Quando un pezzo improvvisato si ricorda chi era. */
export const QUIRKS: Partial<Record<PartName, readonly string[]>> = {
  motore: ['Centrifuga. Tenersi forte.', 'Ultimo risciacquo: tutta potenza.'],
  radiatore: [
    'Il termosifone gorgoglia. Andava spurgato.',
    'Aria nell’impianto. Chiamare l’amministratore.',
  ],
  serbatoio: ['Versata un po’ di benzina. Al deserto piace.', 'L’imbuto ha mancato la tanica.'],
  batteria: ['I limoni si sono spostati. Buio.', 'Un limone ha lasciato il gruppo.'],
  cambio: ['Il mestolo ha pescato a vuoto.', 'La marcia era scotta.'],
  sterzo: ['Il coperchio gira. Le ruote no.', 'Il volante si è preso una pausa.'],
  freni: ['Àncora gettata. Il mare non ha risposto.'],
};

/** Ciò che si dice mentre si lavora. */
export const WORKSHOP = {
  welcome: [
    'Mancano % pezzi. In cortile ce ne sono di ogni tipo, alcuni perfino da auto.',
    'L’auto è quasi pronta: mancano solo % pezzi e un motivo.',
    'Il meccanico torna subito. Da undici anni. Mancano % pezzi.',
  ],
  /** Il rottame nuovo aspetta nel garage. */
  bought: [
    '% è nel garage qui accanto. Mancano # pezzi. Il garage ha giusto quelli, e non se ne vanta.',
    '% è in garage, con # posti vuoti. In giro c’è il minimo per partire. Il meglio è per strada, e non è di nessuno. Quasi.',
  ],
  ready: [
    'Non manca più niente. Tranne il buon senso.',
    'Ora ha tutto ciò che serve per rompersi lontano da qui.',
  ],
} as const;

/** Un commento per ogni soglia: sintomo, grave, rotto. */
export const FAULTS: Record<PartName, readonly [string, string, string]> = {
  motore: [
    'Il motore tossisce. Come il proprietario, prima.',
    'Il motore perde colpi. Ne aveva quattro, ne restano opinioni.',
    'Il motore si è spento serenamente, circondato dai suoi cari bulloni.',
  ],
  radiatore: [
    'Il radiatore gocciola. In questo deserto è già un lusso.',
    'Dal cofano esce vapore. Con due uova sarebbe colazione.',
    'Il radiatore è asciutto. Il motore sta per diventare un fornello.',
  ],
  serbatoio: [
    'Odore di benzina. Vietato fumare, soprattutto all’auto.',
    'Il serbatoio perde: la strada sta bevendo più del motore.',
    'Il serbatoio è un colino. Bello, ma un colino.',
  ],
  batteria: [
    'Le luci tremano. Hanno visto la strada.',
    'La batteria va e viene. Più che altro va.',
    'Batteria morta. Ora del decesso: l’orologio era suo.',
  ],
  cambio: [
    'Il cambio gratta. Non è un complimento.',
    'Le marce entrano su appuntamento.',
    'Restano due marce. Una è un ricordo.',
  ],
  sterzo: [
    'Lo sterzo ha un’opinione propria.',
    'Lo sterzo suggerisce. La strada decide.',
    'Il volante è ormai un oggetto di scena.',
  ],
  freni: [
    'I freni fischiettano. Fanno finta di niente.',
    'I freni ci stanno pensando.',
    'Freni finiti. Per fermarsi, scegliere un oggetto.',
  ],
  sospensioni: [
    'Le sospensioni cigolano come un letto d’albergo.',
    'Le molle hanno ceduto. I denti sono i prossimi.',
    'Sospensioni a terra. Letteralmente.',
  ],
  ruote: [
    'Una ruota è diventata creativa.',
    'Gomma a terra. Solo da un lato, dice il venditore.',
    'Una ruota ha proseguito da sola. Buona fortuna.',
  ],
  carrozzeria: [
    'Il tetto perde pezzi. Tanto non dormiva nessuno.',
    'Dal tetto è volato via dell’altro. Fine del benessere.',
    'La carrozzeria si dimette. Bagagliaio compreso.',
  ],
};

export const LINES = {
  backfire: ['BANG. Era lo scarico. Stavolta.', 'Uno scoppio. Nessun ferito, solo dignità.'],
  stall: [
    'Il motore si è spento. Aspettare un attimo, con dignità.',
    'Buio totale. Riparte, dicono.',
  ],
  gearSlip: [
    'La marcia non è entrata. Ha guardato dentro e ha cambiato idea.',
    'Folle. In tutti i sensi.',
  ],
  bigHit: [
    'Colpito qualcosa. Il qualcosa sta bene.',
    'Il cofano ora ha più carattere.',
    'Danno estetico. L’estetica non si è fatta avanti.',
  ],
  landing: [
    'Atterraggio. L’auto applaude con le portiere.',
    'La gravità funziona ancora. Peccato.',
  ],
  noStart: [
    'Non parte. Ci sta riflettendo.',
    'Un giro a vuoto. Il motore ha sentito e ha preferito non rispondere.',
    'Niente. Rilasciare e riprovare, con meno aspettative.',
  ],
  bumpStart: ['Ripartita a spinta, come le cose migliori.', 'Riaccesa in corsa. Senza le mani.'],
  scrapped: ['Smantellato: % rivetti.', 'Era un pezzo d’auto. Ora sono % rivetti.'],
  benchRepaired: [
    'Riparato al banco. Sembra quasi intenzionale.',
    'Sistemato. Una martellata era di troppo.',
  ],
  empty: ['Benzina finita. Fermarsi e tenere premuto R per spremere le taniche.'],
  noRivets: ['Rivetti finiti. Finché regge, meglio non toccarlo.'],
  righted: ['Rimessa dritta. Nessuno ha visto niente.'],
  hot: [
    'Il motore scotta. Fermarsi e spegnerlo adesso costa mezzo minuto. Dopo, il motore.',
    'Odore di bruciato. Per una volta non è la cena. Conviene fermarsi e spegnere.',
  ],
  wired: [
    'Legato col fil di ferro. Regge per abitudine.',
    'Fil di ferro e una preghiera. La preghiera era finita, c’è più fil di ferro.',
  ],
  dregs: ['Recuperato il fondo della tanica. Il sapore resta, la benzina no.'],
  siphoned: [
    'Travasata la benzina. Il proprietario precedente non ha obiettato.',
    'Un sorso di troppo, ma il serbatoio ringrazia.',
  ],
  bootFull: ['Bagagliaio pieno. Qualcosa va smantellato, o abbandonato con affetto.'],
  exposed: ['Il rivetto ha attraversato: %. Era cartone. Lo sapeva anche il cartone.'],
  refuel: ['Spremute le taniche. Sa di minestra, ma brucia.'],
  repaired: [
    'Rattoppato. Garanzia: fino a dopodomani o fino alla curva.',
    'Tre rivetti e una bugia. Regge.',
    'Riparato con pezzi trovati qui in giro, cioè dell’auto.',
  ],
} as const;

/** L'Ufficio Recupero Crediti ha una frequenza tutta sua, e la usa. */
export const RADIO = [
  'Ufficio Recupero Crediti: la sua chiamata è importante. Il suo debito di più.',
  'Le ricordiamo che la fine del mondo non costituisce causa di forza maggiore.',
  'Gentile debitore, abbiamo pignorato l’alba. La può guardare fino a venerdì.',
  'L’ultimo proprietario risulta deceduto. Le due rate mancanti, no.',
  'Offerta: paghi oggi e le togliamo un interesse. Uno, singolo, a scelta nostra.',
  'La sua pratica è stata affidata a un collega senza hobby.',
  'Per contestare il debito, premere uno. Non abbiamo tasti. Buon viaggio.',
  'Musica d’attesa: il pianista è morto, resta l’attesa.',
  'Abbiamo provato a chiamarla a casa. La casa non c’era. Addebitata la chiamata.',
  'Un sondaggio: da uno a dieci, quanto teme il nostro prossimo messaggio?',
];

export const TOWED = [
  'Arrivata sul carro attrezzi. I clienti fingono di non aver visto.',
  'Trainata fin qui. Tecnicamente è un’auto a guida autonoma.',
];

export const ARRIVALS = [
  'Il bazar la accoglie con l’entusiasmo di chi ha già visto l’auto.',
  'È arrivata intera. Il plurale sarebbe stato più esatto.',
  'Un colono si avvicina, guarda, si allontana. Buon segno.',
];

const lastPicked = new Map<readonly unknown[], unknown>();

/** Una voce a caso, mai la stessa due volte di fila. */
export function pick<T>(list: readonly T[]): T {
  const others = list.length > 1 ? list.filter((item) => item !== lastPicked.get(list)) : list;
  const item = others[Math.floor(Math.random() * others.length)]!;
  lastPicked.set(list, item);
  return item;
}
