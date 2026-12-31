import { describe, expect, it } from 'vitest';
import { createPace } from '../src/render/pace';

/** Fotogrammi disegnati in dieci secondi su uno schermo a `hz`, con un po' di tremolio. */
const drawn = (hz: number, fps: number): number[] => { const go = createPace(), out: number[] = []; for (let i = 0; i < hz * 10; i++) { const t = 5000 + (i * 1000) / hz + Math.sin(i * 7.3) * 0.6; if (go(t, fps)) out.push(t); } return out; };
const gaps = (l: number[]) => l.slice(1).map((t, i) => t - l[i]!);

describe('limite di fps', () => {
  it('a 60 su uno schermo a 120 Hz il passo è regolare', () => { const l = drawn(120, 60); expect(l.length).toBeGreaterThan(595); expect(l.length).toBeLessThan(605); expect(Math.max(...gaps(l))).toBeLessThan(18.5); expect(Math.min(...gaps(l))).toBeGreaterThan(15); });
  it('uno schermo a 60 Hz non perde fotogrammi', () => { expect(drawn(60, 60).length).toBe(600); expect(drawn(60, 80).length).toBe(600); });
  it('a 80 la media torna, ma su 120 Hz il passo alterna uno e due fotogrammi', () => { const l = drawn(120, 80), g = gaps(l); expect(l.length).toBeGreaterThan(790); expect(l.length).toBeLessThan(810); expect(g.filter((v) => v < 10).length).toBeGreaterThan(350); expect(g.filter((v) => v > 15).length).toBeGreaterThan(350); });
  it('120 vuol dire senza limite', () => { expect(drawn(144, 120).length).toBe(1440); });
});
