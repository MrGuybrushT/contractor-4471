import { seedOf } from './city';
import { isNight } from './clock';
import { RESERVE } from './fuel';
import { WELCOME } from './phone';
import { restore, save, type Local, type Save } from './save';
import { circle, money, toll } from './trade';
import { createWorld, type World } from './world';

/** Il varco tra due quartieri: la guardia, il cancello e che cosa passa di là. Pagato una volta, resta aperto. */
export function bribe(w: World): boolean {
  const j = w.job, t = toll(j); if (j.open || w.car !== w.heap || j.cash < t) return false;
  j.cash -= t; setGate(w, true); w.notices.push({ kind: 'soldi', text: `Meno ${money(t)}. Il cancello si apre, e resta aperto. Nessuno ha visto niente.` }); return true;
}
/** Aperto, il cancello non ferma più nessuno: resta dov'è solo per chi lo disegna. */
export function setGate(w: World, open: boolean): void { w.job.open = open; w.city.exit.gate.top = open ? -1 : 2.3; }
/** Il quartiere in cui si sta entrando, o niente. */
export function crossing(w: World): number | null {
  const { city: c, job: j } = w, { x, z } = w.car.body; if (w.car !== w.heap) return null; const on = (p: { z: number }) => !c.plan || Math.abs(z - p.z) < 9;
  return j.open && x > c.exit.x + 24 && on(c.exit) ? j.city + 1 : c.entry && x < c.entry.x - 24 && on(c.entry) ? j.city - 1 : null;
}

/** Quello che si porta sempre addosso: auto, pezzi, contanti, conto, debito e stelle. Garage, attività, lavori e furti restano al loro quartiere. */
const OWN = ['cash', 'account', 'debt', 'rep', 'have', 'mounted', 'runs', 'boom', 'grades', 'extras', 'gas', 'dents', 'escapes', 'caught', 'best', 'bumps', 'driven', 'mule', 'kennel', 'grip', 'sun', 'pact'] as const;
/** Episodi che si raccontano di nuovo in ogni quartiere. */
const LOCAL = ['varco', 'indietro', 'pronto', 'agguato', 'carcasse', 'garage', 'lavaggio', 'pizzo', 'ricambi', 'noleggio', 'daparte', 'migliorie'];
export function travel(w: World, to: number): Save {
  const j = w.job, { elsewhere: _, ...here } = save(w), others: Record<string, Local> = { ...w.elsewhere, [j.city]: here }, known = others[to]; delete others[to];
  const n = createWorld(seedOf(to)), k = n.job; if (known) { restore(n, { ...known, elsewhere: {} }); } // le attività hanno lavorato anche senza nessuno intorno: vedi `business.ts`
  else { k.city = to; k.den.arredo = Math.min(to, 2); /* si riparte, ma da un posto migliore */ k.told = j.told.filter((t) => !LOCAL.includes(t)); k.post = WELCOME(to, n.city.name, j.debt).map(([from, text, at]) => ({ from, text, at })); }
  const met = circle(k); Object.assign(k, structuredClone(Object.fromEntries(OWN.map((o) => [o, j[o]])))); if (k.mule.fatto) { k.ride = 'casa'; if (!known) k.post.push({ from: 'Dott.ssa Bielle', text: 'Il fuoristrada non è venuto con te. Se ti serve anche qui, passa in accettazione, davanti all’officina: te lo porto in ambulanza. Con un garage tuo sarebbe gratis.', at: 40 }); } if (known && (circle(k) !== met || k.offers.some((o) => !!o.night) !== isNight(k))) k.offers = []; /* i clienti sono cambiati come chi li serve */ k.fuel.heap = RESERVE; /* quanto è lunga la strada tra due quartieri non lo dice nessuno: finisce la benzina */ n.elsewhere = others;
  Object.assign(n.heap.body, to > j.city ? { x: n.city.entry!.x + 9, z: n.city.entry!.z, yaw: 0 } : { x: n.city.exit.x - 9, z: n.city.exit.z, yaw: Math.PI }); n.car = n.heap; return save(n);
}
