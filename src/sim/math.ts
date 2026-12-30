export const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
/** Avvicinamento esponenziale indipendente dal passo. */
export const damp = (a: number, b: number, rate: number, dt: number): number => lerp(b, a, Math.exp(-rate * dt));
export type Rng = () => number;
export function rng(seed: number): Rng {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
