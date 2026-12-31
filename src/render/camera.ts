import * as THREE from 'three/webgpu';
import { clamp, damp, wrap } from '../sim/math';
import { toLocal } from '../sim/body';
import { inside } from '../sim/den';
import type { World } from '../sim/world';
import { hearsing } from '../sim/carro';
import { EYE, SEAT } from './carView';

export interface Pose { x: number; y: number; z: number; yaw: number; pitch: number; roll: number }

/** Terza persona elastica che guarda dove va l'auto, non dove punta il muso; prima persona al posto di guida. */
export function createCamera() {
  const cam = new THREE.PerspectiveCamera(58, 16 / 9, 0.08, 700);
  let haul = 0, yaw = 0, ox = 0, oy = 0, idle = 9, dist = 6.6, shake = 0, height = 0, slide = 0, first = false, t = 0, fresh = true, aim: { x: number; y: number; z: number } | null = null, turn = 0, was = false, windows: THREE.Vector3[] = [], further = 0;
  const look = new THREE.Vector3(), goal = new THREE.Vector3(), pane = new THREE.Vector3(), lean = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YZX');
  return {
    cam,
    get first() { return first; }, get visiting() { return aim !== null; },
    toggle() { first = !first; ox = oy = 0; fresh = true; },
    snap() { fresh = true; },
    /** Al volante e con la testa girata verso un punto; con `null` si torna alla visuale di prima. */
    visit(p: { x: number; y: number; z: number } | null, panes: THREE.Vector3[] = [], out = 0) { further = out; if (p && !aim) { was = first; first = true; ox = oy = 0; fresh = true; } if (!p && aim) { first = was; ox = oy = 0; fresh = true; if (!was) turn = 0; } aim = p ? { ...p } : null; if (p) { goal.set(p.x, p.y, p.z); windows = panes; } },
    kick(v: number) { shake = Math.min(1, shake + v); },
    update(world: World, p: Pose, input: { x: number; y: number }, recentre: boolean, strength: number, dt: number) {
      const { car } = world, b = car.body, v = car.speed, tall = car === world.hero && !hearsing(world); t += dt; shake = damp(shake, 0, 5, dt);
      if (input.x || input.y) { ox -= input.x; oy = clamp(oy - input.y, -0.5, 0.75); idle = 0; } else idle += dt;
      if (recentre && idle > 1.4 && v > 3) { ox = damp(wrap(ox), 0, 3, dt); oy = damp(oy, 0, 3, dt); }
      if (first) ox = clamp(ox, -2.4, 2.4);
      const n = shake * shake * strength, j = (f: number) => Math.sin(t * f) * Math.cos(t * f * 0.73 + 1);
      if (first) {
        e.set(p.roll, p.yaw, p.pitch); q.setFromEuler(e); cam.position.copy(tall ? EYE : SEAT).applyQuaternion(q).add(look.set(p.x, p.y, p.z));
        // la testa anticipa un po' la curva e il traverso
        slide = damp(slide, clamp(-car.steer * 0.35 - car.drift * 0.45, -0.5, 0.5), 5, dt); turn = damp(turn, aim ? 1 : 0, 3.2, dt);
        // ci si sporge: l'occhio va dietro al finestrino giusto, in linea con lo sportello, così nessun montante copre la vista
        if (turn > 0.001 && windows.length) {
          let near = Infinity; for (const o of windows) { look.copy(o).applyQuaternion(q).add(pane.set(p.x, p.y, p.z)); const d = look.distanceTo(goal); if (d < near) { near = d; lean.copy(look); } }
          pane.copy(lean).sub(goal).setY(0).normalize(); const low = !tall; lean.addScaledVector(pane, (low ? 0.26 : 0.42) + further); lean.y += low ? 0.04 : 0.1; cam.position.lerp(lean, turn);
        }
        const dx = goal.x - cam.position.x, dz = goal.z - cam.position.z, far = Math.hypot(dx, dz) || 1;
        const base = p.yaw + slide, a = base + wrap(Math.atan2(-dz, dx) - base) * turn + ox * (1 - turn * 0.7), d = -0.1 * (1 - turn) + Math.atan2(goal.y - cam.position.y, far) * turn + oy * (1 - turn * 0.7); look.set(Math.cos(a) * Math.cos(d), Math.sin(d) + p.pitch * 0.7, -Math.sin(a) * Math.cos(d)).add(cam.position);
        cam.up.set(0, 1, 0).applyAxisAngle(new THREE.Vector3(Math.cos(p.yaw), 0, -Math.sin(p.yaw)), p.roll * 0.6); cam.position.y += j(47) * n * 0.05; cam.position.x += j(39) * n * 0.05; cam.lookAt(look);
        cam.fov = damp(cam.fov, 72 + clamp(v / 40, 0, 1) * 8 - turn * 10, 4, dt);
      } else {
        const back = b.vx * Math.cos(b.yaw) - b.vz * Math.sin(b.yaw) < -2, way = v > 3 && !back ? Math.atan2(-b.vz, b.vx) : p.yaw, want = p.yaw + wrap(way - p.yaw) * 0.55;
        if (fresh) { yaw = want; height = p.y; } yaw += wrap(want - yaw) * (1 - Math.exp(-(2.2 + v * 0.16) * dt)); height = damp(height, p.y, 9, dt);
        haul = damp(haul, world.job.tow ? 1 : 0, 2.5, dt); // col traino si arretra: la coda va vista
        const a = yaw + ox, el = 0.24 + oy + haul * 0.1, wish = 6.2 + clamp(v / 40, 0, 1) * 1.5 + haul * 5.4, tx = p.x + Math.cos(p.yaw) * 0.3, tz = p.z - Math.sin(p.yaw) * 0.3, ty = height + (tall ? 1.35 : hearsing(world) ? 1.2 : 1.05), dx = -Math.cos(a), dz = Math.sin(a);
        const free = clear(world, tx, tz, dx, dz, wish); dist = free < dist ? damp(dist, free, 18, dt) : damp(dist, free, 3, dt); if (fresh) dist = free;
        const r = dist * Math.cos(el), y = Math.max(ty + dist * Math.sin(el), world.ground(tx + dx * r, tz + dz * r) + 0.4);
        cam.position.set(tx + dx * r + j(41) * n * 0.25, y + j(53) * n * 0.25, tz + dz * r + j(37) * n * 0.25); cam.up.set(0, 1, 0); cam.lookAt(tx - dx * 2.2, ty + 0.25, tz - dz * 2.2);
        cam.fov = damp(cam.fov, 56 + clamp(v / 38, 0, 1) * 14, 4, dt);
      }
      fresh = false; cam.updateProjectionMatrix();
    },
  };
}

/** Quanto si può arretrare prima di finire dentro un palazzo. */
function clear(w: World, x: number, z: number, dx: number, dz: number, max: number): number {
  // in garage si resta sotto il tetto: da fuori si vedrebbe solo la saracinesca
  if (dz < -0.1 && inside(w) && (w.car.speed < 4 || w.job.door.shut > 0)) max = Math.max(1.2, Math.min(max, (z - w.city.home.z - 0.7) / -dz));
  for (let d = 1.2; d <= max; d += 0.3) for (const o of w.near(x + dx * d, z + dz * d)) if (o.top > 3 && o.radius === undefined) { const [l, s] = toLocal(o, x + dx * d, z + dz * d); if (Math.abs(l) < o.hl + 0.35 && Math.abs(s) < o.hw + 0.35) return Math.max(1.2, d - 0.3); }
  return max;
}
