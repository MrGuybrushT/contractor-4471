import { circle, HOT, rate } from './trade';
import type { Job } from './job';
import { PARTS, type Gear } from './parts';

/** Il ricettatore: uno per quartiere, ognuno con merce migliore e un'auto più difficile da seminare del precedente. */
export interface Goods { /** Con l'articolo: "l'autoradio". */ name: string; value: number; gear?: Gear; grade?: number; part?: Piece }
export type Piece = 'batteria' | 'carburatore'
export interface Fence {
  name: string; role: string; letter: string; /** Dipinto sulla portiera, mezzo grattato. Nessuno lo commenta. */ badge: string;
  /** Battute quando lo si incontra, dalla prima all'ultima, e messaggi dopo ogni furto riuscito. */
  remarks: readonly string[]; rants: readonly string[]; caught: string;
  goods: readonly Goods[]; /** Quello che ha sempre. */ always: Goods; sign: [string, string];
  /** Gradino di partenza e ultimo, in `TUNES`. */ from: number; to: number; paint: [number, number, number];
}
/** I motori non si vendono qui: si montano solo in officina. */
const gear = (g: 'gomme' | 'ammortizzatori', grade: number): Goods => ({ name: `${g === 'gomme' ? 'le gomme' : 'gli ammortizzatori'} ${PARTS[g].names[grade]!}`, value: PARTS[g].price[grade]!, gear: g, grade });
const RADIO_SET: Goods = { name: 'l’autoradio', value: 60 };
/** I due pezzi del rottame: stesso prezzo, e in tasca all'inizio ci sono i soldi per uno solo. */
export const SPARES: readonly Goods[] = [{ name: 'la batteria', value: 95, part: 'batteria' }, { name: 'il carburatore', value: 95, part: 'carburatore' }];
/** Il messaggio dopo il furto di un pezzo. */
export const GRIEF: Record<Piece, string> = { batteria: 'Quella batteria aveva un valore affettivo. Novantacinque dollari di affetto.', carburatore: 'Anche il carburatore. Io ti trovo un’auto e tu mi smonti la mia. Imparano tutti in fretta, i corrieri.' };

export const FENCES: readonly Fence[] = [
  {
    name: 'Attilio', role: 'ricettatore', letter: 'A', badge: '4470', from: 0, to: 3, paint: [0.26, 0.05, 0.03], sign: ['NIENTE È IN VENDITA', 'neanche io. Attilio'],
    remarks: ['Ancora tu? Tutto questo è già stato rubato una volta, un po’ di rispetto. E ho montato i paraurti.', 'Ho impegnato il frigo per quei fari. Ti vedo anche se non ti voglio vedere.', 'La panchina sul baule fa carico aerodinamico. L’ho letto su un muro. Provaci.'],
    rants: ['Ho venduto il tavolo. In cambio ho un paraurti da camion.', 'Il frigo è andato. Ora ho quattro fari sul tetto. Ti vedo.', 'Mangio in piedi, al buio e senza panchina. Però vado forte.'],
    caught: 'La roba è tornata a casa. Tu invece una casa non ce l’hai.',
    goods: [RADIO_SET, gear('gomme', 2), RADIO_SET, gear('ammortizzatori', 2)], always: RADIO_SET,
  },
  {
    name: 'Wanda', role: 'antiquariato recente', letter: 'W', badge: '2137', from: 2, to: 5, paint: [0.05, 0.11, 0.2], sign: ['ANTICHITÀ DI IERI', 'chi rompe scappa. Wanda'],
    remarks: ['Pezzi unici, tutti di provenienza altrui. Si guarda con gli occhi, si paga con le mani in vista.', 'Attilio? Ah, quello del frigo. E tu, scommetto, la storia della batteria. Ho un ottimo occhio per i falsi, e il tuo sorriso lo era.', 'Ho fatto tarare il motore da un orologiaio. Morto, ma preciso.', 'Tocca ancora qualcosa e ti metto in vetrina.'],
    rants: ['Era del Settecento. Settecento metri da qui, ma sempre storia.', 'Ho una lista clienti. Tu sei in un’altra lista.', 'Il collezionista rivuole il pezzo. Io rivoglio te.', 'Complimenti. Ti stimo in crescita, come tutto ciò che è raro e sta per sparire.'],
    caught: 'Restituzione spontanea. Ti ho tolto anche il disturbo, in contanti.',
    goods: [{ name: 'l’organo da chiesa, tascabile', value: 140 }, gear('ammortizzatori', 3), { name: 'il quadro del Notaio, col Notaio', value: 170 }, gear('gomme', 3)], always: { name: 'l’orologio di un morto puntuale', value: 150 },
  },
  {
    name: 'I fratelli Sbrega', role: 'import, senza export', letter: 'S', badge: '0903', from: 3, to: 5, paint: [0.16, 0.17, 0.05], sign: ['SBREGA & SBREGA', 'uno guarda, l’altro anche'],
    remarks: ['Lui è quello simpatico. Anche lui.', 'Mio fratello dice che sei tornato. Mio fratello dice sempre la verità, è un problema.', 'Abbiamo un motore a testa, sulla stessa auto.', 'Vai pure. A noi piace correre.'],
    rants: ['Ne hai rubato uno. Noi siamo due.', 'Mio fratello piange. Io guido.', 'Sappiamo dove non abiti.', 'Bravo. Adesso però torna.'],
    caught: 'Preso da tutti e due. È raro, di solito litighiamo.',
    goods: [{ name: 'il bancomat, intero', value: 280 }, gear('gomme', 3), gear('ammortizzatori', 3)], always: { name: 'la cassaforte, chiusa da sempre', value: 240 },
  },
];
export const boss = (j: Job): Fence => FENCES[Math.min(j.city, FENCES.length - 1)]!;
/** Pezzi che servono ancora al rottame. Li tiene solo chi comanda nel primo quartiere. */
export const spares = (j: Job): Goods[] => (j.city || j.runs ? [] : SPARES.filter((g) => !j.have[g.part!] && !j.mounted[g.part!]));
/** Che cosa tiene in vista adesso. */
export const wares = (j: Job): Goods => { const g = spares(j)[0] ?? boss(j).goods[j.heists] ?? boss(j).always; return g.gear || g.part ? g : { ...g, value: Math.round((g.value * (j.city ? rate(j) : 1) * (circle(j) === 'basso' ? HOT : 1)) / 5) * 5 }; };
/** Migliorie di motore e gomme che servono per avere una speranza, per gradino di chi insegue. Misurate con `tools/prova-fuga.ts`. */
export const NEED = [0, 2, 3, 4, 5, 6] as const;
/** Chi c'è alla guida dell'auto che insegue: il ricettatore del quartiere, o il cliente a cui si è venduto stucco. */
export const hunter = (j: Job): { name: string; the: string; role: string; letter: string; colour: string } => (j.client ? { name: 'Karma', the: 'il cliente', role: 'il cliente dell’auto truccata', letter: 'K', colour: '#e88bff' } : { ...boss(j), the: boss(j).name, colour: '#d8502c' });
