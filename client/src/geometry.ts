import * as THREE from 'three';
import { noise3 } from '../../sim/noise.ts';
import type { Surface } from './render/surfaces.ts';

/** Costruttori di geometrie. Tutti i modelli del gioco nascono da qui: nessun file importato. */
export type Vec3 = readonly [number, number, number];

export const PI = Math.PI;

export function addMesh(
  parent: THREE.Object3D,
  geometry: THREE.BufferGeometry,
  surface: Surface,
  position: Vec3 = [0, 0, 0],
  rotation: Vec3 = [0, 0, 0],
  scale: Vec3 = [1, 1, 1],
): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry);
  mesh.userData.surface = surface;
  mesh.position.set(...position);
  mesh.rotation.set(...rotation);
  mesh.scale.set(...scale);
  parent.add(mesh);
  return mesh;
}

export function addGroup(
  parent: THREE.Object3D,
  position: Vec3 = [0, 0, 0],
  rotation: Vec3 = [0, 0, 0],
  scale = 1,
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(...position);
  group.rotation.set(...rotation);
  group.scale.setScalar(scale);
  parent.add(group);
  return group;
}

export const cylinder = (top: number, bottom: number, height: number, sides = 24, open = false) =>
  new THREE.CylinderGeometry(top, bottom, height, sides, 1, open);

export const sphere = (radius: number, width = 24, height = 16) =>
  new THREE.SphereGeometry(radius, width, height);

export const torus = (radius: number, tube: number, segments = 40, sides = 10) =>
  new THREE.TorusGeometry(radius, tube, sides, segments);

export const lathe = (profile: readonly (readonly [number, number])[], segments = 32) =>
  new THREE.LatheGeometry(
    profile.map(([x, y]) => new THREE.Vector2(x, y)),
    segments,
  );

/** Parallelepipedo con spigoli smussati, centrato nell'origine. */
export function roundedBox(width: number, height: number, depth: number, bevel = 0.02) {
  const x = width / 2 - bevel;
  const y = height / 2 - bevel;
  const shape = new THREE.Shape();
  shape.moveTo(-x, -y);
  shape.lineTo(x, -y);
  shape.lineTo(x, y);
  shape.lineTo(-x, y);
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.001, depth - 2 * bevel),
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 2,
  });
  geometry.translate(0, 0, -(depth - 2 * bevel) / 2);
  return geometry;
}

/** Sposta ogni vertice e ricalcola le normali. */
export function deform<T extends THREE.BufferGeometry>(
  geometry: T,
  move: (v: THREE.Vector3) => void,
) {
  const position = geometry.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    v.fromBufferAttribute(position, i);
    move(v);
    position.setXYZ(i, v.x, v.y, v.z);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** Superficie parametrica: `point` riceve u e v tra 0 e 1. */
export function parametric(point: (u: number, v: number) => Vec3, uSteps: number, vSteps: number) {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= uSteps; i++)
    for (let j = 0; j <= vSteps; j++) {
      positions.push(...point(i / uSteps, j / vSteps));
      uvs.push(i / uSteps, j / vSteps);
    }
  for (let i = 0; i < uSteps; i++)
    for (let j = 0; j < vSteps; j++) {
      const a = i * (vSteps + 1) + j;
      const b = a + vSteps + 1;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  for (let i = 0; i <= uSteps; i++)
    joinNormals(geometry, i * (vSteps + 1), (i + 1) * (vSteps + 1) - 1);
  for (let j = 0; j <= vSteps; j++) joinNormals(geometry, j, uSteps * (vSteps + 1) + j);
  return geometry;
}

/** Dove la superficie si richiude, i due bordi devono avere la stessa normale. */
function joinNormals(geometry: THREE.BufferGeometry, a: number, b: number) {
  const { position, normal } = geometry.attributes;
  const pa = new THREE.Vector3().fromBufferAttribute(position, a);
  const pb = new THREE.Vector3().fromBufferAttribute(position, b);
  if (pa.distanceToSquared(pb) > 1e-10) return;
  const sum = new THREE.Vector3().fromBufferAttribute(normal, a);
  sum.add(new THREE.Vector3().fromBufferAttribute(normal, b));
  // Due facce opposte, come nelle punte: non c'è una normale da condividere.
  if (sum.lengthSq() < 1e-6) return;
  sum.normalize();
  normal.setXYZ(a, sum.x, sum.y, sum.z);
  normal.setXYZ(b, sum.x, sum.y, sum.z);
}

/** Interpola un profilo a spezzata: `t` tra 0 e 1. */
export function alongProfile(profile: readonly (readonly [number, number])[], t: number) {
  const k = t * (profile.length - 1);
  const i = Math.min(profile.length - 2, Math.floor(k));
  const f = k - i;
  const [a, b] = [profile[i], profile[i + 1]];
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f] as const;
}

export interface TubeOptions {
  segments?: number;
  sides?: number;
  /** Estremità arrotondate (predefinito) o aperte. */
  capped?: boolean;
  /** Ampiezza e frequenza delle pieghe, per tessuti e manicotti. */
  wrinkles?: number;
  wrinkleFrequency?: number;
}

/** Tubo a raggio variabile lungo una curva: braccia, cavi, pali, dita. */
export function tube(points: readonly Vec3[], radii: readonly number[], options: TubeOptions = {}) {
  const { segments = 24, sides = 14, capped = true, wrinkles = 0, wrinkleFrequency = 38 } = options;
  const curve = new THREE.CatmullRomCurve3(
    points.map((p) => new THREE.Vector3(...p)),
    false,
    'centripetal',
  );
  const frames = curve.computeFrenetFrames(segments, false);
  const length = curve.getLength();
  const last = radii.length - 1;
  // Le estremità hanno anelli propri: con anelli equidistanti la punta sarebbe lunga quanto un passo.
  const capRings = capped ? Math.min(2, Math.floor((segments - 1) / 2)) : 0;
  const place = (ring: number): number => {
    const inner = segments - 2 * capRings;
    const cap = (radius: number) => Math.min(0.2, radius / length);
    const [start, end] = [cap(radii[0]), 1 - cap(radii[last])];
    if (!capRings) return ring / segments;
    if (ring < capRings) return (start * ring * 0.6) / capRings;
    if (ring > segments - capRings) return 1 - ((1 - end) * (segments - ring) * 0.6) / capRings;
    return start + ((end - start) * (ring - capRings)) / inner;
  };
  return parametric(
    (step, v) => {
      const u = place(Math.round(step * segments));
      const p = curve.getPointAt(u);
      const t = Math.min(last - 1e-6, u * last);
      const a = Math.floor(t);
      let r = radii[a] + (radii[a + 1] - radii[a]) * (t - a);
      if (capped) {
        const edge = Math.min(u, 1 - u) * length;
        if (edge < r) r *= Math.sqrt(Math.max(0, 1 - (1 - edge / r) ** 2));
      }
      const angle = v * 2 * PI;
      if (wrinkles) {
        const fold = Math.sin(u * (wrinkleFrequency + Math.sin(angle + 1) * 2.2)) * 0.5;
        // Coseno e seno, non l'angolo: il tubo deve richiudersi senza fessure.
        const n = noise3(
          p.x * 14 + 1.5 * Math.cos(angle),
          p.y * 14,
          p.z * 14 + 1.5 * Math.sin(angle),
        );
        r *= 1 + wrinkles * (fold + n - 0.5);
      }
      const n = frames.normals[Math.round(u * segments)];
      const b = frames.binormals[Math.round(u * segments)];
      const c = r * Math.cos(angle);
      const s = r * Math.sin(angle);
      return [p.x + c * n.x + s * b.x, p.y + c * n.y + s * b.y, p.z + c * n.z + s * b.z];
    },
    segments,
    sides,
  );
}
