import { beforeAll, describe, expect, it } from 'vitest';
import { swap, choose, target } from '../src/sim/job';
import { accept, sellParcel, stars, TITLES } from '../src/sim/trade';
import { createWorld, type World } from '../src/sim/world';
import { Phone } from '../src/ui/phone';

/** Una tela finta che si ricorda che cosa ci hanno disegnato. */
const ops: string[] = [];
const paper = () => new Proxy({} as Record<string, unknown>, { get: (o, k: string) => (k in o ? o[k] : k === 'measureText' ? (t: string) => ({ width: t.length * 6 }) : (...a: unknown[]) => { ops.push(k === 'fillText' ? `testo:${a[0]}` : k); }), set: (o, k: string, v) => { o[k] = v; return true; } });
const canvas = () => { const c = paper(); return { width: 0, height: 0, getContext: () => c }; };
beforeAll(() => { Object.assign(globalThis, { devicePixelRatio: 1, document: { createElement: canvas } }); });

/** Stelle e titolo che si leggono davvero in cima al telefono. */
function seen(p: Phone): { n: number; title: string } {
  ops.length = 0; for (let i = 0; i < 2; i++) p.update('pad'); const from = ops.lastIndexOf('testo:MEZZAVITA'); if (from < 0) return last; const l = ops.slice(from), end = l.findIndex((o) => (TITLES as readonly string[]).includes(o.slice(6))), head = l.slice(0, end), half = head.filter((o) => o === 'clip').length;
  return (last = { n: head.filter((o) => o === 'fill').length - half + half / 2, title: l[end]!.slice(6) });
}
let last = { n: -1, title: '' };
const job = (w: World) => { accept(w, 1); const j = w.job, go = () => { const t = target(j)!; Object.assign(w.car.body, { x: t.x, z: t.z - 4.5 }); }; go(); choose(w, 'carica'); go(); };

describe('stelle sul telefono', () => {
  it('dopo ogni consegna e ogni vendita lo schermo dice quello che dice la partita', () => {
    const w = createWorld(7), j = w.job; Object.assign(j, { runs: true, boom: true, prologue: false }); swap(w); j.offers = []; const p = new Phone(w, canvas() as unknown as HTMLCanvasElement); choose(w, 'via'); w.time = 100;
    const now: number[] = [], step = (honest: boolean) => { if (!j.offers.length) j.offers = [1, 1, 1].map(() => ({ from: 1, to: 3, cargo: 'x', pay: 190, limit: 50, house: false })); job(w); if (honest) choose(w, 'contanti'); else sellParcel(w); const s = seen(p); expect(s.n).toBe(stars(j.rep)); now.push(s.n); };
    expect(seen(p)).toEqual({ n: 2.5, title: 'Incensurato sospetto' }); for (const h of [true, true, true, false, false, true]) step(h); expect(now).toEqual([3, 3.5, 4, 3.5, 3, 3.5]);
    j.rep = 100; expect(seen(p)).toEqual({ n: 5, title: 'Cittadino modello' }); step(false); expect(now.at(-1)).toBe(4.5); j.rep = 0; expect(seen(p)).toEqual({ n: 0.5, title: 'Pericolo pubblico' });
  });
});
