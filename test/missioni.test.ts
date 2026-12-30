import { describe, expect, it } from 'vitest';
import { IDLE } from '../src/sim/car';
import { seedOf } from '../src/sim/city';
import { choose, nearby, rival, swap, talk, target, wanted, refit } from '../src/sim/job';
import { ALARM, bruise, change, crashed, dress, guest, KINDS, meter, plain, special, touched, type Kind } from '../src/sim/missions';
import { parse, restore, save } from '../src/sim/save';
import { openShop } from '../src/sim/shop';
import { accept, circle, doors, fence, FAME, refresh, sellParcel, stars, worth } from '../src/sim/trade';
import { goal } from '../src/sim/phone';
import { createWorld, stepWorld, type World } from '../src/sim/world';

const help = { counter: 0.75 }, wait = (w: World, s: number) => { for (let i = 0; i < s * 120; i++) stepWorld(w, { ...IDLE, handbrake: true }, help); };
/** Una partita già avviata, col rottame, nel quartiere voluto. */
const ready = (city = 0): World => { const w = createWorld(seedOf(city)), j = w.job; Object.assign(j, { city, runs: true, boom: true, prologue: false, escapes: 1, done: 5, cash: 0 }); j.post.length = 0; swap(w); refit(w); if (city) { Object.assign(w.hero.body, { x: -400, z: -400 }); w.loose = w.loose.filter((b) => b.x > -300); } Object.assign(w.car.body, { x: 62, z: 99, vx: 0, vz: 0 }); wait(w, 0.1); return w; };
const start = (kind: Kind | undefined, city = 0): World => { const w = ready(city), j = w.job; j.offers = [dress(w, { from: 1, to: 3, cargo: 'x', pay: 100, limit: 50, house: false }, kind)]; accept(w, 0); return w; };
const go = (w: World, t = target(w.job)!) => { Object.assign(w.car.body, { x: t.x, z: t.z - 4.5, yaw: 0, vx: 0, vz: 0, r: 0 }); w.car.speed = 0; Object.assign(w.mission, { vx: 0, vz: 0, sway: 0 }); };
const load = (kind: Kind | undefined, city = 0): World => { const w = start(kind, city); go(w); expect(nearby(w)).toBe('sosta'); choose(w, 'carica'); return w; };
const near = (w: World, b: { x: number; z: number }) => { Object.assign(w.car.body, { x: b.x + 4.5, z: b.z, vx: 0, vz: 0 }); w.car.speed = 0; };

describe('reputazione', () => {
  it('ogni consegna muove mezza stella, su se onesta e giù se no, e si vede sempre', () => {
    // i passi di Emanuele: due o tre consegne oneste, poi un pacco a Ines
    const w = ready(), seen = [stars(w.job.rep)]; for (let i = 0; i < 3; i++) { w.job.offers = [dress(w, { from: 1, to: 3, cargo: 'x', pay: 190, limit: 50, house: false }, undefined)]; accept(w, 0); go(w); choose(w, 'carica'); go(w); choose(w, 'contanti'); seen.push(stars(w.job.rep)); }
    expect(seen).toEqual([2.5, 3, 3.5, 4]); w.job.offers = [dress(w, { from: 1, to: 3, cargo: 'x', pay: 190, limit: 50, house: false }, undefined)]; accept(w, 0); go(w); choose(w, 'carica'); openShop(w, w.job.shop, 90); choose(w, 'vendi'); expect([w.job.rep, stars(w.job.rep)]).toEqual([70, 3.5]);
  });
  it('è simmetrica da qualunque valore, anche dal massimo, e non supera mai gli estremi', () => {
    for (let rep = 0; rep <= 100; rep += 10) for (const kind of [undefined, 'fragile', 'conteso'] as const) { const a = load(kind), b = load(kind); a.job.phase = b.job.phase = 'calma'; a.job.rep = b.job.rep = rep; go(a); choose(a, 'contanti'); sellParcel(b); expect(a.job.rep).toBe(Math.min(100, rep + FAME)); expect(b.job.rep).toBe(Math.max(0, rep - FAME)); if (rep > 10) expect(stars(b.job.rep)).toBe(stars(rep) - 0.5); }
  });
  it('un contratto vale una stella intera; andare male o rubare a un ricettatore non ne vale nessuna', () => {
    for (const [act, d] of [['mancia', -20], ['grazia', 20], ['riscuoti', 0]] as const) { const w = start('credito', 1); wait(w, 0.2); for (let i = 0; i < 3; i++) { w.mission.cool = 0; touched(w, 5); } near(w, w.mark.body); expect(nearby(w)).toBe('debitore'); choose(w, act); expect(w.job.rep - 50).toBe(d); expect(w.job.contract).toBeNull(); }
    const n = load('fragile'); n.job.contract!.cargo = 'nitroglicerina, agitata di suo'; for (let i = 0; i < 9 && n.job.contract; i++) bruise(n, 9); expect(n.job.contract).toBeNull(); expect(n.job.rep).toBe(50);
  });
  it('le stelle aprono porte: fidati in alto, senza mittente in basso, Pompe Funebri dal secondo quartiere', () => {
    for (const [rep, c, k0, k1] of [[80, 'alto', 'fidato', 'fidato'], [50, 'mezzo', undefined, undefined], [20, 'basso', 'sporco', 'funebre']] as const) { const a = ready(), b = ready(1); a.job.rep = b.job.rep = rep; expect(circle(a.job)).toBe(c); expect(guest(a)).toBe(k0); const seen = new Set<string | undefined>(); for (let i = 0; i < 4; i++) { b.job.round++; seen.add(guest(b)); } expect(seen.has(k1)).toBe(true); expect(doors(b.job).length).toBeGreaterThan(20); }
    expect(doors(ready(1).job)).toMatch(/Pompe Funebri/);
  });
  it('alternare onesto e disonesto lascia nel mezzo e rende meno dei due estremi', () => {
    const run = (honest: (i: number) => boolean) => { const w = ready(); let sum = 0, doorsOpen = 0; w.job.done = 0; w.job.escapes = 0; for (let i = 0; i < 60; i++) { refresh(w); const j = w.job, o = [...j.offers].sort((a, b) => b.pay - a.pay)[0]!; if (circle(j) !== 'mezzo') doorsOpen++; accept(w, j.offers.indexOf(o)); const c = j.contract!; c.stage = 'consegna'; const good = honest(i); sum += good || c.kind === 'sporco' ? worth(c) : fence(c); if (good && c.kind !== 'sporco') { go(w); choose(w, 'conto'); } else sellParcel(w); } return { sum, doorsOpen, rep: w.job.rep }; };
    const good = run(() => true), bad = run(() => false), mix = run((i) => i % 2 === 0); expect(mix.doorsOpen).toBe(0); expect(mix.rep).toBe(50); expect(good.rep).toBe(100); expect(bad.rep).toBe(0); console.log('onesto', good.sum, 'disonesto', bad.sum, 'alterna', mix.sum); expect(mix.sum).toBeLessThan(good.sum * 0.9); expect(mix.sum).toBeLessThan(bad.sum * 0.9);
  });
});

describe('offerte', () => {
  it('sempre tre, mai due uguali, una di Mezzavita, e l’ultimo lavoro speciale non torna subito', () => {
    for (const city of [0, 1]) for (const rep of [0, 50, 100]) { const w = ready(city); w.job.rep = rep; w.job.deals = 5; for (let i = 0; i < 40; i++) { const was = w.job.latest; refresh(w); const l = w.job.offers; expect(l).toHaveLength(3); expect(l[0]!.house && !l[0]!.kind).toBe(true); expect(new Set(l.map((o) => o.kind ?? (o.house ? 'casa' : 'comune'))).size).toBe(3); expect(new Set(l.filter((o) => o.kind !== 'ordine').map((o) => o.from)).size).toBeGreaterThan(1); if (was) expect(l[1]!.kind).not.toBe(was); w.job.latest = l[1]!.kind ?? ''; } }
  });
  it('prima si impara: niente di storto nelle prime tre consegne; nel secondo quartiere si comincia dai crediti', () => {
    const w = ready(); w.job.done = 2; expect(special(w)).toBeUndefined(); w.job.done = 3; w.job.escapes = 0; for (let i = 0; i < 6; i++) { w.job.round++; expect(['fragile', 'doppio']).toContain(special(w)); }
    const z = ready(1); expect(special(z)).toBe('credito'); const seen = new Set<Kind | undefined>(); z.job.deals = 2; for (let i = 0; i < 12; i++) { z.job.round++; seen.add(special(z)); } expect(seen.has('ordine') || seen.has('estinto')).toBe(false); z.job.deals = 3; for (let i = 0; i < 12; i++) { z.job.round++; seen.add(special(z)); } expect(seen.has('ordine') && seen.has('estinto')).toBe(true);
  });
  it('Ines paga un pacco quanto vale un pacco', () => { const w = load('fragile'), c = w.job.contract!; expect(plain(c)).toBeCloseTo(100, 0); expect(fence(c)).toBe(180); expect(fence(c)).toBeLessThan(c.pay); });
});

describe('lavori speciali', () => {
  it('fragile: fermo non cala, le botte sì, e la torta non esplode mai', () => {
    const w = load('fragile'), c = w.job.contract!; c.cargo = 'la torta della nonna, tre piani'; wait(w, 1); expect(c.care).toBe(100); const v = worth(c); bruise(w, 3); expect(worth(c)).toBeLessThan(v); for (let i = 0; i < 20; i++) bruise(w, 9); expect(w.job.contract).toBe(c); expect(worth(c)).toBeGreaterThan(0); expect(meter(w)!.text).toMatch(/Torta/);
  });
  it('doppio: a metà strada arriva l’offerta, e si sceglie l’indirizzo', () => {
    for (const cheat of [false, true]) { const w = load('doppio'), c = w.job.contract!; expect(c.bid).toBeUndefined(); const t = target(w.job)!; Object.assign(w.car.body, { x: t.x, z: t.z - 12 }); wait(w, 0.1); expect(c.bid!.pay).toBe(c.pay * 2); expect(goal(w.job)).toMatch(/2/); if (cheat) { go(w, rival(w.job)!); expect(talk(w, 'sosta').choices[0]!.act).toBe('doppio'); choose(w, 'doppio'); expect([w.job.cash, w.job.rep]).toEqual([c.pay * 2, 40]); } else { go(w); choose(w, 'contanti'); expect(w.job.rep).toBe(60); } }
  });
  it('conteso: il ricettatore parte da solo; seminato si consegna, preso si perde il pacco e non le stelle', () => {
    const w = load('conteso'); expect(w.job.phase).toBe('fuga'); expect(w.job.loot).toBeNull(); for (let i = 0; i < 60 * 120 && w.job.phase === 'fuga'; i++) { w.car.speed = 0; stepWorld(w, IDLE, help); } expect(w.job.contract).toBeNull(); expect(w.job.rep).toBe(50); expect(w.job.heists).toBe(0);
  });
  it('credito: il debitore gira per il quartiere e dopo tre colpi si ferma', () => { const w = start('credito', 1); wait(w, 4); expect(w.mark.body.x).toBeGreaterThan(-20); expect(w.mark.speed).toBeGreaterThan(2); expect(wanted(w)).toBe(w.mark.body); for (let i = 0; i < 3; i++) { w.mission.cool = 0; touched(w, 4); } wait(w, 1); expect(w.mark.speed).toBeLessThan(0.5); expect(w.job.contract!.hits).toBe(3); });
  it('funebre: spinto contro un muro è un incidente, caricato vale meno', () => {
    const pay = (v: number) => { const w = start('funebre', 1); w.job.rep = 20; wait(w, 0.5); for (let i = 0; i < 6; i++) { touched(w, v); crashed(w, 3); } expect(w.job.contract!.stage).toBe('consegna'); go(w); expect(talk(w, 'sosta').choices.map((c) => c.act)).toEqual(['contanti', 'via']); choose(w, 'contanti'); expect(w.job.rep).toBe(0); return w.job.cash; };
    expect(pay(1)).toBeGreaterThan(pay(8) * 1.5); const w = start('funebre', 1); wait(w, 0.5); w.mission.touch = 9; crashed(w, 50); expect(w.job.contract!.stage).toBe('caccia');
  });
  it('estinto: il corteo segue, correre costa dignità', () => { const w = load('estinto', 1), c = w.job.contract!; wait(w, 0.5); expect(w.mark.body.x).toBeGreaterThan(-300); expect(w.tail.body.x).toBeGreaterThan(-300); expect(Math.hypot(w.mark.body.x - w.car.body.x, w.mark.body.z - w.car.body.z)).toBeLessThan(25); expect(c.care).toBe(100); w.car.speed = 20; w.car.body.vx = 20; stepWorld(w, { ...IDLE, gas: 1 }, help); expect(c.care).toBeLessThan(100); });
  it('ordine: rubato, si cede, si smonta o si tiene; fermarsi lo spegne e riporta sul rottame', () => {
    const steal = () => { const w = start('ordine', 1); wait(w, 0.1); near(w, w.hero.body); expect(nearby(w)).toBe('preda'); choose(w, 'furto'); expect(w.car).toBe(w.hero); return w; };
    const a = steal(); near(a, a.job.places.attilio); expect(nearby(a)).toBe('attilio'); choose(a, 'cedi'); expect(a.car).toBe(a.heap); expect(a.job.cash).toBeGreaterThan(1000); expect(a.job.rep).toBe(30); expect(a.hero.body.x).toBeLessThan(-300);
    const b = steal(); b.job.home = true; choose(b, 'tieni'); expect(b.job.ride).toBe('casa'); change(b); expect(b.car).toBe(b.hero); change(b); expect(b.car).toBe(b.heap); expect(b.job.ride).toBe('casa');
    const c = steal(); wait(c, 6 + ALARM * 2); expect(c.car).toBe(c.heap); expect(c.job.contract).toBeNull(); expect(c.job.rep).toBe(50);
  });
  it('fidato paga solo sul conto, senza mittente solo in contanti', () => { for (const [k, act, n] of [['fidato', 'conto', 60], ['sporco', 'contanti', 40]] as const) { const w = load(k); go(w); expect(talk(w, 'sosta').choices.map((c) => c.act)).toEqual([act, 'via']); choose(w, act); expect(w.job.rep).toBe(n); } });
});

describe('salvataggi coi lavori speciali', () => {
  it('ogni lavoro si salva e si riprende a ogni fase', () => {
    for (const k of KINDS) for (const on of [false, true]) { const city = ['fragile', 'doppio', 'conteso', 'fidato', 'sporco'].includes(k) ? 0 : 1, w = start(k, city); if (on && w.job.contract!.stage === 'ritiro') { go(w); choose(w, 'carica'); w.job.phase = 'calma'; } if (k === 'ordine' && on) { near(w, w.hero.body); choose(w, 'furto'); } const r = parse(JSON.stringify(save(w))); if (typeof r === 'string') throw new Error(`${k}: ${r}`); const z = createWorld(seedOf(city)); restore(z, r); expect(z.job.contract).toEqual(w.job.contract); expect(z.car === z.hero).toBe(w.car === w.hero); wait(z, 0.5); expect(z.job.contract?.kind).toBe(k); if (wanted(z)) expect(wanted(z)!.x).toBeGreaterThan(-300); }
  });
  it('la carcassa del fuoristrada resta dov’è bruciata, si sposta spingendola e finisce nel salvataggio', () => {
    const w = createWorld(7), j = w.job; Object.assign(j, { runs: true, prologue: false }); j.post.length = 0; swap(w); refit(w); Object.assign(w.car.body, { x: w.hero.body.x + 25, z: w.hero.body.z }); wait(w, 3); expect(j.boom).toBe(true); wait(w, 3); const at = { ...w.hero.body }; expect(w.loose).toContain(w.hero.body); expect(at.invMass).toBeGreaterThan(0);
    const r = parse(JSON.stringify(save(w))); if (typeof r === 'string') throw new Error(r); const z = createWorld(7); restore(z, r); expect(Math.hypot(z.hero.body.x - at.x, z.hero.body.z - at.z)).toBeLessThan(0.01); expect(z.loose).toContain(z.hero.body); expect(z.job.boom).toBe(true);
  });
  it('reputazione fuori scala rimessa nei limiti; campi nuovi assenti accettati', () => { const w = ready(), s = JSON.parse(JSON.stringify(save(w))) as { job: Record<string, unknown> }; s.job.rep = 4000; delete s.job.deals; delete s.job.latest; delete s.job.ride; const r = parse(JSON.stringify(s)); if (typeof r === 'string') throw new Error(r); expect([r.job.rep, r.job.deals, r.job.latest, r.job.ride]).toEqual([100, 0, '', 'no']); });
});
