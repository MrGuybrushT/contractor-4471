import { describe, expect, it } from 'vitest';
import { burn } from '../src/sim/fuel';
import { IDLE } from '../src/sim/car';
import { seedOf } from '../src/sim/city';
import { choose, nearby, refit, talk } from '../src/sim/job';
import { change, set } from '../src/sim/missions';
import { box, contact } from '../src/sim/body';
import { fire, ripe } from '../src/sim/claw';
import { travel } from '../src/sim/exit';
import { begin } from '../src/sim/prologue';
import { parse, restore, save } from '../src/sim/save';
import { openShop } from '../src/sim/shop';
import { duty } from '../src/sim/route';
import { bounty, charred, hook, hookable, ruin, unhook } from '../src/sim/tow';
import { keep, restoreHulk, sellHulk, stepWard } from '../src/sim/ward';
import { note, short, toll } from '../src/sim/trade';
import { tryClaw, tryTow } from '../src/sim/tryout';
import { createWorld, rescue, stepWorld, type World } from '../src/sim/world';

const go = (w: World, c: Partial<typeof IDLE>, s: number, each?: () => void) => { for (let i = 0; i < s * 120; i++) { stepWorld(w, { ...IDLE, ...c }, { counter: 0.75 }); each?.(); } };
/** Alla guida del fuoristrada recuperato, in un campo vuoto, con una carcassa dietro. */
const field = (city = 0) => { const w = createWorld(seedOf(city)); w.job.city = city; tryTow(w); const h = w.city.wrecks[0]!; Object.assign(w.hero.body, { x: 2000, z: 0, yaw: 0, vx: 0, vz: 0, r: 0 }); Object.assign(h, { x: 1993, z: 0.8, yaw: 0.4, vx: 0, vz: 0, r: 0 }); return { w, h, b: w.hero.body }; };

describe('fuoristrada recuperato', () => {
  it('si compra a pezzi da Bielle, si monta dov’è esploso e si parte senza rottame', () => {
    const w = createWorld(seedOf(0)), j = w.job; Object.assign(j, { runs: true, boom: true, prologue: false, home: true, cash: 850, done: 5 }); Object.assign(w.hero.body, { x: 62, z: 99 }); w.car = w.heap; refit(w); expect(ruin(w)).toBe(true);
    openShop(w, j.garage, 0); j.serve!.slide = 1; choose(w, 'mulo'); for (const p of ['motore', 'ruote', 'impianto'] as const) { j.serve!.step = 'parla'; choose(w, `mulo-${p}`); } expect([j.cash, j.mule.motore, j.mule.ruote, j.mule.impianto]).toEqual([0, 1, 1, 1]); j.serve = null;
    Object.assign(w.heap.body, { x: 66, z: 99, vx: 0, vz: 0 }); w.heap.speed = 0; w.chaser.body.x = -300; expect(nearby(w)).toBe('resti'); expect(talk(w, 'resti').choices[0]!.act).toBe('innesta'); choose(w, 'innesta'); expect(talk(w, 'resti').choices[0]!.act).toBe('resuscita'); choose(w, 'resuscita');
    expect(w.car).toBe(w.hero); expect(ruin(w)).toBe(false); expect(w.heap.body.x).toBeLessThan(-300); const x = w.hero.body.x, z = w.hero.body.z; go(w, { gas: 1 }, 1.5); expect(Math.hypot(w.hero.body.x - x, w.hero.body.z - z)).toBeGreaterThan(1);
    // brucia ancora: lento, senza gancio, e il navigatore dice Bielle
    expect(charred(w)).toBe(true); expect(hookable(w)).toBeNull(); go(w, { gas: 1 }, 4); expect(w.hero.speed).toBeLessThan(18); expect(duty(w)!.letter).toBe('O'); { const h = parse(JSON.stringify(save(w))); if (typeof h === 'string') throw new Error(h); expect(h.job.mule.rotto).toBe(true); delete (h.job.mule as { rotto?: boolean }).rotto; const o = parse(JSON.stringify(h)); expect(typeof o === 'string' ? o : o.job.mule.rotto).toBe(false); }
    Object.assign(w.hero.body, { x: w.desk.x, z: w.desk.z, vx: 0, vz: 0, r: 0 }); w.hero.speed = 0; expect(nearby(w)).toBe('accettazione'); expect(talk(w, 'accettazione').choices[0]!.no).toBeTruthy(); j.account = 500; choose(w, 'rinnova'); expect([j.account, j.mule.rotto]).toEqual([100, false]); go(w, {}, 0.1); expect(w.hero.spec.power).toBeGreaterThan(200_000);
    // si salva, si ricarica, si cambia auto in garage e si ritorna
    const s = parse(JSON.stringify(save(w))); if (typeof s === 'string') throw new Error(s); const n = createWorld(seedOf(0)); restore(n, s); expect(n.car).toBe(n.hero); expect(n.job.mule.fatto).toBe(true); expect(ruin(n)).toBe(false); expect(n.heap.body.x).toBeLessThan(-300);
    change(n); expect(n.car).toBe(n.heap); expect(n.hero.body.x).toBeLessThan(-300); const t = parse(JSON.stringify(save(n))); if (typeof t === 'string') throw new Error(t); restore(w, t); expect(w.car).toBe(w.heap); expect(ruin(w)).toBe(false); change(w); expect(w.car).toBe(w.hero);
  });
  it('la voce di prova funziona anche dal prologo e in ogni quartiere', () => {
    for (let c = 0; c < 5; c++) { const w = createWorld(seedOf(c)); w.job.city = c; if (!c) begin(w); tryTow(w); expect(w.car).toBe(w.hero); expect(w.job.prologue).toBe(false); go(w, { gas: 1 }, 1); expect(w.car.speed).toBeGreaterThan(2); expect(typeof parse(JSON.stringify(save(w)))).toBe('object'); }
  });
});
describe('traino', () => {
  it('la berlina non ha il gancio, il fuoristrada sì, e serve arrivarci di coda', () => {
    const { w, b } = field(); expect(hookable(w)).not.toBeNull(); b.yaw = Math.PI; expect(hookable(w)).toBeNull(); b.yaw = 0; w.car = w.heap; expect(hookable(w)).toBeNull();
  });
  it('segue senza staccarsi, pesa in accelerazione e si può mollare in corsa', () => {
    const { w, h, b } = field(), alone = field(); hook(w); go(w, { gas: 1 }, 5); go(alone.w, { gas: 1 }, 5); expect(w.job.tow).not.toBeNull(); expect(w.car.speed).toBeLessThan(alone.w.car.speed * 0.8); expect(w.car.speed).toBeGreaterThan(12);
    let far = 0; for (const c of [{ gas: 0.7, steer: 1 }, { gas: 0.7, steer: -1 }, { gas: 1, handbrake: true, steer: 1 }, { brake: 1 }, { gas: 1 }]) go(w, c, 1.6, () => { far = Math.max(far, Math.hypot(b.x - h.x, b.z - h.z)); }); expect(w.job.tow).not.toBeNull(); expect(far).toBeLessThan(6.2); expect(far).toBeGreaterThan(4);
    unhook(w); go(w, { gas: 1 }, 3); expect(Math.hypot(b.x - h.x, b.z - h.z)).toBeGreaterThan(20); expect(Math.hypot(h.vx, h.vz)).toBeLessThan(0.5);
  });
  it('il carro attrezzi e un caricamento sganciano, e niente impazzisce', () => {
    const { w } = field(); hook(w); rescue(w); expect(w.job.tow).toBeNull(); const q = field(); hook(q.w); const s = parse(JSON.stringify(save(q.w))); if (typeof s === 'string') throw new Error(s); restore(q.w, s); expect(q.w.job.tow).toBeNull();
  });
  it('Bielle paga la distanza dal punto di aggancio, meno se è vuota, e una volta sola', () => {
    const pay = (dist: number, stripped: boolean) => { const { w } = field(), j = w.job, h = j.hulks[0]!, { x, z } = j.garage.bay; if (stripped) j.stripped.push(0); j.tow = { body: h, end: 1, slack: 0, from: { x: x + dist, z } }; Object.assign(w.hero.body, { x, z: z - 8, vx: 0, vz: 0 }); w.car.speed = 0; const n = bounty(w), had = j.cash; sellHulk(w); expect(j.cash - had).toBe(n); expect(h.x).toBeLessThan(-300); expect(j.stripped).toEqual([0]); sellHulk(w); expect(j.cash - had).toBe(n); return n; };
    expect(pay(150, false)).toBe(170); expect(pay(20, false)).toBeLessThan(80); expect(pay(150, true)).toBe(100);
  });
});
describe('carcasse da Bielle', () => {
  const bring = (cash = 1000) => { const { w, h } = field(2), j = w.job; j.cash = cash * 45; j.rep = 50; j.tow = { body: h, end: 1, slack: 0, from: { x: j.garage.bay.x + 150, z: j.garage.bay.z } }; return { w, h, j, i: w.city.wrecks.indexOf(h) }; };
  const wait = (w: World, s: number) => { const hits: unknown[] = []; for (let i = 0; i < s; i++) stepWard(w, 1, (at) => { hits.push(at); w.job.phase = 'fuga'; }); return hits; };
  it('riparata tutta: costa, si vende col cartello, alza le stelle e non torna', () => {
    const { w, h, j, i } = bring(), had = j.cash; restoreHulk(w, 'sana'); const { price } = j.ward.stall!; expect(had - j.cash).toBe(120 * 45); expect(price).toBeGreaterThan(120 * 45); expect([h.x, h.z]).toEqual([w.stand.x, w.stand.z]); expect(j.tow).toBeNull();
    expect(hookable(w)).toBeNull(); wait(w, 100); expect(j.ward.stall).toBeNull(); expect(j.ward.drawer).toBe(price); expect(h.x).toBeLessThan(-300); expect(j.rep).toBe(60); expect(wait(w, 300)).toHaveLength(0); expect(j.phase).toBe('calma');
    // l'incasso aspetta da Bielle, senza scadenze
    Object.assign(w.hero.body, j.garage.bay); w.car.speed = 0; const c = j.cash; wait(w, 1); expect(j.cash - c).toBe(price); expect(j.ward.drawer).toBe(0);
    // e al posto della carcassa, lontano dagli occhi, prima o poi ce n'è un'altra con la matricola
    w.hero.body.x = 2000; wait(w, 200); expect([h.x, h.z]).toEqual([w.yards[i]!.x, w.yards[i]!.z]); expect(j.ward.fresh[0]![0]).toBe(i); expect(j.mail.concat(j.post).some((m) => m.text.includes(String(j.ward.fresh[0]![1])))).toBe(true);
  });
  it('solo truccata: rende di più, abbassa le stelle, e il cliente torna mentre l’auto muore per strada', () => {
    const a = bring(), b = bring(); restoreHulk(a.w, 'sana'); restoreHulk(b.w, 'trucco'); expect(a.j.ward.stall!.price).toBe(b.j.ward.stall!.price); expect(b.j.cash).toBeGreaterThan(a.j.cash);
    const { w, h, j, i } = b, { x, z } = [...j.stops].sort((p, q) => Math.hypot(q.x - w.stand.x, q.z - w.stand.z) - Math.hypot(p.x - w.stand.x, p.z - w.stand.z))[0]!; Object.assign(w.hero.body, { x, z }); w.car.speed = 0; const c = j.cash; const hits = wait(w, 400); expect(j.rep).toBe(40); expect(hits).toHaveLength(1); expect(j.cash).toBe(c); expect(j.ward.dead).toEqual([i]); expect(h.x).toBeGreaterThan(-50); expect(Math.hypot(h.x - x, h.z - z)).toBeGreaterThan(45);
    // si rimorchia e si ricomincia
    j.phase = 'calma'; j.tow = { body: h, end: 1, slack: 0, from: { x: h.x, z: h.z } }; restoreHulk(w, 'trucco'); expect(j.ward.dead).toEqual([]); expect(j.ward.stall!.i).toBe(i);
  });
  it('un’auto alla volta, soldi contati, e il salvataggio tiene tutto', () => {
    const { w, j, h } = bring(1); restoreHulk(w, 'sana'); expect(j.ward.stall).toBeNull(); expect(j.tow).not.toBeNull(); j.cash = 1e6; restoreHulk(w, 'trucco'); j.ward.curses.push([3, 40]); const s = parse(JSON.stringify(save(w))); if (typeof s === 'string') throw new Error(s); const n = createWorld(seedOf(2)); restore(n, s); expect(n.job.ward).toEqual(j.ward); expect(n.city.wrecks[0]!.x).toBeCloseTo(h.x, 2);
    j.tow = { body: w.city.wrecks[1]!, end: 1, slack: 0, from: { x: 0, z: 0 } }; const was = j.ward.stall; restoreHulk(w, 'sana'); expect(j.ward.stall).toBe(was); const bad = JSON.parse(JSON.stringify(save(w))); bad.job.ward.stall.i = 999; expect(typeof parse(JSON.stringify(bad))).toBe('string');
  });
  it('la carcassa fa bere di più il fuoristrada', () => { const { w, h } = field(), { w: v } = field(); hook(w); void h; expect(burn(w.job, w.car, 1, false, 1) / burn(v.job, v.car, 1, false, 1)).toBeCloseTo(1.35, 5); });
});
describe('degenza', () => {
  it('si cambia auto da Bielle a pagamento, senza garage, in qualunque quartiere', () => {
    const { w } = field(3), j = w.job; j.home = false; j.cash = 0; j.account = 100_000; Object.assign(w.hero.body, { x: w.desk.x, z: w.desk.z, yaw: w.desk.yaw }); w.car.speed = 0; expect(nearby(w)).toBe('accettazione'); const n = keep(w); choose(w, 'scambio'); expect(w.car).toBe(w.heap); expect(j.account).toBe(100_000 - n);
    expect(w.hero.body.x).toBeLessThan(-300); choose(w, 'scambio'); expect(w.car).toBe(w.hero); j.account = 0; choose(w, 'scambio'); expect(w.car).toBe(w.hero); expect(talk(w, 'accettazione').choices[0]!.no).toBeTruthy();
    j.home = true; change(w); expect(w.car).toBe(w.heap); expect(j.account).toBe(0); // in garage è gratis
  });
  it('il fuoristrada segue di quartiere in quartiere, avanti e indietro', () => {
    const { w } = field(0); change(w); expect(w.car).toBe(w.heap); const s = parse(JSON.stringify(travel(w, 1))); if (typeof s === 'string') throw new Error(s); const n = createWorld(seedOf(1)); restore(n, s); expect(n.job.mule.fatto).toBe(true); expect(n.job.home).toBe(false); expect(n.job.ride).toBe('casa');
    n.job.cash = 1e5; expect(n.job.kennel).toBe(0); const twice = keep(n); Object.assign(n.heap.body, { x: n.desk.x, z: n.desk.z }); n.car.speed = 0; expect(nearby(n)).toBe('accettazione'); choose(n, 'scambio'); expect(n.car).toBe(n.hero); expect(n.job.kennel).toBe(1); expect(1e5 - n.job.cash).toBe(twice); expect(keep(n)).toBe(twice / 2); choose(n, 'scambio'); expect(1e5 - n.job.cash).toBe(twice * 1.5); const b = parse(JSON.stringify(travel(n, 0))); if (typeof b === 'string') throw new Error(b); const m = createWorld(seedOf(0)); restore(m, b); expect(m.job.mule.fatto).toBe(true); expect(m.job.ride).toBe('casa'); expect(m.job.kennel).toBe(1); expect(ruin(m)).toBe(false);
  });
  it('accettazione libera e raggiungibile col morto dietro, in tutti i quartieri', () => { for (let c = 0; c < 5; c++) { const w = createWorld(seedOf(c)); for (const p of [w.desk, w.stand]) { const b = box(p.x, p.z, 2.4, 1, p.yaw); expect(w.near(p.x, p.z).some((o) => contact(b, o))).toBe(false); expect(w.loose.some((o) => o !== w.hero.body && contact(b, o))).toBe(false); } expect(Math.hypot(w.desk.x - w.stand.x, w.desk.z - w.stand.z)).toBeGreaterThan(8); expect(Math.hypot(w.desk.x - w.job.garage.bay.x, w.desk.z - w.job.garage.bay.z)).toBeLessThan(16); } });
});
describe('gancio contro i corrieri', () => {
  const duel = () => { const w = createWorld(seedOf(2)); w.job.city = 2; tryClaw(w); const c = w.job.claw!; c.mode = 'libero'; const p = w.city.roads!(150, 120, 1e9)!, b = w.hero.body, m = w.mark.body, k = Math.cos(p.yaw), s = Math.sin(p.yaw); w.loose = w.loose.filter((o) => Math.hypot(o.x - p.x, o.z - p.z) > 60); c.phase = 'canna'; c.t = 0; set(w, w.mark, p.x + k * 10, p.z - s * 10, p.yaw); Object.assign(b, { x: p.x, z: p.z, yaw: p.yaw, vx: k * 11, vz: -s * 11 }); Object.assign(m, { vx: k * 11, vz: -s * 11 }); return { w, c, b, m }; };
  it('un tasto aggancia da sé, una frenata strappa, passandoci sopra si raccoglie', () => {
    const { w, c, b } = duel(); expect(ripe(w)).toBe(true); expect(fire(w)).toBe(true); go(w, { gas: 0.4 }, 0.4); expect(c.phase).toBe('teso'); for (let i = 0; i < 12 && c.phase === 'teso'; i++) go(w, { brake: 1 }, 0.5); expect(c.wins).toBe(1); expect(c.phase).toBe('terra'); go(w, { brake: 1 }, 1.5); expect(w.city.roads!(c.crate.x, c.crate.z, 1e9)!.d).toBeLessThan(5.6);
    Object.assign(b, { x: c.crate.x, z: c.crate.z, vx: 0, vz: 0 }); go(w, {}, 0.1); expect(c.phase).toBe('bordo'); const had = w.job.cash; Object.assign(b, { x: b.x + 2000 }); go(w, {}, 6); expect(c.phase).toBe('attesa'); expect(w.job.cash).toBeGreaterThan(had);
  });
  it('lasciato lì buca la strada; il tasto molla; senza fuoristrada non si lancia', () => {
    const a = duel(); fire(a.w); go(a.w, { gas: 0.4 }, 0.4); expect(fire(a.w)).toBe(true); expect(a.c.phase).toBe('canna'); a.w.car = a.w.heap; expect(ripe(a.w)).toBe(false);
    const { w, c, b } = duel(); fire(w); go(w, { gas: 0.4 }, 0.4); for (let i = 0; i < 12 && c.phase === 'teso'; i++) go(w, { brake: 1 }, 0.5); go(w, { brake: 1 }, 2.2); expect(c.phase).toBe('terra'); b.x += 2000; go(w, {}, 0.2); expect(w.job.hole).not.toBeNull(); expect(typeof parse(JSON.stringify(save(w)))).toBe('object');
  });
});
describe('sportello', () => {
  it('il taglio cresce col quartiere e un tasto preleva giusto quello che manca per la guardia', () => {
    for (const [city, n] of [[0, 100], [1, 500], [2, 1000], [3, 5000], [4, 10000]] as const) {
      const w = createWorld(seedOf(city)), j = w.job; Object.assign(j, { city, runs: true, boom: true, prologue: false, cash: 300, account: toll({ ...j, city }) }); w.car = w.heap; expect(note(j)).toBe(n); openShop(w, j.bank, 0);
      const pick = () => talk(w, 'banca').choices.find((c) => c.act === 'varco'); expect(pick()!.no).toBeUndefined(); choose(w, 'varco'); expect(j.cash).toBe(toll(j)); expect(j.account).toBe(300); expect(pick()).toBeUndefined();
      j.cash = 0; expect(short(j)).toBe(toll(j)); expect(pick()!.no).toMatch(/Mancano/); choose(w, 'varco'); expect(j.cash).toBe(0); j.account = 1e6; choose(w, 'preleva'); expect(j.cash).toBe(n); j.open = true; expect(pick()).toBeUndefined();
    }
  });
});
