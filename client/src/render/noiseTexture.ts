import * as THREE from 'three';
import { createRandom } from '../../../sim/noise.ts';

const SIZE = 64;
/** Celle della prima ottava: il rumore si ripete ogni 8 unità. */
const CELLS = 8;

/**
 * Rumore precalcolato in una texture 3D. Ruggine, sabbia e usura lo leggono invece di
 * ricalcolarlo a ogni pixel, e i livelli mip lo tengono fermo in lontananza.
 */
export function createNoiseTexture(): THREE.Data3DTexture {
  const sum = new Float32Array(SIZE ** 3);
  let amplitude = 0.5;
  for (let cells = CELLS; cells <= SIZE / 2; cells *= 2) {
    addOctave(sum, cells, amplitude);
    amplitude /= 2;
  }
  const texture = new THREE.Data3DTexture(
    Uint16Array.from(sum, (v) => THREE.DataUtils.toHalfFloat(v)),
    SIZE,
    SIZE,
    SIZE,
  );
  texture.format = THREE.RedFormat;
  texture.type = THREE.HalfFloatType;
  texture.wrapS = texture.wrapT = texture.wrapR = THREE.RepeatWrapping;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

function addOctave(sum: Float32Array, cells: number, amplitude: number): void {
  const random = createRandom(cells * 977 + 11);
  const lattice = Float32Array.from({ length: cells ** 3 }, () => random());
  // Pesi e indici sono uguali sui tre assi.
  const low = new Uint8Array(SIZE);
  const high = new Uint8Array(SIZE);
  const weight = new Float32Array(SIZE);
  for (let i = 0; i < SIZE; i++) {
    const p = (i / SIZE) * cells;
    const f = p - Math.floor(p);
    low[i] = Math.floor(p);
    high[i] = (low[i] + 1) % cells;
    weight[i] = f * f * (3 - 2 * f);
  }
  let index = 0;
  for (let z = 0; z < SIZE; z++)
    for (let y = 0; y < SIZE; y++) {
      const rows = [low[z], high[z]].flatMap((k) =>
        [low[y], high[y]].map((j) => (k * cells + j) * cells),
      );
      const wy = weight[y];
      const wz = weight[z];
      const rowWeights = [(1 - wy) * (1 - wz), wy * (1 - wz), (1 - wy) * wz, wy * wz];
      for (let x = 0; x < SIZE; x++, index++) {
        let value = 0;
        for (let r = 0; r < 4; r++) {
          const a = lattice[rows[r] + low[x]];
          value += rowWeights[r] * (a + (lattice[rows[r] + high[x]] - a) * weight[x]);
        }
        sum[index] += amplitude * value;
      }
    }
}

export const NOISE_GLSL = /* glsl */ `
uniform highp sampler3D uNoise;
float fbm(vec3 p){
  return texture(uNoise,p*.125).r + .125*texture(uNoise,p*1.03+vec3(.37,.71,.13)).r;
}
float hash31(vec3 p){
  p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);
}`;
