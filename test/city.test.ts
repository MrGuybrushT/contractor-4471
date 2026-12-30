import { describe, expect, it } from 'vitest';
import { contact, box } from '../src/sim/body';
import { createWorld, rescue, stepWorld } from '../src/sim/world';
import { CITIES, CURB, PITCH_X, PITCH_Z, ROAD, SIZE_Z, WALL } from '../src/sim/city';
import { along } from '../src/sim/plan';
import { diagnosis, goal, send } from '../src/sim/phone';
import { openShop } from '../src/sim/shop';
import { blocks, choose, leaveCrank, level, nearby, PRICE, TUNES, stepCrank, swap, talk } from '../src/sim/job';
import { DEBT } from '../src/sim/trade';
import { IDLE, createCar, OFFROADER, stepCar } from '../src/sim/car';

const help = { counter: 0.75 };

describe('quartiere', () => {
  const w = createWorld(7);
  it('è sempre lo stesso a parità di seme', () => {
    expect(JSON.stringify(createWorld(7).city)).toBe(JSON.stringify(w.city));
  });
  it('lascia libere le strade: ogni incrocio è raggiungibile in auto', () => {
    // griglia di 1 metro, auto approssimata da un quadrato di 1,1 metri di semilato
    const step = 1, x0 = -WALL, z0 = -WALL, nx = Math.ceil((w.city.size.x + 2 * WALL) / step), nz = Math.ceil((w.city.size.z + 2 * WALL) / step);
    const blocked = (i: number, j: number) => { const me = box(x0 + i * step, z0 + j * step, 1.1, 1.1); return [...w.city.statics, ...w.loose].some((s) => contact(me, s)); };
    const seen = new Uint8Array(nx * nz), at = (x: number, z: number) => Math.round((z - z0) / step) * nx + Math.round((x - x0) / step);
    const q = [at(w.city.start.x, w.city.start.z)]; seen[q[0]!] = 1;
    while (q.length) { const c = q.pop()!, i = c % nx, j = (c / nx) | 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) { const ii = i + a, jj = j + b, k = jj * nx + ii; if (ii < 0 || jj < 0 || ii >= nx || jj >= nz || seen[k] || blocked(ii, jj)) continue; seen[k] = 1; q.push(k); } }
    const near = (x: number, z: number) => { for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) if (seen[at(x + a, z + b)]) return true; return false; };
    for (const o of along(w.city.plan!, 6, 0)) expect(near(o.x, o.z), `${o.street.name} ${o.x.toFixed(0)},${o.z.toFixed(0)}`).toBe(true);
    for (const [name, [x, z]] of Object.entries(w.city.plan!.sites)) { const r = w.city.roads!(x, z)!; expect(near(r.x, r.z), name).toBe(true); }
  });
  it('non mette relitti o oggetti dentro i muri', () => {
    for (const o of w.loose) for (const s of w.city.statics) { const k = contact(o, s); if (k && s.top > 5) expect(k.depth).toBeLessThan(0.6); }
  });
  it('alza il marciapiede', () => {
    const { stops } = w.job; for (const s of stops) { const r = w.city.roads!(s.x, s.z)!; expect(w.ground(r.x, r.z), s.name).toBe(0); expect(w.ground(s.x, s.z), s.name).toBeCloseTo(CURB); }
  });
  it('nel canale asciutto si scende e si risale, sui ponti no', () => {
    const deep = (x: number, z: number) => w.ground(x, z) < -1; expect(w.city.canals).toHaveLength(3);
    for (const l of w.city.canals) expect(deep(l.reduce((a, p) => a + p[0] / l.length, 0), l.reduce((a, p) => a + p[1] / l.length, 0))).toBe(true);
    for (const o of along(w.city.plan!, 3, 0)) expect(w.ground(o.x, o.z), `${o.street.name} ${o.x.toFixed(0)},${o.z.toFixed(0)}`).toBeGreaterThan(-0.01);
  });
});

describe('mondo', () => {
  it('un pilota ubriaco non attraversa i muri e non manda in vacca i numeri', () => {
    for (let seed = 1; seed <= 6; seed++) {
      const w = createWorld(7); let s = seed * 999, steer = 0, gas = 1, brake = 0, hand = false;
      const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < 120 * 60; i++) {
        if (i % 60 === 0) { steer = r() * 2 - 1; gas = r() < 0.75 ? 1 : 0; brake = gas ? 0 : 1; hand = r() < 0.2; }
        stepWorld(w, { steer, gas, brake, handbrake: hand }, help); w.events.length = 0;
        const b = w.car.body;
        expect(Number.isFinite(b.x + b.z + b.yaw + w.car.y)).toBe(true);
        expect(w.car.y).toBeGreaterThan(Math.min(0, w.ground(b.x, b.z)) - 0.6); expect(w.car.speed).toBeLessThan(50);
        if (i % 30 === 0) for (const o of w.near(b.x, b.z)) if (o.top > 5) expect(contact(b, o)?.depth ?? 0).toBeLessThan(0.5);
      }
      for (const p of w.props) expect(Number.isFinite(p.x + p.y + p.z)).toBe(true);
    }
  }, 60_000);
  it('il recupero rimette l’auto sulla strada, libera', () => {
    const w = createWorld(7); Object.assign(w.car.body, { x: 40, z: 25 }); rescue(w);
    expect(w.city.roads!(w.car.body.x, w.car.body.z)!.d).toBeLessThan(ROAD);
    expect(w.loose.some((o) => contact(w.car.body, o))).toBe(false);
  });
});

describe('salti', () => {
  it('nessun cumulo spara l’auto in orbita', () => {
    const w = createWorld(7); w.loose.length = 0;
    for (const o of w.city.heaps.map((h) => ({ ...h, yaw: 0, d: h.rx }))) for (const v of [8, 16, 26]) {
      const c = Math.cos(o.yaw), s = -Math.sin(o.yaw), x = o.x - c * (o.d + 5), z = o.z - s * (o.d + 5);
      Object.assign(w.car.body, { x, z, yaw: o.yaw, vx: c * v, vz: s * v, r: 0 }); Object.assign(w.car, { y: w.ground(x, z), vy: 0, pitch: 0, roll: 0, vp: 0, vr: 0 });
      let top = 0; for (let i = 0; i < 240; i++) { stepWorld(w, { ...IDLE, gas: 1 }, help); w.events.length = 0; top = Math.max(top, w.car.y); }
      expect(top, `da ${o.x.toFixed(0)},${o.z.toFixed(0)} a ${v}`).toBeLessThan(o.h + 2.4);
    }
  });
});

describe('guida', () => {
  const D = 1 / 120, flat = () => 0;
  const run = (v: number, T: number, f: (t: number) => Partial<typeof IDLE>, counter = 0.75) => { const c = createCar(OFFROADER, 0, 0, 0); c.body.vx = v; let max = 0; for (let t = 0; t < T; t += D) { stepCar(c, { ...IDLE, ...f(t) }, { counter }, flat, D); max = Math.max(max, Math.abs(c.drift)); } return { c, max }; };
  it('sta ferma quando è ferma', () => { const { c } = run(0, 5, () => ({})); expect(Math.hypot(c.body.x, c.body.z)).toBeLessThan(0.01); expect(Math.abs(c.y)).toBeLessThan(0.02); });
  it('arriva a 80 km/h in circa tre secondi', () => { const { c } = run(0, 3.2, () => ({ gas: 1 })); expect(c.speed * 3.6).toBeGreaterThan(78); });
  it('col freno a mano parte di traverso e col gas ci resta senza girarsi', () => {
    const { c, max } = run(17, 3, (t) => ({ steer: 1, gas: t > 0.5 ? 1 : 0, handbrake: t < 0.5 }));
    expect(max).toBeGreaterThan(0.6); expect(max).toBeLessThan(1.15); expect(c.speed).toBeGreaterThan(12);
  });
  it('lasciando lo sterzo si raddrizza da sola', () => { const { c } = run(17, 2.2, (t) => ({ steer: t < 0.5 ? 1 : 0, gas: t > 0.5 ? 1 : 0, handbrake: t < 0.5 })); expect(Math.abs(c.drift)).toBeLessThan(0.06); });
  it('destra è destra', () => { expect(run(12, 1, () => ({ steer: 1 })).c.body.z).toBeGreaterThan(1); });
});

describe('giro del prototipo', () => {
  const at = (w: ReturnType<typeof createWorld>, p: { x: number; z: number }) => Object.assign(w.car.body, { x: p.x, z: p.z - 4.5, vx: 0, vz: 0, r: 0 });
  const park = (w: ReturnType<typeof createWorld>, yaw = Math.PI) => Object.assign(w.car.body, { ...w.job.shop.bay, yaw, vx: 0, vz: 0, r: 0 });
  const buy = (w: ReturnType<typeof createWorld>) => { park(w); expect(nearby(w)).toBe('ines'); openShop(w, w.job.shop, PRICE); choose(w, 'compra'); choose(w, 'compra'); for (let i = 0; i < 900 && w.job.serve; i++) stepWorld(w, IDLE, help); };
  const run = (w: ReturnType<typeof createWorld>, s: number, c = IDLE) => { for (let i = 0; i < s * 120; i++) { w.car.speed = 0; stepWorld(w, c, help); w.events.length = 0; } };
  it('Ines, Attilio e il rottame stanno in posti liberi e raggiungibili dall’inseguitore', () => {
    const w = createWorld(7), { ines, attilio, heap } = w.job.places;
    for (const p of [attilio, heap]) for (const s of w.city.statics) expect(contact(box(p.x, p.z, 2.1, 0.9, p.yaw), s)).toBeNull();
    for (const p of [ines, heap]) { const z = createWorld(7); at(z, z.job.places.attilio); choose(z, 'ruba'); Object.assign(z.car.body, { x: p.x, z: p.z - 4 }); z.job.last = { x: p.x, z: p.z - 4, vx: 0, vz: 0 }; z.job.lost = 1.2; let best = 1e9; for (let i = 0; i < 40 * 120 && best > 8; i++) { z.job.lost = 1.2; z.job.pinned = 0; stepWorld(z, IDLE, help); best = Math.min(best, Math.hypot(z.chaser.body.x - p.x, z.chaser.body.z - p.z + 4)); } expect(best).toBeLessThan(9); }
  });
  it('chi resta fermo viene preso e perde la refurtiva, poi può riprovare', () => {
    const w = createWorld(7); at(w, w.job.places.attilio); expect(nearby(w)).toBe('attilio'); choose(w, 'ruba'); run(w, 25);
    expect(w.job.caught).toBe(1); expect(w.job.have.batteria).toBe(false); expect(w.job.phase).not.toBe('fuga');
  });
  it('chi sparisce dalla vista tiene il pezzo, e Attilio torna al suo posto', () => {
    const w = createWorld(7); at(w, w.job.places.attilio); choose(w, 'ruba'); run(w, 3); Object.assign(w.car.body, { x: 0, z: SIZE_Z }); run(w, 6);
    expect(w.job.have.batteria).toBe(true); run(w, 60); expect(w.job.phase).toBe('calma'); expect(Math.hypot(w.chaser.body.x - w.job.places.attilio.x, w.chaser.body.z - w.job.places.attilio.z)).toBeLessThan(1);
  });
  it('coi due pezzi il rottame parte, solo se il gas arriva quando tossisce', () => {
    const w = createWorld(7); buy(w); expect(w.job.cash).toBe(10); expect(w.job.have.carburatore).toBe(true); w.job.have.batteria = true;
    at(w, w.heap.body); expect(talk(w, 'rottame').choices[0]!.act).toBe('monta'); choose(w, 'monta'); choose(w, 'avvia');
    expect(w.car).toBe(w.heap); leaveCrank(w); expect(w.car).toBe(w.hero); expect(w.job.runs).toBe(false); choose(w, 'avvia');
    stepCrank(w, 0, 0.01); stepCrank(w, 1, 0.01); expect(w.job.crank!.hits).toBe(0);
    for (let i = 0; i < 4000 && w.job.crank; i++) stepCrank(w, w.job.crank.window > 0 && w.job.crank.window < 0.5 ? 0.3 : 0, 0.01);
    expect(w.job.runs).toBe(true); expect(w.car).toBe(w.heap); expect(w.loose).toContain(w.hero.body); expect(w.loose).not.toContain(w.heap.body);
    // lontano dal fuoristrada, e solo allora, il preavviso finisce: qui nasce il debito
    expect(w.job.debt).toBe(0); for (let i = 0; i < 600; i++) stepWorld(w, IDLE, help); expect(w.job.boom).toBe(false);
    Object.assign(w.car.body, { x: w.hero.body.x + 25 }); stepWorld(w, IDLE, help); expect(w.job.boom).toBe(true); expect(w.job.debt).toBe(DEBT); expect(w.job.cash).toBe(10);
    for (let i = 0; i < 120 * 6; i++) stepWorld(w, IDLE, help); expect(w.job.mail.some((m) => m.text === 'Benvenuto nella gig economy: finora eri solo disoccupato, ora sei anche insolvente.')).toBe(true); expect(w.job.debt).toBe(DEBT);
  });
  it('al drive-in ci si accosta da soli: ai bordi, storti, nei due versi e con le due auto', () => {
    for (const car of ['hero', 'heap'] as const) for (const face of [0, Math.PI]) for (const dx of [-1.6, 1.6]) for (const dz of [-0.7, 0.3]) for (const turn of [-0.3, 0.3]) {
      const w = createWorld(7), { bay } = w.job.shop; w.car = w[car]; w.loose = w.loose.filter((o) => o !== w.car.body); Object.assign(w.car.body, { x: bay.x + dx, z: bay.z + dz, yaw: bay.yaw + face + turn, vx: 0, vz: 0, r: 0 });
      openShop(w, w.job.shop, PRICE); let far = 0; for (let i = 0; i < 120; i++) { const { x, z } = w.car.body; stepWorld(w, IDLE, help); far = Math.max(far, Math.hypot(w.car.body.x - x, w.car.body.z - z)); }
      expect(Math.hypot(w.car.body.x - bay.x, w.car.body.z - bay.z)).toBeLessThan(0.03); expect(Math.abs(Math.sin(w.car.body.yaw - bay.yaw))).toBeLessThan(0.01); expect(Math.cos(w.car.body.yaw - bay.yaw - face)).toBeGreaterThan(0.9); expect(far).toBeLessThan(0.04);
    }
  });
  it('al drive-in si compra solo accostati, e la merce arriva dopo i soldi', () => {
    const w = createWorld(7); at(w, w.job.places.ines); w.car.body.yaw = Math.PI / 2; expect(nearby(w)).toBeNull();
    for (const yaw of [0, Math.PI]) { park(w, yaw); expect(nearby(w)).toBe('ines'); }
    expect(w.near(w.job.shop.bay.x, w.job.shop.bay.z).filter((o) => contact(w.car.body, o))).toHaveLength(0);
    openShop(w, w.job.shop, PRICE); choose(w, 'offri'); expect(w.job.serve!.price).toBe(PRICE);
    choose(w, 'spegni'); choose(w, 'offri'); choose(w, 'compra'); let paid = 0, got = 0;
    for (let i = 0; i < 900 && w.job.serve; i++) { stepWorld(w, IDLE, help); if (w.job.cash === 25 && !paid) paid = i; if (w.job.have.carburatore && !got) got = i; }
    expect(paid).toBeGreaterThan(0); expect(got).toBeGreaterThan(paid); expect(w.job.serve).toBeNull();
  });
  it('perdona chi arriva tardi, ma non chi tiene il gas a fondo', () => {
    const w = createWorld(7); w.job.mounted.batteria = w.job.mounted.carburatore = true; at(w, w.heap.body); choose(w, 'avvia');
    for (let i = 0; i < 1500; i++) stepCrank(w, 1, 0.01);
    expect(w.job.crank!.hits).toBe(0); expect(w.notices.some((n) => n.text.startsWith('Molla il gas'))).toBe(true);
    w.job.crank!.hits = 2; stepCrank(w, 0, 0.01); for (let i = 0; i < 400; i++) stepCrank(w, 0, 0.01); expect(w.job.crank!.hits).toBe(2);
  });
  it('appena acceso, il rottame ha strada libera davanti', () => {
    const w = createWorld(7); w.job.mounted.batteria = w.job.mounted.carburatore = true; at(w, w.heap.body); choose(w, 'avvia'); w.job.crank = null; w.job.runs = true;
    for (let i = 0; i < 240; i++) stepWorld(w, { ...IDLE, gas: 1 }, help); expect(w.car.speed).toBeGreaterThan(5);
  });
  it('Attilio impara dai furti, ma non all’infinito', () => {
    const w = createWorld(7); w.job.have.batteria = true;
    for (const [n, l] of [[0, 0], [1, 1], [3, 3], [9, 3]] as const) { w.job.runs = n > 0; w.job.heists = Math.max(0, n - 1); expect(level(w.job)).toBe(l); }
    expect(TUNES[0]).toEqual({ head: 2.8, top: 23, close: 0.6, mid: 0.8, hunch: 1.1, power: 1 });
    w.job.runs = true; w.job.heists = 1; at(w, w.job.places.attilio); choose(w, 'ruba'); expect(w.job.nav.top).toBe(TUNES[2]!.top);
  });
  it('il telefono consegna i messaggi in ordine e sa qual è il prossimo lavoro', () => {
    const w = createWorld(7); w.car.body.x = 30; expect(goal(w.job)).toMatch(/Attilio/); send(w, 'x', 'dopo', 1); send(w, 'x', 'subito'); for (let i = 0; i < 200; i++) stepWorld(w, IDLE, help); expect(w.job.mail.map((m) => m.text).slice(0, 2)).toEqual(['dopo', 'subito']);
    w.job.mounted.batteria = w.job.mounted.carburatore = true; expect(goal(w.job)).toMatch(/moto/); w.job.phase = 'fuga'; expect(goal(w.job)).toBe('Semina Attilio');
    expect(diagnosis(w).map(([k]) => k)).toContain('Motore');
  });
  it('col rottame si ruba l’autoradio e si semina Attilio', () => {
    const w = createWorld(7); w.job.mounted.batteria = w.job.mounted.carburatore = w.job.runs = w.job.boom = true; w.job.heists = 0; swap(w); expect(w.car).toBe(w.heap);
    at(w, w.job.places.attilio); expect(nearby(w)).toBe('attilio'); choose(w, 'ruba'); expect(w.job.loot!.name).toBe('l’autoradio');
    { const r = w.city.roads!(w.car.body.x, w.car.body.z)!; Object.assign(w.car.body, { x: r.x, z: r.z, yaw: r.yaw + Math.PI }); }
    for (let i = 0; i < 360; i++) stepWorld(w, { ...IDLE, gas: 1 }, help); expect(w.car.speed).toBeGreaterThan(3); expect(w.job.phase).toBe('fuga');
    Object.assign(w.car.body, { x: 255, z: 200, vx: 0, vz: 0 }); for (let i = 0; i < 1200 && w.job.phase === 'fuga'; i++) stepWorld(w, IDLE, help);
    expect(w.job.escapes).toBe(1); expect(w.job.cash).toBe(160);
  });
});

it('in ogni quartiere nessuna cassetta blocca un ingresso', () => {
  for (const seed of CITIES) { const w = createWorld(seed), j = w.job, desk = (b: { bay: { x: number; z: number } }) => ({ x: b.bay.x, z: b.bay.z + 2.9 }); for (const s of j.stops) expect(blocks(w, s, [desk(j.shop), desk(j.bank)]), `${w.city.name}: ${s.name}`).toBe(false); }
});

it('in ogni quartiere gli sportelli stanno fuori dalla carreggiata, con la corsia sgombra', () => {
  const off = (v: number, pitch: number) => Math.abs(v - pitch * Math.round(v / pitch));
  for (const seed of CITIES) {
    const w = createWorld(seed), { shop, bank, garage } = w.job, { home, wash } = w.city;
    for (const [name, { bay }, half] of [['Ines', shop, 1.1], ['banca', bank, 0.8]] as const) {
      const at = `${w.city.name}: ${name}`, desk = { x: bay.x, z: bay.z + 2.9 };
      // tutto il chiosco è sul marciapiede o più indietro, e non sta all'incrocio
      if (w.city.roads) expect(w.city.roads(desk.x, desk.z, 99)!.d - half, at).toBeGreaterThan(ROAD); else { expect(off(desk.x, PITCH_X), at).toBeGreaterThan(ROAD + 6); expect(off(desk.z, PITCH_Z) - half, at).toBeGreaterThan(ROAD); }
      for (const lane of [box(bay.x, bay.z, 5, 1.1, 0, 2)]) { expect(w.near(bay.x, bay.z).some((o) => contact(lane, o)), at).toBe(false); expect(w.loose.some((o) => contact(lane, o)), at).toBe(false); }
      for (let i = -4; i <= 4; i++) expect(w.ground(bay.x + i, bay.z), at).toBeLessThan(0.2);
    }
    // davanti a officina, garage e attività nessun relitto e nessuna cassetta fino alla strada
    for (const [name, x, z] of [['officina', garage.bay.x, garage.bay.z - 4.4], ['garage', home.x, home.z], ['attività', wash.x, wash.z - 3.6]] as const) { const lane = box(x, z - 4, 1.5, 3.8, 0, 2); expect(w.loose.some((o) => contact(lane, o)), `${w.city.name}: ${name}`).toBe(false); expect(w.city.statics.some((o) => o.top > 0.3 && contact(lane, o)), `${w.city.name}: ${name}`).toBe(false); }
  }
});

it('gli oggetti del primo quartiere sono sempre gli stessi: i salvataggi li riconoscono dalla posizione in elenco. Se cambiano, aumentare la versione della pianta', () => {
  for (const [seed, ...n] of [[7, 32, 7, 67, 135]] as const) { const w = createWorld(seed); expect([w.city.wrecks.length, w.city.barriers.length, w.city.lamps.length, w.props.length]).toEqual(n); }
});
it('nell’area di servizio si entra da ovest o da est, si passa davanti a Ines e si esce; e dietro restano due vie di fuga larghe', () => {
  for (const seed of CITIES) {
    const w = createWorld(seed), s = w.city.station; if (!s) continue; const free = (x: number, z: number, hl: number, hw: number) => { const b = box(s.x + x, s.z + z, hl, hw); return ![...w.city.statics].some((o) => o.top > 0.3 && contact(b, o)); };
    expect(free(21.5, 4.2, 9.5, 1.25), `${w.city.name}: corsia`).toBe(true); for (const x of [14.8, 30.2]) expect(free(x, 0.8, 1.2, 2.6), `${w.city.name}: varco ${x}`).toBe(true);
    if (!w.city.plan) { expect(free(29.5, 9, 1.4, 5), `${w.city.name}: fuga a est`).toBe(true); expect(free(4.5, 7, 2.2, 6), `${w.city.name}: fuga a ovest`).toBe(true); }
  }
});
it('officina e garage stanno nello stesso palazzo, con le due aperture libere', () => {
  for (const seed of CITIES) { const w = createWorld(seed), { palace, garage, home } = w.city; expect(palace, w.city.name).not.toBeNull(); for (const g of [garage, home]) expect(w.city.statics.some((o) => o.top > 5 && contact(box(g.x, g.z + 3, 2.9, 4), o)), w.city.name).toBe(false); }
});
