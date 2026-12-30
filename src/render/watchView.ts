// @ts-nocheck: vedi materials.ts
import * as THREE from 'three/webgpu';
import * as T from 'three/tsl';
import { hidden } from '../sim/den';
import type { World } from '../sim/world';
import type { Mats } from './materials';
import { grime, signTexture } from './signs';

const W = 416, H = 254, RATE = 8, HOT = 12, NEAR = 45;
/** Telecamera a infrarossi sopra la serranda e monitor accanto al finestrino. Riprende la scena vera, con un materiale solo e pochi fotogrammi al secondo, e solo mentre qualcuno la guarda. */
export function createWatchView(scene: THREE.Scene, world: World, M: Mats) {
  const { home } = world.city, eye = new THREE.PerspectiveCamera(56, W / H, 0.3, 160), film = new THREE.RenderTarget(W, H, { type: THREE.HalfFloatType, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter });
  eye.position.set(home.x, 3.05, home.z - 0.75); eye.lookAt(home.x, 0.6, home.z - 11); eye.updateMatrixWorld();
  // si gira piano verso chi aspetta fuori, poi torna a guardare davanti
  const aim = new THREE.Vector3(home.x, 0.6, home.z - 11);
  // caldo è ciò che ha un motore: il resto si vede appena, e più è lontano meno si vede
  const hot = Array.from({ length: HOT }, () => new THREE.Vector4(0, 0, 0, 0)), warm = T.uniformArray(hot), heat = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }); heat.fog = false;
  { const p = T.positionWorld, d = T.distance(p, T.cameraPosition), dim = T.exp(d.mul(-0.014)), n = T.normalWorldGeometry; let w = T.float(0); for (let i = 0; i < HOT; i++) { const h = warm.element(i); w = T.max(w, T.smoothstep(2.7, 0.9, T.length(p.xz.sub(h.xy))).mul(T.smoothstep(0.12, 0.5, p.y)).mul(h.w)); }
    // l'asfalto resta scuro e ciò che sta in piedi è chiaro: così gli ostacoli si staccano dal fondo
    const body = T.abs(n.x).mul(0.4).add(T.abs(n.y).mul(0.07)).add(T.abs(n.z).mul(0.27)); heat.colorNode = T.vec3(T.max(body.mul(dim).mul(0.7), w.mul(T.abs(n.y).mul(0.4).add(T.abs(n.x).mul(0.25)).add(0.35))), 0, 0); }
  const on = T.uniform(0), beat = T.uniform(0), tear = T.uniform(0), shot = T.texture(film.texture), uv = T.uv();
  // righe che slittano, neve, e ogni tanto l'immagine se ne va
  const line = T.floor(uv.y.mul(H)), rnd = (a) => T.fract(T.sin(a).mul(43758.5453)), slip = T.smoothstep(0.94, 1, rnd(T.floor(uv.y.mul(22)).add(beat.mul(7.3)))).mul(tear).mul(rnd(line.add(beat)).sub(0.5)).mul(0.08);
  // la ripresa ha la prima riga in alto, con WebGPU e con WebGL 2: senza rovesciare la v si vedrebbe a testa in giù
  const at = T.vec2(uv.x.add(slip), uv.y.oneMinus()), see = (x, y) => { const q = shot.sample(at.add(T.vec2(x / W, y / H))); return q.r.mul(T.step(q.g, 0.004)); };
  const edge = T.abs(see(1, 0).sub(see(-1, 0))).add(T.abs(see(0, 1).sub(see(0, -1)))), v = see(0, 0).add(T.min(edge, 0.5).mul(0.55)), snow = rnd(T.dot(T.floor(uv.mul(T.vec2(W, H))), T.vec2(12.9898, 78.233)).add(beat.mul(3.1)));
  // chi aspetta fuori non si vede: si vedono la brace e il fumo, accanto al finestrino
  const coal = T.uniform(new THREE.Vector3()), puff = T.uniform(0), q = uv.sub(coal.xy).mul(T.vec2(W / H, 1)), drift = T.sin(q.y.mul(34).sub(puff.mul(1.7))).mul(0.012).mul(T.saturate(q.y.mul(7))), wisp = T.smoothstep(T.mix(0.008, 0.045, T.saturate(q.y.mul(6))), 0, T.abs(q.x.sub(drift))).mul(T.smoothstep(0.34, 0.03, q.y)).mul(T.step(0, q.y)), tip = T.smoothstep(0.026, 0.01, T.length(q)).mul(T.sin(puff.mul(0.9)).mul(0.4).add(0.75)), smoke = wisp.mul(0.7).add(tip.mul(1.6)).mul(coal.z);
  const level = v.add(smoke).mul(1.5).add(snow.sub(0.5).mul(tear.mul(0.1).add(0.022))).add(0.035).mul(T.mix(0.86, 1, T.step(1, T.mod(line, 3)))).mul(T.smoothstep(0.78, 0.4, T.length(uv.sub(0.5))));
  const glass = new THREE.MeshStandardNodeMaterial({ color: 0x050706, roughness: 0.8 }); glass.emissiveNode = T.mix(T.vec3(0.1, 0.32, 0.2), T.vec3(0.95, 1, 0.82), T.saturate(level)).mul(T.saturate(level)).mul(on).mul(1.5);
  const box = new THREE.Group(), rust = M.flat(0x3a1c0f, 0.9, 0.3), shell = M.flat(0x4c4a40, 0.7, 0.2), dark = M.flat(0x0d0c0a, 0.6), put = (g, m, x, y, z, to = box) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; to.add(o); return o; };
  // scocca, cornice, targhetta e carrello: il monitor scorre su un binario e si ferma dove ci si ferma
  put(new THREE.BoxGeometry(1.12, 0.86, 0.2), shell, 0, 0, -0.11); put(new THREE.PlaneGeometry(0.98, 0.6), glass, 0, 0.06, 0.004).castShadow = false; for (const [w, h, x, y] of [[1.06, 0.05, 0, 0.385], [1.06, 0.05, 0, -0.265], [0.05, 0.7, -0.515, 0.06], [0.05, 0.7, 0.515, 0.06]]) put(new THREE.BoxGeometry(w, h, 0.05), dark, x, y, 0.005);
  { const tag = signTexture(0.8, 0.09, (x, w, h) => { x.fillStyle = '#b9ad8c'; x.fillRect(0, 0, w, h); x.fillStyle = '#1c1812'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `500 ${h * 0.6}px Oswald`; x.fillText('TELECAMERA 1 DI 1. NON FISSARE LA TELECAMERA', w / 2, h * 0.54, w * 0.95); grime(x, w, h, 0.4); }, 700); put(new THREE.PlaneGeometry(0.8, 0.09), new THREE.MeshStandardNodeMaterial({ map: tag, roughness: 0.7 }), 0, -0.35, 0.002); }
  put(new THREE.BoxGeometry(0.1, 0.42, 0.06), rust, 0, 0.6, -0.12); box.rotation.set(0.1, -Math.PI / 2, 0, 'YXZ'); box.position.set(home.x + 2.42, 1.82, home.z + 5.2); box.scale.setScalar(1.15); scene.add(box);
  put(new THREE.BoxGeometry(0.08, 0.08, 7.2), rust, home.x + 2.42, 2.76, home.z + 4.9, scene); { const c = put(new THREE.BoxGeometry(0.16, 0.14, 0.3), shell, home.x, 3.05, home.z - 0.62, scene); c.rotation.x = -0.25; put(new THREE.CylinderGeometry(0.045, 0.045, 0.05, 16), dark, home.x, 3.01, home.z - 0.79, scene).rotation.x = Math.PI / 2 - 0.25; }
  const at3 = new THREE.Vector3(); let due = 0, loose = 0, live = false, spent = 0, drawn = 0;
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
      if ((due -= dt) > 0) return; due = 1 / RATE; loose = Math.random() < 0.015 ? 1 : loose * 0.5; tear.value = loose; beat.value = (beat.value + 1) % 997;
      // chi ha il motore acceso è bianco, i relitti intorno e chi aspetta a motore spento sono tiepidi
      const lurks = world.job.lurk.left > 0 && world.job.phase === 'calma', o = world.chaser.body; coal.value.z = lurks ? 1 : 0; { const s = lurks ? 11 / Math.max(4, home.z - o.z) : 0, x = home.x + (lurks ? (o.x - home.x) * s * 0.8 : 0); if (Math.abs(x - aim.x) > 0.02) { aim.x += Math.max(-0.5, Math.min(0.5, x - aim.x)); eye.lookAt(aim); eye.updateMatrixWorld(); } } if (lurks) { const s = o.z < home.z && Math.cos(o.yaw) >= 0 ? 1 : -1; at3.set(o.x + Math.cos(o.yaw) * 0.25 + Math.sin(o.yaw) * 0.8 * s, 1.35, o.z - Math.sin(o.yaw) * 0.25 + Math.cos(o.yaw) * 0.8 * s).project(eye); coal.value.x = at3.x / 2 + 0.5; coal.value.y = at3.y / 2 + 0.5; puff.value += 1 / RATE; }
      const run = [world.chaser, world.mark, world.tail, ...world.guards].map((c) => c.body).filter((o) => o.x > -300), cold = world.loose.filter((o) => !run.includes(o) && o !== b && Math.hypot(o.x - home.x, o.z - home.z) < NEAR).sort((p, q) => Math.hypot(p.x - home.x, p.z - home.z) - Math.hypot(q.x - home.x, q.z - home.z));
      const l = [...run.map((o) => [o, o === world.chaser.body && world.job.phase === 'calma' ? 0.42 : 0.9]), ...cold.map((o) => [o, 0.42])]; hot.forEach((h, i) => { const o = l[i]; if (o) h.set(o[0].x, o[0].z, 0, o[1]); else h.set(0, 0, 0, 0); }); const t = performance.now(); shoot(renderer); spent = performance.now() - t; drawn = renderer.info.render.drawCalls;
    },
  };
}
