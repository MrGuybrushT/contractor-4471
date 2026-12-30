// @ts-nocheck: vedi materials.ts
import * as THREE from 'three/webgpu';
import type { Assets } from './assets';
import type { Mats } from './materials';
import { createCar, SEDAN } from '../sim/car';
import type { World } from '../sim/world';
import { createSedanView } from './sedanView';
import { BADGE, CAR_SALE, PAINTED, signTexture } from './signs';

/** L'auto rimessa a nuovo davanti a Bielle, col cartello sul tetto, e la matricola su quelle lasciate dai corrieri rovinati. Da fuori riparata e truccata sono uguali: è il punto. */
export function createWardView(scene: THREE.Scene, w0: World, A: Assets, M: Mats) {
  const show = createSedanView(A, M, [0.62, 0.66, 0.6], 0.2, false, false, '', false, 0.06), car = createCar(SEDAN, 0, 0, 0), wood = M.flat(0x3a2a18, 0.85), face = new THREE.MeshStandardNodeMaterial({ map: signTexture(1.7, 0.62, CAR_SALE, 260), roughness: 0.75 }); scene.add(show.group); show.shine(0);
  // due tavole a capanna, con le zampe sul tetto
  const put = (geo, m, x, y, z, rx = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.x = rx; o.castShadow = o.receiveShadow = true; show.group.add(o); return o; };
  for (const s of [-1, 1]) { put(new THREE.BoxGeometry(1.76, 0.66, 0.025), wood, -0.25, 1.72, 0.19 * s, -0.24 * s); const q = put(new THREE.PlaneGeometry(1.7, 0.62), face, -0.25, 1.72 + 0.006, 0.212 * s, -0.24 * s); if (s < 0) { q.rotation.set(0.24, Math.PI, 0); q.rotation.order = 'XYZ'; } }
  put(new THREE.BoxGeometry(1.76, 0.05, 0.1), wood, -0.25, 2.045, 0); for (const x of [-1.0, 0.5]) put(new THREE.BoxGeometry(0.05, 0.05, 0.62), wood, x, 1.4, 0);
  for (const [p, W, a, b] of [[w0.desk, 7.4, 'ACCETTAZIONE', 'suonare e non svegliare'], [w0.stand, 5.6, 'VENDESI', 'causa decesso']]) {
    const g = new THREE.PlaneGeometry(W, 2.9, 10, 4), q = g.attributes.position; g.rotateX(-Math.PI / 2); const c = Math.cos(p.yaw), n = Math.sin(p.yaw); for (let i = 0; i < q.count; i++) q.setY(i, w0.ground(p.x + c * q.getX(i) + n * q.getZ(i), p.z - n * q.getX(i) + c * q.getZ(i)) + 0.018);
    const o = new THREE.Mesh(g, new THREE.MeshStandardNodeMaterial({ map: signTexture(W, 2.9, PAINTED(a, b), 150), transparent: true, depthWrite: false, roughness: 0.75, polygonOffset: true, polygonOffsetFactor: -3 })); o.position.set(p.x, 0, p.z); o.rotation.y = p.yaw; o.receiveShadow = true; scene.add(o);
  }
  // una matricola sola, che si sposta su quella più vicina
  const c = document.createElement('canvas'); c.width = 340; c.height = 140; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const tag = new THREE.Group(), tm = new THREE.MeshStandardNodeMaterial({ map: t, transparent: true, depthWrite: false, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2 }); let shown = 0; scene.add(tag);
  for (const s of [-1, 1]) { const q = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.33), tm); q.position.set(-0.1, 0.56, 0.93 * s); q.rotation.y = s > 0 ? 0 : Math.PI; tag.add(q); }
  return {
    show, tag,
    update(w: World) {
      const s = w.job.ward.stall, b = s && w.city.wrecks[s.i]; show.group.visible = !!b && b.x > -300; if (b) { car.body = b; show.update(car, { x: b.x, y: w.ground(b.x, b.z), z: b.z, yaw: b.yaw, pitch: 0, roll: 0 }, false, false); }
      const me = w.car.body, near = w.job.ward.fresh.map(([i, n]) => ({ o: w.city.wrecks[i], n })).sort((p, q) => Math.hypot(p.o.x - me.x, p.o.z - me.z) - Math.hypot(q.o.x - me.x, q.o.z - me.z))[0]; tag.visible = !!near && Math.hypot(near.o.x - me.x, near.o.z - me.z) < 60; if (!tag.visible) return;
      if (shown !== near.n) { shown = near.n; const x = c.getContext('2d'); BADGE(String(near.n), true)(x, c.width, c.height); t.needsUpdate = true; }
      tag.position.set(near.o.x, w.ground(near.o.x, near.o.z), near.o.z); tag.rotation.y = near.o.yaw;
    },
  };
}
