import type * as THREE from 'three';
import {
  PI,
  addGroup,
  addMesh,
  deform,
  parametric,
  roundedBox,
  sphere,
  tube,
  type Vec3,
} from '../geometry.ts';
import { surface } from '../render/surfaces.ts';
import { palette } from './palette.ts';

const SIDES = [-1, 1];

export function addSkull(parent: THREE.Object3D, position: Vec3, rotation: Vec3, scale = 1) {
  const g = addGroup(parent, position, rotation, scale);
  const { bone, dark } = palette;
  const cranium = deform(sphere(0.1, 40, 28), (v) => {
    const x = v.x / 0.1;
    const y = v.y / 0.1;
    const z = v.z / 0.1;
    v.x *= 1.12;
    v.z *= 0.8;
    if (x > 0.2 && y < 0) {
      v.z *= 1 + 0.45 * y;
      v.x *= 0.92;
    }
    for (const s of SIDES) {
      const orbit = Math.hypot((y + 0.05) / 0.3, (z - s * 0.42) / 0.3);
      if (x > 0.2 && orbit < 1) v.x -= 0.045 * (1 - orbit * orbit);
    }
    const nose = Math.hypot((y + 0.48) / 0.2, z / 0.14);
    if (x > 0.2 && nose < 1) v.x -= 0.03 * (1 - nose);
  });
  addMesh(g, cranium, bone);
  for (const s of SIDES) addMesh(g, sphere(0.023, 12, 8), dark, [0.076, -0.006, s * 0.036]);
  addMesh(g, roundedBox(0.055, 0.022, 0.075, 0.008), bone, [0.052, -0.088, 0]);
  for (let i = -3; i < 4; i++)
    addMesh(g, roundedBox(0.007, 0.017, 0.008, 0.002), bone, [
      0.082 - 0.0012 * i * i,
      -0.099,
      i * 0.0095,
    ]);
  const jaw: Vec3[] = [
    [-0.01, -0.06, 0.066],
    [0.02, -0.125, 0.056],
    [0.075, -0.135, 0.018],
    [0.075, -0.135, -0.018],
    [0.02, -0.125, -0.056],
    [-0.01, -0.06, -0.066],
  ];
  addMesh(g, tube(jaw, [0.013, 0.013, 0.016, 0.016, 0.013, 0.013], { sides: 10 }), bone);
  return g;
}

/** Dove poggia il teschio dello scheletro seduto. */
export const NECK: Vec3 = [0.03, 0.55, 0];

/** L'ultimo proprietario: seduto, con il gomito fuori dal finestrino. Il teschio è a parte. */
export function addSeatedSkeleton(parent: THREE.Object3D, position: Vec3, rotation: Vec3) {
  const g = addGroup(parent, position, rotation);
  const { bone } = palette;
  for (let i = 0; i < 13; i++)
    addMesh(g, roundedBox(0.034, 0.026, 0.04, 0.008), bone, [
      0.02 * Math.sin(i * 0.3) - 0.02,
      0.02 + i * 0.042,
      0,
    ]);
  for (let i = 0; i < 8; i++) {
    const y = 0.47 - i * 0.033;
    const w = 0.085 + 0.05 * Math.sin((i + 1.5) * 0.33);
    for (const s of SIDES)
      addMesh(
        g,
        tube(
          [
            [-0.02, y + 0.02, s * 0.01],
            [-0.03, y + 0.015, s * w * 0.8],
            [0.06, y - 0.02, s * w],
            [0.13, y - 0.045, s * w * 0.55],
            [0.145, y - 0.045, s * 0.012],
          ],
          [0.008, 0.008, 0.008, 0.007, 0.007],
          { segments: 16, sides: 7 },
        ),
        bone,
      );
  }
  addMesh(g, roundedBox(0.018, 0.2, 0.03, 0.006), bone, [0.145, 0.34, 0]);
  for (const s of SIDES)
    addMesh(
      g,
      tube(
        [
          [0.12, 0.5, s * 0.02],
          [0.03, 0.53, s * 0.1],
          [-0.02, 0.51, s * 0.18],
        ],
        [0.01, 0.009, 0.01],
        { segments: 12, sides: 8 },
      ),
      bone,
    );
  const limbs: [Vec3, Vec3, number][] = [
    [[-0.01, 0.5, 0.19], [0.07, 0.27, 0.27], 0.013],
    [[0.07, 0.27, 0.27], [0.27, 0.225, 0.36], 0.009],
    [[0.07, 0.26, 0.255], [0.27, 0.205, 0.345], 0.008],
    [[-0.01, 0.5, -0.19], [0.05, 0.22, -0.24], 0.013],
    [[0.05, 0.22, -0.24], [0.27, 0.1, -0.2], 0.01],
  ];
  for (const [from, to, r] of limbs)
    addMesh(g, tube([from, to], [r * 1.5, r, r, r * 1.4], { segments: 12, sides: 8 }), bone);
  for (let i = 0; i < 4; i++)
    addMesh(
      g,
      tube(
        [
          [0.27, 0.215, 0.335 + i * 0.012],
          [0.33, 0.2, 0.345 + i * 0.015],
          [0.365, 0.165, 0.35 + i * 0.016],
          [0.37, 0.12, 0.35 + i * 0.016],
        ],
        [0.007, 0.006, 0.006, 0.004],
        { segments: 12, sides: 6 },
      ),
      bone,
    );
  // Cintura di sicurezza allacciata, a conferma che non basta.
  addMesh(
    g,
    parametric(
      (u, v) => [
        0.165 + 0.02 * Math.sin(u * PI) - (v - 0.5) * 0.01,
        0.53 - 0.5 * u + (v - 0.5) * 0.03,
        0.17 - 0.33 * u + (v - 0.5) * 0.045,
      ],
      16,
      2,
    ),
    surface('cloth', [0.13, 0.12, 0.11], { wear: 0.3 }),
  );
  return g;
}
