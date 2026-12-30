// @ts-nocheck: vedi materials.ts
import * as THREE from 'three/webgpu';
import * as T from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Tinta unita, senza texture e senza luce propria: il colore può stare nei vertici, e materiali diversi diventano un disegno solo. */
const plain = (m): boolean => m.isMeshStandardNodeMaterial && !m.isMeshPhysicalNodeMaterial && !m.map && !m.colorNode && !m.emissiveNode && !m.roughnessNode && !m.normalNode && !m.opacityNode && !m.maskNode && !m.transparent && m.side === THREE.FrontSide && m.emissive.getHex() === 0;
let paint = null;
const shared = () => { if (!paint) { paint = new THREE.MeshStandardNodeMaterial(); paint.colorNode = T.attribute('tinta', 'vec3'); const f = T.attribute('fini', 'vec2'); paint.roughnessNode = f.x; paint.metalnessNode = f.y; } return paint; };

const dye = (q, m) => { const n = q.attributes.position.count, c = new Float32Array(n * 3), f = new Float32Array(n * 2); for (let i = 0; i < n; i++) { m.color.toArray(c, i * 3); f[i * 2] = m.roughness; f[i * 2 + 1] = m.metalness; } q.setAttribute('tinta', new THREE.BufferAttribute(c, 3)); q.setAttribute('fini', new THREE.BufferAttribute(f, 2)); };
/** Le tinte unite del quartiere: stesso aspetto, un materiale solo. Restituisce quello con cui disegnare. */
export function tint(list: THREE.BufferGeometry[], m: THREE.Material): THREE.Material { if (!plain(m)) return m; for (const g of list) { for (const a of Object.keys(g.attributes)) if (a !== 'position' && a !== 'normal') g.deleteAttribute(a); dye(g, m); } return shared(); }

/** Fonde pezzi fermi in pochi oggetti, senza cambiarne l'aspetto. `to` è il riferimento in cui finiscono le posizioni. */
export function fuse(list: THREE.Mesh[], to: THREE.Object3D): THREE.Mesh[] {
  const by = new Map(); to.updateMatrixWorld(true); const inv = to.matrixWorld.clone().invert();
  for (const o of list) {
    const m = o.material, flat = plain(m), k = [flat ? 'tinta' : m.uuid, o.castShadow, o.receiveShadow].join(), q = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    for (const a of Object.keys(q.attributes)) if (!['position', 'normal', ...(flat ? [] : ['uv'])].includes(a)) q.deleteAttribute(a);
    if (flat) dye(q, m);
    by.has(k) || by.set(k, { o, m: flat ? shared() : m, l: [] }); by.get(k).l.push(q.applyMatrix4(o.matrixWorld).applyMatrix4(inv)); o.removeFromParent();
  }
  return [...by.values()].map(({ o, m, l }) => { const q = new THREE.Mesh(mergeGeometries(l), m); q.castShadow = o.castShadow; q.receiveShadow = o.receiveShadow; to.add(q); return q; });
}
