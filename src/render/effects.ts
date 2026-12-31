// @ts-nocheck: vedi materials.ts
import * as THREE from 'three/webgpu';
import * as T from 'three/tsl';
import type { World } from '../sim/world';

const PUFFS = 140, MARKS = 1400;

/** Polvere e fumo delle ruote, segni neri sull'asfalto, schegge degli urti. */
export function createEffects(scene: THREE.Scene, world: World) {
  const g = new THREE.PlaneGeometry(1, 1), look = new Float32Array(PUFFS * 4), m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }), I = new THREE.InstancedMesh(g, m, PUFFS), at = new THREE.InstancedBufferAttribute(look, 4);
  g.setAttribute('aspetto', at); at.setUsage(THREE.DynamicDrawUsage); I.frustumCulled = false; I.layers.set(1); I.renderOrder = 5;
  { const a = T.attribute('aspetto', 'vec4'), d = T.length(T.uv().sub(0.5)).mul(2), n = T.sin(T.uv().x.mul(9).add(a.z.mul(20))).mul(T.sin(T.uv().y.mul(8).sub(a.z.mul(13)))).mul(0.16); m.colorNode = T.mix(T.mix(T.vec3(0.30, 0.23, 0.14), T.vec3(0.42, 0.40, 0.36), a.y).mul(a.w), T.vec3(0.2, 1.1, 0.16).mul(a.w.mul(0.75).add(0.03)), T.step(2, a.y)); m.opacityNode = T.smoothstep(1, 0.1, d.add(n)).mul(a.x); }
  scene.add(I);
  const puffs = Array.from({ length: PUFFS }, () => ({ life: 0, max: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, size: 1, grow: 1, a: 0, smoke: 0, seed: Math.random(), rot: 0 }));
  let next = 0, light = 1;
  const puff = (o) => { Object.assign(puffs[next], o, { life: o.max, seed: Math.random(), rot: Math.random() * 6 }); next = (next + 1) % PUFFS; };

  const pos = new Float32Array(MARKS * 12), al = new Float32Array(MARKS * 4), idx = []; for (let i = 0; i < MARKS; i++) idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3);
  const sg = new THREE.BufferGeometry(), pa = new THREE.BufferAttribute(pos, 3), aa = new THREE.BufferAttribute(al, 1); sg.setAttribute('position', pa); sg.setAttribute('forza', aa); sg.setIndex(idx); pa.setUsage(THREE.DynamicDrawUsage); aa.setUsage(THREE.DynamicDrawUsage);
  const sm = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, side: THREE.DoubleSide }); sm.colorNode = T.vec3(0.012, 0.011, 0.01); sm.opacityNode = T.attribute('forza', 'float'); const S = new THREE.Mesh(sg, sm); S.frustumCulled = false; S.layers.set(1); scene.add(S);
  let mark = 0; const last = [null, null, null, null], mx = new THREE.Matrix4(), q = new THREE.Quaternion(), qz = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1);
  let due = 0;
  return {
    count: () => puffs.reduce((n, o) => n + (o.life > 0 ? 1 : 0), 0),
    night(n: number) { light = 1.5 * 0.08 ** n; },
    update(cam: THREE.Camera, dt: number) {
      const { car } = world, b = car.body, c = Math.cos(b.yaw), k = Math.sin(b.yaw), L = car.spec.wheelbase / 2, W = car.spec.track / 2; due += dt;
      for (let i = 0; i < 4; i++) {
        if (last[i] && Math.hypot(b.x - last[i][7], b.z - last[i][8]) > 6) last[i] = null;
        const slip = car.slip[i < 2 ? 0 : 1], l = i < 2 ? L : -L, t = i % 2 ? W : -W, x = b.x + c * l + k * t, z = b.z - k * l + c * t, y = world.ground(x, z);
        if (slip > 0.25 && y < 0.3) {
          const nx = k * 0.11, nz = c * 0.11, was = last[i], e = [x - nx, y + 0.015, z - nz, x + nx, y + 0.015, z + nz, slip * 0.55];
          if (was && Math.hypot(x - was[6 + 1], z - was[8]) > 0.22) { pos.set([...was.slice(0, 6), ...e.slice(0, 6)], mark * 12); al.set([was[6], was[6], e[6], e[6]], mark * 4); mark = (mark + 1) % MARKS; pa.needsUpdate = aa.needsUpdate = true; last[i] = [...e, x, z]; } else if (!was) last[i] = [...e, x, z];
        } else last[i] = null;
        if (due > 0.03 && (i > 1 || slip > 0.5)) { const force = Math.max(slip, Math.min(0.22, car.speed / 110)); if (car.grounded && force > 0.1 && car.speed > 1.5 && Math.random() < force * 1.3) puff({ x, y: y + 0.15, z, vx: b.vx * 0.25 + (Math.random() - 0.5) * 1.5, vy: 0.4 + Math.random() * 0.7, vz: b.vz * 0.25 + (Math.random() - 0.5) * 1.5, size: 0.5, grow: 1.6 + slip * 1.8, a: 0.10 + slip * 0.26, smoke: slip > 0.4 ? 0.8 : 0.1, max: 0.8 + slip * 0.9 }); }
      }
      if (due > 0.03) due = 0;
      puffs.forEach((o, i) => { o.life -= dt; const v = o.life > 0; if (v) { o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; o.vx *= 1 - 1.5 * dt; o.vz *= 1 - 1.5 * dt; o.size += o.grow * dt; } const f = v ? o.life / o.max : 0; look.set([o.a * f * Math.min(1, (1 - f) * 8), o.smoke, o.seed, light], i * 4); q.copy(cam.quaternion).multiply(qz.setFromAxisAngle(Z, o.rot)); mx.compose(p.set(o.x, v ? o.y : -90, o.z), q, s.setScalar(v ? o.size : 0.001)); I.setMatrixAt(i, mx); });
      I.instanceMatrix.needsUpdate = true; at.needsUpdate = true;
    },
    /** Colonna di fumo nero, uno sbuffo alla volta. */
    smoke(x: number, y: number, z: number, big: number) { puff({ x: x + (Math.random() - 0.5) * 1.4, y, z: z + (Math.random() - 0.5) * 1.4, vx: 0.5, vy: 1.6 + big * 1.5, vz: 0.2, size: 0.9 + big, grow: 1.3 + big, a: 0.32 + big * 0.2, smoke: -0.6, max: 2.6 + big }); },
    /** Fumo sottile da un cofano: sale in fretta, o chi guida non vede più la strada. */
    fume(x: number, y: number, z: number) { puff({ x: x + (Math.random() - 0.5) * 0.6, y, z: z + (Math.random() - 0.5) * 0.6, vx: 0.3, vy: 3.4, vz: 0.2, size: 0.35, grow: 1.1, a: 0.6, smoke: -1.9, max: 1.7 }); },
    /** Scia del reattore: verde, bassa, e di notte si vede da sola. */
    glow(x: number, y: number, z: number) { puff({ x: x + (Math.random() - 0.5) * 0.7, y, z: z + (Math.random() - 0.5) * 0.7, vx: 0, vy: 0.25, vz: 0, size: 0.75, grow: 0.9, a: 0.55, smoke: 3, max: 2.6 }); },
    burst(x: number, y: number, z: number, power: number) { for (let i = 0; i < Math.min(12, 2 + power); i++) puff({ x, y, z, vx: (Math.random() - 0.5) * 4, vy: Math.random() * 2, vz: (Math.random() - 0.5) * 4, size: 0.35, grow: 2.2, a: Math.min(0.4, 0.08 + power * 0.03), smoke: 0.15, max: 0.9 }); },
  };
}
