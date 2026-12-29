import * as THREE from 'three';
import { DEALER, OFFICE, STALLS, TYRE_STACK } from '../../../sim/bazaar.ts';
import { createRandom, fbm } from '../../../sim/noise.ts';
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
import { GROUND_OUTLINE, surface } from '../render/surfaces.ts';
import { palette } from './palette.ts';
import { addPerson } from './person.ts';
import { rockGeometry } from './roadside.ts';
import { addSign } from './signs.ts';
import { NECK, addSeatedSkeleton, addSkull } from './skeleton.ts';
import { tyreGeometry, tyreSurface } from './wheel.ts';

const random = createRandom(11);
const BOTTLE: [number, number][] = [
  [0.001, 0],
  [0.045, 0],
  [0.048, 0.12],
  [0.022, 0.165],
  [0.018, 0.21],
  [0.001, 0.21],
];
const POT: [number, number][] = [
  [0.001, 0],
  [0.05, 0],
  [0.062, 0.05],
  [0.062, 0.09],
  [0.055, 0.1],
];
const FUNNEL: [number, number][] = [
  [0.001, 0],
  [0.07, 0],
  [0.075, 0.1],
  [0.03, 0.14],
  [0.03, 0.17],
];

/** Le rocce che chiudono l'orizzonte dietro il bazar d'arrivo. */
export function buildBackdrop(): THREE.Group {
  const root = new THREE.Group();
  addBoulders(root, [
    [-42, -62, 30, 13, 14, 1],
    [8, -88, 34, 10, 14, 4],
    [58, -66, 30, 15, 16, 7],
    [13.5, -14, 2.2, 1.5, 1.7, 6],
  ]);
  return root;
}

/** Costruisce il bazar pezzo per pezzo e restituisce le posizioni delle lampadine. */
export function buildBazaar(): { root: THREE.Group; bulbs: Vec3[] } {
  const root = new THREE.Group();
  addBoulders(root, [[-13, -13, 1.6, 1.1, 1.4, 2]]);
  addGravel(root);
  addStall(root, 0, [0.5, 0.075, 0.045], 'DENTI E CANDELE', 0);
  addStall(root, 1, [0.045, 0.2, 0.34], 'ACQUA (QUASI)', 2);
  addStall(root, 2, [0.62, 0.38, 0.07], 'ORGANI E RICAMBI', 3);
  addGantry(root);
  addTrafficLight(root);
  addSalesSign(root);
  addPeople(root);
  addDealerSign(root);
  addOffice(root);
  addRoadsideRepair(root);
  return { root, bulbs: addStringLights(root) };
}

/** Posizione, tre misure e seme di ogni roccia. */
type Boulder = readonly [number, number, number, number, number, number];

function addBoulders(root: THREE.Object3D, rocks: readonly Boulder[]) {
  for (const [x, z, sx, sy, sz, seed] of rocks)
    addMesh(
      root,
      rockGeometry(seed, 18, 0.8),
      surface('rock'),
      [x, -0.2 * sy, z],
      [0, seed, 0],
      [sx, sy, sz],
    );
}

function addGravel(root: THREE.Object3D) {
  const pebble = surface('rock', [1, 1, 1], { outline: GROUND_OUTLINE });
  const shape = rockGeometry(3, 2);
  for (let i = 0; i < 110; i++) {
    const x = random(-12, 12);
    const z = random(-9, 11);
    const s = random() ** 4 * 0.13 + 0.012;
    addMesh(
      root,
      shape.clone(),
      pebble,
      [x, -s * 0.2, z],
      [random(0, 3), random(0, 6), 0],
      [s * 1.3, s * 0.8, s],
    );
  }
  const grass = surface('cloth', [0.42, 0.36, 0.17], { wear: 0.2, outline: GROUND_OUTLINE });
  for (let i = 0; i < 26; i++) {
    const x = (random() < 0.5 ? -1 : 1) * random(6, 12);
    const z = random(-8, 9);
    const tuft = addGroup(root, [x, 0, z]);
    for (let k = 0; k < 16; k++) {
      const a = random(0, 6.28);
      const l = random(0.18, 0.5);
      const blade: Vec3[] = [
        [0, 0, 0],
        [Math.cos(a) * l * 0.25, l * 0.7, Math.sin(a) * l * 0.25],
        [Math.cos(a) * l * 0.7, l, Math.sin(a) * l * 0.7],
      ];
      addMesh(
        tuft,
        tube(blade, [0.007, 0.005, 0.001], { segments: 5, sides: 4, capped: false }),
        grass,
      );
    }
  }
}

function addStall(
  root: THREE.Object3D,
  index: 0 | 1 | 2,
  stripe: Vec3,
  name: string,
  first: number,
) {
  const { x, z, yaw } = STALLS[index];
  const { chrome, red, rope, rust, steel, teal, wood, woodDark, woodUpright, bone } = palette;
  const stall = addGroup(root, [x, 0, z], [0, yaw, 0]);
  const posts: Vec3[] = [
    [-1.35, 2.35, -0.75],
    [1.35, 2.42, -0.75],
    [-1.38, 2.02, 0.85],
    [1.36, 1.98, 0.85],
  ];
  for (const [px, h, pz] of posts) {
    const post: Vec3[] = [
      [px + random(-0.03, 0.03), -0.1, pz],
      [px + random(-0.03, 0.03), h / 2, pz + random(-0.03, 0.03)],
      [px, h, pz],
    ];
    addMesh(
      stall,
      tube(post, [0.032, 0.03, 0.026], { segments: 12, sides: 8, wrinkles: 0.05 }),
      woodUpright,
    );
  }

  const canvas = surface('awning', stripe, { wear: 0.55 });
  const roof = (u: number, v: number): Vec3 => {
    const px = -1.52 + 3.04 * u;
    const pz = -0.9 + 2 * v;
    const sag = 0.12 * Math.sin(u * PI) * Math.sin(v * PI) - 0.05 * Math.sin(u * PI) * v;
    const ripples = 0.028 * (fbm(px * 2.4, 1, pz * 2.4, 3) - 0.5);
    return [px, 2.37 - 0.36 * v + 0.03 * u - sag + ripples, pz];
  };
  addMesh(stall, parametric(roof, 48, 24), canvas);
  const valance = (u: number, v: number): Vec3 => {
    const [px, py, pz] = roof(u, 1);
    const drop = v * (0.17 + 0.045 * Math.abs(Math.sin(u * PI * 7)));
    return [px, py - drop, pz + 0.018 * Math.sin(u * 40) * v + 0.02 * v];
  };
  addMesh(stall, parametric(valance, 96, 4), canvas);

  addMesh(stall, roundedBox(2.75, 0.045, 0.72, 0.01), wood, [0, 0.86, 0.3]);
  for (let i = 0; i < 5; i++)
    addMesh(
      stall,
      roundedBox(2.7, 0.125, 0.022, 0.005),
      i % 2 ? wood : woodDark,
      [0, 0.13 + i * 0.155, 0.64],
      [0, 0, random(-0.012, 0.012)],
    );
  for (const px of [-1.25, 1.25])
    addMesh(stall, roundedBox(0.07, 0.85, 0.07, 0.01), woodUpright, [px, 0.42, 0.58]);
  addSign(
    stall,
    {
      text: name,
      width: 1.7,
      height: 0.36,
      background: '#cdbd97',
      ink: '#2a1c14',
      handwritten: true,
      line: 6,
      wear: 0.5,
    },
    [random(-0.1, 0.1), 2.42, 1.12],
    [-0.05, 0, random(-0.02, 0.02)],
  );

  const bottle = surface('lens', [0.2, 0.35, 0.2]);
  for (let i = 0; i < 13; i++) {
    const px = -1.22 + i * 0.205 + random(-0.03, 0.03);
    const pz = 0.3 + random(-0.18, 0.18);
    const y = 0.885;
    switch ((i * 7 + first) % 6) {
      case 0:
        addMesh(stall, lathe(BOTTLE, 18), bottle, [px, y, pz]);
        break;
      case 1:
        addMesh(stall, cylinder(0.028, 0.03, random(0.08, 0.2), 14), bone, [px, y + 0.06, pz]);
        break;
      case 2:
        addMesh(
          stall,
          roundedBox(0.17, 0.12, 0.14, 0.012),
          [red, teal, woodDark][i % 3],
          [px, y + 0.06, pz],
          [0, random(-0.4, 0.4), 0],
        );
        break;
      case 3:
        addSkull(stall, [px, y + 0.125, pz], [0, -PI / 2 + random(-0.4, 0.4), 0], 0.95);
        break;
      case 4:
        addMesh(stall, torus(0.062, 0.018, 28, 8), rust, [px, y + 0.02, pz], [PI / 2, 0, 0]);
        break;
      default:
        addMesh(stall, lathe(POT, 18), chrome, [px, y, pz]);
    }
  }
  for (let i = 0; i < 5; i++) {
    const px = -1.1 + i * 0.52;
    const string: Vec3[] = [
      [px, 2, 0.7],
      [px, 1.62, 0.72],
    ];
    addMesh(stall, tube(string, [0.003, 0.003], { segments: 3, sides: 4 }), rope);
    addMesh(stall, i % 2 ? torus(0.075, 0.02, 26, 8) : lathe(FUNNEL, 18), i % 2 ? rust : steel, [
      px,
      1.52,
      0.72,
    ]);
  }
  addMesh(
    stall,
    roundedBox(0.55, 0.42, 0.42, 0.02),
    wood,
    [random(-0.6, 0.6), 0.21, 1.05],
    [0, random(-0.4, 0.4), 0],
  );
}

/** Portale autostradale mezzo sepolto. Verde generico, testi inventati. */
function addGantry(root: THREE.Object3D) {
  const { steel } = palette;
  const gantry = addGroup(root, [1.2, -1.2, -15], [0, 0.05, 0.045]);
  const half = 9.2;
  for (const x of [-half, half * 0.82])
    for (const z of [-0.3, 0.3]) addMesh(gantry, cylinder(0.11, 0.13, 8.4, 14), steel, [x, 4.2, z]);
  for (const y of [7.3, 8.1])
    for (const z of [-0.3, 0.3])
      addMesh(gantry, cylinder(0.055, 0.055, half * 1.84, 8).rotateZ(PI / 2), steel, [-0.8, y, z]);
  for (let i = 0; i < 21; i++) {
    const x = -half + i * 0.78;
    const brace: Vec3[] = [
      [x, 7.3, 0.3],
      [x + 0.78, 8.1, 0.3],
    ];
    addMesh(gantry, tube(brace, [0.03, 0.03], { segments: 2, sides: 6, capped: false }), steel);
  }
  const common = {
    background: '#0d5238',
    ink: '#e4e0cf',
    line: 12,
    corner: 40,
    backing: 'metal',
    backingTint: [0.3, 0.3, 0.3],
    wear: 0.62,
    dust: 0.5,
  } as const;
  addSign(
    gantry,
    { ...common, text: 'USCITA 12\nCHIUSA PER FINE DEL MONDO', width: 6.4, height: 2.1 },
    [-3.6, 7.55, 0.45],
  );
  addSign(
    gantry,
    { ...common, text: 'RIFORNIMENTO\nNO', width: 3.3, height: 1.56 },
    [2.75, 7.5, 0.45],
    [0, 0, -0.13],
  );
}

/** Il semaforo funziona ancora. È rosso da undici anni. */
function addTrafficLight(root: THREE.Object3D) {
  const light = addGroup(root, [3, 0, -1.9], [0, -0.2, 0.05]);
  const dark: Vec3 = [0.03, 0.035, 0.03];
  addMesh(light, cylinder(0.045, 0.06, 3.3, 16), palette.steel, [0, 1.6, 0]);
  addMesh(
    light,
    roundedBox(0.27, 0.8, 0.2, 0.03),
    surface('paint', dark, { wear: 0.45 }),
    [0, 3.5, 0],
  );
  const hood = surface('lampHood', dark);
  const lamps: [number, Vec3, number][] = [
    [3.75, [1, 0.03, 0.015], 2.2],
    [3.5, [0.3, 0.17, 0.02], 0],
    [3.25, [0.02, 0.2, 0.1], 0],
  ];
  for (const [y, tint, glow] of lamps) {
    addMesh(
      light,
      sphere(0.082, 18, 12).scale(1, 1, 0.35),
      surface('lens', tint, { extra: glow }),
      [0, y, 0.105],
    );
    addMesh(light, cylinder(0.095, 0.095, 0.13, 22, true).rotateX(PI / 2), hood, [0, y, 0.15]);
  }
}

function addSalesSign(root: THREE.Object3D) {
  const sign = addGroup(root, [-2.95, 0, 1.45], [0, 0.42, 0.02]);
  for (const x of [-0.52, 0.52]) {
    const post: Vec3[] = [
      [x, -0.1, -0.04],
      [x * 1.02, 0.8, -0.05],
      [x, 1.55, -0.04],
    ];
    addMesh(sign, tube(post, [0.03, 0.028, 0.026], { sides: 8 }), palette.woodUpright);
  }
  addSign(
    sign,
    {
      text: 'ULTIMO\nPROPRIETARIO:\nA BORDO',
      width: 1.3,
      height: 0.88,
      background: '#c99b2a',
      ink: '#1c1512',
      handwritten: true,
      line: 8,
      wear: 0.5,
    },
    [0, 1.17, 0.02],
    [0, 0, 0.02],
  );
}

function addDealerSign(root: THREE.Object3D) {
  const sign = addGroup(root, [-0.55, 0, 1.25], [0, 0.12, 0]);
  for (const x of [-0.6, 0.6])
    addMesh(sign, cylinder(0.026, 0.032, 2.1, 8), palette.woodUpright, [x, 1, -0.04]);
  addSign(
    sign,
    {
      text: 'ROTTAMI\nCOMPRO, VENDO, COMPIANGO',
      width: 1.7,
      height: 0.7,
      background: '#5a1f14',
      ink: '#f3e2b0',
      handwritten: true,
      line: 8,
      wear: 0.2,
      dust: 0.1,
    },
    [0, 1.72, 0],
    [-0.04, 0, -0.02],
  );
}

/** Sportello automatico dell'Ufficio Recupero Crediti: l'unica istituzione rimasta aperta. */
function addOffice(root: THREE.Object3D) {
  const { chrome, dark, iron, seal, steel, wood } = palette;
  const booth = addGroup(root, [OFFICE.x, 0, OFFICE.z], [0, OFFICE.yaw, 0]);
  const enamel = surface('paint', [0.36, 0.42, 0.36], { wear: 0.5 });
  addMesh(booth, roundedBox(0.72, 0.14, 0.95, 0.02), iron, [0, 0.07, 0]);
  addMesh(booth, roundedBox(0.52, 1.02, 0.8, 0.04), enamel, [0, 0.62, 0]);
  addMesh(booth, roundedBox(0.36, 0.78, 0.8, 0.04), enamel, [-0.08, 1.48, 0]);
  addMesh(booth, roundedBox(0.2, 0.05, 0.76, 0.015), steel, [0.2, 1.13, 0], [0, 0, -0.3]);
  addMesh(booth, roundedBox(0.03, 0.4, 0.52, 0.03), dark, [0.1, 1.53, -0.06]);
  addMesh(
    booth,
    roundedBox(0.02, 0.32, 0.44, 0.03),
    surface('lens', [0.35, 1, 0.45], { extra: 1.1 }),
    [0.115, 1.53, -0.06],
  );
  // Tasti: c'è scritto "premere uno" e l'uno manca.
  for (let i = 0; i < 9; i++) {
    if (i === 0) continue;
    addMesh(booth, roundedBox(0.035, 0.03, 0.05, 0.006), chrome, [
      0.23 - 0.05 * Math.floor(i / 3),
      1.145 + 0.016 * Math.floor(i / 3),
      0.1 + 0.07 * (i % 3),
    ]);
  }
  addMesh(booth, roundedBox(0.02, 0.035, 0.24, 0.006), dark, [0.265, 0.9, -0.1]);
  // Cornetta fuori posto.
  const cord: Vec3[] = [
    [0.1, 1.25, 0.41],
    [0.16, 0.8, 0.47],
    [0.12, 0.62, 0.46],
  ];
  addMesh(booth, tube(cord, [0.01, 0.01], { segments: 40, sides: 6, wrinkles: 0.6 }), seal);
  addMesh(booth, roundedBox(0.05, 0.24, 0.055, 0.02), dark, [0.12, 0.5, 0.46], [0, 0, 0.15]);
  addSign(
    booth,
    {
      text: 'UFFICIO RECUPERO CREDITI\nSEMPRE APERTO. PURTROPPO',
      width: 1.5,
      height: 0.42,
      background: '#1d4a63',
      ink: '#e4e0cf',
      line: 9,
      wear: 0.45,
      backing: 'metal',
      backingTint: [0.3, 0.3, 0.3],
    },
    [0.06, 2.12, 0],
    [0, PI / 2, 0.02],
  );
  // Chi era in coda prima.
  const waiting = addGroup(root, [OFFICE.x + 0.1, 0, OFFICE.z + 1.75], [0, OFFICE.yaw, 0]);
  addMesh(waiting, roundedBox(0.46, 0.44, 0.46, 0.02), wood, [0, 0.22, 0]);
  addSeatedSkeleton(waiting, [0.02, 0.52, 0], [0, 0, 0.08]);
  addSkull(waiting, [NECK[0] + 0.05, 0.52 + NECK[1] + 0.12, NECK[2]], [0, 0, -0.15], 1.1);
  addSign(
    waiting,
    {
      text: 'N. 0',
      width: 0.24,
      height: 0.16,
      background: '#d8cfb4',
      ink: '#1d1b19',
      line: 6,
    },
    [0.42, 0.62, 0],
    [-0.3, PI / 2, 0],
  );
}

function addPeople(root: THREE.Object3D) {
  // Il rigattiere. I clienti cambiano a ogni bazar: sono in `market.ts`.
  addPerson(root, [DEALER.x, 0, DEALER.z], -0.55, {
    coat: [0.115, 0.07, 0.125],
    belly: true,
    belt: true,
    tie: [0.72, 0.42, 0.05],
    moustache: true,
    hat: 'brim',
    hatTint: [0.15, 0.085, 0.06],
    headYaw: -0.5,
    bareHands: true,
    skin: [0.5, 0.3, 0.2],
    left: { elbow: [0.24, 1.22, -0.3], hand: [0.47, 1.33, -0.34], curl: 0.18, twist: 0.5 },
    right: { elbow: [0.02, 1.16, 0.33], hand: [0.2, 1.02, 0.2], curl: 0.7 },
  });
  // Le comparse alle bancarelle.
  addPerson(root, [-3.5, 0, -1.5], 2.2, {
    coat: [0.34, 0.29, 0.2],
    poncho: true,
    hat: 'brim',
    left: { elbow: [0.05, 1.1, -0.28], hand: [0.2, 0.95, -0.2] },
  });
  addPerson(root, [1.45, 0, -4.5], 1.9, {
    coat: [0.36, 0.24, 0.12],
    hat: 'wrap',
    right: { elbow: [0.05, 1.12, 0.3], hand: [0.3, 1, 0.2] },
    left: { elbow: [0.05, 1.12, -0.3], hand: [0.3, 1, -0.2] },
  });
  addPerson(root, [4.45, 0, -2], 1.2, {
    coat: [0.52, 0.46, 0.34],
    poncho: true,
    hat: 'colander',
    left: { elbow: [0.1, 1.1, -0.28], hand: [0.3, 1, -0.2] },
  });
}

function addRoadsideRepair(root: THREE.Object3D) {
  const { chrome, steel, woodDark } = palette;
  const box = addGroup(root, [-0.55, 0, 3.3], [0, 0.5, 0]);
  const red = surface('paint', [0.5, 0.05, 0.03], { wear: 0.3, dust: 0.3 });
  addMesh(box, roundedBox(0.46, 0.17, 0.21, 0.012), red, [0, 0.09, 0]);
  addMesh(box, roundedBox(0.46, 0.02, 0.21, 0.008), red, [0, 0.25, -0.135], [1.25, 0, 0]);
  const spanner: Vec3[] = [
    [-0.17, 0.21, 0],
    [0.24, 0.23, 0.03],
  ];
  const driver: Vec3[] = [
    [-0.1, 0.2, 0.05],
    [0.12, 0.27, -0.02],
  ];
  addMesh(box, tube(spanner, [0.012, 0.01], { segments: 6, sides: 8 }), chrome);
  addMesh(box, tube(driver, [0.016, 0.007], { segments: 6, sides: 8 }), woodDark);

  const bolt = { ...steel, outline: GROUND_OUTLINE };
  for (let i = 0; i < 9; i++) {
    const x = 0.1 + random(0, 1.2);
    const z = 2.9 + random();
    addMesh(
      root,
      cylinder(0.017, 0.017, 0.016, 6),
      bolt,
      [x, 0.012, z],
      [random(-0.3, 0.3), 0, random(-0.3, 0.3)],
    );
  }
  const tyre = tyreSurface(0.33);
  addMesh(root, tyreGeometry(0.33, 0.18), tyre, [1.85, 0.1, 3.25], [PI / 2 - 0.03, 0, 0.4]);
  for (let i = 0; i < 4; i++)
    addMesh(
      root,
      tyreGeometry(0.33, 0.19),
      tyreSurface(0.33),
      [TYRE_STACK.x + random(-0.03, 0.03), 0.1 + i * 0.185, TYRE_STACK.z + random(-0.03, 0.03)],
      [PI / 2, 0, random(0, 3)],
    );
}

function addStringLights(root: THREE.Object3D): Vec3[] {
  const { iron, seal, woodUpright } = palette;
  const hooks: Vec3[] = [
    [-6.2, 3.3, -1.4],
    [-2, 3.5, -3.4],
    [3.2, 3.75, -1.95],
    [6.8, 3.3, -2.4],
  ];
  // Il terzo gancio è il semaforo.
  for (const [x, y, z] of [hooks[0], hooks[1], hooks[3]]) {
    const pole: Vec3[] = [
      [x, -0.1, z],
      [x + 0.05, 1.7, z],
      [x, y, z],
    ];
    addMesh(root, tube(pole, [0.045, 0.04, 0.034], { sides: 8, wrinkles: 0.06 }), woodUpright);
  }
  const glass = surface('lens', [1, 0.72, 0.38], { extra: -3 });
  const bulbs: Vec3[] = [];
  for (let i = 0; i < 3; i++) {
    const [a, b] = [hooks[i], hooks[i + 1]];
    const cable = Array.from({ length: 11 }, (_, j): Vec3 => {
      const t = j / 10;
      const at = (k: 0 | 1 | 2) => a[k] + (b[k] - a[k]) * t;
      return [at(0), at(1) - 2.2 * t * (1 - t), at(2)];
    });
    addMesh(root, tube(cable, [0.007, 0.007], { segments: 40, sides: 5, capped: false }), seal);
    for (let j = 1; j < 10; j += 2) {
      const [x, y, z] = cable[j];
      addMesh(root, cylinder(0.016, 0.02, 0.05, 10), iron, [x, y - 0.035, z]);
      addMesh(root, sphere(0.036, 14, 10).scale(1, 1.2, 1), glass, [x, y - 0.09, z]);
      bulbs.push([x, y - 0.09, z]);
    }
  }
  return bulbs;
}
