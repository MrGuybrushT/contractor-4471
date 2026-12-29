import * as THREE from 'three';
import type { GearName } from '../../../sim/gear.ts';
import type { ModelId } from '../../../sim/models.ts';
import { smoothstep } from '../../../sim/noise.ts';
import {
  PI,
  addGroup,
  addMesh,
  cylinder,
  lathe,
  parametric,
  roundedBox,
  sphere,
  torus,
  tube,
  type Vec3,
} from '../geometry.ts';
import { surface, type Surface } from '../render/surfaces.ts';
import { addArmour, addDoor } from './doors.ts';
import { palette } from './palette.ts';
import { DECKS, flank } from './shape.ts';
import { addSign } from './signs.ts';

type Build = (root: THREE.Group, model: ModelId) => void;

const mustard = surface('paint', [0.62, 0.42, 0.06], { wear: 0.6 });
const green = surface('paint', [0.13, 0.24, 0.12], { wear: 0.6 });
const plate = surface('metal', [0.27, 0.29, 0.31], { wear: 0.6 });
const tape = surface('cloth', [0.72, 0.68, 0.55]);
const SIDES = [-1, 1];
/** Fin dove sale il cofano: sopra il motore, ma ben sotto gli occhi di chi guida. */
const HUMP: Record<ModelId, number> = { vedova: 1.045, cavalletta: 0.97, mulo: 1.05 };

/**
 * Gli accessori, con +X verso il davanti. Quelli su misura sono nelle coordinate dell'auto, le
 * portiere per il lato destro; gli altri hanno il centro dove si avvitano.
 */
export const GEAR_MODELS: Record<GearName, Build> = {
  cofano: (root, model) => addBonnet(root, model, mustard),
  presa: addScoop,
  paraurti: addBumper,
  rostro: addPlough,
  portiera: addDoor,
  blindata: addArmour,
  mitragliatrice: addRepeater,
  sirena: addSiren,
  palla: addMirrorBall,
  bara: addCoffin,
};

/** Questi seguono la lamiera, quindi ce n'è uno per ogni auto. */
export const isTailored = (name: GearName): boolean =>
  ['cofano', 'presa', 'portiera', 'blindata'].includes(name);

/** Il nastro adesivo che tiene insieme le imitazioni. Chi guarda bene lo vede. */
const TAPE: Partial<Record<GearName, readonly Vec3[]>> = {
  presa: [
    [1.3, 0.05, 0.185],
    [1.18, 0.02, 0.185],
  ],
  rostro: [
    [0.21, 0.06, 0.4],
    [0.21, -0.02, -0.35],
  ],
  blindata: [
    [0.36, 0.67, 0.02],
    [-0.14, 0.6, 0.02],
  ],
  mitragliatrice: [
    [0.42, 0.24, 0.05],
    [0.1, 0.3, 0.075],
  ],
};

export function addFakery(root: THREE.Group, name: GearName, model: ModelId): void {
  for (const [i, [x, height, z]] of (TAPE[name] ?? []).entries()) {
    const y = height + (name === 'presa' ? HUMP[model] : 0);
    const out = name === 'blindata' ? flank[model](x, y) + z + 0.006 : z;
    addMesh(root, roundedBox(0.2, 0.05, 0.012, 0.004), tape, [x, y, out], [0, 0, i ? -0.5 : 0.35]);
  }
}

/** Altezza del cofano: i bordi poggiano sulla lamiera, il centro scavalca il motore. */
function bonnetHeight(model: ModelId, x: number, side: number): number {
  const { y, half } = DECKS[model].edge(x);
  const z = Math.abs(side) * half;
  const hump =
    (1 - smoothstep(z, 0.17, 0.36)) *
    smoothstep(x, 0.84, 1.04) *
    (1 - smoothstep(x, 1.52, DECKS[model].to));
  return y + 0.03 * (1 - side * side) + Math.max(0, HUMP[model] - y) * hump;
}
function addBonnet(root: THREE.Group, model: ModelId, paint: Surface): void {
  const { from, to, edge } = DECKS[model];
  const shape = (sink: number, flip: boolean) =>
    parametric(
      (u, v) => {
        const along = flip ? 1 - u : u;
        const side = 2 * v - 1;
        const x = from + (to - from) * along;
        // Il bordo si piega in giù e copre la fessura.
        const lip = 0.03 * (Math.abs(side) ** 16 + Math.abs(2 * along - 1) ** 24);
        return [x, bonnetHeight(model, x, side) - lip - sink, side * edge(x).half];
      },
      48,
      48,
    );
  addMesh(root, shape(0, false), paint);
  addMesh(root, shape(0.014, true), palette.rust);
  // Due cinghie: le cerniere sono andate col proprietario.
  for (const share of [0.2, 0.84]) {
    const x = from + (to - from) * share;
    const strap = Array.from({ length: 25 }, (_, i): Vec3 => {
      const side = i / 12 - 1;
      return [x, bonnetHeight(model, x, side) + 0.004, side * edge(x).half];
    });
    const band = tube(strap, [0.012, 0.012], { segments: 60, sides: 6 });
    addMesh(root, band, palette.woodDark);
  }
}

function addScoop(root: THREE.Group, model: ModelId): void {
  addBonnet(root, model, green);
  const { chrome, dark } = palette;
  const base = HUMP[model];
  addMesh(root, roundedBox(0.44, 0.1, 0.36, 0.04), green, [1.26, base + 0.03, 0]);
  addMesh(root, roundedBox(0.02, 0.06, 0.28, 0.01), dark, [1.485, base + 0.04, 0]);
  for (const y of [0.02, 0.04, 0.06])
    addMesh(root, roundedBox(0.025, 0.01, 0.29, 0.003), chrome, [1.492, base + y, 0]);
}

function addBumper(root: THREE.Group): void {
  const { chrome, rust } = palette;
  const bar = (y: number, r: number): void => {
    const points: Vec3[] = [
      [-0.12, y, -0.86],
      [0.05, y, -0.7],
      [0.1, y, 0],
      [0.05, y, 0.7],
      [-0.12, y, 0.86],
    ];
    addMesh(root, tube(points, [r, r], { segments: 32, sides: 12 }), chrome);
  };
  bar(0.02, 0.062);
  bar(0.17, 0.028);
  for (const s of SIDES) {
    addMesh(root, roundedBox(0.05, 0.26, 0.07, 0.015), rust, [0.1, 0.08, s * 0.42]);
    addMesh(root, roundedBox(0.36, 0.05, 0.05, 0.01), rust, [-0.1, 0.04, s * 0.42]);
  }
}

function addPlough(root: THREE.Group): void {
  const { rust, yellow } = palette;
  const blade = (flip: boolean) =>
    parametric(
      (u, v) => {
        const z = ((flip ? 1 - v : v) - 0.5) * 1.86;
        const y = -0.24 + 0.5 * u;
        const curl = 0.16 * (2 * u - 1) ** 2;
        return [0.34 - 0.2 * Math.abs(z) + curl - (flip ? 0.02 : 0), y, z];
      },
      14,
      28,
    );
  addMesh(root, blade(false), plate);
  addMesh(root, blade(true), rust);
  addMesh(root, roundedBox(0.52, 0.06, 0.08, 0.01), rust, [-0.01, 0.02, -0.4]);
  addMesh(root, roundedBox(0.52, 0.06, 0.08, 0.01), rust, [-0.01, 0.02, 0.4]);
  for (const s of SIDES)
    addMesh(
      root,
      roundedBox(0.03, 0.07, 0.8, 0.008),
      yellow,
      [0.43, 0.25, s * 0.44],
      [0, s * 0.2, 0],
    );
  addSign(
    root,
    {
      text: 'PREGO',
      width: 0.5,
      height: 0.15,
      background: '#d8b04a',
      ink: '#1d1b19',
      backing: 'metal',
      backingTint: [0.3, 0.3, 0.3],
      wear: 0.4,
    },
    [0.47, 0.02, 0],
    [0, PI / 2, 0],
  );
}

/** Castello di tubi dal bordo dell'auto fino ad `at`, che è anche l'origine. */
export function addRack(root: THREE.Group, [x, y, z]: Vec3): void {
  const { iron } = palette;
  const bar = (points: readonly Vec3[]) =>
    addMesh(
      root,
      tube(
        points.map(([px, py, pz]): Vec3 => [px - x, py - y, pz - z]),
        [0.017, 0.017],
        { segments: 30, sides: 8 },
      ),
      iron,
    );
  // Due archi da fiancata a fiancata, e due correnti che li tengono dritti.
  for (const px of [-0.72, 0.12])
    bar([
      [px, 0.93, -0.66],
      [px, y - 0.1, -0.64],
      [px, y - 0.02, -0.56],
      [px, y - 0.02, 0.56],
      [px, y - 0.1, 0.64],
      [px, 0.93, 0.66],
    ]);
  for (const pz of [-0.3, -0.15, 0.15, 0.3])
    bar([
      [-0.78, y, pz],
      [0.18, y, pz],
    ]);
}

/** Quattro gambe che arrivano giù, per i tetti che non ci sono. */
function addStand(root: THREE.Group, x: number, z: number, height = 0.1): void {
  for (const a of [-x, x])
    for (const b of [-z, z])
      addMesh(root, cylinder(0.014, 0.014, height + 0.14, 8), palette.iron, [
        a,
        height / 2 - 0.07,
        b,
      ]);
}

function addRepeater(root: THREE.Group): void {
  const { iron, rust, steel, woodDark, yellow } = palette;
  addStand(root, 0.16, 0.16);
  addMesh(root, roundedBox(0.42, 0.03, 0.42, 0.01), rust, [0, 0.1, 0]);
  addMesh(root, cylinder(0.045, 0.07, 0.14, 14), iron, [0, 0.17, 0]);
  addMesh(root, roundedBox(0.4, 0.15, 0.14, 0.025), iron, [-0.02, 0.3, 0]);
  addMesh(root, cylinder(0.055, 0.055, 0.42, 18), steel, [0.38, 0.31, 0], [0, 0, -PI / 2]);
  for (let i = 0; i < 4; i++)
    addMesh(root, torus(0.057, 0.008, 20, 6).rotateY(PI / 2), rust, [0.25 + i * 0.09, 0.31, 0]);
  addMesh(root, cylinder(0.024, 0.024, 0.2, 12), iron, [0.66, 0.31, 0], [0, 0, -PI / 2]);
  // I rivetti entrano dall'alto, da un imbuto da cucina.
  const funnel: [number, number][] = [
    [0.03, 0],
    [0.035, 0.05],
    [0.13, 0.17],
    [0.14, 0.18],
    [0.12, 0.17],
  ];
  addMesh(root, lathe(funnel), yellow, [-0.06, 0.37, 0]);
  addMesh(root, torus(0.06, 0.01, 20, 6), steel, [-0.1, 0.3, 0.12]);
  addMesh(root, cylinder(0.012, 0.012, 0.1, 8).rotateX(PI / 2), steel, [-0.1, 0.24, 0.16]);
  for (const s of SIDES)
    addMesh(
      root,
      cylinder(0.016, 0.018, 0.15, 10),
      woodDark,
      [-0.27, 0.28, s * 0.05],
      [0, 0, 0.35],
    );
}

function addSiren(root: THREE.Group): void {
  const { chrome, red } = palette;
  addStand(root, 0.12, 0.3);
  addMesh(root, roundedBox(0.26, 0.05, 0.72, 0.02), chrome, [0, 0.1, 0]);
  const glass = surface('lens', [0.95, 0.12, 0.04], { extra: -1.2 });
  addMesh(root, sphere(0.1).scale(1, 1.15, 1), glass, [0, 0.19, 0]);
  addMesh(root, cylinder(0.11, 0.12, 0.05, 20), red, [0, 0.14, 0]);
  const horn: [number, number][] = [
    [0.02, 0],
    [0.025, 0.14],
    [0.05, 0.24],
    [0.1, 0.31],
    [0.105, 0.31],
    [0.09, 0.29],
  ];
  for (const s of SIDES)
    addMesh(root, lathe(horn).rotateZ(-PI / 2), chrome, [-0.12, 0.19, s * 0.25]);
}

function addMirrorBall(root: THREE.Group): void {
  const { chrome, iron } = palette;
  addStand(root, 0.1, 0.1);
  addMesh(root, cylinder(0.12, 0.14, 0.03, 18), iron, [0, 0.1, 0]);
  addMesh(root, cylinder(0.012, 0.012, 0.14, 8), iron, [0, 0.17, 0]);
  const ball = new THREE.SphereGeometry(0.19, 14, 9).toNonIndexed();
  ball.computeVertexNormals();
  addMesh(root, ball, chrome, [0, 0.41, 0]);
  for (let i = 1; i < 9; i++) {
    const a = (i / 9) * PI;
    addMesh(root, torus(0.191 * Math.sin(a), 0.004, 24, 4).rotateX(PI / 2), iron, [
      0,
      0.41 + 0.191 * Math.cos(a),
      0,
    ]);
  }
}

function addCoffin(root: THREE.Group): void {
  const { chrome, rope, wood, woodDark } = palette;
  const outline = (scale: number): THREE.Shape => {
    const shape = new THREE.Shape();
    const points: [number, number][] = [
      [0.88, 0.15],
      [0.45, 0.31],
      [-0.88, 0.17],
      [-0.88, -0.17],
      [0.45, -0.31],
      [0.88, -0.15],
    ];
    points.forEach(([x, y], i) => shape[i ? 'lineTo' : 'moveTo'](x * scale, y * scale));
    shape.closePath();
    return shape;
  };
  const slab = (scale: number, depth: number, y: number, look: Surface) =>
    addMesh(
      root,
      new THREE.ExtrudeGeometry(outline(scale), { depth, bevelEnabled: false }).rotateX(-PI / 2),
      look,
      [0, y, 0],
    );
  slab(0.96, 0.27, 0.04, wood);
  slab(1, 0.045, 0.31, woodDark);
  slab(0.7, 0.03, 0.355, woodDark);
  for (const s of SIDES)
    for (const x of [-0.5, 0.25])
      addMesh(root, torus(0.05, 0.01, 18, 6), chrome, [x, 0.19, s * (0.235 + (x > 0 ? 0.05 : 0))]);
  for (const x of [-0.45, 0.35]) {
    const strap: Vec3[] = [
      [x, -0.1, 0.42],
      [x, 0.38, 0.3],
      [x, 0.4, 0],
      [x, 0.38, -0.3],
      [x, -0.1, -0.42],
    ];
    addMesh(root, tube(strap, [0.01, 0.01], { segments: 24, sides: 6 }), rope);
  }
  addSign(
    root,
    {
      text: 'USATA UNA VOLTA',
      width: 0.6,
      height: 0.13,
      background: '#d8cfb4',
      ink: '#1d1b19',
      handwritten: true,
      wear: 0.3,
    },
    [-0.12, 0.17, 0.3],
    [0, 0.05, 0],
  );
}

/** Un tratto lungo un metro verso +Z, da allungare: cavi e scie. */
export function buildRod(radius: number, material: Surface): THREE.Group {
  const root = new THREE.Group();
  addMesh(root, cylinder(radius, radius, 1, 6), material, [0, 0, 0], [PI / 2, 0, 0]);
  return root;
}

/** L'arpione: punta verso −Z, come lo sguardo. */
export function buildHarpoon(): THREE.Group {
  const root = new THREE.Group();
  const { iron, steel } = palette;
  const body = addGroup(root, [0, 0, 0]);
  addMesh(body, cylinder(0.018, 0.018, 0.5, 10).rotateX(PI / 2), steel);
  addMesh(body, cylinder(0.002, 0.045, 0.16, 12).rotateX(-PI / 2), iron, [0, 0, -0.32]);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * 2 * PI;
    addMesh(
      body,
      tube(
        [
          [0, 0, -0.26],
          [0.07 * Math.cos(a), 0.07 * Math.sin(a), -0.2],
          [0.11 * Math.cos(a), 0.11 * Math.sin(a), -0.11],
        ],
        [0.012, 0.006],
        { segments: 8, sides: 6 },
      ),
      iron,
    );
  }
  return root;
}
