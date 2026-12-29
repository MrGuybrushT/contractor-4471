import * as THREE from 'three';
import { WHEEL_RADIUS } from '../../../sim/car.ts';
import type { PartName } from '../../../sim/parts.ts';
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
import { surface } from '../render/surfaces.ts';
import { addCabin, addRoofGear } from './cabin.ts';
import { RIM_RADIUS } from './cockpit.ts';
import { palette } from './palette.ts';
import { addSign } from './signs.ts';
import { addWheel } from './wheel.ts';

type Build = (root: THREE.Group) => void;

/**
 * I pezzi montabili: originale, adattato, improvvisato. Si disegnano nelle coordinate dell'auto, già
 * al loro posto. Fanno eccezione ruote e sospensioni, una sola e nell'origine, e il volante, con
 * l'asse lungo Z.
 */
export const PART_MODELS: Record<PartName, readonly [Build, Build, Build]> = {
  motore: [addEngine, addMowerEngine, addWashingMachine],
  radiatore: [addRadiator, addFridgeCoil, addCastIronRadiator],
  serbatoio: [addTank, addCamperTank, addJerrycans],
  batteria: [addBattery, addLiftBattery, addLemons],
  cambio: [addGearbox, addTractorGearbox, addLadleGearbox],
  sterzo: [addSteeringWheel, addHelm, addPotLid],
  freni: [addBrakes, addBicycleBrakes, addAnchor],
  sospensioni: [addSprings, addLeafSprings, addMattressSprings],
  ruote: [
    (root) => addWheel(root, [0, 0, 0], WHEEL_RADIUS, 0.19, palette.iron),
    addCartWheel,
    addCafeTable,
  ],
  carrozzeria: [addRoof, addKiosk, addUmbrella],
};

const helix = (radius: number, height: number, turns: number): Vec3[] =>
  Array.from({ length: turns * 10 + 1 }, (_, i) => {
    const t = i / (turns * 10);
    const a = t * turns * 2 * PI;
    return [Math.cos(a) * radius, t * height, Math.sin(a) * radius];
  });

/** Molla con l'asse verticale e la base nell'origine. */
const spring = (radius: number, height: number, turns: number, wire: number) =>
  tube(helix(radius, height, turns), [wire, wire], { segments: turns * 14, sides: 7 });

function addEngine(car: THREE.Group) {
  const { red, rust, seal, steel, yellow } = palette;
  addMesh(car, roundedBox(0.62, 0.34, 0.34, 0.04), steel, [1.27, 0.75, -0.02]);
  addMesh(car, roundedBox(0.58, 0.1, 0.26, 0.03), red, [1.27, 0.955, -0.02]);
  const airFilter: [number, number][] = [
    [0.001, 0],
    [0.145, 0],
    [0.155, 0.02],
    [0.155, 0.085],
    [0.14, 0.1],
    [0.03, 0.105],
    [0.02, 0.13],
    [0.001, 0.13],
  ];
  addMesh(car, lathe(airFilter), yellow, [1.3, 1.02, 0.02]);
  for (let i = 0; i < 4; i++) {
    const exhaust: Vec3[] = [
      [1.05 + i * 0.14, 0.86, 0.16],
      [1.05 + i * 0.14, 0.86, 0.3],
      [1.08 + i * 0.12, 0.7, 0.36],
      [1.15, 0.56, 0.38],
    ];
    addMesh(car, tube(exhaust, [0.026, 0.026, 0.026, 0.028], { segments: 16, sides: 10 }), rust);
  }
  const hose: Vec3[] = [
    [1.5, 0.97, -0.1],
    [1.66, 1.03, -0.16],
    [1.86, 0.93, -0.12],
    [1.95, 0.8, -0.1],
  ];
  addMesh(
    car,
    tube(hose, [0.03, 0.03], { segments: 60, wrinkles: 0.1, wrinkleFrequency: 90 }),
    seal,
  );
  const wire: Vec3[] = [
    [1, 0.92, -0.3],
    [1.2, 1, -0.36],
    [1.45, 0.93, -0.33],
    [1.6, 0.75, -0.4],
  ];
  addMesh(car, tube(wire, [0.008, 0.008], { sides: 6 }), red);
}

/** Con la cordicella d'avviamento, da tirare con fiducia. */
function addMowerEngine(car: THREE.Group) {
  const { dark, iron, red, rope, steel, yellow } = palette;
  addMesh(car, roundedBox(0.5, 0.07, 0.5, 0.02), iron, [1.27, 0.6, 0]);
  for (let i = 0; i < 6; i++)
    addMesh(car, cylinder(0.15, 0.15, 0.018, 24), steel, [1.27, 0.66 + i * 0.038, 0]);
  addMesh(car, cylinder(0.1, 0.1, 0.24, 20), iron, [1.27, 0.76, 0]);
  const shroud: [number, number][] = [
    [0.21, 0],
    [0.215, 0.07],
    [0.17, 0.12],
    [0.06, 0.135],
    [0.001, 0.135],
  ];
  addMesh(car, lathe(shroud), red, [1.27, 0.88, 0]);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * 2 * PI;
    addMesh(
      car,
      roundedBox(0.07, 0.012, 0.02, 0.004),
      dark,
      [1.27 + Math.cos(a) * 0.12, 1.008, Math.sin(a) * 0.12],
      [0, -a, 0],
    );
  }
  const cord: Vec3[] = [
    [1.35, 0.95, -0.17],
    [1.36, 0.96, -0.27],
    [1.34, 0.86, -0.32],
  ];
  addMesh(car, tube(cord, [0.007, 0.007], { sides: 6 }), rope);
  addMesh(car, cylinder(0.018, 0.018, 0.12, 10).rotateX(PI / 2), yellow, [1.34, 0.85, -0.32]);
  addMesh(car, roundedBox(0.2, 0.13, 0.16, 0.04), yellow, [1.02, 0.86, 0.08]);
  addMesh(car, cylinder(0.03, 0.03, 0.04, 14), dark, [1.02, 0.94, 0.08]);
  addMesh(car, cylinder(0.05, 0.05, 0.12, 14).rotateZ(PI / 2), palette.rust, [1.5, 0.74, 0.12]);
}

/** Carica dall'alto, scarica quando le pare. */
function addWashingMachine(car: THREE.Group) {
  const { chrome, dark, iron } = palette;
  const enamel = surface('paint', [0.86, 0.85, 0.8], { wear: 0.4 });
  const drum = addGroup(car, [1.27, 0.76, 0], [0.04, 0.06, -0.03]);
  addMesh(drum, roundedBox(0.58, 0.58, 0.54, 0.03), enamel);
  // L'oblò guarda chi si avvicina dal lato di guida.
  addMesh(drum, torus(0.165, 0.028, 36, 10), chrome, [0, -0.03, -0.275]);
  addMesh(
    drum,
    sphere(0.155).scale(1, 1, 0.35),
    surface('lens', [0.16, 0.3, 0.36]),
    [0, -0.03, -0.27],
  );
  addMesh(drum, roundedBox(0.54, 0.09, 0.02, 0.006), iron, [0, 0.225, -0.272]);
  for (const [x, tint] of [
    [-0.2, chrome],
    [-0.1, chrome],
    [0.18, palette.red],
  ] as const)
    addMesh(drum, cylinder(0.028, 0.032, 0.03, 16).rotateX(PI / 2), tint, [x, 0.225, -0.29]);
  addSign(
    drum,
    {
      text: 'CENTRIFUGA',
      width: 0.42,
      height: 0.1,
      background: '#d8cfb4',
      ink: '#8c2f16',
      line: 5,
      backing: 'flat',
    },
    [0, 0.3, 0],
    [-PI / 2, 0, -PI / 2],
  );
  const sock: Vec3[] = [
    [-0.12, -0.14, -0.28],
    [-0.13, -0.2, -0.33],
    [-0.12, -0.3, -0.32],
    [-0.05, -0.33, -0.33],
  ];
  addMesh(
    drum,
    tube(sock, [0.035, 0.032, 0.034, 0.03], { wrinkles: 0.1 }),
    surface('awning', [0.5, 0.08, 0.05], { wear: 0.3 }),
  );
  const hose: Vec3[] = [
    [0.2, 0.2, 0.27],
    [0.24, 0.3, 0.33],
    [0.3, 0.1, 0.36],
    [0.32, -0.2, 0.3],
  ];
  addMesh(drum, tube(hose, [0.028, 0.028], { segments: 50, wrinkles: 0.1 }), dark);
}

function addRadiator(car: THREE.Group) {
  const { chrome, dark, iron, steel } = palette;
  const root = addGroup(car, [2.02, 0.7, -0.02], [0, 0, -0.05]);
  for (const y of [-0.17, 0.17])
    addMesh(root, roundedBox(0.11, 0.06, 0.72, 0.02), steel, [0, y, 0]);
  for (const z of [-0.345, 0.345])
    addMesh(root, roundedBox(0.09, 0.32, 0.03, 0.008), iron, [0, 0, z]);
  addMesh(root, roundedBox(0.03, 0.3, 0.66, 0.004), dark);
  for (let i = 0; i < 17; i++)
    addMesh(root, roundedBox(0.07, 0.29, 0.01, 0.002), iron, [0, 0, -0.32 + i * 0.04]);
  addMesh(root, cylinder(0.035, 0.035, 0.04, 16), chrome, [0, 0.215, 0.2]);
}

/** Era dietro un frigorifero. Raffreddava minestra. */
function addFridgeCoil(car: THREE.Group) {
  const { dark, iron, red } = palette;
  const root = addGroup(car, [2.03, 0.72, -0.02], [0, 0, -0.08]);
  const coil: Vec3[] = [];
  for (let i = 0; i < 6; i++) {
    const y = -0.19 + i * 0.078;
    const s = i % 2 ? -1 : 1;
    coil.push([0, y, -0.33 * s], [0, y, 0], [0, y, 0.33 * s]);
  }
  addMesh(root, tube(coil, [0.014, 0.014], { segments: 150, sides: 8 }), iron);
  for (let i = 0; i < 13; i++)
    addMesh(root, cylinder(0.006, 0.006, 0.46, 6), dark, [0.018, 0.005, -0.33 + i * 0.055]);
  addMesh(root, roundedBox(0.012, 0.09, 0.09, 0.004), red, [0.03, 0.08, 0.17], [0.2, 0, 0]);
  addMesh(root, cylinder(0.05, 0.06, 0.13, 18), dark, [-0.05, -0.2, -0.24]);
}

/** Un termosifone di ghisa: non scalda più nessuno, quindi raffredda. */
function addCastIronRadiator(car: THREE.Group) {
  const { chrome, cream, woodDark } = palette;
  const radiator = addGroup(car, [2.02, 0.545, -0.02], [0, 0, -0.05]);
  for (let i = 0; i < 8; i++) {
    const z = -0.315 + i * 0.09;
    for (const dx of [-0.032, 0.032])
      addMesh(
        radiator,
        tube(
          [
            [dx, 0, z],
            [dx, 0.12, z],
            [dx, 0.3, z],
          ],
          [0.03, 0.022, 0.022, 0.022, 0.03],
          { segments: 18, sides: 10 },
        ),
        cream,
      );
    for (const y of [0.285, 0.02])
      addMesh(radiator, roundedBox(0.13, 0.055, 0.075, 0.025), cream, [0, y, z]);
  }
  addMesh(radiator, cylinder(0.016, 0.016, 0.1), chrome, [0, 0.285, 0.4], [PI / 2, 0, 0]);
  addMesh(radiator, cylinder(0.03, 0.034, 0.05, 8), woodDark, [0, 0.285, 0.46], [PI / 2, 0, 0]);
}

function addTank(car: THREE.Group) {
  const { chrome, iron, steel } = palette;
  addMesh(car, roundedBox(0.5, 0.24, 0.42, 0.06), steel, [-1.62, 1.14, -0.2]);
  for (const x of [-0.14, 0.14])
    addMesh(car, roundedBox(0.035, 0.255, 0.435, 0.008), iron, [-1.62 + x, 1.14, -0.2]);
  addMesh(car, cylinder(0.04, 0.045, 0.05, 18), chrome, [-1.76, 1.28, -0.28]);
}

/** Acqua potabile, c'era scritto. */
function addCamperTank(car: THREE.Group) {
  const plastic = surface('paint', [0.72, 0.76, 0.74], { wear: 0.15, dust: 0.5 });
  const blue = surface('paint', [0.05, 0.2, 0.42], { wear: 0.3 });
  addMesh(car, cylinder(0.19, 0.19, 0.52, 28).rotateX(PI / 2), plastic, [-1.62, 1.18, -0.2]);
  for (const z of [-0.36, -0.2, -0.04])
    addMesh(car, torus(0.192, 0.012, 32, 8), plastic, [-1.62, 1.18, z]);
  addMesh(car, cylinder(0.075, 0.075, 0.04, 20), blue, [-1.62, 1.385, -0.12]);
  addMesh(car, cylinder(0.02, 0.02, 0.08, 10).rotateX(PI / 2), blue, [-1.62, 1.08, -0.5]);
  for (const x of [-0.15, 0.15])
    addMesh(car, roundedBox(0.05, 0.07, 0.4, 0.01), palette.wood, [-1.62 + x, 1.02, -0.2]);
  addSign(
    car,
    {
      text: 'ACQUA\nPOTABILE',
      width: 0.24,
      height: 0.15,
      background: '#24466e',
      ink: '#e4e0cf',
      line: 8,
      backing: 'flat',
    },
    [-1.83, 1.2, -0.2],
    [0, -PI / 2, 0],
  );
}

function addJerrycans(car: THREE.Group) {
  const { chrome, iron, red, rope } = palette;
  const green = surface('paint', [0.13, 0.19, 0.09], { wear: 0.55 });
  [green, red, green].forEach((paint, i) => {
    const can = addGroup(
      car,
      [-1.6 + 0.02 * i, 1.0, -0.4 + i * 0.17],
      [0.03 * (i - 1), 0.05 * i, 0],
    );
    addMesh(can, roundedBox(0.34, 0.38, 0.145, 0.035), paint, [0, 0.2, 0]);
    const handle: Vec3[] = [
      [-0.08, 0.38, 0],
      [-0.07, 0.43, 0],
      [0.07, 0.43, 0],
      [0.08, 0.38, 0],
    ];
    addMesh(can, tube(handle, [0.01, 0.01], { sides: 8 }), iron);
    addMesh(can, cylinder(0.026, 0.026, 0.05), iron, [0.13, 0.4, 0], [0, 0, -0.3]);
  });
  const funnel: [number, number][] = [
    [0.018, 0],
    [0.02, 0.08],
    [0.095, 0.19],
    [0.1, 0.2],
  ];
  addMesh(car, lathe(funnel, 24), chrome, [-1.48, 1.4, -0.24], [0, 0, -0.15]);
  const strap: Vec3[] = [
    [-1.6, 1, -0.5],
    [-1.6, 1.24, -0.5],
    [-1.6, 1.27, -0.23],
    [-1.6, 1.24, 0.05],
    [-1.6, 1, 0.05],
  ];
  addMesh(car, tube(strap, [0.01, 0.01], { segments: 30, sides: 6 }), rope);
}

function addBattery(car: THREE.Group) {
  const { chrome, dark, red } = palette;
  addMesh(
    car,
    roundedBox(0.24, 0.19, 0.17, 0.015),
    surface('paint', [0.05, 0.05, 0.055], { wear: 0.1 }),
    [1.68, 0.76, 0.38],
  );
  for (const x of [-0.07, 0.07])
    addMesh(car, cylinder(0.013, 0.013, 0.03, 8), chrome, [1.68 + x, 0.87, 0.38]);
  addMesh(car, roundedBox(0.245, 0.05, 0.175, 0.01), red, [1.68, 0.74, 0.38]);
  addMesh(car, roundedBox(0.2, 0.012, 0.05, 0.004), dark, [1.68, 0.857, 0.38]);
}

/** L'ascensore è rimasto al terzo piano. Chi c'era dentro anche. */
function addLiftBattery(car: THREE.Group) {
  const { chrome, dark, iron } = palette;
  const grey = surface('paint', [0.36, 0.38, 0.38], { wear: 0.35 });
  addMesh(car, roundedBox(0.34, 0.27, 0.2, 0.012), grey, [1.68, 0.79, 0.38]);
  addMesh(car, roundedBox(0.16, 0.2, 0.012, 0.004), chrome, [1.7, 0.79, 0.486]);
  for (let i = 0; i < 4; i++)
    addMesh(
      car,
      cylinder(0.02, 0.02, 0.016, 14).rotateX(PI / 2),
      i === 1 ? surface('lens', [1, 0.5, 0.1], { extra: 0.8 }) : dark,
      [1.665 + (i % 2) * 0.07, 0.83 - Math.floor(i / 2) * 0.075, 0.495],
    );
  for (const x of [-0.1, 0.1])
    addMesh(car, cylinder(0.018, 0.018, 0.05, 10), iron, [1.68 + x, 0.945, 0.38]);
}

/** Dodici limoni in serie. La spremuta è a parte. */
function addLemons(car: THREE.Group) {
  const { chrome, iron, red, wood } = palette;
  const lemon = surface('skin', [0.86, 0.66, 0.06]);
  addMesh(car, roundedBox(0.34, 0.02, 0.24, 0.005), wood, [1.68, 0.67, 0.38]);
  for (const z of [-0.115, 0.115])
    for (const y of [0.71, 0.775])
      addMesh(car, roundedBox(0.35, 0.05, 0.014, 0.004), wood, [1.68, y, 0.38 + z]);
  for (const x of [-0.168, 0.168])
    addMesh(car, roundedBox(0.014, 0.12, 0.24, 0.004), wood, [1.68 + x, 0.74, 0.38]);
  for (let i = 0; i < 12; i++) {
    const [column, row] = [i % 4, Math.floor(i / 4)];
    const x = 1.57 + column * 0.074;
    const z = 0.31 + row * 0.072;
    const y = 0.8 + 0.018 * ((i * 7) % 3);
    addMesh(car, sphere(0.04, 16, 12).scale(1.25, 0.95, 0.95), lemon, [x, y, z], [0, i * 1.7, 0.3]);
    addMesh(car, cylinder(0.004, 0.004, 0.06, 6), i % 2 ? chrome : iron, [x, y + 0.045, z]);
    if (column < 3) {
      const wire: Vec3[] = [
        [x, y + 0.07, z],
        [x + 0.037, y + 0.1, z],
        [x + 0.074, y + 0.07, z],
      ];
      addMesh(car, tube(wire, [0.004, 0.004], { segments: 8, sides: 5 }), i % 2 ? red : iron);
    }
  }
}

/** Scatola del cambio con la cuffia: la leva è affare di ciascuno. */
function addGearHousing(car: THREE.Group, tint: ReturnType<typeof surface>) {
  addMesh(car, roundedBox(0.34, 0.16, 0.2, 0.04), tint, [0.14, 0.63, 0]);
  addMesh(car, cylinder(0.075, 0.085, 0.09, 18).rotateZ(PI / 2), tint, [0.34, 0.63, 0]);
  const boot: [number, number][] = [
    [0.07, 0],
    [0.055, 0.03],
    [0.05, 0.035],
    [0.035, 0.065],
    [0.03, 0.07],
    [0.018, 0.1],
  ];
  addMesh(car, lathe(boot, 20), palette.seal, [0.14, 0.7, 0]);
}

function addGearbox(car: THREE.Group) {
  addGearHousing(car, palette.steel);
  const lever: Vec3[] = [
    [0.14, 0.76, 0],
    [0.12, 0.88, 0],
    [0.17, 1, 0],
  ];
  addMesh(car, tube(lever, [0.01, 0.009], { sides: 8 }), palette.chrome);
  addMesh(car, sphere(0.03, 18, 12), palette.dark, [0.17, 1.015, 0]);
}

function addTractorGearbox(car: THREE.Group) {
  addGearHousing(car, palette.red);
  for (const [z, x] of [
    [-0.045, 0.06],
    [0.045, 0.2],
  ] as const) {
    const lever: Vec3[] = [
      [0.14, 0.76, z * 0.3],
      [x, 0.92, z],
      [x + 0.03, 1.06, z],
    ];
    addMesh(car, tube(lever, [0.016, 0.013], { sides: 10 }), palette.rust);
    addMesh(car, sphere(0.036, 18, 12), palette.yellow, [x + 0.03, 1.075, z]);
  }
}

/** Il mestolo della nonna. Le marce si servono calde. */
function addLadleGearbox(car: THREE.Group) {
  addGearHousing(car, palette.wood);
  const handle: Vec3[] = [
    [0.14, 0.74, 0],
    [0.13, 0.9, 0],
    [0.15, 1.02, 0],
  ];
  addMesh(car, tube(handle, [0.009, 0.007], { sides: 8 }), palette.chrome);
  const bowl: [number, number][] = [
    [0.001, -0.045],
    [0.03, -0.038],
    [0.052, -0.012],
    [0.056, 0.004],
  ];
  addMesh(car, lathe(bowl, 24), palette.chrome, [0.19, 1.05, 0], [0, 0, -0.35]);
  for (const x of [0.08, 0.2])
    addMesh(
      car,
      torus(0.12, 0.008, 24, 6).scale(1, 0.75, 1),
      palette.rope,
      [x, 0.63, 0],
      [0, PI / 2, 0],
    );
}

/** Volante rattoppato con nastro. */
function addSteeringWheel(root: THREE.Group) {
  const { chrome, iron, seal } = palette;
  addMesh(root, torus(RIM_RADIUS, 0.0125, 56, 12), seal);
  const tape = surface('cloth', [0.33, 0.33, 0.32], { wear: 0.3 });
  for (const [start, length] of [
    [0.9, 0.5],
    [4.1, 0.35],
  ])
    addMesh(
      root,
      new THREE.TorusGeometry(RIM_RADIUS, 0.0145, 10, 14, length),
      tape,
      [0, 0, 0],
      [0, 0, start],
    );
  for (const a of [-0.15, PI + 0.15, -PI / 2]) {
    const spoke = [0.03, 0.1, RIM_RADIUS].map((r, i): Vec3 => [
      Math.cos(a) * r,
      Math.sin(a) * r,
      [-0.03, -0.018, 0][i],
    ]);
    addMesh(root, tube(spoke, [0.013, 0.009, 0.008], { segments: 8, sides: 8 }), chrome);
  }
  const hub: [number, number][] = [
    [0.001, 0.02],
    [0.035, 0.018],
    [0.05, 0],
    [0.052, -0.03],
  ];
  addMesh(root, lathe(hub, 24).rotateX(PI / 2), iron);
}

/** Timone di un pedalò. In questo deserto era tutta discesa. */
function addHelm(root: THREE.Group) {
  const { chrome, wood, woodDark } = palette;
  addMesh(root, torus(RIM_RADIUS, 0.014, 48, 8).scale(1, 1, 0.9), wood);
  addMesh(root, torus(0.05, 0.02, 30, 8), woodDark, [0, 0, -0.01]);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * 2 * PI + PI / 6;
    const at = (r: number, z: number): Vec3 => [Math.cos(a) * r, Math.sin(a) * r, z];
    addMesh(
      root,
      tube([at(0.03, -0.01), at(0.1, -0.005), at(RIM_RADIUS, 0)], [0.009, 0.013, 0.009], {
        segments: 10,
        sides: 8,
      }),
      woodDark,
    );
    addMesh(
      root,
      tube([at(RIM_RADIUS, 0), at(0.2, 0), at(0.235, 0)], [0.008, 0.014, 0.01], {
        segments: 10,
        sides: 8,
      }),
      woodDark,
    );
  }
  addMesh(root, sphere(0.032, 18, 12).scale(1, 1, 0.6), chrome, [0, 0, 0.01]);
}

function addPotLid(root: THREE.Group) {
  const lid: [number, number][] = [
    [0.001, 0.035],
    [0.06, 0.03],
    [0.13, 0.006],
    [RIM_RADIUS - 0.006, -0.008],
    [RIM_RADIUS + 0.008, -0.004],
    [RIM_RADIUS + 0.008, -0.014],
    [RIM_RADIUS - 0.01, -0.018],
  ];
  addMesh(root, lathe(lid, 48).rotateX(PI / 2), palette.chrome);
  addMesh(root, torus(0.118, 0.004, 40, 6), palette.steel, [0, 0, 0.013]);
  addMesh(root, cylinder(0.012, 0.012, 0.03, 10).rotateX(PI / 2), palette.steel, [0, 0, 0.045]);
  addMesh(root, sphere(0.03, 18, 12).scale(1, 1, 0.75), palette.dark, [0, 0, 0.068]);
}

function addBrakes(car: THREE.Group) {
  const { chrome, iron, red, steel } = palette;
  addMesh(car, cylinder(0.035, 0.035, 0.24, 16).rotateZ(PI / 2), steel, [0.84, 0.88, -0.38]);
  addMesh(
    car,
    roundedBox(0.12, 0.07, 0.07, 0.015),
    surface('lens', [0.6, 0.45, 0.2]),
    [0.84, 0.95, -0.38],
  );
  addMesh(car, cylinder(0.022, 0.022, 0.018, 14), iron, [0.84, 0.993, -0.38]);
  addMesh(car, cylinder(0.13, 0.13, 0.016, 32), chrome, [0.88, 0.74, -0.34], [0.5, 0, 0.35]);
  addMesh(car, cylinder(0.055, 0.055, 0.03, 20), iron, [0.88, 0.745, -0.34], [0.5, 0, 0.35]);
  addMesh(car, roundedBox(0.09, 0.06, 0.1, 0.015), red, [0.93, 0.76, -0.43], [0.5, 0, 0.35]);
}

/** Freno e campanello, perché la prudenza non è mai troppa. */
function addBicycleBrakes(car: THREE.Group) {
  const { chrome, dark, iron, yellow } = palette;
  const bar: Vec3[] = [
    [0.8, 0.98, -0.5],
    [0.8, 0.98, -0.36],
    [0.86, 0.94, -0.22],
  ];
  addMesh(car, tube(bar, [0.014, 0.014], { sides: 10 }), chrome);
  addMesh(car, cylinder(0.02, 0.02, 0.1, 12).rotateX(PI / 2), dark, [0.8, 0.98, -0.49]);
  const lever: Vec3[] = [
    [0.83, 0.97, -0.38],
    [0.88, 0.95, -0.42],
    [0.88, 0.94, -0.54],
  ];
  addMesh(car, tube(lever, [0.009, 0.007], { sides: 8 }), iron);
  addMesh(car, sphere(0.036, 18, 12).scale(1, 0.7, 1), yellow, [0.82, 1.015, -0.29]);
  for (const s of [-1, 1]) {
    const arm: Vec3[] = [
      [0.88, 0.86, -0.36],
      [0.88, 0.8, -0.36 + s * 0.09],
      [0.88, 0.68, -0.36 + s * 0.07],
    ];
    addMesh(car, tube(arm, [0.014, 0.011], { sides: 8 }), chrome);
    addMesh(car, roundedBox(0.09, 0.025, 0.025, 0.006), dark, [0.88, 0.69, -0.36 + s * 0.045]);
  }
  const cable: Vec3[] = [
    [0.82, 0.97, -0.37],
    [0.9, 1.03, -0.3],
    [0.94, 0.95, -0.33],
    [0.88, 0.86, -0.36],
  ];
  addMesh(car, tube(cable, [0.006, 0.006], { sides: 6 }), dark);
}

/** Il mare non c'è più, l'àncora sì. */
function addAnchor(car: THREE.Group) {
  const { iron, rust, steel } = palette;
  const root = addGroup(car, [-2.3, 0.62, -0.05], [0, PI / 2, 0]);
  addMesh(root, cylinder(0.024, 0.028, 0.5, 12), rust, [0, 0, 0]);
  addMesh(root, cylinder(0.018, 0.018, 0.34, 10).rotateZ(PI / 2), rust, [0, 0.16, 0]);
  for (const s of [-1, 1]) addMesh(root, sphere(0.028, 12, 8), rust, [s * 0.17, 0.16, 0]);
  addMesh(root, torus(0.045, 0.011, 24, 8), iron, [0, 0.29, 0]);
  const arms: Vec3[] = [-1, -0.75, -0.4, 0, 0.4, 0.75, 1].map((t): Vec3 => [
    t * 0.24,
    -0.25 + 0.17 * t * t,
    0,
  ]);
  addMesh(root, tube(arms, [0.014, 0.028, 0.014], { sides: 10 }), rust);
  for (const s of [-1, 1])
    addMesh(
      root,
      new THREE.ConeGeometry(0.06, 0.12, 4).scale(1, 1, 0.35),
      rust,
      [s * 0.235, -0.06, 0],
      [0, 0, -s * 0.35],
    );
  for (let i = 0; i < 6; i++)
    addMesh(
      root,
      torus(0.026, 0.008, 14, 6).scale(1, 1.35, 1),
      steel,
      [0.01 * (i % 2), 0.34 + 0.008 * i, 0.04 + i * 0.045],
      [PI / 2 - 0.2, 0, (i % 2) * (PI / 2)],
    );
}

/** I due angoli liberi del vano motore, dove stanno le sospensioni. */
export const TOWERS: readonly Vec3[] = [
  [1.02, 0.62, 0.44],
  [1.62, 0.62, -0.44],
];

function addSprings(tower: THREE.Group) {
  addMesh(tower, spring(0.07, 0.3, 5, 0.013), palette.red);
  addMesh(tower, cylinder(0.026, 0.026, 0.36, 12), palette.dark, [0, 0.16, 0]);
  for (const y of [0, 0.31])
    addMesh(tower, cylinder(0.088, 0.088, 0.018, 24), palette.steel, [0, y, 0]);
}

/** Balestre: il camion a cui servivano era più ottimista. */
function addLeafSprings(tower: THREE.Group) {
  for (let i = 0; i < 5; i++) {
    const half = 0.25 - i * 0.04;
    const bow: Vec3[] = [-1, -0.5, 0, 0.5, 1].map((t): Vec3 => [
      t * half,
      0.16 - i * 0.026 + 0.09 * t * t * (half / 0.25) ** 2,
      0,
    ]);
    const leaf = tube(bow, [0.012, 0.012], { segments: 14, sides: 6 }).scale(1, 1, 3);
    addMesh(tower, leaf, i % 2 ? palette.iron : palette.rust);
  }
  addMesh(tower, roundedBox(0.06, 0.2, 0.09, 0.01), palette.steel, [0, 0.09, 0]);
}

function addMattressSprings(tower: THREE.Group) {
  const ticking = surface('awning', [0.2, 0.28, 0.42], { wear: 0.7 });
  for (const y of [0.02, 0.27])
    addMesh(tower, roundedBox(0.23, 0.05, 0.2, 0.022), ticking, [0, y, 0]);
  for (const x of [-0.06, 0.06])
    for (const z of [-0.05, 0.05])
      addMesh(tower, spring(0.034, 0.22, 4, 0.005), palette.chrome, [x, 0.03, z]);
  addMesh(tower, spring(0.034, 0.12, 3, 0.005), palette.chrome, [0.03, 0.27, 0.02], [0.35, 0, 0.5]);
}

/** Ruota di carretto. Il mulo ha dato le dimissioni. */
function addCartWheel(root: THREE.Group) {
  const { iron, wood, woodDark } = palette;
  const r = WHEEL_RADIUS;
  const rim: [number, number][] = [
    [r - 0.055, -0.045],
    [r - 0.012, -0.045],
    [r - 0.012, 0.045],
    [r - 0.055, 0.045],
    [r - 0.055, -0.045],
  ];
  addMesh(root, lathe(rim, 40).rotateX(PI / 2), wood);
  const band: [number, number][] = [
    [r - 0.012, -0.05],
    [r, -0.05],
    [r, 0.05],
    [r - 0.012, 0.05],
  ];
  addMesh(root, lathe(band, 40).rotateX(PI / 2), iron);
  addMesh(root, cylinder(0.055, 0.065, 0.16, 18).rotateX(PI / 2), woodDark);
  addMesh(root, cylinder(0.03, 0.03, 0.2, 14).rotateX(PI / 2), iron);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * 2 * PI;
    addMesh(
      root,
      cylinder(0.014, 0.02, r - 0.1, 8),
      wood,
      [Math.cos(a) * (r / 2), Math.sin(a) * (r / 2), 0],
      [0, 0, a - PI / 2],
    );
  }
}

/** Tavolino da bar. Il conto è ancora aperto. */
function addCafeTable(root: THREE.Group) {
  const { chrome, dark } = palette;
  const r = WHEEL_RADIUS;
  const top = surface('paint', [0.72, 0.16, 0.08], { wear: 0.35 });
  addMesh(root, cylinder(r - 0.01, r - 0.01, 0.045, 48).rotateX(PI / 2), top);
  addMesh(root, torus(r - 0.012, 0.024, 48, 8), chrome);
  // Il piede sporge da tutt'e due le parti: le ruote non hanno un verso.
  for (const s of [-1, 1]) {
    addMesh(root, cylinder(0.026, 0.026, 0.07, 14).rotateX(PI / 2), chrome, [0, 0, s * 0.05]);
    addMesh(root, cylinder(0.09, 0.11, 0.018, 24).rotateX(PI / 2), dark, [0, 0, s * 0.09]);
    addMesh(root, torus(0.05, 0.007, 24, 6), surface('cloth', [0.25, 0.14, 0.07]), [
      0.17,
      0.1,
      s * 0.024,
    ]);
  }
}

function addRoof(car: THREE.Group) {
  addCabin(car, { tint: [0.74, 0.66, 0.48], wear: 0.5, detail: 1 });
  addRoofGear(car);
}

/** Tenda a strisce di un chiosco dei gelati, con quattro pali e nessun gelato. */
function addKiosk(car: THREE.Group) {
  const { chrome, steel } = palette;
  const canvas = surface('awning', [0.62, 0.1, 0.12], { wear: 0.4 });
  const roof = (u: number, v: number): Vec3 => {
    const x = -1.3 + 2 * u;
    const z = -0.84 + 1.68 * v;
    return [x, 1.86 - 0.42 * Math.abs(v * 2 - 1) ** 1.6 - 0.02 * Math.sin(u * PI * 5) ** 2, z];
  };
  addMesh(car, parametric(roof, 40, 24), canvas);
  for (const v of [0, 1]) {
    const valance = (u: number, t: number): Vec3 => {
      const [x, y, z] = roof(u, v);
      return [x, y - t * (0.1 + 0.05 * Math.abs(Math.sin(u * PI * 8))), z + (v ? 0.01 : -0.01) * t];
    };
    addMesh(car, parametric(valance, 80, 3), canvas);
  }
  for (const x of [-1.2, 0.62])
    for (const z of [-0.68, 0.68]) {
      const post: Vec3[] = [
        [x, 0.93, z],
        [x, 1.25, z],
        [x, 1.55, z],
      ];
      addMesh(car, tube(post, [0.018, 0.018], { segments: 8, sides: 10 }), chrome);
    }
  for (const z of [-0.68, 0.68])
    addMesh(car, cylinder(0.012, 0.012, 1.82, 8).rotateZ(PI / 2), steel, [-0.29, 1.54, z]);
  addSign(
    car,
    {
      text: 'GELATI',
      width: 0.8,
      height: 0.24,
      background: '#e4d3ae',
      ink: '#9c2a24',
      handwritten: true,
      line: 6,
      wear: 0.4,
    },
    [0.72, 1.78, 0],
    [0, PI / 2, 0],
  );
}

/** Ombrellone: per un'auto senza tetto, in un mondo senza spiaggia. */
function addUmbrella(car: THREE.Group) {
  const { chrome, wood } = palette;
  const [x, z] = [-0.62, 0];
  const pole: Vec3[] = [
    [x, 0.53, z],
    [x + 0.02, 1.2, z],
    [x + 0.07, 1.98, z],
  ];
  addMesh(car, tube(pole, [0.022, 0.02], { sides: 12 }), wood);
  addMesh(car, sphere(0.035, 14, 10), chrome, [x + 0.07, 2, z]);
  const tints = [
    surface('cloth', [0.7, 0.42, 0.06], { wear: 0.3 }),
    surface('cloth', [0.72, 0.66, 0.52], { wear: 0.4 }),
  ];
  const panels = 10;
  for (let i = 0; i < panels; i++) {
    const panel = (u: number, v: number): Vec3 => {
      const a = ((i + u) / panels) * 2 * PI;
      const r = 1.06 * v;
      const sag = 0.05 * Math.sin(u * PI) * v;
      const y = 1.97 - 0.36 * v ** 1.7 + sag - (v > 0.93 ? 0.05 : 0);
      return [x + 0.12 + Math.cos(a) * r, y - 0.05 * Math.cos(a) * v, z + Math.sin(a) * r];
    };
    addMesh(car, parametric(panel, 6, 14), tints[i % 2]);
  }
}
