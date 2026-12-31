import { describe, expect, it } from 'vitest';
import { IDLE } from '../src/sim/car';
import { CITIES, seedOf } from '../src/sim/city';
import { crossing, travel } from '../src/sim/exit';
import { boss, FENCES } from '../src/sim/fence';
import { choose, nearby, refit, swap, talk, type Act } from '../src/sim/job';
import { chaseControls, createNav } from '../src/sim/nav';
import { breathe, heapSpec } from '../src/sim/parts';
import { goal, tasks } from '../src/sim/phone';
import { begin, HOLE, jobless, NOWHERE, sink } from '../src/sim/prologue';
import { canSave, parse, restore, save } from '../src/sim/save';
import { openShop } from '../src/sim/shop';
import { accept, DEBT, stars, toll, washFull } from '../src/sim/trade';
import { createWorld, stepWorld, type World } from '../src/sim/world';

const help = { counter: 0.75 }, D = 1 / 120, STILL = { ...IDLE, handbrake: true };
const wait = (w: World, s: number) => { for (let i = 0; i < s * 120; i++) stepWorld(w, STILL, help); };
const put = (w: World, p: { x: number; z: number }, dz = 0) => { Object.assign(w.car.body, { x: p.x, z: p.z + dz, vx: 0, vz: 0, r: 0 }); w.car.speed = 0; };
const read = (w: World) => { const s = parse(JSON.stringify(save(w))); if (typeof s === 'string') throw new Error(s); return s; };
/** Porta il fuoristrada verso l'indirizzo inesistente a una certa andatura. */
const run = (top: number, detour?: { x: number; z: number }) => {
  const w = createWorld(7), nav = createNav(w); begin(w); nav.top = top; let near = 1e9, via = detour;
  for (let i = 0; i < 300 * 120 && w.job.prologue; i++) { const g = via ?? NOWHERE; if (via && Math.hypot(via.x - w.car.body.x, via.z - w.car.body.z) < 12) via = undefined; stepWorld(w, chaseControls(w, nav, w.car, { ...w.car.body, ...g, vx: 0, vz: 0 }, false, D), help); near = Math.min(near, Math.hypot(w.car.body.x - NOWHERE.x, w.car.body.z - NOWHERE.z)); }
  return { w, near };
};
/** Il primo giorno finisce, il telefono ha finito di squillare. */
const fired = () => { const { w } = run(18); wait(w, 34); return w; };

describe('prologo', () => {
  it('il carico cade sempre prima dell’arrivo, comunque si guidi, e buca una strada libera', () => {
    for (const { w, near } of [run(5), run(12), run(28), run(16, { x: 100, z: 15 }), run(16, { x: 20, z: 200 })]) {
      const h = w.job.hole!; expect(w.job.prologue).toBe(false); expect(near).toBeGreaterThan(15); expect(h).not.toBeNull();
      expect(w.city.roads!(h.x, h.z)!.d).toBeLessThan(4); expect(w.near(h.x, h.z).every((o) => Math.hypot(o.x - h.x, o.z - h.z) >= 3)).toBe(true);
      expect(canSave(w)).toBe(false); wait(w, 1); expect(sink(w.job, h.x, h.z)).toBeGreaterThan(0.2); expect(sink(w.job, h.x + HOLE, h.z)).toBeCloseTo(0, 6); expect(canSave(w)).toBe(false); wait(w, 55); expect(w.job.crank).toBeNull(); expect(canSave(w)).toBe(true);
    }
  });
  it('la via di consegna non è sulla mappa di nessun quartiere', () => { for (const c of CITIES) { const { streets } = createWorld(c).city; for (const n of [...streets.ew, ...streets.ns]) expect(NOWHERE.street.toLowerCase()).not.toContain(n.toLowerCase()); } const { size } = createWorld(7).city; expect(NOWHERE.x).toBeLessThan(size.x); expect(NOWHERE.z).toBeLessThan(size.z); });
  it('durante la corsa non si lavora e non si compra; dopo arriva la telefonata, e solo dopo i lavori', () => {
    const w = createWorld(7); begin(w); put(w, w.job.places.attilio, -4.5); expect(nearby(w)).toBeNull(); expect(accept(w, 0)).toBe(false); expect(goal(w.job)).toMatch(/Giardini/); expect(w.job.debt).toBe(0);
    const z = run(18).w; wait(z, 5); expect(jobless(z.job)).toBe(true); expect(z.job.offers).toHaveLength(0); expect(goal(z.job)).toMatch(/Disoccupato/); wait(z, 30); expect(jobless(z.job)).toBe(false); expect(z.job.offers.length).toBeGreaterThan(0); expect(goal(z.job)).toMatch(/Attilio/); expect(z.job.debt).toBe(0);
  });
  it('si salva prima e dopo la caduta, e il buco resta', () => {
    const a = createWorld(7); begin(a); wait(a, 2); const b = createWorld(7); restore(b, read(a)); expect(b.job.prologue).toBe(true); expect(b.job.mail.length + b.job.post.length).toBe(2);
    const w = fired(), z = createWorld(7); restore(z, read(w)); expect(z.job.hole).toEqual(w.job.hole); expect(z.ground(w.job.hole!.x, w.job.hole!.z)).toBeLessThan(-0.2);
    const s = JSON.parse(JSON.stringify(save(w))); s.job.hole = { x: 'qui' }; expect(parse(JSON.stringify(s))).toMatch(/rovinato/);
  });
});

describe('i due pezzi', () => {
  const both = (w: World) => (['batteria', 'carburatore'] as const).every((p) => w.job.have[p]);
  const deal = (w: World, act: Act) => { put(w, w.job.places.attilio, -4.5); expect(talk(w, 'attilio').choices.some((c) => c.act === act && !c.no)).toBe(true); choose(w, act); for (let i = 0; i < 40 * 120 && w.job.phase === 'fuga'; i++) { Object.assign(w.car.body, { x: 0, z: 190, vx: 0, vz: 0 }); stepWorld(w, STILL, help); } for (let i = 0; i < 200 * 120 && w.job.phase !== 'calma'; i++) stepWorld(w, STILL, help); };
  const ines = (w: World) => { put(w, w.job.shop.bay); openShop(w, w.job.shop, 90); wait(w, 1); choose(w, 'compra'); wait(w, 8); };
  it('i soldi iniziali bastano per uno solo', () => { const w = fired(); expect(w.job.cash).toBe(100); deal(w, 'paga'); expect(w.job.have.batteria).toBe(true); expect(w.job.cash).toBe(5); expect(talk(w, 'attilio').choices.filter((c) => !c.no).map((c) => c.act)).toEqual(['ruba', 'via']); });
  it('ogni strada porta al rottame in moto: rubarli tutti e due, comprarne uno, passare da Ines', () => {
    for (const acts of [['ruba', 'ruba'], ['ruba2', 'ruba'], ['paga', 'ruba'], ['paga2', 'ruba'], ['ruba', 'paga'], ['ruba', 'ines']] as const) {
      const w = fired(); for (const a of acts) { if (a === 'ines') ines(w); else deal(w, a); } expect(both(w)).toBe(true); expect(w.job.heists).toBe(0);
      put(w, w.heap.body, 5); choose(w, 'monta'); expect(tasks(w.job).at(-1)!.text).toMatch(/moto/); expect(talk(w, 'rottame').choices[0]!.act).toBe('avvia');
    }
  });
  it('chi resta al verde ha sempre un lavoro, e il furto non gli toglie i contanti', () => { const w = fired(); w.job.cash = 0; expect(accept(w, 0)).toBe(true); const z = fired(); z.job.escapes = 1; put(z, z.job.places.attilio, -4.5); choose(z, 'ruba'); for (let i = 0; i < 30 * 120 && !z.job.caught; i++) { z.car.speed = 0; stepWorld(z, IDLE, help); } expect(z.job.caught).toBe(1); expect(z.job.cash).toBe(100); });
});

describe('fine del preavviso', () => {
  it('il fuoristrada esplode solo a distanza, una volta, e il debito nasce lì', () => {
    const w = fired(), j = w.job; j.mounted.batteria = j.mounted.carburatore = j.runs = true; swap(w); refit(w); put(w, w.hero.body, 6); wait(w, 3); expect(j.boom).toBe(false); expect(toll(j)).toBe(5000);
    put(w, w.hero.body, 24); wait(w, 1); expect(j.boom).toBe(true); expect(j.debt).toBe(DEBT); expect(toll(j)).toBe(5000); wait(w, 20); expect(j.debt).toBe(DEBT); expect(j.mail.some((m) => /Totale \$500\.000/.test(m.text))).toBe(true); expect([4000, 96000, 150000, 249999, 1].reduce((a, b) => a + b)).toBe(DEBT); expect(j.mail.some((m) => /^Benvenuto nella gig economy/.test(m.text))).toBe(true);
    const z = createWorld(7); restore(z, read(w)); expect([z.job.boom, z.job.debt]).toEqual([true, DEBT]);
  });
});

describe('quartieri', () => {
  const rich = () => { const w = createWorld(7), j = w.job; j.mounted.batteria = j.mounted.carburatore = j.runs = j.boom = true; swap(w); refit(w); Object.assign(j, { cash: 6000, account: 700, rep: 90, hole: { x: 62, z: 0 } }); return w; };
  it('la guardia vuole contanti, il cancello resta aperto', () => {
    const w = rich(), { exit } = w.city; put(w, { x: exit.x - 5, z: exit.z }); expect(nearby(w)).toBe('guardia'); w.job.cash = 4000; expect(talk(w, 'guardia').choices[0]!.no).toBeTruthy(); w.job.cash = 6000; choose(w, 'corrompi'); expect([w.job.open, w.job.cash]).toEqual([true, 1000]);
    put(w, { x: exit.x + 34, z: exit.z }); expect(crossing(w)).toBe(1);
  });
  it('garage: si compra dal conto, nasconde i contanti, e chi insegue non ci arriva', () => {
    const w = rich(), j = w.job, { home } = w.city; put(w, { x: home.x, z: home.z - 2.5 }); expect(nearby(w)).toBe('casa'); j.account = 499; expect(talk(w, 'casa').choices[0]!.no).toBeTruthy(); choose(w, 'casa'); expect(j.home).toBe(false); j.account = 700; choose(w, 'casa'); expect([j.home, j.account, home.door.top]).toEqual([true, 200, -1]);
    put(w, { x: home.x, z: home.z + 4.4 }); expect(nearby(w)).toBe('casa'); choose(w, 'nascondi'); expect([j.cash, j.stash]).toEqual([3500, 2500]); j.den.cassaforte = true; choose(w, 'nascondi'); expect([j.cash, j.stash]).toEqual([0, 6000]); w.notices.length = 0; choose(w, 'segna'); expect(w.notices[0]!.kind).toBe('salvato'); const z = createWorld(7); restore(z, read(w)); expect([z.job.home, z.job.stash, z.city.home.door.top]).toEqual([true, 6000, -1]); choose(w, 'riprendi'); expect(j.cash).toBe(6000);
  });
  it('autolavaggio: incassa da solo fino al tetto, senza scadenze', () => {
    const w = rich(), j = w.job; put(w, w.city.wash); expect(nearby(w)).toBe('lavaggio'); choose(w, 'lavaggio'); expect(j.wash).toBe(false); j.account = 800; choose(w, 'lavaggio'); expect([j.wash, j.account]).toEqual([true, 0]); wait(w, 60); expect(j.till).toBeCloseTo(100, 0); choose(w, 'incassa'); expect(j.cash).toBeGreaterThan(6095);
    j.till = washFull(j) - 1; wait(w, 30); expect(j.till).toBe(washFull(j)); const s = JSON.parse(JSON.stringify(save(w))); s.job.till = 'pieno'; expect(parse(JSON.stringify(s))).toMatch(/rovinato/);
  });
  it('contanti, conto, debito, stelle e auto seguono; garage e buco restano, e al ritorno ci sono ancora', () => {
    const w = rich(); w.job.open = w.job.home = w.job.wash = true; w.job.stash = 80; w.job.debt = 1200; w.job.grades.gomme = 2; const z = createWorld(seedOf(1)); restore(z, travel(w, 1));
    expect([z.job.cash, z.job.debt, z.job.grades.gomme]).toEqual([6000, 1200, 2]); expect([z.job.account, stars(z.job.rep), z.job.hole, z.job.open, z.job.home, z.job.wash]).toEqual([700, 4.5, null, false, false, false]); expect(toll(z.job)).toBe(40000); wait(z, 0.1); expect(z.job.offers[0]!.pay).toBeGreaterThan(200); expect(z.car).toBe(z.heap);
    z.job.cash = 50; z.job.account = 20; z.job.rep = 10; const y = createWorld(7); restore(y, travel(z, 0)); expect([y.job.cash, y.job.account, stars(y.job.rep), y.job.open, y.job.hole]).toEqual([50, 20, 0.5, true, { x: 62, z: 0 }]); expect([y.job.home, y.job.stash, y.job.till]).toEqual([true, 80, expect.closeTo(100 / 600, 2)]);
  });
  it('indietro si torna dal varco ovest, gratis, e il telefono lo dice', () => {
    const z = createWorld(seedOf(1)); restore(z, travel(rich(), 1)); wait(z, 90); expect(z.job.mail.some((m) => /Borgo Sollecito: varco ovest, la V/.test(m.text))).toBe(true);
    put(z, { x: z.city.entry!.x - 25, z: z.city.entry!.z }); expect(crossing(z)).toBe(0); expect(createWorld(7).city.entry).toBeNull();
  });
  it('un ricettatore diverso per quartiere, con matricole sempre più basse', () => { const w = createWorld(7); expect(new Set(FENCES.map((f) => f.name)).size).toBe(FENCES.length); const n = FENCES.map((f) => Number(f.badge)); expect(n).toEqual([...n].sort((a, b) => b - a)); w.job.city = 1; expect(boss(w.job).name).toBe('Wanda'); });
  it('ogni combinazione di pezzi resta guidabile: accelera, frena e derapa', () => {
    for (const motore of [0, 1, 2, 3]) for (const gomme of [0, 3]) for (const on of [false, true]) {
      const w = createWorld(1); /* a scacchiera: serve un rettilineo lungo */ swap(w); Object.assign(w.job, { runs: true, boom: true, grades: { motore, gomme, ammortizzatori: gomme, freni: 0 }, extras: { turbo: on, rollbar: on, grate: on, davanti: on, dietro: on }, dents: on ? 100 : 0 }); refit(w); Object.assign(w.heap.body, { x: 12, z: 1, yaw: 0 }); Object.assign(w.hero.body, { x: -300, z: -300 });
      for (let i = 0; i < 6 * 120; i++) stepWorld(w, { ...IDLE, gas: 1, steer: Math.max(-1, Math.min(1, (w.car.body.z - 1) * -0.05 )) }, help); const v = w.car.speed; expect(v).toBeGreaterThan(7); expect(v).toBeLessThan(60);
      let slip = 0; for (let i = 0; i < 120; i++) { stepWorld(w, { ...IDLE, gas: 0.6, steer: 1, handbrake: i < 70 }, help); slip = Math.max(slip, Math.abs(w.car.slip[1]!)); } expect(slip).toBeGreaterThan(0.05); for (let i = 0; i < 600; i++) stepWorld(w, { ...IDLE, handbrake: true }, help); expect(w.car.speed).toBeLessThan(1); expect(Number.isFinite(w.car.body.x)).toBe(true);
    }
  });
  it('il V6 bolle e si riprende; il turbo spinge in ritardo', () => {
    const g = { motore: 2, gomme: 0, ammortizzatori: 0, freni: 0 }, x = { turbo: false, rollbar: false, grate: false, davanti: false, dietro: false, gas: false, reattore: false }, b = { boost: 0, heat: 0, boiled: false }; let t = 0; while (!b.boiled && t < 200) { breathe(b, g, x, 1, 5500, 0.1); t += 0.1; } expect(b.boiled).toBe(true); expect(t).toBeGreaterThan(5); t = 0; while (b.boiled && t < 60) { breathe(b, g, x, 0, 1000, 0.1); t += 0.1; } expect(b.boiled).toBe(false);
    const c = { boost: 0, heat: 0, boiled: false }, first = breathe(c, { ...g, motore: 1 }, { ...x, turbo: true }, 1, 4500, 0.05); let last = first; for (let i = 0; i < 80; i++) last = breathe(c, { ...g, motore: 1 }, { ...x, turbo: true }, 1, 4500, 0.05); expect(last).toBeGreaterThan(first * 1.1); expect(heapSpec(g, x, 0).mass).toBeGreaterThan(500);
  });
});

describe('versione precedente', () => {
  it('una partita della 0.5 viene riconosciuta e si ricomincia, senza bloccarsi', () => { const s = JSON.parse(JSON.stringify(save(createWorld(7)))); s.gioco = 'vendesi-causa-decesso'; s.format = 1; delete s.elsewhere; expect(parse(JSON.stringify(s))).toMatch(/versione precedente/); });
});
