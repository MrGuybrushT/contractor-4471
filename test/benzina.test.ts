import { describe, expect, it } from 'vitest';
import { IDLE, OFFROADER } from '../src/sim/car';
import { travel } from '../src/sim/exit';
import { burn, donor, fillPrice, RESERVE, SIP } from '../src/sim/fuel';
import { choose, nearby, swap, talk } from '../src/sim/job';
import { CITIES } from '../src/sim/city';
import { parse, restore, save } from '../src/sim/save';
import { openShop } from '../src/sim/shop';
import { createWorld, stepWorld, type World } from '../src/sim/world';
import { lamps } from '../src/ui/cluster';
import { Banner, reading } from '../src/ui/banner';

const help = { counter: 0.75 }, D = 1 / 120;
const owner = (): World => { const w = createWorld(7); w.job.runs = w.job.boom = true; swap(w); Object.assign(w.hero.body, { x: -500, z: -500 }); Object.assign(w.heap.body, { x: w.city.start.x, z: w.city.start.z, yaw: w.city.start.yaw }); w.job.post = []; w.job.told = ['agguato']; return w; };
const drive = (w: World, s: number, gas = 1) => { for (let i = 0; i < s / D; i++) { stepWorld(w, { ...IDLE, gas }, help); w.notices.length = 0; } };
const pump = (w: World) => { Object.assign(w.car.body, { ...w.job.shop.bay, vx: 0, vz: 0, r: 0 }); w.car.speed = 0; expect(nearby(w)).toBe('ines'); openShop(w, w.job.shop, 90); };

describe('benzina', () => {
  it('un pieno dura fra 15 e 20 minuti di guida normale, meno correndo, molto meno col V8 e il turbo', () => {
    const w = owner(), j = w.job, minutes = (gas: number, rpm: number) => 1 / burn(j, { ...w.heap, rpm }, gas, true, 60);
    const calm = minutes(0.6, 3600), mad = minutes(1, 5200); expect(calm).toBeGreaterThan(15); expect(calm).toBeLessThan(20); expect(mad).toBeLessThan(10);
    j.grades.motore = 3; j.extras.turbo = true; j.breath.boost = 1; expect(minutes(0.6, 3600)).toBeLessThan(calm / 2);
  });
  it('sotto la soglia arriva un solo messaggio', () => {
    const w = owner(); w.job.fuel.heap = RESERVE + 0.002; drive(w, 20); expect(w.job.fuel.heap).toBeLessThan(RESERVE); expect(w.job.mail.filter((m) => m.text.includes('riserva'))).toHaveLength(1);
  });
  it('a secco si va piano ma non ci si ferma, e a metà di una fuga non succede niente', () => {
    const top = (fuel: number, phase: 'calma' | 'fuga') => { const w = owner(); w.job.fuel.heap = fuel; w.job.phase = phase; let v = 0; for (let i = 0; i < 6 / D; i++) { w.job.phase = phase; stepWorld(w, { ...IDLE, gas: 1 }, help); v = Math.max(v, w.car.speed * 3.6); } return v; };
    const dry = top(0, 'calma'), full = top(1, 'calma'); expect(dry).toBeGreaterThan(12); expect(dry).toBeLessThan(55); expect(full).toBeGreaterThan(dry * 1.5); expect(top(0, 'fuga')).toBeGreaterThan(full * 0.95);
  });
  it('si paga in contanti o dal conto, e se non bastano si mette quel che c\'è', () => {
    const w = owner(), j = w.job; j.fuel.heap = 0.5; j.cash = 10; j.account = 500; const all = fillPrice(j, 0.5); pump(w); expect(talk(w, 'ines').choices.map((c) => c.act)).toEqual(['pieno', 'pienoconto', 'via']);
    choose(w, 'pieno'); expect(j.cash).toBe(0); expect(j.fuel.heap).toBeCloseTo(0.5 + (0.5 * 10) / 27.5, 2); choose(w, 'pienoconto'); expect(j.fuel.heap).toBe(1); expect(500 - j.account).toBeGreaterThan(all - 12); expect(500 - j.account).toBeLessThan(all);
    const before = j.account; choose(w, 'pienoconto'); expect(j.account).toBe(before); expect(talk(w, 'ines').choices[0]!.no).toBeTruthy();
  });
  it('da ogni relitto si succhia una volta sola, e solo in riserva', () => {
    const w = owner(), o = w.city.wrecks[0]!; Object.assign(w.heap.body, { x: o.x, z: o.z + 2.6, yaw: 0 }); w.job.hulks = []; expect(donor(w)).toBe(-1); w.job.fuel.heap = 0.05; const i = donor(w); expect(i).toBeGreaterThanOrEqual(0); choose(w, 'succhia'); expect(w.job.fuel.heap).toBeCloseTo(0.05 + SIP); expect(donor(w)).not.toBe(i);
  });
  it('ogni quartiere ha relitti da cui succhiare', () => { for (const s of CITIES) expect(createWorld(s).city.wrecks.length, String(s)).toBeGreaterThan(8); });
  it('ogni cambio di quartiere lascia in riserva, nei due versi, e i chilometri viaggiano', () => {
    for (const fuel of [1, 0.05]) { const w = owner(); w.job.fuel.heap = fuel; w.job.driven = 1234; const there = travel(w, 1); expect(there.job.fuel.heap).toBe(RESERVE); expect(there.job.driven).toBe(1234); const n = createWorld(there.seed); restore(n, there); n.job.fuel.heap = 1; expect(travel(n, 0).job.fuel.heap).toBe(RESERVE); }
  });
  it('una partita di prima riparte col pieno', () => {
    const s = JSON.parse(JSON.stringify(save(owner()))); delete s.job.fuel; delete s.job.dry; const r = parse(JSON.stringify(s)); expect(typeof r).toBe('object'); if (typeof r === 'object') { expect(r.job.fuel).toEqual({ hero: 1, heap: 1 }); expect(r.job.dry).toEqual([]); }
  });
  it('nel primo quartiere il fuoristrada va a spese di Mezzavita', () => { const w = createWorld(7); w.job.fuel.hero = 0; drive(w, 3); expect(w.hero.spec.power).toBe(OFFROADER.power); expect(OFFROADER.power).toBe(235_000); });
});

describe('cruscotto e messaggi', () => {
  it('le spie si accendono una dopo l\'altra', () => { const w = owner(); for (const [d, on] of [[0, [0, 0, 0]], [40, [1, 0, 0]], [60, [1, 1, 0]], [90, [1, 1, 1]]] as const) { w.job.dents = d; expect(lamps(w)).toEqual(on); } w.job.breath.boiled = true; expect(lamps(w)[2]).toBe(2); });
  it('un messaggio alla volta, dal più vecchio, e in fuga aspettano', () => {
    const w = owner(), el = { hidden: true, children: [{ textContent: '' }, { textContent: '' }] }, b = new Banner(w, el as unknown as HTMLElement), at = (n: number) => { w.job.mail.unshift({ from: 'X', text: `n${n}`, at: n }); b.ring(); };
    w.job.phase = 'fuga'; at(1); at(2); b.update(D); expect(el.hidden).toBe(true); w.job.phase = 'calma'; b.update(D); expect(el.children[1]!.textContent).toBe('n1'); at(3); b.update(reading('n1', 2) + 0.1); expect(el.children[1]!.textContent).toBe('n2'); b.update(99); expect(el.children[1]!.textContent).toBe('n3'); b.update(99); expect(el.hidden).toBe(true);
  });
});
