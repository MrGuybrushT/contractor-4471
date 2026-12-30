// @ts-nocheck: vedi materials.ts
import * as THREE from 'three/webgpu';
import type { Assets } from './assets';
import type { Mats } from './materials';
import type { World } from '../sim/world';
import { createCarView } from './carView';
import { createHookView } from './hookView';

/** Il corriere col pacco sul tetto e il gancio montato sul rollbar di chi lo rincorre. Fa parte della prova: vedi `sim/claw.ts`. */
export function createClawView(scene: THREE.Scene, A: Assets, M: Mats, hero) {
  const him = createCarView(A, M); { const l = []; him.group.traverse((o) => { if (o.isLight) l.push(o, ...(o.target ? [o.target] : [])); }); for (const o of l) o.removeFromParent(); } scene.add(him.group);
  // lo stesso argano visto nel prologo, montato più in alto e più indietro
  const mount = new THREE.Group(); mount.position.set(-0.56, 0.44, 0); hero.group.add(mount); const hook = createHookView(scene, M, mount, { r: 0.036, colour: 0xd8a21c }) /* una cinghia gialla: di notte e da lontano il cavo del prologo spariva */, loose = him.cargo.children[0].clone(); scene.add(loose); const at = new THREE.Vector3();
  return {
    group: him.group, night(n: boolean) { him.night(n); },
    update(w: World, p) {
      const c = w.job.claw, on = !!c && c.phase !== 'attesa' && w.mark.body.x > -300; him.group.visible = on; mount.visible = !!c; him.cargo.visible = !!c && ['canna', 'volo', 'teso'].includes(c.phase); loose.visible = !!c && (c.phase === 'terra' || c.phase === 'bordo'); if (on) him.update(w.mark, p, w.mark.load < 0, false);
      if (loose.visible) { if (c.phase === 'terra') { loose.position.set(c.crate.x, c.crate.y, c.crate.z); const rest = Math.min(1, Math.max(0, c.crate.y - w.ground(c.crate.x, c.crate.z) - 0.24)); loose.rotation.set(rest * c.t * 5, c.t < 2 ? c.crate.spin * 0.3 : c.crate.spin * 0.3, rest * c.t * 3); } else { hero.group.updateWorldMatrix(true, false); loose.position.copy(hero.group.localToWorld(at.set(-1.35, 1.16, 0))); loose.quaternion.setFromRotationMatrix(hero.group.matrixWorld); } }
      const f = c?.phase; hook.set(f === 'volo' ? 'gancio' : f === 'teso' ? 'teso' : f === 'terra' && c.t < 0.75 ? 'fuga' : c ? 'dietro' : 'finita', f === 'terra' ? c.t + 0.3 : c?.t ?? 0, f === 'terra' ? loose : him.cargo.children[0]);
    },
  };
}
