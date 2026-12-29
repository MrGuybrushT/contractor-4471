import * as THREE from 'three';
import {
  SECTION_LENGTH,
  asphaltAt,
  groundHeight,
  obstaclesNear,
  potholeDepth,
  roadCenter,
  roadSlope,
  type Leg,
} from '../../sim/leg.ts';
import { createRandom } from '../../sim/noise.ts';
import type { Props } from './models/roadside.ts';
import { materialFor } from './render/bake.ts';
import { GROUND_OUTLINE, surface, type SharedUniforms } from './render/surfaces.ts';

const CHUNK_LENGTH = 64;
const ROWS = 96;
const AHEAD = 5;
const BEHIND = 3;
/** Terreno oltre i due capi della tratta. */
const MARGIN = 260;

/** Distanze dalla strada: fitte sulla carreggiata, rade verso i fianchi della valle. */
const COLUMNS = (() => {
  const side: number[] = [];
  for (let d = 0.2; d < 5; d += 0.4) side.push(d);
  for (let d = 5.3, gap = 0.6; d < 240; d += gap, gap *= 1.24) side.push(d);
  return [...side.map((d) => -d).reverse(), 0, ...side];
})();
const WIDTH = COLUMNS.length;

interface Chunk {
  group: THREE.Group;
  terrain: THREE.Mesh;
}

/** Costruzione a rate: ogni riga di vertici costa una frazione di millisecondo. */
interface Draft {
  index: number;
  row: number;
  /** Una riga e una colonna in più per lato, così le normali coincidono tra pezzi vicini. */
  heights: Float32Array;
  xs: Float32Array;
}

/** Il deserto attorno alla telecamera, costruito e smontato a pezzi mentre si viaggia. */
export class Terrain {
  readonly root = new THREE.Group();
  private readonly chunks = new Map<number, Chunk>();
  private readonly material: THREE.Material;
  private readonly index = buildIndex();
  private leg: Leg | null = null;
  private draft: Draft | null = null;

  constructor(
    shared: SharedUniforms,
    private readonly props: Props,
  ) {
    this.material = materialFor(surface('ground'), shared);
  }

  setLeg(leg: Leg, z: number): void {
    this.leg = leg;
    this.draft = null;
    for (const index of [...this.chunks.keys()]) this.remove(index);
    this.update(z, Infinity);
  }

  /** Prepara i pezzi mancanti per al massimo `budget` ms. Restituisce true se è cambiato qualcosa. */
  update(z: number, budget: number): boolean {
    const { leg } = this;
    if (!leg) return false;
    const deadline = performance.now() + budget;
    const here = Math.floor(z / CHUNK_LENGTH);
    let changed = false;
    for (const index of this.chunks.keys())
      if (index < here - AHEAD - 1 || index > here + BEHIND + 1) {
        this.remove(index);
        changed = true;
      }
    const first = Math.floor(-MARGIN / CHUNK_LENGTH);
    const last = Math.floor((leg.length + MARGIN) / CHUNK_LENGTH);
    while (performance.now() < deadline) {
      if (!this.draft) {
        const missing = this.nearestMissing(here, first, last);
        if (missing === null) break;
        this.draft = {
          index: missing,
          row: -1,
          heights: new Float32Array((ROWS + 3) * (WIDTH + 2)),
          xs: new Float32Array((ROWS + 3) * (WIDTH + 2)),
        };
      }
      if (this.draft.row <= ROWS + 1) sampleRow(leg, this.draft);
      else {
        this.finish(leg, this.draft);
        this.draft = null;
        changed = true;
      }
    }
    return changed;
  }

  private nearestMissing(here: number, first: number, last: number): number | null {
    // Prima davanti, poi dietro: si viaggia verso -Z.
    for (let d = 0; d <= Math.max(AHEAD, BEHIND); d++)
      for (const index of [here - d, here + d]) {
        const wanted = index >= here - AHEAD && index <= here + BEHIND;
        if (wanted && index >= first && index <= last && !this.chunks.has(index)) return index;
      }
    return null;
  }

  private finish(leg: Leg, draft: Draft): void {
    const terrain = new THREE.Mesh(this.buildGeometry(leg, draft), this.material);
    terrain.receiveShadow = true;
    const group = new THREE.Group();
    group.add(terrain);
    decorate(leg, draft.index, this.props, group);
    this.root.add(group);
    this.chunks.set(draft.index, { group, terrain });
  }

  private remove(index: number): void {
    const chunk = this.chunks.get(index);
    if (!chunk) return;
    this.chunks.delete(index);
    this.root.remove(chunk.group);
    chunk.terrain.geometry.dispose();
    chunk.group.traverse((o) => {
      if (o instanceof THREE.InstancedMesh) o.dispose();
    });
  }

  private buildGeometry(leg: Leg, { index, heights, xs }: Draft): THREE.BufferGeometry {
    const count = (ROWS + 1) * WIDTH;
    const position = new Float32Array(count * 3);
    const normal = new Int16Array(count * 4);
    const local = new Float32Array(count * 3);
    const tint = new Uint16Array(count * 4);
    const params = new Float32Array(count * 4);
    const stride = WIDTH + 2;
    const step = CHUNK_LENGTH / ROWS;
    const n = new THREE.Vector3();
    for (let row = 0; row <= ROWS; row++) {
      const z = index * CHUNK_LENGTH + row * step;
      const cover = asphaltAt(leg, z, 0);
      for (let column = 0; column < WIDTH; column++) {
        const at = row * WIDTH + column;
        const from = (row + 1) * stride + column + 1;
        const offset = COLUMNS[column];
        const x = xs[from];
        const y = heights[from];
        const slopeX = (heights[from + 1] - heights[from - 1]) / (xs[from + 1] - xs[from - 1]);
        // Le righe si spostano con la strada: si toglie la parte dovuta allo spostamento in x.
        const shift = xs[from + stride] - xs[from - stride];
        const slopeZ =
          (heights[from + stride] - heights[from - stride] - slopeX * shift) / (2 * step);
        n.set(-slopeX, 1, -slopeZ).normalize();
        position.set([x, y, z], at * 3);
        normal.set([n.x * 32767, n.y * 32767, n.z * 32767, 0], at * 4);
        local.set([offset, cover, z], at * 3);
        tint.set([65535, 65535, 65535, (GROUND_OUTLINE / 255) * 65535], at * 4);
        params[at * 4 + 3] = Math.abs(offset) < 5 ? potholeDepth(leg, z, offset) : 0;
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 4, true));
    geometry.setAttribute('aLocal', new THREE.BufferAttribute(local, 3));
    geometry.setAttribute('aTint', new THREE.BufferAttribute(tint, 4, true));
    geometry.setAttribute('aSurface', new THREE.BufferAttribute(params, 4));
    geometry.setIndex(this.index);
    return geometry;
  }
}

function sampleRow(leg: Leg, draft: Draft): void {
  const { row } = draft;
  const z = draft.index * CHUNK_LENGTH + (row * CHUNK_LENGTH) / ROWS;
  const center = roadCenter(leg, z);
  const stretch = Math.sqrt(1 + roadSlope(leg, z) ** 2);
  const start = (row + 1) * (WIDTH + 2);
  for (let column = -1; column <= WIDTH; column++) {
    const offset = COLUMNS[column] ?? (column < 0 ? COLUMNS[0] - 40 : COLUMNS[WIDTH - 1] + 40);
    const x = center + offset * stretch;
    draft.xs[start + column + 1] = x;
    draft.heights[start + column + 1] = groundHeight(leg, x, z);
  }
  draft.row++;
}

function buildIndex(): THREE.BufferAttribute {
  const index: number[] = [];
  for (let row = 0; row < ROWS; row++)
    for (let column = 0; column < WIDTH - 1; column++) {
      const a = row * WIDTH + column;
      const b = a + WIDTH;
      index.push(a, b, a + 1, b, b + 1, a + 1);
    }
  return new THREE.BufferAttribute(new Uint16Array(index), 1);
}

const UP = new THREE.Vector3(0, 1, 0);

/** Officine e bazar li tengono puliti: ci passano sopra le ruote. */
const isSwept = ({ garages, departure }: Leg, x: number, z: number) =>
  Math.hypot(x, z) < 14 ||
  (!!departure && Math.hypot(x - departure.x, z - departure.z) < 14) ||
  garages.some((garage) => Math.hypot(x - garage.x, z - garage.z) < 7.5);

/** Sassi, rottami, pali, erba e cartelli del pezzo di strada `index`. */
function decorate(leg: Leg, index: number, props: Props, group: THREE.Group): void {
  const start = index * CHUNK_LENGTH;
  const end = start + CHUNK_LENGTH;
  const random = createRandom(1 + ((Math.abs(leg.seed) + index * 7919) % 2147483000));
  for (let i = 0; i < 3; i++) random();
  const placed = new Map<THREE.Group, THREE.Matrix4[]>();
  const place = (prop: THREE.Group, at: THREE.Vector3, turn: THREE.Euler, scale: THREE.Vector3) => {
    const matrix = new THREE.Matrix4().compose(
      at,
      new THREE.Quaternion().setFromEuler(turn),
      scale,
    );
    const list = placed.get(prop);
    if (list) list.push(matrix);
    else placed.set(prop, [matrix]);
  };
  const onGround = (x: number, z: number, sink = 0) =>
    new THREE.Vector3(x, groundHeight(leg, x, z) - sink, z);
  const beside = (z: number, offset: number) =>
    roadCenter(leg, z) + offset * Math.sqrt(1 + roadSlope(leg, z) ** 2);

  const seen = new Set<object>();
  for (let z = start; z < end; z += 16)
    obstaclesNear(leg, z, (o) => {
      if (o.z < start || o.z >= end || seen.has(o)) return;
      seen.add(o);
      if (o.kind === 'rock') {
        const prop = props.rocks[Math.floor(o.yaw * 10) % props.rocks.length];
        const size = o.r * 1.12;
        const scale = new THREE.Vector3(size, size * (o.r > 1.5 ? 0.85 : 1.1), size);
        place(prop, onGround(o.x, o.z, 0.2 * size), new THREE.Euler(0, o.yaw, 0), scale);
      } else if (o.kind === 'wreck' || o.kind === 'salvage') {
        const flipped = o.kind === 'wreck' && o.yaw > 4.4;
        const at = onGround(o.x, o.z, 0.26);
        if (flipped) at.y += 1.62;
        const tilt = new THREE.Euler(flipped ? Math.PI : 0.08 * Math.sin(o.yaw * 9), o.yaw, 0.05);
        const prop = props.wrecks[Math.floor(o.yaw * 10) % props.wrecks.length];
        place(prop, at, tilt, new THREE.Vector3(0.92, 0.98, 0.95));
        if (o.kind === 'salvage') {
          // Il cartello guarda chi arriva dall'officina, cioè da +Z.
          const z = o.z + 3.4;
          const spot = onGround(beside(z, 6.6 * Math.sign(o.x - roadCenter(leg, o.z))), z);
          place(props.salvage, spot, new THREE.Euler(0, 0, 0), new THREE.Vector3(1, 1, 1));
        }
      } else if (o.kind === 'pole') {
        const lean = 0.1 * Math.sin(o.yaw);
        const turn = new THREE.Euler(lean, Math.atan(roadSlope(leg, o.z)), 0.1 * Math.cos(o.yaw));
        place(props.pole, onGround(o.x, o.z), turn, new THREE.Vector3(1, 1, 1));
      } else if (o.kind === 'scene') {
        const prop = props.scenes[Math.floor(o.yaw * 10) % props.scenes.length];
        // Tutte rivolte alla strada: è l'unica cosa da guardare.
        const toRoad = Math.PI + Math.atan(roadSlope(leg, o.z));
        const turn = new THREE.Euler(0, toRoad + 0.3 * Math.sin(o.yaw), 0);
        place(prop, onGround(o.x, o.z, 0.04), turn, new THREE.Vector3(1, 1, 1));
      }
    });

  for (let i = 0; i < 60; i++) {
    const z = random(start, end);
    const x = beside(z, (random() < 0.5 ? -1 : 1) * (4.6 + random() ** 1.6 * 48));
    if (isSwept(leg, x, z)) continue;
    const size = random(0.7, 1.7);
    place(
      props.grass,
      onGround(x, z),
      new THREE.Euler(0, random(0, 6.3), 0),
      new THREE.Vector3(size, size, size),
    );
  }
  for (let i = 0; i < 70; i++) {
    const z = random(start, end);
    const x = beside(z, (random() < 0.5 ? -1 : 1) * (3.2 + random() ** 1.5 * 16));
    if (isSwept(leg, x, z)) continue;
    const size = 0.03 + random() ** 3 * 0.22;
    place(
      props.pebble,
      onGround(x, z, size * 0.2),
      new THREE.Euler(random(0, 3), random(0, 6), 0),
      new THREE.Vector3(size * 1.3, size * 0.8, size),
    );
  }
  for (const [prop, matrices] of placed)
    for (const child of prop.children as THREE.Mesh[]) {
      const mesh = new THREE.InstancedMesh(child.geometry, child.material, matrices.length);
      matrices.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
      mesh.castShadow = child.castShadow;
      mesh.receiveShadow = true;
      group.add(mesh);
    }

  // Un cartello all'ingresso di ogni sezione e uno ogni chilometro.
  const addSign = (prop: THREE.Group, z: number, offset: number) => {
    const sign = prop.clone();
    const x = beside(z, offset);
    sign.position.copy(onGround(x, z));
    sign.quaternion.setFromAxisAngle(
      UP,
      Math.atan(roadSlope(leg, z)) + (offset > 0 ? -0.18 : 0.18),
    );
    group.add(sign);
  };
  for (let s = Math.floor(start / SECTION_LENGTH); s * SECTION_LENGTH <= end + 20; s++) {
    // Si arriva da z maggiori: la sezione s comincia dal suo bordo lontano.
    const z = (s + 1) * SECTION_LENGTH - 2;
    const kind = leg.sections[s];
    if (
      z >= start &&
      z < end &&
      kind &&
      kind !== leg.sections[s + 1] &&
      s < leg.sections.length - 1
    )
      addSign(props.warnings[kind], z, 5.4);
  }
  for (const [z, prop] of props.distances)
    if (z >= start && z < end && z < leg.length - 60) addSign(prop, z, -5.6);
  const departure = leg.length - 34;
  if (departure >= start && departure < end) addSign(props.departure, departure, 5.6);
}
