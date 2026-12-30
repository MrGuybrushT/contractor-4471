import * as THREE from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import type { TexSet } from './materials';

const TEXTURES = ['asphalt_02', 'road_damaged_clean', 'concrete_pavement_02', 'concrete_wall_008', 'cracked_concrete_wall', 'rubble', 'mud_cracked_dry_riverbed_002', 'broken_brick_wall', 'rusty_metal_sheet'];
const MODELS = ['modular_urban_apartments_facade', 'modular_factory_facade', 'concrete_road_barrier_02', 'street_lamp_01', 'trashbag', 'old_tyre', 'cardboard_box_01', 'wooden_crate_02', 'plastic_monobloc_chair_01', 'metal_trash_can', 'weed_plant_02', 'dead_quiver_trunk'];

export interface Assets { tex: Record<string, TexSet>; models: Record<string, THREE.Group>; hero: THREE.Group; wreck: THREE.Group; sky: THREE.DataTexture; facade: { d: THREE.Texture; n: THREE.Texture } }

export async function loadAssets(progress: (p: number) => void): Promise<Assets> {
  const tl = new THREE.TextureLoader(), gl = new GLTFLoader();
  let done = 0; const total = TEXTURES.length * 3 + MODELS.length + 5 + 3, tick = <X>(x: X): X => { progress(++done / total); return x; };
  const tex = async (f: string, srgb = false): Promise<THREE.Texture> => { const t = tick(await tl.loadAsync(f)); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  const glb = async (f: string): Promise<THREE.Group> => tick((await gl.loadAsync(f)).scene);
  const [sets, models, hero, wreck, sky, fd, fn] = await Promise.all([
    Promise.all(TEXTURES.map(async (n) => { const [d, no, r] = await Promise.all([tex(`a/t/${n}_d.webp`, true), tex(`a/t/${n}_n.webp`), tex(`a/t/${n}_r.webp`)]); return [n, { d, n: no, r }] as const; })),
    Promise.all(MODELS.map(async (n) => [n, await glb(`a/m/${n}.glb`)] as const)),
    glb('a/fuoristrada.glb'), glb('a/berlina.glb'), new HDRLoader().loadAsync('a/h/cielo.hdr').then(tick), tex('a/facciate_d.webp', true), tex('a/facciate_n.webp'),
    ...['"Saira Stencil One"', 'Oswald', '"Caveat Brush"'].map((f) => document.fonts.load(`40px ${f}`).then(tick)),
  ]);
  return { tex: Object.fromEntries(sets), models: Object.fromEntries(models), hero, wreck, sky: sky as THREE.DataTexture, facade: { d: fd, n: fn } };
}
