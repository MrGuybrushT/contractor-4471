import * as THREE from 'three';
import { HOT } from '../../../sim/car.ts';
import { MODELS, type ModelId } from '../../../sim/models.ts';
import {
  PI,
  addGroup,
  addMesh,
  cylinder,
  lathe,
  roundedBox,
  sphere,
  tube,
  type Vec3,
} from '../geometry.ts';
import { surface } from '../render/surfaces.ts';
import { addBolts } from './fittings.ts';
import { palette } from './palette.ts';
import { addHand } from './person.ts';

export const STEERING: Vec3 = [0.37, 1, -0.34];
/** Inclinazione del piantone. */
export const STEERING_TILT = 0.42;
/** Raggio della corona: le mani stanno lì, qualunque cosa faccia da volante. */
export const RIM_RADIUS = 0.165;

export type Measure = 'speed' | 'fuel' | 'heat';

/** Calore a cui la lancetta della temperatura arriva in fondo. */
export const FULL_HEAT = 1.2;
/** Corsa della lancetta tonda, in radianti da fondo scala a fondo scala. */
const NEEDLE_TRAVEL = 4.4;
/** Parte della larghezza percorsa dall'indice di uno strumento a nastro. */
const STRIP_TRAVEL = 0.84;

interface Dial {
  measure: Measure;
  shape: 'round' | 'strip';
  at: Vec3;
  /** Raggio, oppure larghezza del nastro. */
  size: number;
  tilt: number;
}

/** Lancetta pronta da montare: `move` la porta a un valore tra 0 e 1. */
export interface Gauge {
  measure: Measure;
  needle: THREE.Group;
  position: Vec3;
  tilt: number;
  move: (needle: THREE.Group, value: number) => void;
}

export interface Cockpit {
  body: THREE.Group;
  gauges: Gauge[];
}

/** Il tachimetro sta dietro la metà alta del volante, dove le braccia non arrivano. */
const DIALS: Record<ModelId, readonly Dial[]> = {
  vedova: [
    { measure: 'speed', shape: 'round', at: [0.435, 1.075, STEERING[2]], size: 0.066, tilt: 0.3 },
    { measure: 'fuel', shape: 'round', at: [0.43, 1.0, 0.12], size: 0.052, tilt: 0.25 },
    { measure: 'heat', shape: 'round', at: [0.43, 1.0, 0.25], size: 0.052, tilt: 0.25 },
  ],
  cavalletta: [
    { measure: 'speed', shape: 'round', at: [0.43, 1.085, STEERING[2]], size: 0.078, tilt: 0.3 },
    { measure: 'fuel', shape: 'round', at: [0.44, 1.05, 0.1], size: 0.046, tilt: 0.35 },
    { measure: 'heat', shape: 'round', at: [0.44, 1.05, 0.22], size: 0.046, tilt: 0.35 },
  ],
  mulo: [
    { measure: 'speed', shape: 'strip', at: [0.455, 1.075, STEERING[2]], size: 0.22, tilt: 0.25 },
    { measure: 'fuel', shape: 'strip', at: [0.455, 1.06, 0.2], size: 0.24, tilt: 0.25 },
    { measure: 'heat', shape: 'strip', at: [0.455, 0.975, 0.2], size: 0.24, tilt: 0.25 },
  ],
};
/** Altezza di un nastro rispetto alla larghezza. */
const STRIP_HEIGHT = 0.29;

const DASHBOARDS: Record<ModelId, (car: THREE.Object3D) => void> = {
  vedova: addSaloonDash,
  cavalletta: addBareDash,
  mulo: addTruckDash,
};

/** Cruscotto e strumenti: ciò che chi guida ha davanti, diverso per ogni auto. */
export function buildCockpit(id: ModelId): Cockpit {
  const body = new THREE.Group();
  // Paratia: senza, tra i piedi si vedrebbero le ruote.
  addMesh(body, roundedBox(0.04, 0.52, 1.34, 0.01), palette.iron, [0.7, 0.72, 0]);
  const column: Vec3[] = [
    [0.39, 0.99, STEERING[2]],
    [0.6, 0.93, STEERING[2]],
  ];
  addMesh(body, tube(column, [0.026, 0.03], { segments: 6, sides: 10 }), palette.iron);
  DASHBOARDS[id](body);
  const gauges = DIALS[id].map((dial): Gauge => {
    const { measure, shape, at, size, tilt } = dial;
    // Il quadrante guarda chi guida, cioè verso -X.
    const facing = addGroup(addGroup(body, at, [0, -PI / 2, 0]), [0, 0, 0], [-tilt, 0, 0]);
    const scale = scaleOf(measure, id);
    if (shape === 'round') addRoundDial(facing, size, scale, id);
    else addStripDial(facing, size, scale);
    return {
      measure,
      position: at,
      tilt,
      needle: shape === 'round' ? buildNeedle(size) : buildPointer(size),
      move:
        shape === 'round'
          ? (needle, value) => (needle.rotation.z = NEEDLE_TRAVEL * (0.5 - value))
          : (needle, value) => (needle.position.x = size * STRIP_TRAVEL * (value - 0.5)),
    };
  });
  return { body, gauges };
}

/** Berlina: pelle, legno e l'idea di un certo benessere. */
function addSaloonDash(car: THREE.Object3D) {
  const leather = surface('leather', [0.1, 0.062, 0.042]);
  addMesh(car, roundedBox(0.24, 0.17, 1.3, 0.05), leather, [0.58, 0.985, 0]);
  addMesh(car, roundedBox(0.05, 0.05, 1.28, 0.02), palette.woodDark, [0.46, 0.92, 0]);
  // Vano portaoggetti, chiuso da prima.
  addMesh(car, roundedBox(0.012, 0.085, 0.26, 0.006), palette.woodDark, [0.457, 0.99, 0.46]);
  addMesh(car, sphere(0.011, 12, 8), palette.chrome, [0.447, 1.01, 0.46]);
}

/** Sportiva: un tubo, una lamiera e gli strumenti avvitati dove c'era posto. */
function addBareDash(car: THREE.Object3D) {
  const { steel, iron, yellow, red } = palette;
  const bar: Vec3[] = [
    [0.6, 0.94, -0.66],
    [0.53, 1, -0.5],
    [0.53, 1, 0.5],
    [0.6, 0.94, 0.66],
  ];
  addMesh(car, tube(bar, [0.024, 0.024], { segments: 24, sides: 10 }), iron);
  // Lamiera piegata sotto il tubo, con i fori di quando era un cartello.
  addMesh(car, roundedBox(0.012, 0.12, 0.44, 0.004), steel, [0.5, 0.955, 0.2], [0, 0, -0.2]);
  addMesh(car, roundedBox(0.013, 0.025, 0.44, 0.004), yellow, [0.488, 0.902, 0.2], [0, 0, -0.2]);
  addBolts(
    car,
    [-0.005, 0.405].map((z): Vec3 => [0.492, 0.985, z]),
    'x',
  );
  // Interruttori: uno è l'accensione, gli altri fanno compagnia.
  [0.06, 0.12, 0.18, 0.24].forEach((z, i) => {
    addMesh(car, cylinder(0.011, 0.011, 0.02, 12).rotateZ(PI / 2), iron, [0.487, 0.945, z]);
    const lever = cylinder(0.004, 0.006, 0.035, 8);
    addMesh(car, lever, i ? steel : red, [0.472, 0.945, z], [0, 0, PI / 2 + (i % 2 ? 0.5 : -0.5)]);
  });
  // Staffe degli strumenti.
  for (const { at } of DIALS.cavalletta) {
    const stalk: Vec3[] = [
      [0.53, 1, at[2]],
      [at[0] + 0.05, at[1], at[2]],
    ];
    addMesh(car, tube(stalk, [0.012, 0.012], { segments: 4, sides: 8 }), steel);
  }
}

/** Da carico: lamiera verniciata, dritta come una fattura. */
function addTruckDash(car: THREE.Object3D) {
  const { cream, chrome, iron, dark } = palette;
  const paint = surface('paint', [0.05, 0.13, 0.33], { wear: 0.4, dust: 0.3 });
  addMesh(car, roundedBox(0.2, 0.25, 1.32, 0.02), paint, [0.585, 0.99, 0]);
  addMesh(car, roundedBox(0.02, 0.035, 1.3, 0.008), cream, [0.482, 0.888, 0]);
  addMesh(car, roundedBox(0.16, 0.02, 1.3, 0.008), iron, [0.6, 1.122, 0]);
  // Griglia dell'altoparlante: trasmette solo l'Ufficio.
  for (let i = 0; i < 6; i++)
    addMesh(car, roundedBox(0.008, 0.009, 0.2, 0.003), dark, [0.483, 0.955 + i * 0.023, 0.48]);
  for (const z of [-0.02, 0.03])
    addMesh(car, cylinder(0.014, 0.017, 0.03, 16).rotateZ(PI / 2), chrome, [0.472, 0.94, z]);
}

function addRoundDial(dial: THREE.Object3D, radius: number, scale: Scale, id: ModelId) {
  addMesh(
    dial,
    new THREE.CircleGeometry(radius * 0.96, 40),
    surface('dial', [1, 1, 1], { map: drawRound(scale) }),
  );
  // La cassa sporge dal cruscotto: lo strumento non deve affondarci dentro.
  const ring: [number, number][] = [
    [radius * 0.8, -0.09],
    [radius * 1.06, -0.06],
    [radius * 1.06, 0.004],
    [radius, 0.009],
    [radius * 0.93, 0.001],
  ];
  const metal = { vedova: palette.chrome, cavalletta: palette.yellow, mulo: palette.steel }[id];
  addMesh(dial, lathe(ring, 40).rotateX(PI / 2), metal);
}

function addStripDial(dial: THREE.Object3D, width: number, scale: Scale) {
  const height = width * STRIP_HEIGHT;
  addMesh(
    dial,
    roundedBox(width + 0.024, height + 0.024, 0.07, 0.006),
    palette.dark,
    [0, 0, -0.037],
  );
  addMesh(
    dial,
    new THREE.PlaneGeometry(width, height),
    surface('dial', [1, 1, 1], { map: drawStrip(scale) }),
  );
  for (const side of [-1, 1]) {
    const rail = roundedBox(width + 0.03, 0.008, 0.012, 0.003);
    addMesh(dial, rail, palette.chrome, [0, (side * (height + 0.012)) / 2, 0]);
    const post = roundedBox(0.008, height + 0.02, 0.012, 0.003);
    addMesh(dial, post, palette.chrome, [(side * (width + 0.018)) / 2, 0, 0]);
  }
}

const needleRed = () => surface('dial', [0.5, 0.03, 0.015]);

/** Punta verso l'alto e gira attorno a Z, come il quadrante. */
function buildNeedle(radius: number): THREE.Group {
  const needle = new THREE.Group();
  const shaft = roundedBox(0.005, radius * 0.85, 0.003, 0.001);
  addMesh(needle, shaft, needleRed(), [0, radius * 0.3, 0.005]);
  addMesh(needle, cylinder(0.008, 0.008, 0.006, 14), palette.dark, [0, 0, 0.005], [PI / 2, 0, 0]);
  return needle;
}

/** Indice verticale che scorre lungo il nastro. */
function buildPointer(width: number): THREE.Group {
  const pointer = new THREE.Group();
  const bar = roundedBox(0.005, width * STRIP_HEIGHT * 0.94, 0.003, 0.001);
  addMesh(pointer, bar, needleRed(), [0, 0, 0.004]);
  return pointer;
}

interface Scale {
  label: string;
  /** Tacche con il loro numero, da 0 a 1. */
  marks: { at: number; text: string }[];
  /** Zona rossa. */
  danger: readonly [number, number];
}

function scaleOf(measure: Measure, id: ModelId): Scale {
  if (measure === 'fuel')
    return {
      label: 'BENZINA',
      marks: ['0', '½', '1'].map((text, i) => ({ at: i / 2, text })),
      danger: [0, 0.2],
    };
  if (measure === 'heat')
    // Gradi verosimili: a motore spento 40, quando protesta 108.
    return {
      label: 'MOTORE °C',
      marks: [40, 80, 120].map((c) => ({ at: (c - 40) / 80 / FULL_HEAT, text: String(c) })),
      danger: [HOT / FULL_HEAT, 1],
    };
  const top = MODELS[id].gears[3] * 3.6;
  const step = top > 150 ? 40 : 20;
  const marks = Array.from({ length: Math.floor(top / step) + 1 }, (_, i) => ({
    at: (i * step) / top,
    text: String(i * step),
  }));
  return { label: 'km/h', marks, danger: [0.85, 1] };
}

const [PAPER, INK, ALARM] = ['#e6d6ac', '#1a1512', '#b3200f'];

function drawRound({ label, marks, danger }: Scale): THREE.CanvasTexture {
  const { ctx, texture } = createFace(512, 512);
  ctx.translate(256, 256);
  const angleOf = (at: number) => NEEDLE_TRAVEL * (at - 0.5) - PI / 2;
  ctx.strokeStyle = ALARM;
  ctx.lineWidth = 26;
  ctx.beginPath();
  ctx.arc(0, 0, 219, angleOf(danger[0]), angleOf(danger[1]));
  ctx.stroke();
  ctx.strokeStyle = INK;
  const tick = (at: number, inner: number, width: number) => {
    const [x, y] = [Math.cos(angleOf(at)), Math.sin(angleOf(at))];
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x * 232, y * 232);
    ctx.lineTo(x * inner, y * inner);
    ctx.stroke();
  };
  ctx.font = `${marks.length > 5 ? 52 : 64}px Oswald`;
  marks.forEach(({ at, text }, i) => {
    tick(at, 188, 13);
    if (marks[i + 1]) tick((at + marks[i + 1]!.at) / 2, 204, 7);
    ctx.fillText(text, Math.cos(angleOf(at)) * 148, Math.sin(angleOf(at)) * 148);
  });
  ctx.font = '50px Oswald';
  ctx.fillText(label, 0, 196);
  return texture;
}

function drawStrip({ label, marks, danger }: Scale): THREE.CanvasTexture {
  const [width, height] = [1024, Math.round(1024 * STRIP_HEIGHT)];
  const { ctx, texture } = createFace(width, height);
  const place = (at: number) => width * (0.5 + STRIP_TRAVEL * (at - 0.5));
  ctx.fillStyle = ALARM;
  ctx.fillRect(place(danger[0]), 0, place(danger[1]) - place(danger[0]), 34);
  ctx.fillStyle = INK;
  ctx.font = '96px Oswald';
  marks.forEach(({ at, text }, i) => {
    ctx.fillRect(place(at) - 6, 0, 12, 66);
    if (marks[i + 1]) ctx.fillRect(place((at + marks[i + 1]!.at) / 2) - 4, 0, 8, 44);
    ctx.fillText(text, place(at), 122);
  });
  ctx.font = '78px Oswald';
  ctx.fillText(label, width / 2, 236);
  return texture;
}

function createFace(width: number, height: number) {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [width, height];
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = INK;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return { ctx, texture };
}

/** Mani e avambracci, nelle stesse coordinate del volante. */
export function buildHands(): THREE.Group {
  const root = new THREE.Group();
  const glove = surface('leather', [0.24, 0.135, 0.07]);
  const sleeve = surface('cloth', [0.2, 0.17, 0.09], { wear: 0.5 });
  for (const side of [-1, 1] as const) {
    const angle = side < 0 ? PI - 0.35 : 0.35;
    const [x, y] = [Math.cos(angle) * RIM_RADIUS, Math.sin(angle) * RIM_RADIUS];
    const hand = addHand(root, glove, 1.05, side < 0 ? 1 : -1);
    // Dita in avanti sopra la corona, palmo verso il mozzo.
    const forward = new THREE.Vector3(-side * 0.25, 0.35, -0.9).normalize();
    const up = new THREE.Vector3(side * 0.9, 0.45, 0.2);
    up.addScaledVector(forward, -up.dot(forward)).normalize();
    const lateral = new THREE.Vector3().crossVectors(forward, up);
    hand.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(forward, up, lateral));
    hand.position.set(x, y, 0).addScaledVector(forward, -0.072).addScaledVector(up, 0.03);
    const wrist = hand.position.clone().addScaledVector(forward, -0.03);
    const arm: Vec3[] = [
      [wrist.x, wrist.y, wrist.z],
      [wrist.x + side * 0.03, wrist.y - 0.14, wrist.z + 0.06],
      [wrist.x + side * 0.03, wrist.y - 0.32, wrist.z + 0.08],
    ];
    addMesh(
      root,
      tube(arm, [0.036, 0.041, 0.045], {
        segments: 18,
        sides: 16,
        wrinkles: 0.13,
        wrinkleFrequency: 22,
      }),
      sleeve,
    );
  }
  return root;
}
