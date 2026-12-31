// @ts-nocheck: vedi materials.ts
import * as THREE from 'three/webgpu';
import * as T from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Car } from '../sim/car';
import type { Assets } from './assets';
import type { Mats } from './materials';
import { dirty, kindOf } from './cityView';
import { BERTO, LOGO, signTexture } from './signs';
import { saw } from './cut';

const { PI, sin, cos, sqrt } = Math, V = (x, y, z) => new THREE.Vector3(x, y, z);
/** Posizione degli occhi di chi guida, in coordinate dell'auto. */
export const EYE = V(-0.36, 1.62, -0.4);
/** Linea di cintura, montante del parabrezza e quanto pende all'indietro: da lì in su l'hardtop si sega. */
const BELT = 1.3, FRAME = 0.62, LEAN = 0.55;
/** Dove sta il telefono sul cruscotto delle due auto. */
export const HOLDER = { hero: { x: 0.4, y: 1.425, z: 0.02, yaw: -Math.PI / 2 - 0.42 }, heap: { x: 0.5, y: 1.0, z: -0.02, yaw: -Math.PI / 2 - 0.5 } };
export const SEAT = V(-0.1, 1.11, -0.36);

/** Il fuoristrada: modello di Daniel Zhabotinsky, con muso, lamiere, portapacchi e scorta aggiunti qui. */
export function createCarView(A: Assets, M: Mats) {
  const g = new THREE.Group(), wheels = [], lampU = T.uniform(0), glowU = T.uniform(0.25), shineU = T.uniform(0), wornU = T.uniform(0), charU = T.uniform(0), cabU = T.uniform(0.42), brakeU = T.uniform(0), flat = M.flat;
  const parts = []; A.hero.updateMatrixWorld(true); A.hero.traverse((o) => { if (!o.isMesh) return; const q = o.geometry.clone().applyMatrix4(o.matrixWorld); q.computeBoundingBox(); parts.push({ n: o.name || o.parent.name, g: q, m: o.material }); });
  const mats = {}; for (const p of parts) { const k = kindOf(p.m); mats[k] ||= dirty(M, p.m, k, k === 'body' ? T.vec3(0.085, 0.2, 0.225) : k === 'inside' ? T.vec3(2.1, 1.75, 1.35) : null, 0.34, lampU, brakeU, shineU); }
  const hoodM = dirty(M, parts.find((p) => kindOf(p.m) === 'body').m, 'body', T.vec3(0.36, 0.1, 0.045), 0.48, lampU, brakeU, shineU), PG = T.positionGeometry;
  mats.body.colorNode = T.mix(mats.body.colorNode, mats.body.colorNode.mul(T.vec3(3.6, 1.9, 1.35)), T.smoothstep(1.7, 1.74, PG.y));
  // dopo il botto: lamiera cotta, e basta azienda
  mats.body.colorNode = T.mix(mats.body.colorNode, mats.body.colorNode.mul(T.vec3(0.95, 0.42, 0.3)).add(T.vec3(0.045, 0.034, 0.026)), wornU);
  // appena resuscitato è ancora carbone, con la ruggine dove la vernice è saltata
  { const n = M.fbm(PG.mul(2.6)).mul(0.5).add(0.5), soot = T.mix(T.vec3(0.012, 0.011, 0.01), T.vec3(0.11, 0.042, 0.02), T.smoothstep(0.5, 0.72, n)); for (const m of [mats.body, hoodM]) { m.colorNode = T.mix(m.colorNode, soot, charU.mul(0.94)); if (m.roughnessNode) m.roughnessNode = T.mix(m.roughnessNode, 0.95, charU); } }
  { const t = parts.find((p) => kindOf(p.m) === 'inside').m.map, l = T.luminance(T.texture(t, T.uv()).rgb); mats.inside.emissiveNode = T.vec3(1, 0.72, 0.38).mul(T.smoothstep(0.32, 0.75, l)).mul(T.smoothstep(0.3, 0.34, PG.x)).mul(T.smoothstep(1.42, 1.38, PG.y)).mul(glowU).add(mats.inside.colorNode.mul(T.vec3(1, 0.86, 0.68)).mul(T.normalWorldGeometry.y.mul(0.4).add(0.6)).mul(cabU)); }
  const cen = (q) => q.boundingBox.getCenter(V(0, 0, 0)), solid = (m) => { m.castShadow = m.receiveShadow = true; return m; };
  let steering = null; const panes = [];
  for (const p of parts) {
    const k = kindOf(p.m), w = p.n.match(/Wheel(?:Stock)?_(FL|FR|RL|RR)/), q = p.g.clone();
    if (w) { const c = cen(p.g), h = new THREE.Group(); q.translate(-c.x, -c.y, -c.z); h.position.copy(c); h.userData.y = c.y; h.add(solid(new THREE.Mesh(q, mats.tyre))); g.add(h); wheels[['FL', 'FR', 'RL', 'RR'].indexOf(w[1])] = h; continue; }
    if (/Glass_(Driver|Passenger)/.test(p.n)) { const o = new THREE.Mesh(q, mats[k]); o.receiveShadow = true; g.add(o); panes.push(o); continue; }
    if (/Steering/.test(p.n)) { const c = cen(p.g); q.translate(-c.x, -c.y, -c.z); steering = solid(new THREE.Mesh(q, mats[k])); steering.position.copy(c); g.add(steering); continue; }
    const m = new THREE.Mesh(q, /_Hood_/.test(p.n) && k === 'body' ? hoodM : mats[k]); m.name = p.n; m.castShadow = k !== 'glass'; m.receiveShadow = true; g.add(m);
  }
  const iron = dirty(M, {}, 'under', T.vec3(0.1, 0.085, 0.07), 0.8), rust = flat(0x3a1c0f, 0.9, 0.3), zinc = dirty(M, {}, 'under', T.vec3(0.36, 0.35, 0.32), 0.4), spot = flat(0xb8b09a, 0.12, 0.2, { emissive: 0xffd9a0, emissiveIntensity: 0 });
  // la cassa di scorie, legata sul tetto da qualcuno che sapeva quello che faceva
  const cargo = new THREE.Group(); g.add(cargo); { const bm = flat(0xc79612, 0.7); bm.colorNode = T.mix(T.color(0xc08c10), T.color(0x4a3418), T.smoothstep(0.5, 0.72, M.fbm(T.positionLocal.mul(5)).mul(0.5).add(0.5))); const b = solid(new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.46, 0.62), bm)); b.position.set(-0.35, 2.21, 0); b.rotation.y = 0.05; cargo.add(b); const lm = new THREE.MeshStandardNodeMaterial({ map: signTexture(0.44, 0.36, LOGO, 900), roughness: 0.7 }); for (let a = 0; a < 4; a++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.36), lm); m.rotation.y = (a * PI) / 2; m.position.set(sin((a * PI) / 2) * 0.312, 0, cos((a * PI) / 2) * 0.312); b.add(m); } for (const z of [-0.2, 0.2]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.5, 0.04), flat(0x15130f, 0.9)); m.position.z = z; b.add(m); } }
  // lamiere rivettate, cerniere, portapacchi e ruota di scorta
  { const body = g.children.filter((o) => o.isMesh && /_Body_|_Hood_/.test(o.name)), rc = new THREE.Raycaster(), hit = (o, d) => { rc.set(o, d); return rc.intersectObjects(body, false)[0]; }, riv = [];
    const on = (geo, x, y, sd, off) => { const h = hit(V(x, y, sd * 3), V(0, 0, -sd)); if (!h) return; const n = h.face.normal.clone(); if (n.z * sd < 0) n.negate(); const m = solid(new THREE.Mesh(geo, zinc)); m.quaternion.setFromUnitVectors(V(0, 0, 1), n); m.position.copy(h.point).addScaledVector(n, off); g.add(m); };
    const patch = (x0, x1, y0, y1, sd) => { const N = 14, K = 6, P = [], I = []; for (let j = 0; j <= K; j++) for (let i = 0; i <= N; i++) { const x = x0 + ((x1 - x0) * i) / N, y = y0 + ((y1 - y0) * j) / K, h = hit(V(x, y, sd * 3), V(0, 0, -sd)), z = (h ? h.point.z : sd * 0.9) + sd * 0.007; P.push(x, y, z); if (i < N && j < K) { const a = j * (N + 1) + i; sd > 0 ? I.push(a, a + 1, a + N + 1, a + 1, a + N + 2, a + N + 1) : I.push(a, a + N + 1, a + 1, a + 1, a + N + 1, a + N + 2); } if (((j === 0 || j === K) && i % 2 === 0) || ((i === 0 || i === N) && j % 3 === 0)) riv.push(V(x + (i === 0 ? 0.018 : i === N ? -0.018 : 0), y + (j === 0 ? 0.018 : j === K ? -0.018 : 0), z + sd * 0.003)); } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((P.length / 3) * 2), 2)); q.setIndex(I); q.computeVertexNormals(); g.add(solid(new THREE.Mesh(q, zinc))); };
    for (const sd of [-1, 1]) { patch(-0.62, 0.62, 0.64, 0.84, sd); patch(-1.95, -1.05, 1.06, 1.24, sd); patch(0.8, 1, 0.72, 1.12, sd); for (const y of [0.92, 1.2]) { on(new THREE.BoxGeometry(0.15, 0.045, 0.02), 0.7, y, sd, 0.012); on(new THREE.CylinderGeometry(0.014, 0.014, 0.07, 8), 0.71, y, sd, 0.026); } }
    const rI = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0085, 8, 5), zinc, riv.length); riv.forEach((p, i) => rI.setMatrixAt(i, new THREE.Matrix4().setPosition(p))); g.add(rI);
    const bar = (a, b, r = 0.014) => { const d = b.clone().sub(a), m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 8), rust); m.position.copy(a).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); m.castShadow = true; g.add(m); };
    for (const y of [1.97, 2.1]) { for (const z of [-0.66, 0.66]) bar(V(-1.75, y, z), V(0.35, y, z)); for (const x of [-1.75, 0.35]) bar(V(x, y, -0.66), V(x, y, 0.66)); } for (const x of [-1.75, -1.05, -0.35, 0.35]) for (const z of [-0.66, 0.66]) bar(V(x, 1.86, z), V(x, 2.1, z)); for (let x = -1.55; x < 0.3; x += 0.23) bar(V(x, 1.965, -0.66), V(x, 1.965, 0.66), 0.01);
    const sp = parts.find((p) => /WheelStock_FL/.test(p.n)), c = cen(sp.g), q = sp.g.clone().translate(-c.x, -c.y, -c.z), w = solid(new THREE.Mesh(q, mats.tyre)); w.position.set(-2.27, 1.13, 0.3); w.rotation.y = -PI / 2; w.scale.setScalar(0.92); g.add(w); }
  // muso rifatto: tondini saldati, faretti tondi e barra paracolpi
  { const add = (geo, m, x, y, z, rx = 0, rz = 0) => { const o = solid(new THREE.Mesh(geo, m)); o.position.set(x, y, z); o.rotation.set(rx, 0, rz); g.add(o); }, cy = (r, l, n = 14) => new THREE.CylinderGeometry(r, r, l, n);
    add(new THREE.BoxGeometry(0.07, 0.4, 1.12), flat(0x070605, 1), 2.085, 1.01, 0); for (let i = 0; i < 12; i++) add(cy(0.013, 0.4, 8), iron, 2.13, 1.01, -0.51 + i * 0.0927 + (i % 5 === 2 ? 0.015 : 0), i === 4 ? 0.1 : 0);
    for (const y of [0.81, 1.21]) add(cy(0.02, 1.16), iron, 2.13, y, 0, PI / 2); for (const z of [-0.67, 0.67]) { for (const d of [-0.1, 0.1]) { add(cy(0.009, 0.24, 6), iron, 2.13, 1.01, z + d); add(cy(0.009, 0.24, 6), iron, 2.13, 1.01 + d, z, PI / 2); } }
    add(cy(0.032, 1.3), iron, 2.27, 1.03, 0, PI / 2); for (const z of [-0.5, 0.5]) { add(cy(0.03, 0.42), iron, 2.27, 0.84, z); add(cy(0.024, 0.22), iron, 2.18, 1.03, z, 0, PI / 2); } for (const z of [-0.24, 0.24]) { add(cy(0.095, 0.09, 24), iron, 2.3, 1.15, z, 0, PI / 2); add(cy(0.082, 0.012, 24), spot, 2.347, 1.15, z, 0, PI / 2); } }
  // luci: freni sempre, fari solo di notte
  const head = new THREE.SpotLight(0xffd9a0, 0, 75, 0.5, 0.6, 1.5); head.position.set(2.5, 1.12, 0); head.target.position.set(16, 0.1, 0); head.castShadow = true; head.shadow.mapSize.set(1024, 1024); head.shadow.bias = -0.002; head.shadow.camera.layers.enable(1); head.shadow.camera.layers.enable(2); g.add(head, head.target);
  const tail = new THREE.PointLight(0xff1a08, 0, 7, 2); tail.position.set(-3.5, 0.9, 0); g.add(tail);
  // i pezzi fermi si fondono per materiale: da un centinaio di disegni a una dozzina
  g.remove(cargo); // la cassa si stacca: non si fonde con la carrozzeria
  { const by = new Map(); g.updateMatrixWorld(true); g.traverse((o) => { if (!o.isMesh || o.isInstancedMesh || o === steering || panes.includes(o) || wheels.some((w) => w.children[0] === o)) return; const k = [o.material.uuid, o.castShadow, Object.keys(o.geometry.attributes).sort()].join(); by.has(k) || by.set(k, []); by.get(k).push(o); });
    // la ruggine legge la posizione originale: i pezzi con ruota o lamiera propria restano nel loro riferimento, ormai in metri d'auto
    for (const l of by.values()) { if (l.length < 2) continue; const q = mergeGeometries(l.map((o) => (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(o.matrixWorld))), m = new THREE.Mesh(q, l[0].material); m.castShadow = l[0].castShadow; m.receiveShadow = true; for (const o of l) o.removeFromParent(); g.add(m); } }
  g.rotation.order = 'YZX';
  // l'hardtop si può togliere: ogni pezzo fermo è segato alla linea di cintura, dietro il parabrezza
  const lid = new THREE.Group(), kit = new THREE.Group(); kit.visible = false;
  for (const o of g.children.filter((o) => o.isMesh && !o.isInstancedMesh && o !== steering && !panes.includes(o))) { const { base, lid: top } = saw(o.geometry, BELT, FRAME, LEAN, 1.9); if (!top) continue; o.geometry = base; const m = new THREE.Mesh(top, o.material); m.castShadow = o.castShadow; m.receiveShadow = true; lid.add(m); }
  { const pipe = (l, r = 0.032) => { const c = new THREE.CatmullRomCurve3(l.map(([x, y, z]) => V(x, y, z)), false, 'catmullrom', 0.12); kit.add(solid(new THREE.Mesh(new THREE.TubeGeometry(c, 28, r, 8), iron))); }, block = (sx, sy, sz, x, y, z) => { const m = solid(new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), iron)); m.position.set(x, y, z); kit.add(m); };
    pipe([[-0.72, 1.0, -0.62], [-0.72, 1.72, -0.6], [-0.72, 1.8, -0.5], [-0.72, 1.8, 0.5], [-0.72, 1.72, 0.6], [-0.72, 1.0, 0.62]]); for (const s of [-1, 1]) pipe([[-0.72, 1.7, 0.58 * s], [-1.2, 1.45, 0.6 * s], [-1.75, 1.08, 0.62 * s]], 0.024);
    block(0.12, 0.1, 1.1, -2.1, 0.55, 0); block(0.3, 0.07, 0.09, -2.24, 0.55, 0); const h = solid(new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.02, 8, 16, PI * 1.5), iron)); h.position.set(-2.42, 0.6, 0); kit.add(h); }
  g.add(lid, kit);

  // insegna sul tetto quando è l'auto a noleggio: si riconosce da lontano, e non è un vantaggio
  const taxi = new THREE.Group(); taxi.visible = false; { const m = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.36, 0.3), iron), f = new THREE.MeshStandardNodeMaterial({ map: signTexture(1.2, 0.32, BERTO, 260), roughness: 0.5 }); f.emissiveNode = T.texture(f.map, T.uv()).rgb.mul(0.35); m.position.set(0, 2.17, 0); taxi.add(solid(m)); for (const s of [-1, 1]) { const q = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.32), f); q.position.set(0, 2.17, 0.156 * s); q.rotation.y = s > 0 ? 0 : PI; taxi.add(q); } } taxi.position.x = -0.35; taxi.rotation.y = PI / 2; g.add(taxi);
  let beam = 0, state = 0;
  g.add(cargo);
  return {
    group: g, cargo, head, windows: panes.map((o) => new THREE.Box3().setFromObject(o).getCenter(V(0, 0, 0))),
    /** Vero per il fuoristrada tornato dai morti: niente tetto, rollbar e gancio. Bruciato, il rollbar e il gancio non ci sono ancora. */
    revived(v: boolean, burnt = false) { const s = v ? (burnt ? 1 : 2) : 0; if (s === state) return; state = s; charU.value = s === 1 ? 1 : 0; kit.visible = s === 2; lid.visible = !v; wornU.value = v ? 1 : 0; for (const o of panes) o.visible = !v; },
    rented(v: boolean) { taxi.visible = v; },
    /** Senza tetto né finestrini, ma con la vernice dell'azienda: sopra ci va la cassa blindata, vedi `clawView.ts`. */
    armoured() { lid.visible = kit.visible = false; for (const o of panes) o.visible = false; },
    /** Quanto resta addosso l'acqua dell'autolavaggio, da 0 a 1. */
    shine(v: number) { shineU.value = v; },
    /** Fari e luce rossa passano all'auto che si guida: aggiungerne altri costerebbe a ogni pixel. */
    lend(to: THREE.Object3D) { to.add(head, head.target, tail); },
    // i fari restano nell'elenco delle luci anche di giorno, a zero e con l'ombra ferma: toglierli farebbe ricompilare gli shader
    night(n: number) { glowU.value = 0.1 + 1.2 * n; cabU.value = 0.42 * (0.035 / 0.42) ** n; },
    /** Fari di chi guida, da 0 a 1: `near` è vero a tre metri dal muro di casa, dove gli abbaglianti accecano. */
    beams(v: number, near = false, lit = 1) { beam = v; lampU.value = (0.12 + 4.88 * v) * lit; spot.emissiveIntensity = 5 * v; head.intensity = (near ? 60 : 2600) * v; if (v > 0 || head.shadow.autoUpdate) head.shadow.needsUpdate = true; head.shadow.autoUpdate = false; },
    /** `p` è lo stato già interpolato tra due passi della simulazione. */
    update(car: Car, p: { x: number; y: number; z: number; yaw: number; pitch: number; roll: number }, braking: boolean, driving = true) {
      g.position.set(p.x, p.y, p.z); g.rotation.set(p.roll, p.yaw, p.pitch);
      wheels.forEach((w, i) => { w.position.y = w.userData.y + car.susp[i]; w.rotation.y = i < 2 ? -car.steer : 0; w.children[0].rotation.z = -(i < 2 ? car.spin : car.rearSpin); });
      if (steering) { const a = car.steer * 5; steering.quaternion.setFromAxisAngle(V(-cos(0.42), sin(0.42), 0), -a); }
      brakeU.value = braking ? 5 : 0; if (driving) this.tail(braking);
    },
    /** Finestrini anteriori: 0 chiusi, 1 abbassati. */
    panes(v: number) { for (const o of panes) { o.position.y = -0.47 * v; o.visible = v < 0.98 && lid.visible; } },
    tail(braking: boolean) { tail.intensity = beam * (braking ? 6 : 1.1);
    },
  };
}
