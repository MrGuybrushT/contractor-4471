import { surface } from '../render/surfaces.ts';

/** Superfici condivise da più modelli. */
export const palette = {
  chrome: surface('metal', [0.62, 0.62, 0.6], { wear: 0.25 }),
  steel: surface('metal', [0.34, 0.34, 0.35], { wear: 0.45 }),
  iron: surface('metal', [0.1, 0.1, 0.11], { wear: 0.5 }),
  rust: surface('metal', [0.3, 0.2, 0.15], { wear: 0.95 }),
  wood: surface('wood', [0.4, 0.25, 0.14]),
  woodUpright: surface('wood', [0.36, 0.23, 0.14], { extra: 1 }),
  woodDark: surface('wood', [0.22, 0.13, 0.08]),
  dark: surface('flat', [0.012, 0.012, 0.014]),
  seal: surface('rubber', [0, 0, 0], { dust: 0.35 }),
  bone: surface('bone'),
  cream: surface('paint', [0.74, 0.68, 0.54], { wear: 0.55 }),
  red: surface('paint', [0.52, 0.075, 0.045], { wear: 0.5 }),
  yellow: surface('paint', [0.8, 0.5, 0.07], { wear: 0.45 }),
  teal: surface('paint', [0.045, 0.3, 0.3], { wear: 0.42 }),
  rope: surface('cloth', [0.5, 0.38, 0.22], { wear: 0.2 }),
  lensOff: surface('lens'),
};
