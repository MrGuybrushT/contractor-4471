// @ts-nocheck: vedi materials.ts
import * as THREE from 'three/webgpu';
import { rads } from '../sim/fuel';
import { fuse } from './fuse';
import type { World } from '../sim/world';
import type { Mats } from './materials';

const S = 192, N = 5, { PI, cos, sin, min, max } = Math, CREAM = '#e6dcc0', INK = '#1a140d', RED = '#b3261a';

/** Quadranti del rottame: ognuno arriva con il suo pezzo, da dove quel pezzo stava prima. Una sola texture, cinque riquadri. */
export function createGauges(M: Mats) {
  const g = new THREE.Group(), el = document.createElement('canvas'); el.width = S * N; el.height = S; const c = el.getContext('2d')!, t = new THREE.CanvasTexture(el); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter;
  const glass = new THREE.MeshStandardNodeMaterial({ map: t, roughness: 0.25, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.4 }), black = M.flat(0x0b0a09, 0.5), brass = M.flat(0x8a6a2c, 0.35, 0.8), dials = [];
  for (let i = 0; i < N; i++) {
    const d = new THREE.Group(), geo = i ? new THREE.CircleGeometry(0.043, 28) : new THREE.PlaneGeometry(0.1, 0.082), u = geo.attributes.uv; for (let k = 0; k < u.count; k++) u.setX(k, (u.getX(k) + i) / N);
    const face = new THREE.Mesh(geo, glass); face.position.z = 0.004; d.add(face, i ? new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.006, 8, 28), i === 2 ? brass : black) : new THREE.Mesh(new THREE.BoxGeometry(0.112, 0.094, 0.006), black));
    const back = new THREE.Mesh(i ? new THREE.CylinderGeometry(0.046, 0.04, 0.03, 20) : new THREE.BoxGeometry(0.112, 0.094, 0.03), black); if (i) back.rotation.x = PI / 2; back.position.z = -0.018; const leg = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.07, 0.012), black); leg.position.set(0, -0.07, -0.02); d.add(back, leg); d.position.set((i === 4 ? -2 : i - 1) * 0.118, 0, 0); g.add(d); dials.push(d); fuse(d.children.filter((o) => o !== face), d);
  }
  const trace = new Float32Array(S); let head = 0, beat = 0, clock = 0, needle = [0, 0, 0, 0];
  const dial = (x0, top, marks, value, redFrom, label, sub) => {
    const x = x0 + S / 2, y = S / 2, a = (v) => PI * 0.75 + v * PI * 1.5; c.fillStyle = CREAM; c.fillRect(x0, 0, S, S); c.lineWidth = 11; c.strokeStyle = RED; c.beginPath(); c.arc(x, y, S * 0.41, a(redFrom), a(1)); c.stroke();
    c.strokeStyle = c.fillStyle = INK; c.textAlign = 'center'; c.textBaseline = 'middle'; marks.forEach((m, i) => { const q = a(i / (marks.length - 1)); c.lineWidth = 4; c.beginPath(); c.moveTo(x + cos(q) * S * 0.44, y + sin(q) * S * 0.44); c.lineTo(x + cos(q) * S * 0.36, y + sin(q) * S * 0.36); c.stroke(); c.font = `500 ${S * 0.11}px Oswald`; c.fillText(m, x + cos(q) * S * 0.27, y + sin(q) * S * 0.27); });
    c.font = `500 ${S * 0.1}px Oswald`; c.fillText(label, x, y + S * 0.23); c.fillStyle = RED; c.font = `400 ${S * 0.09}px "Caveat Brush"`; c.fillText(sub, x, y + S * 0.37); void top;
    const q = a(max(-0.02, min(1.04, value))); c.strokeStyle = '#0d0a07'; c.lineWidth = 6; c.beginPath(); c.moveTo(x - cos(q) * S * 0.08, y - sin(q) * S * 0.08); c.lineTo(x + cos(q) * S * 0.37, y + sin(q) * S * 0.37); c.stroke(); c.beginPath(); c.arc(x, y, S * 0.05, 0, 7); c.fillStyle = '#0d0a07'; c.fill();
  };
  return {
    group: g,
    mount(car: THREE.Object3D, at) { g.position.set(at.x, at.y, at.z); g.rotation.set(at.tilt, at.yaw, 0, 'YXZ'); car.add(g); },
    night(n: number) { glass.emissiveIntensity = 0.35 + 0.4 * n; },
    update(w: World, inside: boolean, dt: number) {
      const { grades: q, extras: x, breath } = w.job, on = [q.motore >= 2, q.motore >= 3, x.turbo, x.gas, x.reattore]; dials.forEach((d, i) => { d.visible = on[i]; }); if (!on.some(Boolean)) return;
      const b = w.car.body, h = w.chaser.body, far = Math.hypot(b.x - h.x, b.z - h.z), hunted = w.job.phase === 'fuga', bpm = 58 + (hunted ? 130 * max(0, 1 - far / 70) ** 1.2 : 28 * max(0, 1 - far / 45));
      // il tracciato avanza sempre alla stessa velocità, i battiti no
      for (let n = max(1, Math.round(dt * 110)), i = 0; i < n; i++) { beat = (beat + (dt / n) * (bpm / 60)) % 1; const p = beat; trace[head] = p < 0.05 ? -0.12 : p < 0.09 ? 1 : p < 0.13 ? -0.45 : p > 0.3 && p < 0.42 ? 0.2 * sin(((p - 0.3) / 0.12) * PI) : 0; head = (head + 1) % S; }
      needle[0] += (min(1.04, w.heap.rpm / 6000) - needle[0]) * min(1, dt * 14); needle[1] += (breath.boost - needle[1]) * min(1, dt * 10); needle[2] += (w.job.gas - needle[2]) * min(1, dt * 6); needle[3] += (rads(w) + 0.05 * sin(w.time * 31) * sin(w.time * 7) - needle[3]) * min(1, dt * 12); clock += dt; if (!inside || clock < 0.05) return; clock = 0;
      if (on[0]) { c.fillStyle = '#06140c'; c.fillRect(0, 0, S, S); c.strokeStyle = '#12382a'; c.lineWidth = 1; for (let i = 0; i <= S; i += 24) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, S); c.moveTo(0, i); c.lineTo(S, i); c.stroke(); } const hot = breath.boiled || breath.heat > 0.8, ink = hot ? '#ff5a36' : '#7dffb0'; c.strokeStyle = ink; c.lineWidth = 4; c.beginPath(); for (let i = 0; i < S; i++) { const y = S * 0.56 - trace[i] * S * 0.3; if (i === 0 || i === head) c.moveTo(i, y); else c.lineTo(i, y); } c.stroke(); c.fillStyle = '#06140c'; c.fillRect(head, 0, 9, S); c.fillStyle = ink; c.textBaseline = 'alphabetic'; c.textAlign = 'left'; c.font = `500 ${S * 0.17}px Oswald`; c.fillText(String(Math.round(bpm)), 10, S * 0.2); c.textAlign = 'right'; c.font = `400 ${S * 0.11}px Oswald`; c.fillText(breath.boiled ? 'FEBBRE' : hot ? 'SCOTTA' : hunted ? 'PAURA' : 'STABILE', S - 8, S * 0.18); c.fillStyle = '#12382a'; c.fillRect(10, S * 0.9, S - 20, 8); c.fillStyle = ink; c.fillRect(10, S * 0.9, (S - 20) * breath.heat, 8); }
      if (on[1]) dial(S, 0, ['0', '1', '2', '3', '4', '5', '6'], needle[0], 0.8, 'GIRI', 'eterno riposo');
      if (on[2]) dial(S * 2, 0, ['0', '3', '6', '9', '12', '15'], needle[1] * 0.75, 0.8, 'BAR', 'del bar');
      if (on[3]) dial(S * 3, 0, ['', 'Ahi', 'Ah', 'Ahah', 'Ahahah'], needle[2], 0.98, 'N₂O', 'del dentista');
      if (on[4]) dial(S * 4, 0, ['0', '1', '5', '20', 'boh'], needle[3], 0.75, 'GEIGER', 'di famiglia');
      t.needsUpdate = true;
    },
  };
}
