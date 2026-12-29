import * as THREE from 'three';
import { createRandom } from '../../../sim/noise.ts';
import { BENCHES, BENCH_DEPTH, BENCH_HEIGHT, DRUM, POSTS, SCRAP, VISE } from '../../../sim/yard.ts';
import {
  PI,
  addGroup,
  addMesh,
  cylinder,
  lathe,
  parametric,
  roundedBox,
  sphere,
  tube,
  type Vec3,
} from '../geometry.ts';
import { surface } from '../render/surfaces.ts';
import { addVise } from './fittings.ts';
import { palette } from './palette.ts';
import { addSign } from './signs.ts';
import { addSeatedSkeleton, addSkull } from './skeleton.ts';
import { tyreGeometry, tyreSurface } from './wheel.ts';

const random = createRandom(47);
const ROOF_HEIGHT = 3.3;

/** Officina all'aperto, centrata sull'auto. Restituisce anche dove stanno le lampade. */
export function buildWorkshop(): { root: THREE.Group; lamps: Vec3[] } {
  const root = new THREE.Group();
  addCanopy(root);
  for (const bench of BENCHES) addBench(root, bench);
  addVise(root, [VISE.x, BENCH_HEIGHT, VISE.z], 1.35);
  addDrum(root);
  addScrap(root);
  addFormerOwner(root);
  addSigns(root);
  return { root, lamps: addLamps(root) };
}

/** Tettoia di lamiera ondulata, inclinata quel tanto che basta a far cadere le cose. */
function addCanopy(root: THREE.Object3D) {
  const { iron, wood, woodUpright } = palette;
  const heightAt = (z: number) => ROOF_HEIGHT - 0.06 * z;
  for (const { x, z } of POSTS) {
    const post: Vec3[] = [
      [x, -0.2, z],
      [x + random(-0.05, 0.05), 1.6, z],
      [x, heightAt(z), z],
    ];
    addMesh(root, tube(post, [0.085, 0.075, 0.07], { sides: 10, wrinkles: 0.05 }), woodUpright);
  }
  for (const z of [-2.9, 0.2, 3.3])
    addMesh(root, roundedBox(7.3, 0.16, 0.1, 0.012), wood, [0, heightAt(z) - 0.02, z]);
  for (const x of [-3.3, 3.3]) {
    const beam = roundedBox(0.1, 0.16, 7.2, 0.012);
    addMesh(
      root,
      beam,
      surface('wood', [0.36, 0.23, 0.14], { extra: 2 }),
      [x, heightAt(0.2) - 0.15, 0.2],
      [0.06, 0, 0],
    );
  }
  const tints: Vec3[] = [
    [0.4, 0.42, 0.42],
    [0.34, 0.2, 0.13],
    [0.13, 0.33, 0.33],
  ];
  // Ogni lastra ha colore, inclinazione e motivi propri. Una manca: di lì entra il sole.
  for (let i = 0; i < 6; i++)
    for (let j = 0; j < 2; j++) {
      if (i === 4 && j === 0) continue;
      const sheet = parametric(
        (u, v) => [(u - 0.5) * 1.3, 0.028 * Math.sin(u * PI * 18), (v - 0.5) * 3.7],
        90,
        2,
      );
      const z = -1.55 + j * 3.5;
      addMesh(
        root,
        sheet,
        surface('metal', tints[(i * 2 + j) % 3], { wear: 0.75 }),
        [-3.1 + i * 1.24, heightAt(z) + 0.1 + 0.02 * ((i + j) % 2), z],
        [0.06 + random(-0.012, 0.012), random(-0.025, 0.025), random(-0.015, 0.015)],
      );
    }
  for (const x of [-1.6, 1.2])
    addMesh(
      root,
      tyreGeometry(0.33, 0.19),
      tyreSurface(0.33),
      [x, heightAt(1) + 0.24, 1],
      [PI / 2 + 0.06, 0, 0],
    );
  // Paranco: non regge più niente, ma fa officina.
  const chain: Vec3[] = [
    [0.9, heightAt(-2.9), -2.8],
    [0.92, 2.6, -2.8],
    [0.9, 2.25, -2.8],
  ];
  addMesh(
    root,
    tube(chain, [0.014, 0.014], { segments: 60, sides: 6, wrinkles: 0.9, wrinkleFrequency: 120 }),
    iron,
  );
  const hook: Vec3[] = [
    [0.9, 2.25, -2.8],
    [0.96, 2.14, -2.8],
    [0.9, 2.06, -2.8],
    [0.84, 2.12, -2.8],
  ];
  addMesh(root, tube(hook, [0.02, 0.022, 0.012], { sides: 8 }), iron);
}

function addBench(root: THREE.Object3D, { x, z, length }: (typeof BENCHES)[number]) {
  const { chrome, iron, red, steel, teal, wood, woodDark, woodUpright, yellow } = palette;
  const side = Math.sign(x);
  const bench = addGroup(root, [x, 0, z]);
  const plank = surface('wood', [0.4, 0.25, 0.14], { extra: 2 });
  for (let i = 0; i < 4; i++)
    addMesh(
      bench,
      roundedBox(BENCH_DEPTH / 4 - 0.008, 0.05, length + random(-0.08, 0.08), 0.008),
      i % 2 ? plank : surface('wood', [0.33, 0.21, 0.12], { extra: 2 }),
      [(i - 1.5) * (BENCH_DEPTH / 4), BENCH_HEIGHT - 0.025, 0],
    );
  for (const lx of [-0.3, 0.3])
    for (const lz of [-length / 2 + 0.15, length / 2 - 0.15])
      addMesh(bench, roundedBox(0.09, BENCH_HEIGHT, 0.09, 0.01), woodUpright, [
        lx,
        BENCH_HEIGHT / 2 - 0.05,
        lz,
      ]);
  addMesh(bench, roundedBox(0.6, 0.03, length - 0.3, 0.008), woodDark, [0, 0.24, 0]);
  for (let i = 0; i < 6; i++) {
    const lz = -length / 2 + 0.45 + i * 0.54;
    const tint = [teal, red, wood, yellow, steel, woodDark][i];
    if (i % 3 === 2)
      addMesh(bench, cylinder(0.13, 0.12, 0.26, 20), tint, [random(-0.1, 0.1), 0.38, lz]);
    else
      addMesh(
        bench,
        roundedBox(0.34, random(0.18, 0.3), 0.3, 0.015),
        tint,
        [random(-0.08, 0.08), 0.37, lz],
        [0, random(-0.3, 0.3), 0],
      );
  }
  // Pannello degli attrezzi, dal lato opposto all'auto.
  const board = addGroup(bench, [side * 0.42, 0, 0], [0, -side * (PI / 2), 0]);
  for (const bx of [-length / 2 + 0.1, length / 2 - 0.1])
    addMesh(board, roundedBox(0.08, 1.95, 0.06, 0.01), woodUpright, [bx, 0.95, -0.04]);
  for (let i = 0; i < 4; i++)
    addMesh(
      board,
      roundedBox(length, 0.2, 0.025, 0.006),
      i % 2 ? wood : woodDark,
      [0, 1.2 + i * 0.205, 0],
      [0, 0, random(-0.008, 0.008)],
    );
  for (let i = 0; i < 9; i++) {
    const tool = addGroup(
      board,
      [-length / 2 + 0.35 + i * 0.36, 1.52, 0.03],
      [0, 0, random(-0.12, 0.12)],
    );
    const metal = i % 2 ? chrome : iron;
    if (i % 3 === 0) {
      addMesh(tool, roundedBox(0.035, 0.3, 0.014, 0.005), metal);
      for (const y of [-0.16, 0.16])
        addMesh(tool, cylinder(0.036, 0.036, 0.016, 6).rotateX(PI / 2), metal, [0, y, 0]);
    } else if (i % 3 === 1) {
      addMesh(tool, cylinder(0.014, 0.018, 0.3, 10), wood, [0, -0.05, 0]);
      addMesh(tool, roundedBox(0.15, 0.055, 0.05, 0.01), metal, [0, 0.11, 0.01]);
    } else {
      addMesh(tool, cylinder(0.02, 0.022, 0.12, 10), i % 2 ? red : yellow, [0, 0.08, 0]);
      addMesh(tool, cylinder(0.007, 0.007, 0.2, 8), metal, [0, -0.08, 0]);
    }
  }
}

/** Fuoco spento, serve da portacenere e da ufficio. */
function addDrum(root: THREE.Object3D) {
  const { rust } = palette;
  const barrel: [number, number][] = [
    [0.001, 0.02],
    [0.29, 0.02],
    [0.3, 0.3],
    [0.31, 0.31],
    [0.3, 0.32],
    [0.3, 0.6],
    [0.31, 0.61],
    [0.3, 0.62],
    [0.295, 0.9],
    [0.27, 0.9],
    [0.265, 0.72],
    [0.001, 0.7],
  ];
  addMesh(root, lathe(barrel, 36), rust, [DRUM.x, 0, DRUM.z]);
  for (let i = 0; i < 4; i++)
    addMesh(
      root,
      cylinder(0.025, 0.03, 0.6, 8),
      palette.woodDark,
      [DRUM.x + random(-0.1, 0.1), 0.88, DRUM.z + random(-0.1, 0.1)],
      [random(-0.5, 0.5), 0, random(-0.5, 0.5)],
    );
}

function addScrap(root: THREE.Object3D) {
  const { cream, iron, red, rust, steel, teal } = palette;
  const heap = addGroup(root, [SCRAP.x, 0, SCRAP.z]);
  for (let i = 0; i < 5; i++)
    addMesh(
      heap,
      tyreGeometry(0.33, 0.19),
      tyreSurface(0.33),
      [random(-0.05, 0.05), 0.1 + i * 0.185, -0.45],
      [PI / 2, 0, random(0, 3)],
    );
  addMesh(heap, tyreGeometry(0.36, 0.2), tyreSurface(0.36), [-0.35, 0.34, 0.25], [0.28, 0.9, 0]);
  const pieces = [teal, rust, red, cream, steel, iron];
  for (let i = 0; i < 12; i++)
    addMesh(
      heap,
      roundedBox(random(0.3, 0.9), random(0.04, 0.3), random(0.25, 0.6), 0.02),
      pieces[i % 6],
      [random(-0.4, 0.6), 0.1 + i * 0.075, 0.35 + random(-0.35, 0.35)],
      [random(-0.4, 0.4), random(0, 3), random(-0.4, 0.4)],
    );
  addSkull(heap, [0.1, 1.17, 0.3], [0, PI * 0.85, 0], 1);
}

/** Il meccanico precedente. In pausa. */
function addFormerOwner(root: THREE.Object3D) {
  const at = addGroup(root, [-6.1, 0, 1.6], [0, 0.35, 0]);
  addMesh(at, roundedBox(0.5, 0.42, 0.5, 0.02), palette.wood, [0, 0.21, 0]);
  addMesh(at, roundedBox(0.06, 0.6, 0.5, 0.02), palette.wood, [-0.25, 0.7, 0], [0, 0, 0.12]);
  addSeatedSkeleton(at, [0.02, 0.5, 0], [0, 0, 0.06]);
  addSkull(at, [0.02, 1.17, 0], [0, 0, 0.18], 1.1);
  addSign(
    at,
    {
      text: 'TORNO\nSUBITO',
      width: 0.42,
      height: 0.28,
      background: '#d8cfb4',
      ink: '#1d1b19',
      handwritten: true,
      line: 6,
    },
    [0.5, 0.35, 0.35],
    [-0.25, PI / 2, 0],
  );
}

function addSigns(root: THREE.Object3D) {
  addSign(
    root,
    {
      text: 'OFFICINA\nSI RIPARA TUTTO TRANNE IL CLIENTE',
      width: 3.6,
      height: 0.8,
      background: '#c99b2a',
      ink: '#1c1512',
      line: 9,
      wear: 0.5,
    },
    [0, ROOF_HEIGHT - 0.1, 3.95],
    [-0.06, 0, 0.015],
  );
  addSign(
    root,
    {
      text: 'USCITA\n(DI SCENA)',
      width: 1.5,
      height: 0.55,
      background: '#0d5238',
      ink: '#e4e0cf',
      line: 9,
      wear: 0.5,
      backing: 'metal',
      backingTint: [0.3, 0.3, 0.3],
    },
    [-1.5, ROOF_HEIGHT - 0.05, -2.8],
    [0.05, 0, -0.03],
  );
}

function addLamps(root: THREE.Object3D): Vec3[] {
  const { iron, seal } = palette;
  const lamps: Vec3[] = [
    [0, 2.55, -1.7],
    [0, 2.6, 1.9],
    [-3.5, 2.35, 0],
    [3.5, 2.35, 0.5],
    [0, 2.6, 4.6],
  ];
  const shade: [number, number][] = [
    [0.03, 0.1],
    [0.05, 0.09],
    [0.19, -0.02],
    [0.2, -0.03],
  ];
  const glass = surface('lens', [1, 0.72, 0.38], { extra: -3 });
  for (const [x, y, z] of lamps) {
    const cable: Vec3[] = [
      [x, ROOF_HEIGHT - 0.06 * Math.min(z, 3.4), Math.min(z, 3.4)],
      [x, y + 0.45, z],
      [x, y + 0.1, z],
    ];
    addMesh(root, tube(cable, [0.007, 0.007], { sides: 5 }), seal);
    addMesh(root, lathe(shade, 28), iron, [x, y, z]);
    addMesh(root, sphere(0.055, 16, 12), glass, [x, y - 0.01, z]);
  }
  return lamps.map(([x, y, z]) => [x, y - 0.12, z]);
}
