import * as THREE from 'three';
import type { LootKind } from '../../../sim/raid.ts';
import { MODELS, type ModelId } from '../../../sim/models.ts';
import { PI, addGroup, addMesh, cylinder, roundedBox, torus, tube } from '../geometry.ts';
import { surface } from '../render/surfaces.ts';
import { palette } from './palette.ts';
import { addHand, addPerson, type ArmPose, type PersonOptions } from './person.ts';
import { addSign } from './signs.ts';

const orange = surface('paint', [0.78, 0.2, 0.03], { wear: 0.35 });
const white = surface('paint', [0.8, 0.77, 0.68], { wear: 0.45 });
const beacon = surface('lens', [0.9, 0.42, 0.05]);

const left = ({ elbow, hand, ...rest }: ArmPose): ArmPose => ({
  ...rest,
  elbow: [elbow[0], elbow[1], -elbow[2]],
  hand: [hand[0], hand[1], -hand[2]],
});
const REACH: ArmPose = { elbow: [0.2, 1.2, 0.26], hand: [0.46, 1.32, 0.12], curl: 0.6 };
const FLAIL: ArmPose = { elbow: [0.05, 1.55, 0.34], hand: [0.12, 1.86, 0.3], curl: 0.1 };

/** L'uniforme: gilet arancione, sciarpa e un berretto che non è mai stato lavato. */
const UNIFORM: PersonOptions = {
  coat: [0.82, 0.24, 0.03],
  scarf: [0.76, 0.72, 0.6],
  goggles: true,
  belt: true,
};
const COLLECTOR: PersonOptions = {
  ...UNIFORM,
  hat: 'brim',
  hatTint: [0.07, 0.09, 0.16],
  moustache: true,
  tie: [0.06, 0.08, 0.14],
  skin: [0.5, 0.33, 0.24],
};
const DRIVER: PersonOptions = {
  ...UNIFORM,
  hat: 'wrap',
  hatTint: [0.12, 0.13, 0.2],
  skin: [0.3, 0.17, 0.11],
};

/** L'esattore: in auto con la rivettatrice, in fuga con dignità. */
export function buildCollector(pose: 'gun' | 'run'): THREE.Group {
  const root = new THREE.Group();
  const arms = {
    gun: { right: REACH, left: left(REACH) },
    run: { right: FLAIL, left: left(FLAIL) },
  }[pose];
  // Chi si arrende perde il cappello per primo.
  const hat = pose === 'run' ? { hat: undefined } : {};
  addPerson(root, [0, 0, 0], 0, {
    ...COLLECTOR,
    ...hat,
    legless: pose === 'gun',
    ...arms,
  });
  if (pose === 'gun') addRiveter(addGroup(root, [0.58, 1.36, 0]));
  return root;
}

export function buildDriver(pose: 'drive' | 'run'): THREE.Group {
  const root = new THREE.Group();
  const arm = pose === 'run' ? FLAIL : REACH;
  addPerson(root, [0, 0, 0], 0, {
    ...DRIVER,
    legless: pose === 'drive',
    right: arm,
    left: left(arm),
  });
  return root;
}

/** Rivettatrice: +X è la parte sbagliata da cui guardare. */
export function addRiveter(root: THREE.Object3D): void {
  const { steel, iron, yellow, woodDark } = palette;
  addMesh(root, cylinder(0.045, 0.05, 0.3, 14), yellow, [0.06, 0, 0], [0, 0, -PI / 2]);
  addMesh(root, cylinder(0.018, 0.026, 0.2, 12), steel, [0.3, 0, 0], [0, 0, -PI / 2]);
  addMesh(root, roundedBox(0.06, 0.16, 0.05, 0.015), woodDark, [-0.02, -0.11, 0], [0, 0, -0.25]);
  addMesh(root, cylinder(0.06, 0.06, 0.08, 16), iron, [0.02, 0.08, 0]);
}

/** La rivettatrice vista da chi spara: −Z è avanti. */
export function buildSidearm(): THREE.Group {
  const root = new THREE.Group();
  const gun = addGroup(root, [0, 0, 0], [0, PI / 2, 0]);
  addRiveter(gun);
  const glove = surface('leather', [0.24, 0.135, 0.07]);
  const sleeve = surface('cloth', [0.2, 0.17, 0.09], { wear: 0.5 });
  const hand = addHand(root, glove, 1.15, 1);
  // Dita in avanti attorno all'impugnatura, palmo verso sinistra, pollice in alto.
  const [forward, right, down] = [
    [0, 0, -1],
    [1, 0, 0],
    [0, -1, 0],
  ].map((axis) => new THREE.Vector3(...axis));
  hand.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(forward!, right!, down!));
  hand.position.set(0.035, -0.12, 0.1);
  addMesh(
    root,
    tube(
      [
        [0.03, -0.13, 0.12],
        [0.07, -0.18, 0.3],
        [0.14, -0.3, 0.55],
      ],
      [0.036, 0.043, 0.05],
      { segments: 18, sides: 16, wrinkles: 0.13, wrinkleFrequency: 22 },
    ),
    sleeve,
  );
  return root;
}

/** Ciò che trasforma un catorcio in un mezzo di servizio: cartelli, coni e un lampeggiante. */
export function buildLivery(id: ModelId): THREE.Group {
  const root = new THREE.Group();
  const { front, rear } = MODELS[id].hull;
  // Davanti una trave a strisce, per discutere con chi non vuole pagare.
  // I fianchi e il muso restano liberi: lì ci stanno gli accessori, i loro e quelli di prima.
  addSign(
    root,
    {
      text: 'RECUPERO\nACCESSORI',
      width: 1.1,
      height: 0.36,
      background: '#d8a21e',
      ink: '#1c1512',
      line: 8,
      wear: 0.4,
      backing: 'metal',
      backingTint: [0.3, 0.3, 0.3],
    },
    [rear - 0.02, 0.78, 0],
    [0, -PI / 2, 0],
  );
  addCone(addGroup(root, [front - 0.35, 0.93, -0.42], [0.04, 0, -0.06], 0.7));
  addCone(addGroup(root, [rear + 0.25, id === 'mulo' ? 0.72 : 0.86, 0.5], [0, 0, 0.1], 0.6));
  const lamp = addGroup(root, [0.5, 1.02, 0.55]);
  addMesh(lamp, cylinder(0.09, 0.1, 0.05, 16), palette.iron);
  addMesh(lamp, cylinder(0.065, 0.08, 0.13, 16), beacon, [0, 0.08, 0]);
  return root;
}

function addCone(root: THREE.Object3D): void {
  addMesh(root, roundedBox(0.36, 0.03, 0.36, 0.01), orange, [0, 0.015, 0]);
  addMesh(root, cylinder(0.02, 0.14, 0.46, 20), orange, [0, 0.25, 0]);
  addMesh(root, cylinder(0.065, 0.092, 0.1, 20), white, [0, 0.27, 0]);
}

/** L'autostoppista: pollice in fuori, cartello, valigia. Nessuno dei tre è vero. */
export function buildHiker(): THREE.Group {
  const root = new THREE.Group();
  addPerson(root, [0, 0, 0], 0, {
    coat: [0.16, 0.24, 0.4],
    scarf: [0.7, 0.2, 0.1],
    hat: 'brim',
    hatTint: [0.42, 0.3, 0.16],
    moustache: true,
    skin: [0.5, 0.33, 0.24],
    right: { elbow: [0.12, 1.3, 0.34], hand: [0.36, 1.5, 0.5], curl: 0.95 },
    left: left({ elbow: [0.16, 1.14, 0.26], hand: [0.4, 1.2, 0.17], curl: 0.8 }),
  });
  addSign(
    root,
    {
      text: 'BAZAR\n(NON SONO\nUN\u2019ESCA)',
      width: 0.52,
      height: 0.42,
      background: '#cdb78a',
      ink: '#2a1c14',
      handwritten: true,
      wear: 0.3,
    },
    [0.4, 0.97, -0.1],
    [0, PI / 2, 0.05],
  );
  const hide = surface('leather', [0.32, 0.16, 0.08]);
  addMesh(root, roundedBox(0.18, 0.38, 0.54, 0.04), hide, [0.05, 0.19, 0.62], [0, 0.2, 0]);
  addMesh(root, torus(0.06, 0.012, 18, 6), palette.chrome, [0.05, 0.4, 0.62], [0, PI / 2, 0]);
  return root;
}

/** L'insegna del concorrente, in coda: è la parte che si vede di solito. */
export function buildRivalSign(id: ModelId): THREE.Group {
  const root = new THREE.Group();
  const { rear } = MODELS[id].hull;
  for (const z of [-0.5, 0.5])
    addMesh(root, cylinder(0.02, 0.02, 0.8, 8), palette.steel, [rear + 0.22, 1.1, z]);
  addSign(
    root,
    {
      text: 'OCCASIONI\nQUASI NUOVE',
      width: 1.3,
      height: 0.46,
      background: '#e4dcc2',
      ink: '#7a1f16',
      line: 8,
      wear: 0.25,
    },
    [rear + 0.18, 1.5, 0],
    [0, -PI / 2, 0],
  );
  return root;
}

export const LOOT_MODELS: Record<LootKind, () => THREE.Group> = {
  rivetti() {
    const root = new THREE.Group();
    const { steel, iron, chrome } = palette;
    addMesh(root, cylinder(0.17, 0.13, 0.28, 24, true), steel, [0, 0.14, 0]);
    addMesh(root, cylinder(0.16, 0.13, 0.2, 24), iron, [0, 0.12, 0]);
    addMesh(root, torus(0.17, 0.012, 30, 8), chrome, [0, 0.28, 0], [PI / 2, 0, 0]);
    for (let i = 0; i < 16; i++) {
      const [a, r] = [i * 2.4, 0.035 * Math.sqrt(i)];
      addMesh(
        root,
        cylinder(0.022, 0.016, 0.035, 8),
        chrome,
        [r * Math.cos(a), 0.235 + 0.012 * (i % 3), r * Math.sin(a)],
        [i, 0, i * 1.7],
      );
    }
    const handle: [number, number, number][] = [
      [-0.17, 0.27, 0],
      [-0.1, 0.4, 0.05],
      [0.1, 0.4, 0.05],
      [0.17, 0.27, 0],
    ];
    addMesh(root, tube(handle, [0.009, 0.009], { segments: 16, sides: 6 }), iron);
    return root;
  },
  benzina() {
    const root = new THREE.Group();
    const { red, iron } = palette;
    addMesh(root, roundedBox(0.34, 0.42, 0.18, 0.035), red, [0, 0.21, 0]);
    addMesh(root, cylinder(0.035, 0.035, 0.07, 12), iron, [0.11, 0.45, 0], [0, 0, -0.3]);
    for (const z of [-0.05, 0.05])
      addMesh(root, roundedBox(0.16, 0.025, 0.02, 0.006), red, [-0.05, 0.47, z]);
    for (const x of [-0.11, 0.01])
      addMesh(root, roundedBox(0.02, 0.06, 0.12, 0.006), red, [x, 0.44, 0]);
    return root;
  },
  cassa() {
    const root = new THREE.Group();
    const { iron, cream, chrome } = palette;
    const box = surface('paint', [0.05, 0.16, 0.12], { wear: 0.55 });
    addMesh(root, roundedBox(0.42, 0.17, 0.3, 0.02), box, [0, 0.085, 0]);
    addMesh(root, roundedBox(0.42, 0.03, 0.3, 0.012), box, [0, 0.29, -0.13], [-1.15, 0, 0]);
    addMesh(root, roundedBox(0.36, 0.02, 0.24, 0.006), iron, [0, 0.165, 0]);
    // Ricevute di cose che non hanno mai comprato.
    for (let i = 0; i < 7; i++)
      addMesh(
        root,
        roundedBox(0.07, 0.004, 0.13, 0.001),
        cream,
        [-0.13 + 0.045 * i, 0.185 + 0.006 * (i % 3), 0.02 * ((i % 3) - 1)],
        [0.1 * (i % 2), i * 0.7, 0.15],
      );
    for (let i = 0; i < 5; i++)
      addMesh(root, cylinder(0.018, 0.018, 0.006, 12), chrome, [0.1, 0.182 + i * 0.007, 0.08]);
    return root;
  },
};
