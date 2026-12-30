// @ts-nocheck: vedi materials.ts
import * as THREE from 'three/webgpu';
import * as T from 'three/tsl';
import { hidden } from '../sim/den';
import type { World } from '../sim/world';
import type { Mats } from './materials';
import { grime, signTexture } from './signs';

const W = 288, H = 176, RATE = 6, HOT = 6;
/** Telecamera a infrarossi sopra la serranda e monitor accanto al finestrino. Riprende la scena vera, con un materiale solo e pochi fotogrammi al secondo, e solo mentre qualcuno la guarda. */
export function createWatchView(scene: THREE.Scene, world: World, M: Mats) {
  const { home } = world.city, eye = new THREE.PerspectiveCamera(56, W / H, 0.3, 160), film = new THREE.RenderTarget(W, H, { type: THREE.HalfFloatType, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter });
  eye.position.set(home.x, 3.05, home.z - 0.75); eye.lookAt(home.x, 0.6, home.z - 11); eye.updateMatrixWorld();
  // caldo è ciò che ha un motore: il resto si vede appena, e più è lontano meno si vede
  const hot = Array.from({ length: HOT }, () => new THREE.Vector4(0, 0, 0, 0)), warm = T.uniformArray(hot), heat = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }); heat.fog = false;
  { const p = T.positionWorld, d = T.distance(p, T.cameraPosition), dim = T.exp(d.mul(-0.022)), n = T.normalWorldGeometry; let w = T.float(0); for (let i = 0; i < HOT; i++) { const h = warm.element(i); w = T.max(w, T.smoothstep(2.7, 0.9, T.length(p.xz.sub(h.xy))).mul(T.smoothstep(0.12, 0.5, p.y)).mul(h.w)); }
    const body = T.abs(n.x).mul(0.5).add(T.abs(n.y).mul(0.2)).add(T.abs(n.z).mul(0.36)); heat.colorNode = T.vec3(T.max(body.mul(dim).mul(0.5), w.mul(T.abs(n.y).mul(0.45).add(T.abs(n.x).mul(0.3)).add(0.45))), 0, 0); }
  const on = T.uniform(0), beat = T.uniform(0), tear = T.uniform(0), shot = T.texture(film.texture), uv = T.uv();
  // righe che slittano, neve, e ogni tanto l'immagine se ne va
  const line = T.floor(uv.y.mul(H)), rnd = (a) => T.fract(T.sin(a).mul(43758.5453)), slip = T.smoothstep(0.94, 1, rnd(T.floor(uv.y.mul(22)).add(beat.mul(7.3)))).mul(tear).mul(rnd(line.add(beat)).sub(0.5)).mul(0.22);
  const at = T.vec2(uv.x.add(slip), uv.y), raw = shot.sample(at), v = raw.r.mul(T.step(raw.g, 0.004)), snow = rnd(T.dot(T.floor(uv.mul(T.vec2(W, H))), T.vec2(12.9898, 78.233)).add(beat.mul(3.1)));
  const level = v.mul(1.5).add(snow.sub(0.5).mul(tear.mul(0.35).add(0.07))).add(0.035).mul(T.mix(0.72, 1, T.step(1, T.mod(line, 3)))).mul(T.smoothstep(0.78, 0.4, T.length(uv.sub(0.5))));
  const glass = new THREE.MeshStandardNodeMaterial({ color: 0x050706, roughness: 0.22 }); glass.emissiveNode = T.mix(T.vec3(0.1, 0.32, 0.2), T.vec3(0.95, 1, 0.82), T.saturate(level)).mul(T.saturate(level)).mul(on).mul(1.5);
  const box = new THREE.Group(), rust = M.flat(0x3a1c0f, 0.9, 0.3), shell = M.flat(0x4c4a40, 0.7, 0.2), dark = M.flat(0x0d0c0a, 0.6), put = (g, m, x, y, z, to = box) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; to.add(o); return o; };
  // scocca, cornice, targhetta e carrello: il monitor scorre su un binario e si ferma dove ci si ferma
  put(new THREE.BoxGeometry(1.12, 0.86, 0.2), shell, 0, 0, -0.11); put(new THREE.PlaneGeometry(0.98, 0.6), glass, 0, 0.06, 0.004).castShadow = false; for (const [w, h, x, y] of [[1.06, 0.05, 0, 0.385], [1.06, 0.05, 0, -0.265], [0.05, 0.7, -0.515, 0.06], [0.05, 0.7, 0.515, 0.06]]) put(new THREE.BoxGeometry(w, h, 0.05), dark, x, y, 0.005);
  { const tag = signTexture(0.8, 0.09, (x, w, h) => { x.fillStyle = '#b9ad8c'; x.fillRect(0, 0, w, h); x.fillStyle = '#1c1812'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `500 ${h * 0.6}px Oswald`; x.fillText('TELECAMERA 1 DI 1. NON FISSARE LA TELECAMERA', w / 2, h * 0.54, w * 0.95); grime(x, w, h, 0.4); }, 700); put(new THREE.PlaneGeometry(0.8, 0.09), new THREE.MeshStandardNodeMaterial({ map: tag, roughness: 0.7 }), 0, -0.35, 0.002); }
  put(new THREE.BoxGeometry(0.1, 0.42, 0.06), rust, 0, 0.6, -0.12); box.rotation.set(0.1, -Math.PI / 2, 0, 'YXZ'); box.position.set(home.x + 2.42, 1.82, home.z + 5.2); box.scale.setScalar(1.15); scene.add(box);
  put(new THREE.BoxGeometry(0.08, 0.08, 7.2), rust, home.x + 2.42, 2.76, home.z + 4.9, scene); { const c = put(new THREE.BoxGeometry(0.16, 0.14, 0.3), shell, home.x, 3.05, home.z - 0.62, scene); c.rotation.x = -0.25; put(new THREE.CylinderGeometry(0.045, 0.045, 0.05, 16), dark, home.x, 3.01, home.z - 0.79, scene).rotation.x = Math.PI / 2 - 0.25; }
  let due = 0, loose = 0, live = false, spent = 0, drawn = 0;
  const shoot = (renderer) => { const was = { t: renderer.getRenderTarget(), m: renderer.getMRT(), o: scene.overrideMaterial }; scene.overrideMaterial = heat; renderer.setMRT(null); renderer.setRenderTarget(film); renderer.render(scene, eye); renderer.setRenderTarget(was.t); renderer.setMRT(was.m); scene.overrideMaterial = was.o; };
  return {
    /** Tempo speso nell'ultima ripresa, ms di processore. */
    get spent() { return spent; }, get drawn() { return drawn; },
    /** Un colpo a vuoto prima di partire, o il primo ingresso in garage avrebbe uno scatto. */
    warm: shoot,
    /** Il punto da guardare, o niente se non è il momento. */
    get spot() { return live ? { x: box.position.x, y: box.position.y + 0.05, z: box.position.z } : null; },
    update(renderer, dt: number) {
      const b = world.car.body; live = hidden(world); on.value += ((live ? 1 : 0) - on.value) * Math.min(1, dt * 6); if (on.value < 0.01 && !live) { on.value = 0; return; }
      const z = Math.max(home.z + 2.2, Math.min(home.z + 7.6, b.z - 0.25)); box.position.z += Math.max(-dt * 3, Math.min(dt * 3, z - box.position.z));
      if ((due -= dt) > 0) return; due = 1 / RATE; loose = Math.random() < 0.1 ? 1 : loose * 0.6; tear.value = loose; beat.value = (beat.value + 1) % 997;
      [world.chaser, world.mark, world.tail, ...world.guards].forEach((c, i) => { hot[i]?.set(c.body.x, c.body.z, 0, 0.85); }); const t = performance.now(); shoot(renderer); spent = performance.now() - t; drawn = renderer.info.render.drawCalls;
    },
  };
}
