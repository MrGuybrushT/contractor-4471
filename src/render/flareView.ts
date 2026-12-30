// @ts-nocheck: vedi materials.ts
import * as THREE from 'three/webgpu';
import * as T from 'three/tsl';
import type { Heading } from '../sim/route';

const PUFFS = 34, TOP = 46;
/** Fumogeno sulla meta: una colonna più alta dei tetti. Nessuna luce, un disegno solo; da vicino si dirada, perché lì serve vedere dove si parcheggia. */
export function createFlareView(scene: THREE.Scene) {
  const one = new THREE.PlaneGeometry(1, 1), n = PUFFS * 4, pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), seat = new Float32Array(n * 2), idx = [];
  for (let i = 0; i < PUFFS; i++) { for (let k = 0; k < 4; k++) { const q = i * 4 + k; pos.set([one.attributes.position.getX(k), one.attributes.position.getY(k), 0], q * 3); uv.set([one.attributes.uv.getX(k), one.attributes.uv.getY(k)], q * 2); seat.set([i / PUFFS, (i * 0.618) % 1], q * 2); } idx.push(i * 4, i * 4 + 2, i * 4 + 1, i * 4 + 2, i * 4 + 3, i * 4 + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('posto', new THREE.BufferAttribute(seat, 2)); g.setIndex(idx);
  const base = T.uniform(new THREE.Vector3()), clock = T.uniform(0), light = T.uniform(1), thick = T.uniform(0), wide = T.uniform(1), s = T.attribute('posto', 'vec2'), up = T.fract(s.x.add(clock)), size = up.mul(5.5).add(2.2).mul(wide);
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }); m.fog = false;
  // sale, si allarga e piega un po' col vento
  const mid = base.add(T.vec3(up.mul(up).mul(7).add(T.sin(up.mul(11).add(s.y.mul(6))).mul(up).mul(1.3)), up.mul(TOP).add(2.5), up.mul(up).mul(3)));
  m.positionNode = mid.add(T.cameraWorldMatrix.mul(T.vec4(T.positionGeometry.xy.mul(size), 0, 0)).xyz);
  const d = T.length(T.uv().sub(0.5)).mul(2), lump = T.sin(T.uv().x.mul(8).add(s.y.mul(20))).mul(T.sin(T.uv().y.mul(7).sub(s.y.mul(13)))).mul(0.18);
  m.colorNode = T.mix(T.vec3(0.95, 0.06, 0.34), T.vec3(1, 0.3, 0.55), T.uv().y).mul(light);
  m.opacityNode = T.smoothstep(1, 0.1, d.add(lump)).mul(T.smoothstep(0, 0.06, up)).mul(T.smoothstep(1, 0.55, up)).mul(thick);
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.layers.set(1); o.renderOrder = 4; o.visible = false; scene.add(o); let ink = 0;
  return {
    night(n: boolean) { light.value = n ? 0.3 : 1; },
    update(to: Heading | null, me: { x: number; z: number }, dt: number) {
      clock.value = (clock.value + dt * 0.045) % 1; const on = to && !to.moving; if (on) { if (base.value.x !== to.x || base.value.z !== to.z) ink = 0; base.value.set(to.x, 0, to.z); }
      const far = on ? Math.hypot(to.x - me.x, to.z - me.z) : 0, k = Math.max(0, Math.min(1, (far - 16) / 34)); ink += ((on ? k * 0.8 : 0) - ink) * Math.min(1, dt * 3); thick.value = ink; wide.value = Math.max(1, Math.min(2.2, far / 75)); /* da lontano la nebbia se la mangia: si allarga */ o.visible = ink > 0.01;
    },
  };
}
