// @ts-nocheck: vedi materials.ts
import { borrowed } from '../sim/missions';
import * as THREE from 'three/webgpu';
import type { Assets } from './assets';
import type { Mats } from './materials';
import type { World } from '../sim/world';
import { haul, SAFES } from '../sim/claw';
import { createCarView } from './carView';
import { createHookView } from './hookView';
import { createSedanView } from './sedanView';
import { BADGE, LOGO, signTexture, VAULT } from './signs';

/** Tutto quello che si può agganciare: il corriere col pacco sul tetto, il blindato con le casseforti, la scorta. E il gancio di chi li rincorre. Vedi `sim/claw.ts`. */
export function createClawView(scene: THREE.Scene, A: Assets, M: Mats, hero) {
  const dull = (g) => { const l = []; g.traverse((o) => { if (o.isLight) l.push(o, ...(o.target ? [o.target] : [])); }); for (const o of l) o.removeFromParent(); scene.add(g); };
  const him = createCarView(A, M), van = createCarView(A, M); dull(him.group); dull(van.group); van.armoured(); van.cargo.visible = false;
  const pack = [0, 1].map(() => createSedanView(A, M, [0.035, 0.05, 0.052], 0.1, true, false, 'SCORTA', true, 0.25)); for (const p of pack) dull(p.group);
  const box = (to, m, sx, sy, sz, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; to.add(o); return o; }, rod = (to, m, r, l, x, y, z, rx = 0, rz = 0) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, l, 14), m); o.position.set(x, y, z); o.rotation.set(rx, 0, rz); o.castShadow = true; to.add(o); return o; };
  const plate = M.flat(0x5b615a, 0.55, 0.35), edge = M.flat(0x2b2a26, 0.7, 0.4), dark = M.flat(0x0a0a09, 0.95), green = M.flat(0x26352c, 0.5, 0.35), brass = M.flat(0xa8833a, 0.35, 0.7), glass = M.flat(0x0c1214, 0.12, 0.2);
  // la cassa blindata: cabina con le feritoie, vano dietro, spigoli e bulloni
  const g = van.group; box(g, plate, 0.86, 0.62, 1.5, -0.1, 1.61, 0); box(g, plate, 1.56, 0.08, 1.74, -1.4, 1.3, 0); box(g, plate, 1.56, 0.08, 1.74, -1.4, 2.27, 0); for (const s of [-1, 1]) { box(g, plate, 1.56, 0.92, 0.07, -1.4, 1.79, 0.835 * s); box(g, glass, 0.44, 0.17, 0.02, -0.12, 1.66, 0.753 * s); box(g, edge, 0.52, 0.03, 0.03, -0.12, 1.765, 0.757 * s); for (const x of [-2.18, -0.62]) box(g, edge, 0.07, 1.06, 0.09, x, 1.79, 0.85 * s); for (const y of [1.29, 2.29]) box(g, edge, 1.6, 0.07, 0.09, -1.4, y, 0.85 * s); }
  box(g, plate, 0.07, 0.94, 1.66, -0.65, 1.79, 0); box(g, dark, 0.02, 0.9, 1.6, -0.7, 1.79, 0); box(g, edge, 0.5, 0.1, 0.5, -1.3, 2.35, 0);
  { const bolts = new THREE.InstancedMesh(new THREE.SphereGeometry(0.016, 8, 5), edge, 44), mx = new THREE.Matrix4(); let n = 0; for (const s of [-1, 1]) for (const y of [1.38, 2.2]) for (let i = 0; i < 11; i++) bolts.setMatrixAt(n++, mx.makeTranslation(-2.08 + i * 0.136, y, 0.873 * s)); g.add(bolts); }
  const sign = new THREE.MeshStandardNodeMaterial({ map: signTexture(1.16, 0.44, VAULT, 420), roughness: 0.65 }), logo = new THREE.MeshStandardNodeMaterial({ map: signTexture(0.5, 0.4, LOGO, 700), roughness: 0.65 }); for (const s of [-1, 1]) { const o = new THREE.Mesh(new THREE.PlaneGeometry(1.16, 0.44), sign); o.position.set(-1.4, 1.8, 0.876 * s); o.rotation.y = s > 0 ? 0 : Math.PI; g.add(o); }
  const door = new THREE.Group(); g.add(door); door.position.set(-2.2, 1.79, 0); box(door, plate, 0.06, 0.88, 1.58, 0, 0, 0); for (const s of [-1, 1]) { box(door, edge, 0.03, 0.8, 0.05, -0.04, 0, 0.06 * s); rod(door, brass, 0.022, 0.5, -0.07, 0, 0.16 * s); const o = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.4), logo); o.position.set(-0.034, 0.12, 0.46 * s); o.rotation.y = -Math.PI / 2; door.add(o); }
  // le casseforti: a bordo del blindato, per strada, sul cassone di chi le ha strappate
  const safe = () => { const o = new THREE.Group(); box(o, green, 0.5, 0.46, 0.5, 0, 0, 0); box(o, edge, 0.02, 0.36, 0.4, -0.255, 0, 0); rod(o, brass, 0.075, 0.04, -0.28, 0.02, 0.06, 0, Math.PI / 2); rod(o, brass, 0.012, 0.2, -0.3, 0.02, 0.06, 0, 0); return o; };
  const aboard = [[-1.85, 1.57, -0.42], [-1.85, 1.57, 0.42], [-1.85, 1.57, 0]].map((p) => { const o = safe(); o.position.set(...p); g.add(o); return o; }), taken = [[-1.18, 1.18, -0.3], [-1.18, 1.18, 0.3], [-1.72, 1.18, 0]].map((p) => { const o = safe(); o.position.set(...p); o.visible = false; hero.group.add(o); return o; }), fallen = safe(); scene.add(fallen);
  // matricola sulle portiere del corriere: si legge, e nessuno la commenta
  const c0 = document.createElement('canvas'); c0.width = 340; c0.height = 140; const tex = new THREE.CanvasTexture(c0); tex.colorSpace = THREE.SRGBColorSpace; const tm = new THREE.MeshStandardNodeMaterial({ map: tex, transparent: true, depthWrite: false, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2 }); for (const s of [-1, 1]) { const q = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.25), tm); q.position.set(0.1, 1.06, 0.945 * s); q.rotation.y = s > 0 ? 0 : Math.PI; him.group.add(q); } let shown = 0;
  // lo stesso argano visto nel prologo, montato più in alto e più indietro
  const mount = new THREE.Group(); mount.position.set(-0.56, 0.44, 0); hero.group.add(mount); const hook = createHookView(scene, M, mount, { r: 0.036, colour: 0xd8a21c }) /* una cinghia gialla: di notte e da lontano il cavo del prologo spariva */, loose = him.cargo.children[0].clone(); scene.add(loose); const at = new THREE.Vector3();
  return {
    group: him.group, van: van.group, night(n: number) { him.night(n); van.night(n); for (const p of pack) p.night(n); },
    update(w: World, p, q) {
      const j = w.job, c = j.claw, on = !!c && c.phase !== 'attesa' && c.mode !== 'fermo' && w.mark.body.x > -300, safes = on && c.mode === 'blindato', n = haul(w); him.group.visible = on && !safes; van.group.visible = safes; const /* l'argano sta sul fuoristrada: quando si guida il carro o un'auto altrui, a quel posto non c'è */ armed = j.grip && j.mule.fatto && !borrowed(j.contract?.kind); mount.visible = armed; him.cargo.visible = !!c && ['canna', 'volo', 'teso'].includes(c.phase);
      if (on) (safes ? van : him).update(w.mark, p, w.mark.load < 0, false); door.visible = n < 1 && !(safes && c.phase === 'terra'); const left = SAFES - n - (safes && c.phase === 'terra' ? 1 : 0); aboard.forEach((o, i) => { o.visible = i < left; }); taken.forEach((o, i) => { o.visible = i < n; });
      pack.forEach((v, i) => { v.group.visible = w.guards[i].body.x > -300; if (v.group.visible) v.update(w.guards[i], q[i], w.guards[i].load < 0, true); });
      const badge = j.told.includes('4472') ? 4473 + (((c?.wins ?? 0) * 7) % 20) : 4472; if (on && !safes && shown !== badge && (c.phase === 'canna' || !shown)) { shown = badge; const x = c0.getContext('2d'); BADGE(String(badge), true)(x, c0.width, c0.height); tex.needsUpdate = true; }
      const lying = safes ? fallen : loose; fallen.visible = safes && c.phase === 'terra'; loose.visible = !!c && !safes && (c.phase === 'terra' || c.phase === 'bordo');
      if (lying.visible) { if (c.phase === 'terra') { lying.position.set(c.crate.x, c.crate.y, c.crate.z); const rest = Math.min(1, Math.max(0, c.crate.y - w.ground(c.crate.x, c.crate.z) - 0.24)); lying.rotation.set(rest * c.t * 5, c.crate.spin * 0.3, rest * c.t * 3); } else { hero.group.updateWorldMatrix(true, false); lying.position.copy(hero.group.localToWorld(at.set(-1.35, 1.16, 0))); lying.quaternion.setFromRotationMatrix(hero.group.matrixWorld); } }
      const f = c?.phase; hook.set(f === 'volo' ? 'gancio' : f === 'teso' ? 'teso' : f === 'terra' && c.t < 0.75 ? 'fuga' : armed ? 'dietro' : 'finita', f === 'terra' ? c.t + 0.3 : c?.t ?? 0, f === 'terra' ? lying : safes ? door : him.cargo.children[0]);
    },
  };
}
