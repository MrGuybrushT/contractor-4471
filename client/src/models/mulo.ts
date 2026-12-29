import type * as THREE from 'three';
import { MODELS } from '../../../sim/models.ts';
import { PI, addMesh, cylinder, roundedBox, tube, type Vec3 } from '../geometry.ts';
import { surface } from '../render/surfaces.ts';
import {
  addBolts,
  addDoorPanels,
  addEngineBay,
  addFender,
  addLamp,
  addTools,
  type Stock,
} from './fittings.ts';
import { palette } from './palette.ts';
import { addSign } from './signs.ts';

const SIDES = [-1, 1];
/** Cassone: da dove comincia a dove finisce, e altezza del pianale. */
const BED = { front: -1.42, rear: -3.02, floor: 0.66 };

/** Da carico: una cabina squadrata, un cassone lungo e una sete proporzionata. */
export function addMulo(car: THREE.Group, lid: THREE.Group, stock: Stock): Vec3 {
  const { chrome, cream, iron, rust, steel } = palette;
  const paint = surface('paint', [0.05, 0.13, 0.33], { wear: 0.5 });
  const plank = surface('wood', [0.42, 0.27, 0.15]);

  addDoorPanels(car);
  addEngineBay(car);
  for (const s of SIDES) {
    // Fiancata, con una fascia chiara per farla sembrare più corta.
    // Fra i due pezzi c'è il vano della portiera, con la sua soglia.
    addMesh(car, roundedBox(1.05, 0.5, 0.09, 0.03), paint, [-0.905, 0.7, s * 0.755]);
    addMesh(car, roundedBox(0.09, 0.56, 0.09, 0.02), paint, [0.665, 0.67, s * 0.755]);
    addMesh(car, roundedBox(1.1, 0.06, 0.09, 0.015), paint, [0.12, 0.36, s * 0.755]);
    addMesh(car, roundedBox(1.03, 0.07, 0.02, 0.008), cream, [-0.905, 0.8, s * 0.803]);
    // Fianco del vano motore: il cofano è stato venduto a parte.
    addMesh(car, roundedBox(1.5, 0.2, 0.16, 0.03), paint, [1.44, 0.88, s * 0.62]);
    addMesh(car, roundedBox(0.3, 0.42, 0.14, 0.03), paint, [2.06, 0.7, s * 0.62]);
    addMesh(car, roundedBox(1.72, 0.07, 0.09, 0.02), iron, [-2.2, 0.56, s * 0.4]);
    addLamp(car, [2.22, 0.76, s * 0.62], 0.105);
    // Tre assi per sponda, montate da qualcuno che ne aveva quattro.
    for (let i = 0; i < 3; i++)
      addMesh(
        car,
        roundedBox(1.6, 0.095, 0.04, 0.01),
        plank,
        [(BED.front + BED.rear) / 2, 0.73 + i * 0.115, s * 0.755],
        [0, 0, (i - 1) * 0.006 * s],
      );
    for (const x of [-1.5, -2.95])
      addMesh(car, roundedBox(0.06, 0.38, 0.03, 0.008), steel, [x, 0.84, s * 0.785]);
    addBolts(
      car,
      [-1.5, -2.95].flatMap((x) => [0.73, 0.96].map((y): Vec3 => [x, y, s * 0.805])),
      'z',
    );
  }
  addMesh(car, roundedBox(0.05, 0.12, 1.36, 0.02), paint, [2.14, 0.96, 0]);
  addMesh(car, roundedBox(1.62, 0.05, 1.48, 0.012), plank, [-2.22, BED.floor, 0]);
  addMesh(car, roundedBox(0.05, 0.36, 1.46, 0.012), paint, [BED.rear, 0.82, 0]);
  addMesh(car, roundedBox(0.03, 0.44, 1.42, 0.01), iron, [BED.front, 0.72, 0]);
  addMesh(stock.davanti, roundedBox(0.13, 0.17, 1.74, 0.03), rust, [2.32, 0.42, 0]);
  addMesh(stock.dietro, roundedBox(0.09, 0.1, 1.5, 0.02), rust, [BED.rear - 0.08, 0.46, 0]);

  for (const { x, z } of MODELS.mulo.wheels)
    addFender(car, [x, z * 1.06], paint, { width: 0.32, radius: 0.46 });

  // Camino: lo scarico esce dove lo vedono tutti.
  const stack: Vec3[] = [
    [-1.38, 0.42, 0.86],
    [-1.38, 1, 0.9],
    [-1.38, 1.62, 0.9],
    [-1.44, 1.74, 0.9],
  ];
  addMesh(car, tube(stack, [0.04, 0.04], { capped: false, sides: 14 }), rust);
  addMesh(car, cylinder(0.06, 0.06, 0.5, 18, true), chrome, [-1.38, 1.24, 0.9]);

  // Cassa degli attrezzi trasversale, dietro la cabina.
  const [bx, by, bz] = MODELS.mulo.bench;
  const [length, height, width] = [0.38, 0.27, 0.58];
  addMesh(car, roundedBox(length, 0.09, width, 0.01), iron, [bx, by - 0.05, bz]);
  for (const s of SIDES) {
    addMesh(car, roundedBox(length, height, 0.02, 0.006), steel, [
      bx,
      by + height / 2 - 0.02,
      bz + (s * width) / 2,
    ]);
    addMesh(car, roundedBox(0.02, height, width, 0.006), steel, [
      bx + (s * length) / 2,
      by + height / 2 - 0.02,
      bz,
    ]);
  }
  addTools(car, MODELS.mulo.bench);
  const top = by + height - 0.01;
  addMesh(lid, roundedBox(length + 0.03, 0.03, width + 0.03, 0.01), steel, [bx, top, bz]);
  addMesh(lid, roundedBox(0.05, 0.02, 0.14, 0.006), chrome, [bx - length / 2, top + 0.02, bz]);
  addSign(
    car,
    {
      text: 'BEVO SOLO IO',
      width: 0.74,
      height: 0.17,
      background: '#d8cfb4',
      ink: '#1d1b19',
      line: 8,
      backing: 'metal',
      backingTint: [0.3, 0.3, 0.3],
      wear: 0.4,
    },
    [BED.rear - 0.04, 0.84, 0],
    [0, -PI / 2, 0],
  );
  return [bx + length / 2, top, bz];
}
