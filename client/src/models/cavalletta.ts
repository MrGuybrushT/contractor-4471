import type * as THREE from 'three';
import { MODELS } from '../../../sim/models.ts';
import { PI, addMesh, parametric, roundedBox, tube, type Vec3 } from '../geometry.ts';
import { surface } from '../render/surfaces.ts';
import { addBolts, addFender, addLamp, addTools, type Stock } from './fittings.ts';
import { palette } from './palette.ts';
import { addSign } from './signs.ts';

const SIDES = [-1, 1];
const RAIL = 0.028;

/** Sportiva: un telaio di tubi con il motore dietro. Le portiere erano un peso, il vano è rimasto. */
export function addCavalletta(car: THREE.Group, lid: THREE.Group, stock: Stock): Vec3 {
  const { cream, iron, rust, steel, yellow } = palette;
  const paint = surface('paint', [0.66, 0.17, 0.035], { wear: 0.45 });
  const frame = surface('paint', [0.1, 0.095, 0.1], { wear: 0.35 });
  const rod = (points: readonly Vec3[], radius = RAIL) =>
    addMesh(car, tube(points, [radius, radius], { segments: 20, sides: 10 }), frame);

  for (const s of SIDES) {
    // Longherone basso, corrimano e, dietro il vano della portiera, un montante e una diagonale.
    rod([
      [2.02, 0.5, s * 0.42],
      [0.78, 0.38, s * 0.64],
      [-1.05, 0.38, s * 0.66],
      [-2.1, 0.5, s * 0.42],
    ]);
    rod([
      [0.74, 0.975, s * 0.66],
      [-0.2, 0.965, s * 0.68],
      [-1.02, 0.96, s * 0.66],
    ]);
    for (const x of [-0.415, 0.655])
      rod(
        [
          [x, 0.38, s * 0.67],
          [x, 0.97, s * 0.67],
        ],
        0.024,
      );
    rod(
      [
        [-0.42, 0.4, s * 0.67],
        [-0.98, 0.93, s * 0.67],
      ],
      0.02,
    );
    // Dietro il roll-bar i tubi scendono fino in coda, attorno al motore.
    rod([
      [-0.98, 1.24, s * 0.5],
      [-1.5, 1.06, s * 0.5],
      [-2.14, 0.62, s * 0.4],
    ]);
    rod(
      [
        [0.74, 0.96, s * 0.62],
        [1.4, 0.84, s * 0.56],
        [2.04, 0.62, s * 0.42],
      ],
      0.022,
    );
    addMesh(
      car,
      roundedBox(0.5, 0.2, 0.025, 0.008),
      paint,
      [-0.7, 0.6, s * 0.69],
      [0, 0, s * 0.01],
    );
    addBolts(
      car,
      [-0.89, -0.52].map((x): Vec3 => [x, 0.62, s * 0.71]),
      'z',
    );
  }
  rod(
    [
      [-0.98, 0.47, -0.66],
      [-0.98, 0.95, -0.66],
      [-0.98, 1.22, -0.5],
      [-0.98, 1.25, 0],
      [-0.98, 1.22, 0.5],
      [-0.98, 0.95, 0.66],
      [-0.98, 0.47, 0.66],
    ],
    0.034,
  );
  // Vasca anteriore: sopra ci stanno serbatoio, batteria e radiatore, all'aperto come tutto.
  addMesh(car, roundedBox(1.34, 0.04, 0.98, 0.015), iron, [1.38, 0.525, 0]);
  const nose = parametric(
    (u, v) => {
      const side = v * 2 - 1;
      const x = 2.3 - 0.12 * side * side - 0.36 * u ** 1.6;
      const y = 0.4 + 0.27 * Math.sin((u * PI) / 2);
      return [x, y, side * (0.5 + 0.02 * u)];
    },
    16,
    28,
  );
  addMesh(car, nose, paint);
  addMesh(car, roundedBox(0.03, 0.22, 0.98, 0.01), paint, [2.0, 0.55, 0]);
  addMesh(car, roundedBox(0.92, 0.04, 0.86, 0.015), iron, [-1.5, 0.52, 0]);
  // Paratia dietro i sedili: il motore scalda abbastanza anche così.
  addMesh(car, roundedBox(0.025, 0.34, 1.24, 0.008), cream, [-1.04, 0.66, 0]);

  for (const { x, z } of MODELS.cavalletta.wheels)
    addFender(car, [x, z], paint, {
      width: x > 0 ? 0.24 : 0.36,
      from: x > 0 ? 0.12 : 0.02,
      to: x > 0 ? 0.95 : 0.98,
    });
  for (const s of SIDES) {
    addLamp(car, [1.96, 0.88, s * 0.4], 0.125, yellow);
    rod(
      [
        [1.9, 0.62, s * 0.42],
        [1.92, 0.78, s * 0.4],
      ],
      0.014,
    );
    // Due scarichi puntati al cielo, come preghiere.
    const pipe: Vec3[] = [
      [-1.62, 0.6, s * 0.42],
      [-1.98, 0.62, s * 0.5],
      [-2.18, 0.86, s * 0.52],
      [-2.28, 1.12, s * 0.52],
    ];
    addMesh(
      car,
      tube(pipe, [0.03, 0.032, 0.036, 0.042], { capped: false, sides: 12 }),
      s > 0 ? rust : steel,
    );
  }

  // Cassetta degli attrezzi in coda, chiusa.
  const [bx, by, bz] = MODELS.cavalletta.bench;
  const [length, height, width] = [0.34, 0.24, 0.56];
  addMesh(car, roundedBox(length, 0.03, width, 0.008), iron, [bx, by - 0.02, bz]);
  for (const s of SIDES) {
    addMesh(car, roundedBox(length, height, 0.02, 0.006), yellow, [
      bx,
      by + height / 2 - 0.02,
      bz + (s * width) / 2,
    ]);
    addMesh(car, roundedBox(0.02, height, width, 0.006), yellow, [
      bx + (s * length) / 2,
      by + height / 2 - 0.02,
      bz,
    ]);
  }
  addTools(car, MODELS.cavalletta.bench);
  const top = by + height - 0.01;
  addMesh(lid, roundedBox(length + 0.03, 0.03, width + 0.03, 0.01), yellow, [bx, top, bz]);
  addMesh(lid, roundedBox(0.05, 0.02, 0.14, 0.006), steel, [bx - length / 2, top + 0.02, bz]);
  addSign(
    stock.davanti,
    {
      text: 'PERMESSO',
      width: 0.44,
      height: 0.12,
      background: '#d8cfb4',
      ink: '#1d1b19',
      line: 8,
      backing: 'metal',
      backingTint: [0.3, 0.3, 0.3],
      wear: 0.4,
    },
    [2.32, 0.5, 0],
    [0, PI / 2, 0],
  );
  return [bx + length / 2, top, bz];
}
