// @ts-nocheck: vedi materials.ts
import * as THREE from 'three/webgpu';
import type { Mats } from './materials';
import type { World } from '../sim/world';

/** La barra tra il fuoristrada e la carcassa: due tubi a V, dal gancio ai due angoli. */
export function createTowView(scene: THREE.Scene, M: Mats) {
  const iron = M.flat(0x2a1a10, 0.9, 0.3), bars = [-1, 1].map(() => { const o = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1, 8), iron); o.castShadow = true; o.visible = false; scene.add(o); return o; });
  const a = new THREE.Vector3(), b = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  return {
    update(w: World, p: { x: number; y: number; z: number; yaw: number }) {
      const t = w.job.tow; bars.forEach((o, i) => {
        if (!(o.visible = !!t)) return; const h = t.body, c = Math.cos(h.yaw), s = Math.sin(h.yaw), l = t.end * (h.hl - 0.12), k = (i ? 1 : -1) * h.hw * 0.5;
        a.set(p.x - Math.cos(p.yaw) * 2.35, p.y + 0.55, p.z + Math.sin(p.yaw) * 2.35); b.set(h.x + c * l + s * k, w.ground(h.x, h.z) + 0.42, h.z - s * l + c * k);
        o.position.copy(a).add(b).multiplyScalar(0.5); b.sub(a); o.scale.set(1, b.length(), 1); o.quaternion.setFromUnitVectors(up, b.normalize());
      });
    },
  };
}
