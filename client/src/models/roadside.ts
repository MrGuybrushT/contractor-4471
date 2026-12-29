import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import type { SectionKind } from '../../../sim/leg.ts';
import { createRandom, fbm } from '../../../sim/noise.ts';
import { addMesh, cylinder, deform, parametric, roundedBox, tube, type Vec3 } from '../geometry.ts';
import { bake } from '../render/bake.ts';
import { GROUND_OUTLINE, surface, type SharedUniforms } from '../render/surfaces.ts';
import { buildWreck } from './car.ts';
import { palette } from './palette.ts';
import { addSign } from './signs.ts';
import { NECK, addSeatedSkeleton, addSkull } from './skeleton.ts';

/** Oggetti ripetuti lungo la strada: si costruiscono una volta e poi si copiano. */
export interface Props {
  rocks: THREE.Group[];
  wrecks: THREE.Group[];
  pole: THREE.Group;
  /** Scenette a bordo strada, con il davanti verso +X. */
  scenes: THREE.Group[];
  grass: THREE.Group;
  pebble: THREE.Group;
  warnings: Record<SectionKind, THREE.Group>;
  /** Distanza dal bazar in metri e relativo cartello. */
  distances: [number, THREE.Group][];
  departure: THREE.Group;
  /** Segnala un relitto da spogliare. */
  salvage: THREE.Group;
}

const WARNINGS: Record<SectionKind, string> = {
  asfalto: 'ASFALTO\nVERO',
  ondulato: 'TENERE FERMA\nLA DENTIERA',
  buche: 'BUCHE\nOCCUPATE',
  sabbia: 'SPIAGGIA\nMARE: NO',
  dossi: 'RALLENTARE\nO DECOLLARE',
  pietraia: 'MASSI\nGIÀ CADUTI',
  relitti: 'PARCHEGGIO\nDEFINITIVO',
};
const DISTANCES: [number, string][] = [
  [3000, 'BAZAR 3 KM\nCREDITORI 0'],
  [2000, 'BAZAR 2 KM\nFORSE'],
  [1000, 'BAZAR 1 KM\nPREPARARE SCUSE'],
  [330, 'BAZAR\nFRENARE ORA'],
];

export function buildProps(shared: SharedUniforms): Props {
  const single = (build: (root: THREE.Group) => void) => {
    const root = new THREE.Group();
    build(root);
    return bake(root, shared);
  };
  const warnings = Object.fromEntries(
    Object.entries(WARNINGS).map(([kind, text]) => [
      kind,
      roadSign(text, { background: '#c99b2a', ink: '#1c1512' }, shared),
    ]),
  ) as Record<SectionKind, THREE.Group>;
  return {
    rocks: [3, 8, 14].map((seed) =>
      single((root) => addMesh(root, rockGeometry(seed, 8, 0.85), surface('rock'))),
    ),
    wrecks: [
      bake(buildWreck([0.33, 0.16, 0.08], [0.4, 0.2, 0.1]), shared),
      bake(buildWreck([0.46, 0.42, 0.33], [0.3, 0.13, 0.07]), shared),
      bake(buildWreck([0.2, 0.24, 0.2], [0.36, 0.17, 0.09]), shared),
    ],
    pole: single(addPole),
    scenes: [single(addLivingRoom), single(addWaitingRoom), single(addRibs)],
    grass: single(addGrass),
    pebble: single((root) =>
      addMesh(root, rockGeometry(3, 1), surface('rock', [1, 1, 1], { outline: GROUND_OUTLINE })),
    ),
    warnings,
    distances: DISTANCES.map(([z, text]) => [
      z,
      roadSign(text, { background: '#0d5238', ink: '#e4e0cf' }, shared),
    ]),
    departure: roadSign('PARTENZE\nRITORNI: NO', { background: '#cdbd97', ink: '#2a1c14' }, shared),
    salvage: single(addSalvageFlag),
  };
}

export function rockGeometry(seed: number, detail: number, flatten = 1) {
  // Vertici in comune: facce lisce invece di un mosaico di triangoli.
  const source = new THREE.IcosahedronGeometry(1, detail);
  source.deleteAttribute('normal');
  source.deleteAttribute('uv');
  return deform(mergeVertices(source), (v) => {
    const length = v.length();
    const n = fbm(v.x * 1.4 + seed, v.y * 1.8, v.z * 1.4, 4);
    const e = fbm(v.x * 4 + seed, v.y * 7, v.z * 4, 3);
    v.multiplyScalar((0.62 + 0.75 * n + 0.16 * e) / length);
    v.y = Math.sign(v.y) * Math.abs(v.y) ** flatten;
  });
}

function roadSign(
  text: string,
  colors: { background: string; ink: string },
  shared: SharedUniforms,
): THREE.Group {
  const root = new THREE.Group();
  for (const x of [-0.62, 0.62]) {
    const post: Vec3[] = [
      [x, -0.3, -0.05],
      [x * 1.02, 0.9, -0.05],
      [x, 2.1, -0.05],
    ];
    addMesh(root, tube(post, [0.032, 0.03, 0.028], { segments: 8, sides: 7 }), palette.steel);
  }
  addSign(
    root,
    {
      ...colors,
      text,
      width: 1.9,
      height: 0.95,
      line: 12,
      corner: 34,
      wear: 0.5,
      backing: 'metal',
      backingTint: [0.3, 0.3, 0.3],
    },
    [0, 1.72, 0],
    [0, 0, 0.03],
  );
  return bake(root, shared);
}

/** Straccio rosso su un'asta: si vede da lontano, e da vicino si legge il motivo. */
function addSalvageFlag(root: THREE.Object3D): void {
  const { woodUpright } = palette;
  addMesh(root, cylinder(0.035, 0.05, 4.4, 9), woodUpright, [0, 2, 0], [0, 0, 0.03]);
  const flag = parametric(
    (u, v) => [
      -0.06 + 1.15 * u,
      4.05 - 0.62 * v - 0.16 * u * u + 0.05 * Math.sin(u * 7 + v * 2),
      0.1 * Math.sin(u * 6 + v) * u,
    ],
    24,
    10,
  );
  addMesh(root, flag, surface('cloth', [0.62, 0.07, 0.04], { wear: 0.6 }));
  addSign(
    root,
    {
      text: 'SI REGALA\nCAUSA DECESSO',
      width: 1.15,
      height: 0.55,
      background: '#cdbd97',
      ink: '#2a1c14',
      handwritten: true,
      line: 7,
      wear: 0.5,
    },
    [0, 1.45, 0.06],
    [0, 0, -0.05],
  );
}

function addPole(root: THREE.Object3D): void {
  const { iron, woodUpright, bone } = palette;
  addMesh(root, cylinder(0.075, 0.11, 6.6, 9), woodUpright, [0, 2.9, 0]);
  addMesh(root, roundedBox(1.5, 0.1, 0.09, 0.015), woodUpright, [0, 5.7, 0.08], [0, 0, 0.07]);
  for (const x of [-0.62, -0.25, 0.3, 0.62])
    addMesh(root, cylinder(0.03, 0.04, 0.11, 8), bone, [x, 5.8 + x * 0.07, 0.08]);
  // I cavi li ha già venduti qualcuno.
  const cut: Vec3[] = [
    [-0.62, 5.8, 0.08],
    [-0.72, 5.2, 0.12],
    [-0.68, 4.5, 0.1],
  ];
  addMesh(root, tube(cut, [0.012, 0.01], { segments: 8, sides: 5 }), iron);
}

function addGrass(root: THREE.Object3D): void {
  const random = createRandom(31);
  const grass = surface('cloth', [0.42, 0.36, 0.17], { wear: 0.2, outline: GROUND_OUTLINE });
  for (let i = 0; i < 14; i++) {
    const a = random(0, 6.28);
    const l = random(0.18, 0.5);
    const blade: Vec3[] = [
      [0, 0, 0],
      [Math.cos(a) * l * 0.25, l * 0.7, Math.sin(a) * l * 0.25],
      [Math.cos(a) * l * 0.7, l, Math.sin(a) * l * 0.7],
    ];
    addMesh(
      root,
      tube(blade, [0.009, 0.006, 0.001], { segments: 3, sides: 3, capped: false }),
      grass,
    );
  }
}

function addSitter(root: THREE.Object3D, position: Vec3, lean: number): void {
  addSeatedSkeleton(root, position, [0, 0, lean]);
  const [x, y, z] = NECK;
  addSkull(
    root,
    [position[0] + x + 0.05, position[1] + y + 0.12, position[2] + z],
    [0, 0, -0.1],
    1.1,
  );
}

/** Divano, televisore, due spettatori. In onda, come sempre, la strada. */
function addLivingRoom(root: THREE.Object3D): void {
  const { iron, woodDark } = palette;
  const velvet = surface('cloth', [0.42, 0.13, 0.1], { wear: 0.9 });
  addMesh(root, roundedBox(0.85, 0.42, 2, 0.08), velvet, [-0.3, 0.24, 0]);
  addMesh(root, roundedBox(0.28, 0.95, 2, 0.1), velvet, [-0.72, 0.5, 0], [0, 0, 0.12]);
  for (const z of [-1, 1])
    addMesh(root, roundedBox(0.85, 0.66, 0.24, 0.09), velvet, [-0.3, 0.34, z]);
  addSitter(root, [-0.42, 0.44, -0.42], 0.12);
  addSitter(root, [-0.42, 0.44, 0.45], 0.16);
  addMesh(root, roundedBox(0.5, 0.4, 0.8, 0.02), woodDark, [1.2, 0.2, 0]);
  addMesh(
    root,
    roundedBox(0.42, 0.5, 0.62, 0.05),
    surface('paint', [0.2, 0.18, 0.16]),
    [1.2, 0.65, 0],
  );
  addMesh(
    root,
    roundedBox(0.02, 0.36, 0.46, 0.05),
    surface('lens', [0.12, 0.2, 0.18]),
    [0.985, 0.66, 0],
  );
  for (const z of [-0.18, 0.18])
    addMesh(
      root,
      tube(
        [
          [1.2, 0.9, z * 0.2],
          [1.2, 1.4, z * 2],
        ],
        [0.008, 0.005],
        { segments: 3, sides: 5 },
      ),
      iron,
    );
}

/** Fermata dell'autobus. Il servizio è sospeso da undici anni, la fiducia no. */
function addWaitingRoom(root: THREE.Object3D): void {
  const { steel, wood } = palette;
  for (const z of [-0.8, 0.8])
    addMesh(root, cylinder(0.035, 0.035, 0.45, 8), steel, [-0.3, 0.22, z]);
  addMesh(root, roundedBox(0.42, 0.05, 2.1, 0.01), wood, [-0.3, 0.46, 0]);
  addSitter(root, [-0.36, 0.5, 0.1], 0.05);
  addMesh(
    root,
    roundedBox(0.34, 0.26, 0.5, 0.04),
    surface('leather', [0.25, 0.13, 0.06]),
    [0.15, 0.13, 0.75],
  );
  addMesh(root, cylinder(0.035, 0.04, 2.7, 10), steel, [0.1, 1.3, -1.35]);
  addSign(
    root,
    {
      text: 'BUS 13\nARRIVA SUBITO',
      width: 0.8,
      height: 0.55,
      background: '#1d4a63',
      ink: '#e4e0cf',
      line: 12,
      corner: 40,
      wear: 0.5,
      backing: 'metal',
      backingTint: [0.3, 0.3, 0.3],
    },
    [0.14, 2.35, -1.35],
    [0, Math.PI / 2, 0.04],
  );
}

/** Costole di qualcosa di grosso. Meglio non chiedersi chi l'ha mangiato. */
function addRibs(root: THREE.Object3D): void {
  const { bone } = palette;
  for (let i = 0; i < 6; i++) {
    const z = -1.5 + i * 0.62;
    const height = 1.9 - 0.12 * (i - 2) ** 2;
    for (const side of [-1, 1]) {
      const rib: Vec3[] = [
        [side * 0.12, 0.02, z],
        [side * 0.95, height * 0.35, z + 0.05],
        [side * 1, height * 0.75, z + 0.1],
        [side * 0.35, height, z + 0.16],
      ];
      addMesh(root, tube(rib, [0.07, 0.06, 0.05, 0.02], { segments: 16, sides: 8 }), bone);
    }
    addMesh(root, roundedBox(0.3, 0.2, 0.34, 0.06), bone, [0, 0.06, z]);
  }
  addSkull(root, [0.1, 0.32, 2.6], [0, -1.2, 0.1], 4.2);
}
