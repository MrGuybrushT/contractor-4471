import * as THREE from 'three';
import { fbm, noise3 } from '../../../sim/noise.ts';
import {
  PI,
  addGroup,
  addMesh,
  alongProfile,
  deform,
  lathe,
  parametric,
  roundedBox,
  sphere,
  torus,
  tube,
  type Vec3,
} from '../geometry.ts';
import { surface, type Surface } from '../render/surfaces.ts';
import { palette } from './palette.ts';

const SIDES = [-1, 1] as const;

export interface ArmPose {
  elbow: Vec3;
  hand: Vec3;
  /** Quanto si chiudono le dita. */
  curl?: number;
  twist?: number;
}

export interface PersonOptions {
  coat: Vec3;
  scale?: number;
  skin?: Vec3;
  gloves?: Vec3;
  bareHands?: boolean;
  poncho?: boolean;
  belly?: boolean;
  belt?: boolean;
  tie?: Vec3;
  moustache?: boolean;
  goggles?: boolean;
  scarf?: Vec3;
  hat?: 'brim' | 'colander' | 'wrap';
  hatTint?: Vec3;
  headYaw?: number;
  foldSeed?: number;
  /** Seduto o affacciato: dalla vita in giù non lo si vede. */
  legless?: boolean;
  right?: ArmPose;
  left?: ArmPose;
}

/** Colono in piedi: +X è il davanti. Vestiti ampi e volto coperto riducono i dettagli rigidi. */
export function addPerson(
  parent: THREE.Object3D,
  position: Vec3,
  yaw: number,
  options: PersonOptions,
) {
  const person = addGroup(parent, position, [0, yaw, 0], options.scale ?? 1);
  const skin = surface('skin', options.skin ?? [0.42, 0.25, 0.16]);
  const coat = surface('cloth', options.coat, { wear: 0.45 });
  const trousers = surface('cloth', [0.13, 0.11, 0.1], { wear: 0.7 });
  const boots = surface('leather', [0.1, 0.06, 0.04]);
  const gloves = surface('leather', options.gloves ?? [0.26, 0.16, 0.09]);
  if (!options.legless) addLegs(person, trousers, boots);
  addTorso(person, options, coat, trousers, boots);
  for (const side of SIDES) {
    const pose = side > 0 ? options.right : options.left;
    if (pose)
      addArm(
        person,
        side,
        pose,
        options.poncho ? trousers : coat,
        options.bareHands ? skin : gloves,
        !!options.poncho,
      );
  }
  const neck: Vec3[] = [
    [0, 1.46, 0],
    [0.02, 1.58, 0],
  ];
  addMesh(person, tube(neck, [0.058, 0.055], { segments: 6 }), skin);
  addHead(person, options, skin, boots);
  return person;
}

function addLegs(person: THREE.Object3D, trousers: Surface, boots: Surface) {
  for (const s of SIDES) {
    const step = s * 0.05;
    const leg: Vec3[] = [
      [0, 0.92, s * 0.09],
      [0.02 + step, 0.5, s * 0.115],
      [-0.01 + step, 0.12, s * 0.12],
    ];
    addMesh(
      person,
      tube(leg, [0.095, 0.088, 0.072, 0.066, 0.062], { wrinkles: 0.07, wrinkleFrequency: 24 }),
      trousers,
    );
    const foot = deform(sphere(0.075, 20, 14), (v) => {
      v.x *= 1.75;
      v.y = Math.max(-0.045, v.y * 0.8);
      v.z *= 0.72;
    });
    addMesh(person, foot, boots, [0.055 + step, 0.047, s * 0.12]);
    addMesh(person, new THREE.CylinderGeometry(0.06, 0.056, 0.18, 20), boots, [
      -0.01 + step,
      0.14,
      s * 0.12,
    ]);
  }
}

function addTorso(
  person: THREE.Object3D,
  options: PersonOptions,
  coat: Surface,
  trousers: Surface,
  boots: Surface,
) {
  const bellyAt = (y: number) => (options.belly ? Math.exp(-(((y - 1.05) / 0.18) ** 2)) : 0);
  if (options.poncho) {
    const poncho = parametric(
      (u, v) => {
        const a = v * 2 * PI;
        const length = 0.62 + 0.1 * Math.cos(a * 2 + 1);
        const folds = 0.05 * u * u * Math.sin(a * 8 + 3 * Math.sin(a * 2));
        const r = 0.07 + 0.36 * u ** 0.62 + folds;
        const y = 1.5 - u * length - 0.05 * Math.sin(u * PI);
        return [r * Math.cos(a) * 0.88 + 0.02, y, r * Math.sin(a) * 1.02];
      },
      32,
      96,
    );
    addMesh(person, poncho, coat);
    const trunk: Vec3[] = [
      [0, 0.8, 0],
      [0, 1.4, 0],
    ];
    addMesh(person, tube(trunk, [0.16, 0.17, 0.18, 0.1], { segments: 12 }), trousers);
  } else {
    const profile: [number, number][] = [
      [0.075, 1.5],
      [0.15, 1.455],
      [0.205, 1.36],
      [0.205, 1.2],
      [0.175, 1.02],
      [0.2, 0.85],
      [0.235, 0.62],
      [0.25, 0.52],
    ];
    const seed = options.foldSeed ?? 0;
    const coatShape = parametric(
      (u, v) => {
        const a = v * 2 * PI;
        const c = Math.cos(a);
        const s = Math.sin(a);
        let [r, y] = alongProfile(profile, u);
        r *= 1 + 0.12 * Math.max(0, u - 0.4) * Math.sin(a * 7 + u * 3);
        r *= 1 + 0.1 * (fbm(c * 2, y * 6, s * 2 + seed, 3) - 0.5);
        const x = r * c * 0.74 + 0.1 * bellyAt(y) * Math.max(0, c);
        return [x, y, r * s * 1.02];
      },
      44,
      80,
    );
    addMesh(person, coatShape, coat);
  }
  if (options.belt) {
    addMesh(
      person,
      torus(0.185, 0.018, 40, 8),
      boots,
      [0.01, 1, 0],
      [PI / 2, 0, 0],
      [0.8, 1.05, 1.5],
    );
    addMesh(person, roundedBox(0.012, 0.05, 0.06, 0.006), palette.chrome, [0.165, 1, 0]);
  }
  if (options.tie) {
    const tie = parametric(
      (u, v) => {
        const half = 0.018 + 0.026 * u;
        const y = 1.45 - 0.4 * u;
        const chest = 0.045 * Math.sin((Math.min(1, u * 1.3) * PI) / 1.6);
        const tip = u > 0.97 ? 0.03 * (1 - 2 * Math.abs(v - 0.5)) : 0;
        const x = 0.135 + chest + 0.85 * 0.1 * bellyAt(y) + 0.006 * Math.cos((v - 0.5) * PI);
        return [x, y - tip, (v - 0.5) * 2 * half + 0.012 * u];
      },
      24,
      6,
    );
    addMesh(person, tie, surface('cloth', options.tie, { wear: 0.3 }));
  }
}

function addArm(
  person: THREE.Object3D,
  side: 1 | -1,
  pose: ArmPose,
  sleeve: Surface,
  glove: Surface,
  underPoncho: boolean,
) {
  const { elbow, hand } = pose;
  const shoulder: Vec3 = underPoncho
    ? [
        elbow[0] - (hand[0] - elbow[0]) * 0.25,
        elbow[1] - (hand[1] - elbow[1]) * 0.25,
        elbow[2] - (hand[2] - elbow[2]) * 0.25,
      ]
    : [0, 1.4, side * 0.155];
  addMesh(
    person,
    tube([shoulder, elbow, hand], [0.062, 0.056, 0.05, 0.045, 0.04], {
      wrinkles: 0.11,
      wrinkleFrequency: 26,
      sides: 18,
      segments: 30,
    }),
    sleeve,
  );
  const direction = new THREE.Vector3(...hand).sub(new THREE.Vector3(...elbow)).normalize();
  const group = addHand(person, glove, pose.curl ?? 0.45, side);
  group.position.set(...hand);
  group.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), direction);
  if (pose.twist) group.rotateX(pose.twist);
}

export function addHand(parent: THREE.Object3D, material: Surface, curl: number, side: 1 | -1) {
  const hand = addGroup(parent);
  hand.scale.z = side;
  const palm = deform(sphere(0.05, 20, 14), (v) => {
    v.y *= 0.45;
    v.z *= 0.86;
  });
  addMesh(hand, palm, material, [0.045, 0, 0]);
  [0.07, 0.08, 0.076, 0.06].forEach((length, i) => {
    const z = -0.032 + i * 0.0215;
    let x = 0.082;
    let y = 0;
    let angle = 0;
    const joints: Vec3[] = [[x - 0.02, 0.004, z * 0.9]];
    [0.5, 0.32, 0.24].forEach((part, k) => {
      angle += curl * (1 + 0.06 * i) * (k ? 1 : 0.7);
      x += Math.cos(angle) * length * part;
      y -= Math.sin(angle) * length * part;
      joints.push([x, y, z * (1 + 0.12 * k)]);
    });
    addMesh(
      hand,
      tube(joints, [0.0125, 0.0125, 0.0118, 0.0108, 0.009], { segments: 18, sides: 10 }),
      material,
    );
  });
  const thumb: Vec3[] = [
    [0.015, -0.004, -0.03],
    [0.045, -0.014, -0.056],
    [0.075, -0.028, -0.06],
    [0.095, -0.04, -0.05],
  ];
  addMesh(
    hand,
    tube(thumb, [0.016, 0.0145, 0.0125, 0.0105], { segments: 14, sides: 10 }),
    material,
  );
  const cuff: Vec3[] = [
    [-0.05, 0, 0],
    [0, 0, 0],
  ];
  addMesh(hand, tube(cuff, [0.04, 0.033, 0.036], { segments: 8, capped: false }), material);
  return hand;
}

function addHead(person: THREE.Object3D, options: PersonOptions, skin: Surface, strap: Surface) {
  const head = addGroup(person, [0.035, 1.645, 0], [0, options.headYaw ?? 0, 0]);
  const { bone, chrome, dark, iron, lensOff } = palette;
  const bump = (d: number) => Math.exp(-(d * d));
  const face = deform(sphere(0.105, 48, 34), (v) => {
    const x = v.x / 0.105;
    const y = v.y / 0.105;
    const z = v.z / 0.105;
    v.y *= 1.24;
    v.z *= 0.8;
    v.x *= 0.98;
    if (y < -0.1 && x > 0) {
      v.z *= 1 + 0.3 * y;
      v.x *= 1 - 0.02 * y;
    }
    if (x <= 0.3) return;
    v.x += 0.03 * bump((y + 0.16) / 0.17) * bump(z / 0.17); // naso
    v.x += 0.01 * bump((y + 0.03) / 0.2) * bump(z / 0.12);
    v.x -= 0.013 * bump((y - 0.1) / 0.13) * bump((Math.abs(z) - 0.36) / 0.18); // orbite
    v.x += 0.006 * bump((y + 0.52) / 0.06) * bump(z / 0.25); // labbra
    v.x += 0.005 * bump((y - 0.26) / 0.08) * bump(z / 0.6); // fronte
  });
  addMesh(head, face, skin);
  for (const s of SIDES)
    addMesh(head, sphere(0.028, 12, 10).scale(0.5, 1.1, 0.35), skin, [-0.005, -0.005, s * 0.084]);

  if (options.goggles) {
    const rim: [number, number][] = [
      [0.03, -0.012],
      [0.034, 0],
      [0.034, 0.018],
      [0.027, 0.022],
    ];
    for (const s of SIDES) {
      const turn: Vec3 = [0, -s * 0.2, 0];
      addMesh(head, lathe(rim, 20).rotateZ(-PI / 2), iron, [0.092, 0.018, s * 0.038], turn);
      addMesh(
        head,
        sphere(0.027, 14, 10).scale(0.35, 1, 1),
        lensOff,
        [0.108, 0.018, s * 0.04],
        turn,
      );
    }
    addMesh(
      head,
      torus(0.098, 0.012, 32, 6),
      strap,
      [-0.005, 0.022, 0],
      [PI / 2, 0, 0],
      [1.02, 0.86, 1.7],
    );
  } else
    for (const s of SIDES) {
      addMesh(head, sphere(0.0125, 10, 8), bone, [0.0905, 0.014, s * 0.037]);
      addMesh(head, sphere(0.0065, 8, 6), dark, [0.0985, 0.014, s * 0.036]);
      const brow: Vec3[] = [
        [0.1, 0.04, s * 0.018],
        [0.1, 0.047, s * 0.038],
        [0.084, 0.041, s * 0.058],
      ];
      addMesh(head, tube(brow, [0.004, 0.006, 0.003], { segments: 10, sides: 6 }), dark);
    }
  if (options.moustache) {
    const hair = surface('leather', [0.06, 0.045, 0.04]);
    for (const s of SIDES) {
      const half: Vec3[] = [
        [0.113, -0.046, 0],
        [0.108, -0.05, s * 0.022],
        [0.092, -0.066, s * 0.046],
        [0.08, -0.06, s * 0.058],
      ];
      addMesh(head, tube(half, [0.008, 0.0105, 0.007, 0.002], { segments: 14, sides: 8 }), hair);
    }
  }
  if (options.scarf) {
    const scarf = parametric(
      (u, v) => {
        const a = v * 2 * PI;
        const c = Math.cos(a);
        const s = Math.sin(a);
        const folds =
          0.01 * Math.sin(u * 22 + Math.sin(a * 2) * 1.5) +
          0.012 * (noise3(c * 3, u * 5, s * 3) - 0.5);
        const r = 0.108 + 0.045 * u + folds;
        return [r * c * 1.02 + 0.005 * (1 - u), -0.028 - u * 0.15 - 0.012 * c, r * s * 0.92];
      },
      32,
      48,
    );
    addMesh(head, scarf, surface('cloth', options.scarf));
  }
  if (options.hat === 'brim') addBrimHat(head, options.hatTint ?? [0.17, 0.1, 0.06]);
  if (options.hat === 'colander') {
    const dome = parametric(
      (u, v) => {
        const a = v * 2 * PI;
        const r = Math.sin((u * PI) / 2);
        const y = 0.045 + 0.115 * Math.cos((u * PI) / 2);
        return [0.128 * r * Math.cos(a), y, 0.112 * r * Math.sin(a)];
      },
      20,
      40,
    );
    const metal = surface('colander', [0.55, 0.55, 0.54], { wear: 0.25 });
    addMesh(head, dome, metal, [-0.004, 0, 0], [0, 0, 0.05]);
    addMesh(
      head,
      torus(0.122, 0.005, 36, 6),
      chrome,
      [-0.004, 0.045, 0],
      [PI / 2, 0, 0],
      [1.05, 0.92, 1],
    );
  }
  if (options.hat === 'wrap') {
    const wrap = parametric(
      (u, v) => {
        const a = v * 2 * PI;
        const c = Math.cos(a);
        const s = Math.sin(a);
        const t = u * PI * 0.47;
        const r = 0.121 + 0.007 * Math.sin(u * 26 + c * 3) + 0.006 * noise3(c * 4, u * 8, s * 4);
        return [
          r * Math.sin(t) * c - 0.012,
          0.045 + r * 1.02 * Math.cos(t),
          r * Math.sin(t) * s * 0.9,
        ];
      },
      36,
      44,
    );
    addMesh(head, wrap, surface('cloth', options.hatTint ?? [0.5, 0.42, 0.3], { wear: 0.3 }));
  }
}

function addBrimHat(head: THREE.Object3D, tint: Vec3) {
  const profile: [number, number][] = [
    [0.001, 0.205],
    [0.06, 0.215],
    [0.088, 0.2],
    [0.1, 0.13],
    [0.106, 0.07],
    [0.115, 0.064],
    [0.17, 0.068],
    [0.215, 0.078],
    [0.218, 0.074],
  ];
  const hat = parametric(
    (u, v) => {
      const a = v * 2 * PI;
      let [r, y] = alongProfile(profile, u);
      const brim = Math.max(0, (r - 0.11) / 0.1);
      y += brim * (0.03 * Math.cos(a * 2 + PI) - 0.012);
      // Piega centrale della cupola.
      if (u < 0.25) y -= 0.026 * Math.exp(-(((r * Math.sin(a)) / 0.03) ** 2));
      return [r * Math.cos(a) * 1.08, y, r * Math.sin(a) * 0.94];
    },
    48,
    60,
  );
  addMesh(head, hat, surface('leather', tint), [-0.004, -0.012, 0], [0, 0, -0.06]);
  addMesh(
    head,
    torus(0.106, 0.007, 32, 6),
    palette.dark,
    [-0.004, 0.07, 0],
    [PI / 2, 0, 0],
    [1.08, 0.94, 1.6],
  );
}
