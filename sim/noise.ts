/** Rumore deterministico: stesso risultato su server e browser, a meno dell'ultima cifra. */
function hash3(x: number, y: number, z: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return s - Math.floor(s);
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const fade = (t: number) => t * t * (3 - 2 * t);

/** Rumore a valori, tra 0 e 1. */
export function noise3(x: number, y: number, z: number): number {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const k = Math.floor(z);
  const a = fade(x - i);
  const b = fade(y - j);
  const c = fade(z - k);
  const layer = (dz: number) =>
    lerp(
      lerp(hash3(i, j, k + dz), hash3(i + 1, j, k + dz), a),
      lerp(hash3(i, j + 1, k + dz), hash3(i + 1, j + 1, k + dz), a),
      b,
    );
  return lerp(layer(0), layer(1), c);
}

/** Somma di ottave di `noise3`. */
export function fbm(x: number, y: number, z: number, octaves = 4): number {
  let sum = 0;
  let amplitude = 0.5;
  for (let i = 0; i < octaves; i++) {
    sum += amplitude * noise3(x, y, z);
    x = x * 2.03 + 7;
    y = y * 2.03 + 3;
    z = z * 2.03 + 5;
    amplitude *= 0.5;
  }
  return sum;
}

/** Generatore pseudocasuale con seme. */
export function createRandom(seed: number) {
  let state = seed;
  return (min = 0, max = 1) => {
    state = (state * 16807) % 2147483647;
    return min + ((max - min) * state) / 2147483647;
  };
}

export function smoothstep(x: number, min: number, max: number): number {
  const t = Math.min(1, Math.max(0, (x - min) / (max - min)));
  return fade(t);
}

function hash2(i: number, j: number, seed: number): number {
  let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(seed, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** Rumore 2D tra 0 e 1. Usa solo interi: è veloce e identico su ogni macchina. */
export function noise2(x: number, z: number, seed: number): number {
  const i = Math.floor(x);
  const j = Math.floor(z);
  const a = fade(x - i);
  const b = fade(z - j);
  return lerp(
    lerp(hash2(i, j, seed), hash2(i + 1, j, seed), a),
    lerp(hash2(i, j + 1, seed), hash2(i + 1, j + 1, seed), a),
    b,
  );
}

/** Valore casuale tra 0 e 1 legato a una coppia di interi. */
export const randomAt = hash2;
