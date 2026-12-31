// @ts-nocheck: vedi materials.ts
import * as THREE from 'three/webgpu';
import type { Look } from './look';
import * as T from 'three/tsl';

const { sin, cos, hypot, max } = Math;

/** Il cielo è uno solo, fotografato: ogni quartiere lo tinge a modo suo, sfondo e luce ambiente insieme. */
function tone(sky: THREE.DataTexture, { sky: k }: Look): void {
  if (k.sat === 1 && k.cap === Infinity && k.tint.every((v) => v === 1)) return; const d = sky.image.data as Uint16Array | Float32Array, half = d instanceof Uint16Array, { fromHalfFloat: read, toHalfFloat: write } = THREE.DataUtils;
  for (let i = 0; i < d.length; i += 4) { const a = [0, 1, 2].map((j) => Math.min(k.cap, half ? read(d[i + j]) : d[i + j])), l = 0.21 * a[0] + 0.72 * a[1] + 0.07 * a[2]; for (let j = 0; j < 3; j++) { const v = (l + (a[j] - l) * k.sat) * k.tint[j]; d[i + j] = half ? write(v) : v; } }
  sky.needsUpdate = true;
}
/** Cielo, sole con ombre che seguono l'auto, foschia e lampioni. */
export function createAtmosphere(scene: THREE.Scene, renderer, sky: THREE.DataTexture, lamps: [number, number, number, number, number, number][], size: { x: number; z: number }, L: Look) {
  const [AZ, EL] = L.aim ?? [-0.2, 0.36]; tone(sky, L);
  sky.mapping = THREE.EquirectangularReflectionMapping; scene.background = sky; scene.environment = sky; scene.backgroundRotation.y = scene.environmentRotation.y = 0.6196 - AZ;
  // il sole dipinto nel cielo di notte diventerebbe un faro: un tetto alla luminosità, che scende col buio, lo riduce a una luna. `blush` è il rosso del tramonto
  const disc = T.uniform(1e4), blush = T.uniform(0), night = new THREE.Color(), warm = T.vec3(1.5, 0.72, 0.5);
  if (!L.clean) { const c = T.min(T.texture(sky, T.equirectUV(T.backgroundRotation.mul(T.normalWorldGeometry))).rgb, disc); scene.backgroundNode = c.mul(T.mix(T.vec3(1), warm, blush)); }
  if (L.clean) { const y = T.normalize(T.positionWorld.sub(T.cameraPosition)).y; scene.backgroundNode = T.mix(T.vec3(0.42, 0.74, 1), T.vec3(0.04, 0.28, 0.85), T.smoothstep(0, 0.42, y)).mul(1.15).mul(T.mix(T.vec3(1), T.vec3(2.5, 0.8, 0.4), blush)); }
  const dir = new THREE.Vector3(cos(AZ) * cos(EL), sin(EL), sin(AZ) * cos(EL)), sun = new THREE.DirectionalLight(0xffcf96, 5.2);
  sun.castShadow = true; Object.assign(sun.shadow, { bias: -0.0004, normalBias: 0.03, radius: 2.5 }); sun.shadow.camera.layers.enable(1); /* il 2 ha solo le sagome per le ombre: nessun'altra vista lo disegna */ sun.shadow.camera.layers.enable(2);
  Object.assign(sun.shadow.camera, { left: -52, right: 52, top: 32, bottom: -32, near: 5, far: 220 }); scene.add(sun, sun.target);
  const right = new THREE.Vector3(0, 1, 0).cross(dir).normalize(), up = dir.clone().cross(right);

  const fogC = T.uniform(new THREE.Color()), fogS = T.uniform(new THREE.Color()), fogD = T.uniform(0.01), vd = T.normalize(T.positionWorld.sub(T.cameraPosition)), glow = T.saturate(T.dot(vd, T.vec3(dir.x, dir.y, dir.z))).pow(10);
  scene.fogNode = T.fog(T.mix(fogC, fogS, glow.mul(0.85)), T.float(1).sub(T.exp(T.distance(T.cameraPosition, T.positionWorld).mul(fogD).pow(1.35).negate())).mul(T.exp(T.max(T.positionWorld.y, 0).mul(-0.018))));

  // tutte le luci fisse in due texture 3D, colore e direzione prevalente: il costo non dipende da quante sono
  const O = [-12, -1, -12], S = [size.x + 24, 12, size.z + 24], N = S.map((v, i) => Math.ceil(v / (i === 1 ? 1.2 : 1.5))), C = new Uint16Array(N[0] * N[1] * N[2] * 4).fill(0), D = new Uint16Array(C.length), h = THREE.DataUtils.toHalfFloat, c = new THREE.Color();
  { const acc = new Float32Array(N[0] * N[1] * N[2] * 6), ix = (v, i) => max(0, Math.min(N[i] - 1, Math.floor(((v - O[i]) / S[i]) * N[i])));
    for (const [lx, ly, lz, hex, I, cut] of lamps) { c.set(hex); for (let z = ix(lz - cut, 2); z <= ix(lz + cut, 2); z++) for (let y = 0; y < N[1]; y++) for (let x = ix(lx - cut, 0); x <= ix(lx + cut, 0); x++) { const dx = lx - O[0] - ((x + 0.5) / N[0]) * S[0], dy = ly - O[1] - ((y + 0.5) / N[1]) * S[1], dz = lz - O[2] - ((z + 0.5) / N[2]) * S[2], r = max(0.7, hypot(dx, dy, dz)); if (r > cut) continue; const a = (I / r ** 1.9) * (1 - (r / cut) ** 4) ** 2, w = (a * (c.r + c.g + c.b)) / r, k = (x + N[0] * (y + N[1] * z)) * 6; acc[k] += c.r * a; acc[k + 1] += c.g * a; acc[k + 2] += c.b * a; acc[k + 3] += dx * w; acc[k + 4] += dy * w; acc[k + 5] += dz * w; } }
    for (let i = 0; i < C.length / 4; i++) { const k = i * 6, n = hypot(acc[k + 3], acc[k + 4], acc[k + 5]) || 1; for (let j = 0; j < 3; j++) { C[i * 4 + j] = h(acc[k + j]); D[i * 4 + j] = h(acc[k + 3 + j] / n); } C[i * 4 + 3] = D[i * 4 + 3] = h(1); } }
  const mk = (d) => { const t = new THREE.Data3DTexture(d, ...N); Object.assign(t, { format: THREE.RGBAFormat, type: THREE.HalfFloatType, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter, needsUpdate: true }); return t; }, cT = mk(C), dT = mk(D);
  class VolumeLight extends THREE.Light { constructor() { super(0xffffff, 1); this.isVolumeLight = true; this.type = 'VolumeLight'; } }
  class VolumeLightNode extends THREE.AnalyticLightNode { static get type() { return 'VolumeLightNode'; } setupDirect() { const uvw = T.positionWorld.sub(T.vec3(...O)).div(T.vec3(...S)); return { lightDirection: T.cameraViewMatrix.mul(T.vec4(T.texture3D(dT, uvw).xyz.add(T.vec3(0, 0.0001, 0)), 0)).xyz.normalize(), lightColor: T.texture3D(cT, uvw).rgb.mul(this.colorNode) }; } }
  if (VolumeLight.registerNode) VolumeLight.registerNode(VolumeLightNode); else renderer.library.addLight(VolumeLightNode, VolumeLight);
  // sempre accesa, di giorno a zero: toglierla cambierebbe l'elenco delle luci e farebbe ricompilare tutto
  const lamp = new VolumeLight(); scene.add(lamp);

  return {
    /** Da 0, pieno giorno, a 1, notte fonda. Cambiano solo numeri: nessuno shader si ricompila, nemmeno al tramonto. */
    night(n: number, emissive: [THREE.MeshStandardNodeMaterial, number][]) {
      const mix = (a, b) => a + (b - a) * n, fall = (a, b) => a * (b / a) ** n, tint = (u, a, b) => u.set(a).lerp(night.set(b), n), k = Math.min(1, n * 2), low = Math.max(0, n * 2 - 1);
      scene.backgroundIntensity = L.sky.back * (0.012 / L.sky.back) ** (L.clean ? n * n : n); scene.environmentIntensity = fall(L.sky.env, 0.075); disc.value = 1e4 * 0.0006 ** n; blush.value = 4 * n * (1 - n);
      // prima arrossisce, poi si spegne, e quello che resta è la luna
      sun.color.set(L.sun[0]).lerp(night.set(0xff6a30), k).lerp(night.set(0x9ab08a), low); sun.intensity = L.sun[1] * (0.22 / L.sun[1]) ** (n * n);
      tint(fogC.value, L.fog[0], 0x0b0c0a); tint(fogS.value, L.fog[1], 0x12130f); if (L.clean) for (const f of [fogC.value, fogS.value]) f.lerp(night.set(0x8a4a34), 0.75 * blush.value); fogD.value = mix(L.fog[2], 0.016); lamp.intensity = low; for (const [m, i] of emissive) m.emissiveIntensity = i * low; renderer.toneMappingExposure = mix(L.exposure, 1.15);
    },
    shadowSize(px: number) { if (sun.shadow.mapSize.x === px) return; sun.shadow.mapSize.set(px, px); sun.shadow.map?.dispose(); sun.shadow.map = null; },
    /** Le ombre seguono `f` a scatti di un texel, altrimenti i bordi friggono. */
    /** Una volta per fotogramma. Da sola la libreria rifà la mappa delle ombre anche per il riflesso sull'asfalto, identica. */
    cast() { sun.shadow.autoUpdate = false; sun.shadow.needsUpdate = true; },
    follow(f: THREE.Vector3) { const a = 104 / sun.shadow.mapSize.x, b = 64 / sun.shadow.mapSize.y, r = Math.round(f.dot(right) / a) * a, u = Math.round(f.dot(up) / b) * b; sun.target.position.copy(right).multiplyScalar(r).addScaledVector(up, u).addScaledVector(dir, f.dot(dir)); sun.position.copy(sun.target.position).addScaledVector(dir, 110); },
  };
}
