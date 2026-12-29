import * as THREE from 'three';
import { fbm } from '../../../sim/noise.ts';
import { MODELS, type ModelId } from '../../../sim/models.ts';
import {
  PI,
  addGroup,
  addMesh,
  alongProfile,
  cylinder,
  deform,
  lathe,
  parametric,
  roundedBox,
  sphere,
  torus,
  tube,
  type Vec3,
} from '../geometry.ts';
import { surface } from '../render/surfaces.ts';
import { addCabin, addMirror, type ShellOptions } from './cabin.ts';
import { palette } from './palette.ts';
import { bodySection, deckHeight } from './shape.ts';
import { addSign } from './signs.ts';
import { addSeatedSkeleton, addSkull } from './skeleton.ts';
import { addCavalletta } from './cavalletta.ts';
import { buildCockpit, buildHands, type Cockpit } from './cockpit.ts';
import { addDoorPanels, addEngineBay, addTools, type Stock } from './fittings.ts';
import { addMulo } from './mulo.ts';

const SIDES = [-1, 1];
/** Sedile del passeggero, dove siede il defunto. */
export const SKELETON: Vec3 = [-0.16, 0.83, 0.36];
/** Un po' più piccolo del vero: da vivo sbatteva la testa. */
export const SKELETON_SCALE = 0.8;
export const SKELETON_TILT: Vec3 = [0.1, -0.25, -0.02];

/** Carrozzeria di un modello, ancora da fondere. */
export interface Shell {
  body: THREE.Group;
  /** Coperchio del vano attrezzi, nelle coordinate dell'auto, e la sua cerniera. */
  lid: THREE.Group;
  hinge: Vec3;
  /** Ciò che lascia il posto a un accessorio: di solito un paraurti di fortuna. */
  stock: Stock;
}

/** Abitacolo: sedili, passeggero e bagagli sono gli stessi ovunque, il cruscotto no. */
export interface Cabin {
  interior: THREE.Group;
  cockpits: Record<ModelId, Cockpit>;
  /** Il defunto proprietario della prima auto, senza la testa che ciondola. */
  passenger: THREE.Group;
  /** Le mani di chi guida: si vedono solo da dentro, e solo se c'è. */
  hands: THREE.Group;
  skull: THREE.Group;
  /** Materasso, vasca, valigia: nell'ordine in cui si perdono. */
  luggage: THREE.Group[];
}

const SHELLS: Record<ModelId, (body: THREE.Group, lid: THREE.Group, stock: Stock) => Vec3> = {
  vedova: addVedova,
  cavalletta: addCavalletta,
  mulo: addMulo,
};

/** Catorci di invenzione: +X è il davanti. Non riproducono alcun modello esistente. */
export function buildShell(id: ModelId): Shell {
  const [body, lid] = [new THREE.Group(), new THREE.Group()];
  const stock = { davanti: new THREE.Group(), dietro: new THREE.Group() };
  return { body, lid, stock, hinge: SHELLS[id](body, lid, stock) };
}

function addVedova(body: THREE.Group, lid: THREE.Group, stock: Stock): Vec3 {
  addBody(body, { tint: [0.045, 0.29, 0.3], wear: 0.42, detail: 1 }, lid);
  addDoorPanels(body);
  addEngineBay(body);
  addLights(body);
  addTrim(body, stock);
  addArches(body);
  addToolWell(body);
  return HATCH_HINGE;
}

export function buildCabin(): Cabin {
  const interior = new THREE.Group();
  addInterior(interior);
  const passenger = new THREE.Group();
  addSeatedSkeleton(passenger, SKELETON, SKELETON_TILT).scale.setScalar(SKELETON_SCALE);
  const skull = new THREE.Group();
  addSkull(skull, [0.02, 0.11, 0], [0, 0, -0.12], 1.1);
  return {
    interior,
    cockpits: {
      vedova: buildCockpit('vedova'),
      cavalletta: buildCockpit('cavalletta'),
      mulo: buildCockpit('mulo'),
    },
    passenger,
    hands: buildHands(),
    skull,
    luggage: buildLuggage(),
  };
}

/** Rottame a bordo strada: stessa carrozzeria con meno dettagli, senza niente dentro. */
export function buildWreck(tint: Vec3, roof: Vec3): THREE.Group {
  const wreck = new THREE.Group();
  addBody(wreck, { tint, wear: 1.1, detail: 0.35 });
  addCabin(wreck, { tint: roof, wear: 1.1, detail: 0.4 });
  addMesh(wreck, roundedBox(2.2, 0.3, 1.36, 0.05), palette.rust, [-0.45, 0.62, 0]);
  addMesh(wreck, roundedBox(1.02, 0.05, 1.1, 0.02), palette.iron, [1.36, 0.5, 0]);
  return wreck;
}

function addBody(car: THREE.Object3D, { tint, wear, detail }: ShellOptions, lid?: THREE.Object3D) {
  const shell = parametric(
    (u, v) =>
      bodySection(2.158 * Math.sin((u - 0.5) * PI), Math.cos(v * 2 * PI), Math.sin(v * 2 * PI)),
    Math.round(150 * detail),
    Math.round(96 * detail),
  );
  const paint = surface('carBody', tint, { wear });
  if (!lid) {
    addMesh(car, shell, paint);
    return;
  }
  const [body, outside] = cutHatch(shell);
  addMesh(car, body, paint);
  addMesh(lid, outside, paint);
  // La lamiera ha uno spessore: sotto si vede l'interno, girato verso il basso.
  const inside = outside.clone().translate(0, -0.014, 0);
  inside.setIndex(Array.from({ length: inside.attributes.position.count }, (_, i) => i).reverse());
  const { array } = inside.attributes.normal;
  for (let i = 0; i < array.length; i++) array[i] = -array[i];
  addMesh(lid, inside, palette.rust);
}

/** Apertura del vano attrezzi, dal lato opposto al serbatoio. */
const HATCH = { x: [-1.97, -1.46], z: [0.07, 0.6], y: 0.7 } as const;
const HATCH_HINGE: Vec3 = [HATCH.x[1], 0.935, 0];

/** Vertice da tagliare: posizione, normale e coordinate della texture in fila. */
type Corner = number[];

/** Divide un poligono convesso lungo un piano perpendicolare a un asse. */
function split(polygon: Corner[], axis: number, at: number): [Corner[], Corner[]] {
  const [below, above]: [Corner[], Corner[]] = [[], []];
  polygon.forEach((a, i) => {
    const b = polygon[(i + 1) % polygon.length]!;
    (a[axis]! < at ? below : above).push(a);
    if (a[axis]! < at === b[axis]! < at) return;
    const t = (at - a[axis]!) / (b[axis]! - a[axis]!);
    const cut = a.map((v, k) => v + (b[k]! - v) * t);
    below.push(cut);
    above.push(cut);
  });
  return [below, above];
}

/** Ritaglia il cofano dalla scocca con bordi dritti. Restituisce scocca forata e cofano. */
function cutHatch(shell: THREE.BufferGeometry): [THREE.BufferGeometry, THREE.BufferGeometry] {
  const flat = shell.toNonIndexed();
  const { position, normal, uv } = flat.attributes;
  const pieces: [Corner[], Corner[]] = [[], []];
  const add = (into: Corner[], polygon: Corner[]) => {
    for (let i = 2; i < polygon.length; i++) into.push(polygon[0]!, polygon[i - 1]!, polygon[i]!);
  };
  for (let i = 0; i < position.count; i += 3) {
    let inside: Corner[] = [0, 1, 2].map((k) =>
      [position, normal, uv].flatMap((source) =>
        Array.from({ length: source.itemSize }, (_, axis) => source.getComponent(i + k, axis)),
      ),
    );
    if (inside.every((corner) => corner[1]! < HATCH.y)) {
      add(pieces[0], inside);
      continue;
    }
    for (const [axis, limits] of [[0, HATCH.x] as const, [2, HATCH.z] as const]) {
      const [before, rest] = split(inside, axis, limits[0]);
      const [kept, after] = split(rest, axis, limits[1]);
      add(pieces[0], before);
      add(pieces[0], after);
      inside = kept;
    }
    add(pieces[1], inside);
  }
  const build = (corners: Corner[]) => {
    const geometry = new THREE.BufferGeometry();
    const attribute = (from: number, size: number) =>
      new THREE.Float32BufferAttribute(
        corners.flatMap((c) => c.slice(from, from + size)),
        size,
      );
    geometry.setAttribute('position', attribute(0, 3));
    geometry.setAttribute('normal', attribute(3, 3));
    geometry.setAttribute('uv', attribute(6, 2));
    return geometry;
  };
  return [build(pieces[0]), build(pieces[1])];
}

/** Vano sotto il cofano posteriore: morsa, martello e una scatola di rivetti. */
function addToolWell(car: THREE.Object3D) {
  const [x, y, z] = MODELS.vedova.bench;
  const lining = surface('leather', [0.16, 0.1, 0.065]);
  const plank = surface('wood', [0.42, 0.27, 0.15], { extra: 2 });
  const [[rear, front], [left, right]] = [HATCH.x, HATCH.z];
  addMesh(car, roundedBox(front - rear, 0.025, right - left, 0.004), plank, [x, y - 0.013, z]);
  // Pareti rivolte verso l'interno, alte fino alla lamiera.
  const wall = (from: [number, number], to: [number, number]) =>
    parametric(
      (u, v) => {
        const px = from[0] + (to[0] - from[0]) * u;
        return [px, y - 0.02 + (deckHeight(px) - 0.012 - y) * v, from[1] + (to[1] - from[1]) * u];
      },
      8,
      2,
    );
  for (const [from, to] of [
    [
      [rear, right],
      [rear, left],
    ],
    [
      [rear, left],
      [front, left],
    ],
    [
      [front, left],
      [front, right],
    ],
    [
      [front, right],
      [rear, right],
    ],
  ] as [[number, number], [number, number]][])
    addMesh(car, wall(from, to), lining);
  addTools(car, MODELS.vedova.bench);
}

function addInterior(car: THREE.Object3D) {
  addMirror(car);
  const leather = surface('leather', [0.2, 0.1, 0.055]);
  for (const z of [-0.34, 0.34]) {
    addMesh(car, roundedBox(0.5, 0.15, 0.46, 0.06), leather, [-0.02, 0.9, z]);
    addMesh(car, roundedBox(0.13, 0.58, 0.46, 0.06), leather, [-0.32, 1.12, z], [0, 0, 0.18]);
  }
  // Pianale.
  addMesh(
    car,
    roundedBox(2.05, 0.06, 1.36, 0.02),
    surface('leather', [0.09, 0.07, 0.06]),
    [-0.4, 0.5, 0],
  );
}

function addLights(car: THREE.Object3D) {
  const { chrome, iron, yellow } = palette;
  const ring: [number, number][] = [
    [0.115, -0.05],
    [0.13, 0],
    [0.125, 0.035],
    [0.108, 0.04],
  ];
  const bowl: [number, number][] = [
    [0.001, -0.1],
    [0.05, -0.095],
    [0.115, 0],
    [0.125, 0.03],
    [0.11, 0.034],
  ];
  const lamp = surface('lens', [1, 0.9, 0.7], { extra: -2.4 });
  addMesh(car, lathe(ring).rotateZ(-PI / 2), chrome, [2.07, 0.735, 0.585]);
  addMesh(car, sphere(0.108).scale(0.35, 1, 1), lamp, [2.09, 0.735, 0.585]);
  // Il secondo faro viene da un altro mezzo e guarda dove gli pare.
  addMesh(car, lathe(bowl).rotateZ(-PI / 2), yellow, [2.12, 0.8, -0.6], [0, -0.12, 0.08]);
  addMesh(car, sphere(0.105).scale(0.3, 1, 1), lamp, [2.13, 0.8, -0.6]);
  const bracket: Vec3[] = [
    [1.95, 0.56, -0.6],
    [2.06, 0.64, -0.6],
    [2.09, 0.72, -0.6],
  ];
  addMesh(car, tube(bracket, [0.012, 0.012], { sides: 8 }), iron);
}

function addTrim(car: THREE.Object3D, { davanti, dietro }: Stock) {
  const { chrome, rust, steel } = palette;
  addMesh(
    davanti,
    roundedBox(0.11, 0.15, 1.72, 0.012),
    surface('wood', [0.42, 0.27, 0.16], { extra: 2 }),
    [2.2, 0.4, 0],
    [0.035, 0, 0.02],
  );
  for (const z of [-0.5, 0.5]) {
    addMesh(davanti, roundedBox(0.012, 0.17, 0.05, 0.004), rust, [2.262, 0.4 - z * 0.035, z]);
    addMesh(
      davanti,
      cylinder(0.012, 0.012, 0.02, 6),
      steel,
      [2.272, 0.43 - z * 0.035, z],
      [0, 0, PI / 2],
    );
  }
  addSign(
    davanti,
    {
      text: 'SCUSATE',
      width: 0.44,
      height: 0.12,
      background: '#d8cfb4',
      ink: '#1d1b19',
      line: 8,
      backing: 'metal',
      backingTint: [0.3, 0.3, 0.3],
      wear: 0.4,
    },
    [2.285, 0.385, 0.18],
    [0, PI / 2, 0],
  );
  const rearBumper: Vec3[] = [
    [-2.14, 0.46, -0.72],
    [-2.2, 0.45, 0],
    [-2.14, 0.46, 0.72],
  ];
  addMesh(dietro, tube(rearBumper, [0.045, 0.045]), chrome);
  const mirrorArm: Vec3[] = [
    [0.56, 1, 0.7],
    [0.6, 1.07, 0.82],
  ];
  addMesh(car, tube(mirrorArm, [0.008, 0.008], { segments: 6, sides: 6 }), chrome);
  addMesh(car, sphere(0.06).scale(0.45, 0.8, 1), chrome, [0.6, 1.1, 0.86]);
  addMesh(car, roundedBox(0.12, 0.022, 0.022, 0.009), chrome, [-0.94, 0.83, 0.785]);
  const exhaust: Vec3[] = [
    [-1.4, 0.3, 0.45],
    [-1.95, 0.28, 0.47],
    [-2.25, 0.27, 0.46],
  ];
  addMesh(car, tube(exhaust, [0.028, 0.028], { capped: false, sides: 10 }), rust);
}

function buildLuggage(): THREE.Group[] {
  const [mattressRoll, bath, bootLoad] = [new THREE.Group(), new THREE.Group(), new THREE.Group()];
  const { chrome, rope } = palette;
  // Materasso arrotolato.
  const ticking = surface('cloth', [0.62, 0.57, 0.47], { wear: 0.9 });
  const mattress = deform(
    new THREE.CylinderGeometry(0.185, 0.185, 1.12, 36, 28).rotateX(PI / 2),
    (v) => {
      if (Math.hypot(v.x, v.y) < 0.1) return;
      const ties = Math.exp(-(((v.z - 0.3) / 0.05) ** 2)) + Math.exp(-(((v.z + 0.3) / 0.05) ** 2));
      const e = 1 - 0.17 * ties + 0.1 * (fbm(v.x * 7, v.y * 7, v.z * 7, 3) - 0.5);
      v.x *= e;
      v.y *= e * 0.93;
    },
  );
  addMesh(mattressRoll, mattress, ticking, [-0.8, 1.745, 0]);
  for (const z of [-0.3, 0.3])
    addMesh(
      mattressRoll,
      torus(0.158, 0.009, 32, 6),
      rope,
      [-0.8, 1.745, z],
      [0, 0, 0],
      [1, 0.95, 1],
    );
  for (const s of SIDES)
    for (let i = 1; i < 3; i++)
      addMesh(
        mattressRoll,
        torus(0.062 * i, 0.012, 24, 6),
        ticking,
        [-0.8, 1.745, s * 0.563],
        [0, 0, 0],
        [1, 0.93, 1],
      );

  // Vasca da bagno.
  const tub = addGroup(bath, [-0.17, 1.6, 0.02], [0, PI / 2, 0]);
  const tubProfile: [number, number][] = [
    [0, 0.02],
    [0.72, 0.03],
    [0.86, 0.12],
    [0.94, 0.26],
    [1, 0.335],
    [1.07, 0.345],
    [1.08, 0.325],
  ];
  addMesh(
    tub,
    parametric(
      (u, v) => {
        const [r, y] = alongProfile(tubProfile, v);
        const c = Math.cos(u * 2 * PI);
        const s = Math.sin(u * 2 * PI);
        const x = 0.53 * r * Math.sign(c) * Math.abs(c) ** 0.55;
        return [x, y, 0.25 * r * Math.sign(s) * Math.abs(s) ** 0.75];
      },
      64,
      30,
    ),
    surface('paint', [0.8, 0.78, 0.72], { wear: 0.42 }),
  );
  const tap: Vec3[] = [
    [0.5, 0.33, 0],
    [0.5, 0.47, 0],
    [0.44, 0.5, 0],
    [0.36, 0.48, 0],
    [0.35, 0.43, 0],
  ];
  addMesh(tub, tube(tap, [0.014, 0.013], { sides: 8 }), chrome);
  for (const s of SIDES)
    addMesh(
      tub,
      tube(
        [
          [0.5, 0.36, s * 0.05],
          [0.47, 0.38, s * 0.06],
        ],
        [0.018, 0.018],
        { segments: 6, sides: 8 },
      ),
      chrome,
    );
  const strap: Vec3[] = [
    [-0.17, 1.38, 0.6],
    [-0.17, 1.66, 0.55],
    [-0.17, 1.95, 0.52],
    [-0.17, 1.95, -0.48],
    [-0.17, 1.66, -0.53],
    [-0.17, 1.38, -0.6],
  ];
  addMesh(bath, tube(strap, [0.008, 0.008], { segments: 48, sides: 5 }), rope);

  // Valigia legata alla fiancata del passeggero: il cofano deve potersi aprire.
  const hide = surface('leather', [0.3, 0.15, 0.07]);
  const suitcase = addGroup(bootLoad, [-0.72, 0.78, 0.86], [0.06, 0, 0.04]);
  addMesh(suitcase, roundedBox(0.52, 0.36, 0.14, 0.03), hide);
  for (const x of [-0.15, 0.15])
    addMesh(suitcase, roundedBox(0.03, 0.37, 0.15, 0.006), palette.woodDark, [x, 0, 0]);
  addMesh(suitcase, torus(0.05, 0.01, 20, 6), chrome, [0, 0.18, 0]);
  return [mattressRoll, bath, bootLoad];
}

function addArches(car: THREE.Object3D) {
  const arch = surface('flat', [0.018, 0.016, 0.015]);
  for (const { x, z } of MODELS.vedova.wheels)
    addMesh(car, cylinder(0.398, 0.398, 0.26, 24, true).rotateX(PI / 2), arch, [
      x,
      0.36,
      Math.sign(z) * 0.56,
    ]);
}
