import type { HikerAnswer, HikerTruth, LootKind } from '../../sim/raid.ts';
import type { PartName } from '../../sim/parts.ts';

/** I predoni erano impiegati al catasto. Adesso accatastano direttamente. */
export const RAID_LINES = {
  spotted: [
    'Megafono: “Ispezione accessori. Prosegua pure, facciamo in corsa.”',
    'Megafono: “Bella macchina. Un po’ troppo completa.”',
    'Megafono: “Buongiorno, censimento portiere. Quante ne ha? Ancora per quanto?”',
  ],
  took: [
    'Il relitto aveva dei proprietari. Si sono svegliati, e di pessimo umore.',
    'Megafono: “Quella roba era nostra. L’avevamo rubata noi.”',
  ],
  bait: [
    'L’autostoppista ha fischiato. Non era un complimento.',
    'Era un’esca. L’autostoppista prende una percentuale.',
  ],
  shot: ['Spari su personale in servizio. Il personale prende servizio.'],
  /** `%` è l'accessorio. */
  aiming: [
    'Megafono: “Fermi così, che prendiamo la misura. %, giusto?”',
    'Mirano all’accessorio: %. Colpire chi mira, o cambiare lato.',
  ],
  hookedByThem: [
    'Arpionata: %. Il cavo si taglia a rivetti.',
    'Hanno agganciato qualcosa di nostro: %. Chiedere indietro non serve. Sparare al cavo sì.',
  ],
  hookedByUs: [
    'Agganciata: %. Adesso frenare, e vediamo chi ci tiene di più.',
    'Presa: %. Frenare: il resto lo fa il verricello.',
  ],
  tornByUs: ['%: ora è nel bagagliaio. Passaggio di proprietà informale.'],
  tornOnRoad: ['%: staccata, ma il bagagliaio è pieno. È rimasta in strada, a pensarci.'],
  tornByThem: [
    '%: strappata. L’auto è più leggera, il portafoglio anche.',
    '%: andata. Hanno salutato con quella.',
  ],
  snappedTheirs: ['Il loro cavo ha ceduto. Era in comodato.'],
  cutTheirs: ['Cavo tagliato. Chiamavano la cosa “leasing”.'],
  poleTheirs: ['Il palo ha tagliato il loro cavo. Finalmente una rete che funziona.'],
  missedByThem: ['Arpione mancato. Hanno pescato una duna.'],
  shieldBroken: ['%: distrutta parando i colpi. Ha fatto più di molti parenti.'],
  ducked: [
    'Colpito il cappello. L’arpioniere prosegue da sdraiato.',
    'L’arpioniere si è abbassato. Valuta un impiego al chiuso.',
  ],
  noAmmo: ['Rivetti finiti. Resta l’arpione, e la conversazione.'],
  morale: [
    'Si arrendono. Il coraggio era in leasing.',
    'I predoni hanno rassegnato le dimissioni, correndo.',
  ],
  rivalBeaten: ['Il concorrente si è fermato. Il libero mercato, stavolta, ha funzionato.'],
  escaped: [
    'Hanno smesso di inseguire. Fine del turno.',
    'Seminati. Compileranno un modulo.',
    'L’inseguimento è sospeso per pausa sindacale.',
  ],
  sated: ['Hanno preso abbastanza e se ne vanno. Lasceranno una recensione.'],
  robbedCredits: ['Riscossione coatta: % crediti. Hanno lasciato un volantino.'],
  robbedPart: ['Si sono presi il pezzo migliore: %. Avevano buon gusto.'],
  robbedRivets: ['Niente contanti: si sono presi % rivetti e un po’ di autostima.'],
  alms: ['Non c’era niente da rubare. Hanno lasciato % rivetti, per pena.'],
  loot: ['Bottino a terra. Fermarsi, scendere e fare la spesa.'],
  rival: [
    'Un concorrente va allo stesso bazar. Chi arriva prima si tiene un cliente in più.',
    'Davanti c’è un altro venditore. Stesso bazar, stessi clienti, auto più lucida.',
  ],
  /** `%` è il cliente. */
  outsold: ['Il concorrente è arrivato prima. Un cliente ha già comprato da lui: %.'],
  outran: ['Arrivati prima del concorrente. Al bazar se ne parlerà per minuti.'],
} as const;

/** L'autostoppista: che cosa dice, che cosa gli si risponde e chi era davvero. */
export const HIKER = {
  name: 'Autostoppista',
  greetings: [
    'Va al bazar? Anch’io. Ho solo questa valigia e pochissime domande.',
    'Un passaggio? L’ultimo che si è fermato è ancora qui intorno. Un po’ ovunque.',
    'Buongiorno. Non sono un’esca. Lo dico perché me lo chiedono sempre.',
  ],
  answers: {
    ride: 'Farlo salire',
    rivets: 'Dargli 6 rivetti e tanti auguri',
    refuse: 'Ripartire guardando altrove',
  } satisfies Record<HikerAnswer, string>,
  truths: {
    bait: [''],
    thief: ['È sceso alla prima buca, con un pezzo del bagagliaio: %. La valigia era vuota.'],
    payer: ['Ha pagato il passaggio: % crediti. Un onesto. Andrebbe esposto.'],
    giver: ['Ha ringraziato con un accessorio: %. Meglio non chiedere di chi fosse.'],
    nobody: ['Non è successo niente. Nel deserto è una notizia.'],
  } satisfies Record<HikerTruth, readonly string[]>,
};

/** Come si ferma un'auto, a seconda di che cosa le si è tolto. */
export const STOPPED: Partial<Record<PartName, string>> = {
  motore: 'Il loro motore è fuso. Peccato: intero si vendeva meglio.',
  serbatoio: 'Serbatoio bucato. Hanno finito la benzina e gli argomenti.',
  batteria: 'La loro batteria è morta. Ci sono state brevi condoglianze.',
  ruote: 'Senza ruote non si insegue nessuno. Il resto dell’auto ringrazia.',
};

export const LOOTED: Record<LootKind, readonly string[]> = {
  cassa: [
    'Cassa comune: % crediti. Dentro anche i turni delle pulizie, mai rispettati.',
    'Cassa comune: % crediti, e una colletta per il compleanno di qualcuno.',
  ],
  rivetti: ['Un secchio di rivetti: %. Alcuni erano già stati sparati oggi.'],
  benzina: ['Tanica travasata. Sa di qualcun altro.'],
};
