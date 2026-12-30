type C3 = [number, number, number];
/** Il carattere di un quartiere: tinte, strada, cielo e luce del giorno. Le forme stanno in `dress.ts`, i crolli in `sim/city.ts`. */
export interface Look {
  /** Tinta dei muri, polvere in basso e quanta, saturazione tolta alle texture. */ tint: C3; dust: C3; dustK: number; grey: number;
  /** Asfalto, fango, marciapiede e quanta acqua c'è in giro. */ road: C3; mud: C3; pave: C3; wet: number;
  /** Cielo: saturazione, tinta, tetto alla luminosità del sole dipinto, intensità dello sfondo e della luce ambiente. */ sky: { sat: number; tint: C3; cap: number; back: number; env: number };
  sun: [color: number, power: number]; fog: [color: number, towardsSun: number, density: number]; exposure: number; /** Grattacieli sullo sfondo. */ far: number;
}
const DUST: Look = { tint: [0.8, 0.72, 0.58], dust: [0.36, 0.27, 0.17], dustK: 0.72, grey: 0.55, road: [0.92, 0.84, 0.7], mud: [0.8, 0.66, 0.47], pave: [0.56, 0.5, 0.4], wet: 0, sky: { sat: 1, tint: [1, 1, 1], cap: Infinity, back: 0.8, env: 0.85 }, sun: [0xffcf96, 5.2], fog: [0xa88f62, 0xffd08a, 0.0092], exposure: 0.78, far: 0x3a332a };
const LOOKS: Record<number, Look> = {
  // macerie: polvere ocra
  1: { ...DUST, tint: [0.86, 0.72, 0.52], dust: [0.42, 0.3, 0.16], dustK: 0.85, grey: 0.5, road: [0.95, 0.82, 0.62], mud: [0.86, 0.68, 0.44], pave: [0.6, 0.5, 0.36], wet: -0.03, sky: { ...DUST.sky, tint: [1.05, 0.95, 0.78] }, sun: [0xffc47e, 5.4], fog: [0xb59256, 0xffcf80, 0.0115] },
  // rattoppato: grigio freddo, ha appena smesso di piovere
  2: { tint: [0.72, 0.75, 0.78], dust: [0.27, 0.29, 0.3], dustK: 0.35, grey: 0.6, road: [0.62, 0.68, 0.74], mud: [0.4, 0.42, 0.43], pave: [0.5, 0.54, 0.58], wet: 0.085, sky: { sat: 0.12, tint: [0.8, 0.94, 1.12], cap: 2.2, back: 0.95, env: 1.5 }, sun: [0xc4d6ea, 1.1], fog: [0x8c99a5, 0xaab6c0, 0.0085], exposure: 0.86, far: 0x3d454d },
  // industriale: ruggine e fumo
  3: { tint: [0.86, 0.66, 0.54], dust: [0.17, 0.085, 0.055], dustK: 0.6, grey: 0.8, road: [0.42, 0.34, 0.31], mud: [0.2, 0.13, 0.1], pave: [0.3, 0.23, 0.2], wet: 0.045, sky: { sat: 0.6, tint: [1.12, 0.68, 0.48], cap: 60, back: 0.55, env: 0.95 }, sun: [0xff8a4a, 5], fog: [0x6a4130, 0xd8743f, 0.0088], exposure: 0.86, far: 0x2a1a16 },
};
export const lookOf = (n: number): Look => LOOKS[n] ?? DUST;
