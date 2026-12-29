import * as THREE from 'three';
import { createMaterial, surfaceKey, type SharedUniforms, type Surface } from './surfaces.ts';

const materials = new Map<string, THREE.MeshStandardMaterial>();

/** Un materiale per tipo di superficie, condiviso da tutti gli oggetti. */
export function materialFor(surface: Surface, shared: SharedUniforms): THREE.MeshStandardMaterial {
  const key = surfaceKey(surface);
  let material = materials.get(key);
  if (!material) materials.set(key, (material = createMaterial(surface, shared)));
  return material;
}

/**
 * Fonde centinaia di pezzi in poche mesh, una per tipo di superficie.
 * Il risultato è espresso nelle coordinate di `root`.
 */
export function bake(root: THREE.Object3D, shared: SharedUniforms): THREE.Group {
  root.updateMatrixWorld(true);
  const toRoot = root.matrixWorld.clone().invert();
  const batches = new Map<string, THREE.Mesh[]>();
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    const key = surfaceKey(object.userData.surface);
    const batch = batches.get(key);
    if (batch) batch.push(object);
    else batches.set(key, [object]);
  });

  const result = new THREE.Group();
  for (const meshes of batches.values()) {
    const surface: Surface = meshes[0].userData.surface;
    const geometry = mergeGeometries(meshes, toRoot, !!surface.map);
    const mesh = new THREE.Mesh(geometry, materialFor(surface, shared));
    mesh.castShadow = !surface.glass && surface.kind !== 'lens' && !surface.map;
    mesh.receiveShadow = true;
    result.add(mesh);
  }
  return result;
}

function mergeGeometries(meshes: THREE.Mesh[], toRoot: THREE.Matrix4, withUv: boolean) {
  let vertices = 0;
  let indices = 0;
  for (const { geometry } of meshes) {
    vertices += geometry.attributes.position.count;
    indices += geometry.index?.count ?? geometry.attributes.position.count;
  }
  const position = new Float32Array(vertices * 3);
  const local = new Float32Array(vertices * 3);
  const normal = new Int16Array(vertices * 4);
  const tint = new Uint16Array(vertices * 4);
  const params = new Float32Array(vertices * 4);
  const uv = withUv ? new Float32Array(vertices * 2) : null;
  const index = new Uint32Array(indices);

  const matrix = new THREE.Matrix4();
  const normalMatrix = new THREE.Matrix3();
  const v = new THREE.Vector3();
  let base = 0;
  let cursor = 0;
  for (const { geometry, matrixWorld, userData } of meshes) {
    const s: Surface = userData.surface;
    matrix.multiplyMatrices(toRoot, matrixWorld);
    normalMatrix.getNormalMatrix(matrix);
    const source = geometry.attributes;
    const count = source.position.count;
    for (let i = 0; i < count; i++) {
      const at = base + i;
      v.fromBufferAttribute(source.position, i).toArray(local, at * 3);
      v.applyMatrix4(matrix).toArray(position, at * 3);
      v.fromBufferAttribute(source.normal, i).applyMatrix3(normalMatrix).normalize();
      normal.set([v.x * 32767, v.y * 32767, v.z * 32767, 0], at * 4);
      tint.set([...s.tint.map((c) => Math.min(1, c) * 65535), (s.outline / 255) * 65535], at * 4);
      params.set([s.seed, s.wear, s.dust, s.extra], at * 4);
      uv?.set([source.uv.getX(i), source.uv.getY(i)], at * 2);
    }
    // Una scala negativa rovescia le facce: si rimettono nel verso giusto.
    const mirrored = matrix.determinant() < 0;
    const total = geometry.index?.count ?? count;
    for (let i = 0; i < total; i++) {
      const from = mirrored ? i - (i % 3) + (2 - (i % 3)) : i;
      index[cursor++] = base + (geometry.index ? geometry.index.getX(from) : from);
    }
    base += count;
    geometry.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(position, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normal, 4, true));
  merged.setAttribute('aLocal', new THREE.BufferAttribute(local, 3));
  merged.setAttribute('aTint', new THREE.BufferAttribute(tint, 4, true));
  merged.setAttribute('aSurface', new THREE.BufferAttribute(params, 4));
  if (uv) merged.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  merged.setIndex(new THREE.BufferAttribute(index, 1));
  return merged;
}
