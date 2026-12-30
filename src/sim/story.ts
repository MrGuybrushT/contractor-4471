import { PRICE, ready } from './job';
import { send } from './phone';
import { jobless } from './prologue';
import { vault } from './den';
import { town } from './city';
import { boss } from './fence';
import { business, found, NAMES, SHARE } from './business';
import { homePrice, money, toll, washFull, washPrice } from './trade';
import { ruin } from './tow';
import type { World } from './world';

/** La storia arriva sul telefono quando serve: ogni episodio ha una condizione e si racconta una volta sola. */
const BEATS: { id: string; from: string; text: string | ((w: World) => string); wait: number; when: (w: World) => boolean }[] = [
  { id: 'ines', from: 'Ines', wait: 12, text: 'Krrr. Attilio ti avrà offerto un carburatore. Il mio, krrr, ha una provenienza: la I. Se spegni il motore si può parlare del prezzo.', when: ({ job: j }) => !!j.hole && !j.runs && !jobless(j) && !j.have.carburatore && !j.mounted.carburatore },
  { id: 'lavori', from: 'Mezzavita Consegne', wait: 22, text: 'Licenziato, non inutile. Apri Lavori: ti paghiamo a pacco, come prima, ma senza sedia.', when: ({ job: j }) => j.boom && !j.city },
  { id: 'varco', from: 'Guardia, varco est', wait: 40, text: (w) => `So che vuoi andartene: la U sulla mappa. ${money(toll(w.job))}, solo contanti. Non faccio sconti: ho anch’io un debito.`, when: ({ job: j }) => j.boom },
  { id: 'conto', from: 'Mezzavita Banca', wait: 5, text: 'Fatti pagare sul conto: tratteniamo solo il 10%. Lo stesso se versi contanti. Il pulito costa.', when: ({ job: j }) => j.contract?.stage === 'consegna' },
  { id: 'contanti', from: 'Ines', wait: 6, text: (w) => `I contanti sono tuoi, krrr, finché ${boss(w.job).name} non ti prende. La B è la banca: al sicuro sì, ma in ostaggio.`, when: ({ job: j }) => j.done > 0 },
  { id: 'bielle', from: 'Dott.ssa Bielle', wait: 30, text: 'Sento la tua auto da qui. Soffre. Portala in officina, la O. Operiamo solo in contanti.', when: ({ job: j }) => j.done > 0 && j.runs },
  { id: 'carcasse', from: 'Dott.ssa Bielle', wait: 20, text: 'Nei cortili ci sono donatori, la C sulla mappa. I parenti non hanno obiezioni. Ho controllato.', when: ({ job: j }) => j.done > 1 && j.runs && j.hulks.length > j.stripped.length },
  { id: 'garage', from: 'Agenzia Buonanima', wait: 14, text: (w) => `Vendesi garage, causa decesso: la G. ${money(homePrice(w.job))}, solo dal conto. Dentro, i contanti non li ruba nessuno. Il materasso è compreso.`, when: ({ job: j }) => j.done > 1 && j.boom },
  { id: 'indietro', from: 'Guardia, varco ovest', wait: 30, text: ({ job: j }) => `Per tornare a ${town(j.city - 1)}: varco ovest, la V sulla mappa. È gratis e sempre aperto. Le tue cose sono ancora lì. Nessuno le voleva.`, when: ({ job: j }) => j.city > 0 },
  { id: 'migliorie', from: 'Agenzia Buonanima', wait: 25, text: (w) => `Il tuo garage può crescere: cassaforte, ponte, porta blindata. Nel barattolo del caffè stanno solo ${money(vault(w.job))}. Il precedente proprietario lo ha scoperto tardi.`, when: ({ job: j }) => j.home },
  { id: 'lavaggio', from: 'La vedova Candeggi', wait: 16, text: (w) => `Vendo l’autolavaggio di mio marito, la L. ${money(washPrice(w.job))} dal conto. L’acqua brilla da sola: risparmia sulle luci.`, when: ({ job: j }) => j.done > 3 && j.boom && business(j) === 'lavaggio' && !j.wash },
  { id: 'pizzo', from: 'Pony Pizzo', wait: 16, text: (w) => `Cediamo l’attività, la Z: ${money(washPrice(w.job))} dal conto. Passiamo noi a svuotare le tue casse, qui e altrove. Teniamo il ${SHARE * 100}%, per la mozzarella.`, when: ({ job: j }) => j.done > 1 && business(j) === 'pizzo' && !j.wash },
  { id: 'ricambi', from: 'Un magazziniere', wait: 16, text: (w) => `Vendesi ricambi «recuperati», la R: ${money(washPrice(w.job))} dal conto. Ogni tanto arriva un pezzo raro. Di solito di notte, di corsa.`, when: ({ job: j }) => j.done > 1 && business(j) === 'ricambi' && !j.wash },
  { id: 'daparte', from: 'Il magazziniere', wait: 2, text: 'Capo, ti ho messo da parte un pezzo: la R. Vieni tu, che Pony Pizzo porta i soldi, ma i pezzi se li tiene.', when: ({ job: j }) => !!found(j) },
  { id: 'fattura', from: 'Dott.ssa Bielle', wait: 20, text: 'Ho letto la tua fattura, in sala d’attesa. «Veicolo, $4.000». Se l’hai pagato è tuo: la F, dov’è esploso. Passa da me per i pezzi grossi.', when: (w) => w.job.home && ruin(w) },
  { id: 'perche', from: 'Ines', wait: 12, text: 'Di là pagano di più. Krrr. Le tue stelle ti seguono ovunque, belle o brutte. Il debito pure, ma lui è sempre brutto.', when: ({ job: j }) => j.done > 2 },
  { id: 'stelle', from: 'Mezzavita Valutazioni', wait: 3, text: 'La tua valutazione è cambiata: la vedi in alto. Una consegna vale mezza stella: in su se arriva, in giù se sparisce. In cima i clienti fidati, in fondo quelli che non esistono.', when: ({ job: j }) => j.rep !== 50 },
  { id: 'pronto', from: 'Guardia, varco est', wait: 2, text: (w) => `Ti vedo le tasche da qui. ${money(toll(w.job))}, tutti insieme. E occhio a chi ti segue.`, when: ({ job: j }) => j.boom && j.cash >= toll(j) },
];

export function stepStory(w: World): void {
  const j = w.job; if (j.phase === 'fuga' || Math.floor(w.time * 4) === Math.floor((w.time - 1 / 120) * 4)) return;
  // un episodio alla volta: finché ce n'è uno in viaggio, gli altri aspettano
  if (!j.told.includes('strada') && Math.hypot(w.car.body.x - w.city.start.x, w.car.body.z - w.city.start.z) > 25) j.told.push('strada');
  for (const b of BEATS) if (!j.told.includes(b.id) && b.when(w)) { j.told.push(b.id); send(w, b.from, typeof b.text === 'string' ? b.text : b.text(w), Math.max(b.wait, (j.post.at(-1)?.at ?? 0) - w.time + 9)); return; }
}

export interface Keys { gas: string; act: string; page: string; pick: string }
/** Un suggerimento alla volta, su quello che si sta facendo adesso. Niente da leggere quando non serve più. */
export function lesson(w: World, k: Keys, page: number): string {
  const j = w.job, c = j.contract; if (j.crank || j.serve || j.city > 0) return '';
  if (j.phase === 'fuga') return j.escapes || j.caught ? '' : 'Gira gli angoli: deve perderti di vista per qualche secondo';
  if (j.prologue) return j.told.includes('strada') ? '' : `${k.gas} per partire. Porta la cassa alla P sulla mappa`; if (j.drop >= 0 || jobless(j)) return '';
  const work = c ? (c.stage === 'ritiro' ? `Vai alla P e fermati accanto alla cassetta, poi ${k.act}` : 'Porta il pacco alla nuova P. Ogni botta costa') : page === 1 ? `${k.pick} per scegliere un lavoro, ${k.act} per accettare` : `${k.page} fino alla pagina Lavori del telefono`;
  if (!j.runs) {
    const b = j.have.batteria || j.mounted.batteria, g = j.have.carburatore || j.mounted.carburatore;
    if (c) return j.done ? '' : work;
    if (!b) return g ? 'Batteria: ce l’ha Attilio, la A. O la paghi, o la prendi e sparisci' : 'Attilio, la A sulla mappa, ha i pezzi. I soldi bastano per uno: l’altro si ruba, o si guadagna';
    if (!g) return j.cash < PRICE ? `Per il carburatore non bastano i soldi. ${j.done ? 'Serve una consegna' : work}` : 'Carburatore: da Attilio, la A, o da Ines, la I. Oppure a mani basse';
    return 'Torna al rottame, la R, e monta i pezzi';
  }
  if (!j.boom) return 'Allontanati dal fuoristrada';
  if (!j.done) return work;
  if (c) return '';
  if (!j.told.includes('sportello')) return 'In banca, la B, i contanti diventano conto: il garage, la G, si compra solo così';
  if (!j.told.includes('officina')) return j.cash < 120 ? '' : 'La O è l’officina: con motore e gomme il rottame smette di farsi compatire';
  if (!j.home && j.account >= homePrice(j)) return 'Il conto basta per il garage, la G: lì i contanti non li ruba nessuno';
  if (!j.wash && j.account >= washPrice(j)) return `Il conto basta per ${NAMES.lavaggio.the}, la L: incassa anche quando non ci sei`;
  if (j.wash && j.till >= washFull(j)) return 'La cassa dell’autolavaggio, la L, è piena';
  return !j.city && !j.heists && ready(j) && !j.told.includes('sfida') ? 'Ora l’auto regge una fuga: Attilio ha un’autoradio' : '';
}
