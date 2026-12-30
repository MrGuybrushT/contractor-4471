// @ts-nocheck: vedi materials.ts
import * as THREE from 'three/webgpu';
import type { Mats } from './materials';
import { FALL } from '../sim/prologue';
import { SHOT } from '../sim/raid';
import type { World } from '../sim/world';

/** Il gancio dei fratelli Sbrega: argano sul tetto, cavo e uncino. Lo stesso ferro che poi venderanno. */
export function createHookView(scene: THREE.Scene, M: Mats, car: THREE.Group, rope0 = { r: 0.017, colour: null }) {
  const iron = M.flat(0x2a1a10, 0.9, 0.3), steel = M.flat(0x6f6b62, 0.4, 0.7), H = Math.PI / 2, V = THREE.Vector3, MUZZLE = new V(0.42, 1.64, 0);
  const on = (geo, m, x, y, z, rx = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, 0, rz); o.castShadow = o.receiveShadow = true; car.add(o); }, rod = (r, l, n = 12) => new THREE.CylinderGeometry(r, r, l, n);
  for (const z of [-0.17, 0.17]) { on(rod(0.025, 0.36), iron, -0.32, 1.5, z); on(rod(0.022, 0.3), iron, 0, 1.48, z); on(new THREE.CylinderGeometry(0.13, 0.13, 0.02, 20), steel, -0.32, 1.64, z * 0.8, H); }
  on(rod(0.085, 0.26, 18), steel, -0.32, 1.64, 0, H); on(rod(0.05, 0.86, 16), iron, 0, 1.64, 0, 0, H); on(rod(0.065, 0.1, 16), steel, 0.4, 1.64, 0, 0, H);
  const hook = new THREE.Group(); scene.add(hook); { const put = (geo, x, y, z, ry, rz) => { const o = new THREE.Mesh(geo, steel); o.position.set(x, y, z); o.rotation.set(0, ry, rz); o.castShadow = true; hook.add(o); }; put(rod(0.024, 0.34, 8), 0, 0, 0, 0, H); for (let i = 0; i < 4; i++) { const g = new THREE.Group(); g.rotation.x = i * H; const t = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.02, 6, 10, Math.PI * 0.8), steel); t.position.set(0.15, 0.11, 0); t.rotation.z = -H; t.castShadow = true; g.add(t); hook.add(g); } }
  const N = 14, rope = new THREE.InstancedMesh(rod(rope0.r, 1, 6), rope0.colour === null ? iron : M.flat(rope0.colour, 0.8), N); rope.castShadow = true; rope.frustumCulled = false; scene.add(rope);
  const a = new V(), b = new V(), p = new V(), q = new V(), d = new V(), up = new V(0, 1, 0), quat = new THREE.Quaternion(), size = new V(), mx = new THREE.Matrix4(), let0 = new V();
  const set = (phase: World['raid']['phase'], t: number, crate: THREE.Object3D) => {
      const reel = phase === 'fuga' ? (t - FALL * 0.55) / 0.7 : 0; car.updateWorldMatrix(true, true); a.copy(MUZZLE).applyMatrix4(car.matrixWorld); crate.updateWorldMatrix(true, false); b.setFromMatrixPosition(crate.matrixWorld);
      // in canna finché non serve; poi vola, morde, tira e si riavvolge
      let sag = 0; const live = phase === 'gancio' || phase === 'teso' || (phase === 'fuga' && reel < 1);
      if (phase === 'gancio') { const f = Math.min(1, t / SHOT); sag = -0.25 * Math.sin(f * Math.PI); b.lerpVectors(a, b, f); } else if (phase === 'teso') sag = Math.max(0, 0.9 - a.distanceTo(b) * 0.09); else if (phase === 'fuga') { if (reel <= 0) let0.copy(b); else { b.lerpVectors(let0, a, reel); sag = 0.3; } }
      rope.visible = live; hook.visible = phase !== 'attesa' && phase !== 'finita';
      if (!live) { hook.position.copy(MUZZLE).applyMatrix4(car.matrixWorld); hook.quaternion.setFromRotationMatrix(car.matrixWorld); return; }
      hook.position.copy(b); if (phase !== 'gancio') hook.position.addScaledVector(d.copy(a).sub(b).normalize(), 0.36); hook.quaternion.setFromUnitVectors(new V(1, 0, 0), d.copy(phase === 'gancio' ? b : hook.position).sub(a).normalize());
      const at = (f, o) => { o.lerpVectors(a, hook.position, f); o.y = Math.max(0.06, o.y - sag * 4 * f * (1 - f)); return o; };
      for (let i = 0; i < N; i++) { at(i / N, p); at((i + 1) / N, q); d.copy(q).sub(p); const l = Math.max(1e-3, d.length()); quat.setFromUnitVectors(up, d.divideScalar(l)); rope.setMatrixAt(i, mx.compose(p.add(q).multiplyScalar(0.5), quat, size.set(1, l * 1.02, 1))); } rope.instanceMatrix.needsUpdate = true;
  };
  /** Vanno chiamati dopo aver posato le auto e la cassa. */
  return { set, update(w: World, crate: THREE.Object3D) { set(w.raid.phase, w.raid.t, crate); } };
}
