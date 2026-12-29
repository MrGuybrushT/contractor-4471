import * as THREE from 'three';
import type { PlayerState } from '../../sim/world.ts';
import type { Vec3 } from './geometry.ts';
import { addPerson } from './models/person.ts';
import { bake } from './render/bake.ts';
import type { SharedUniforms } from './render/surfaces.ts';

const EYE_HEIGHT = 1.62;
const COATS: Vec3[] = [
  [0.42, 0.1, 0.055],
  [0.05, 0.26, 0.28],
  [0.55, 0.34, 0.06],
  [0.2, 0.12, 0.3],
  [0.12, 0.26, 0.1],
  [0.5, 0.42, 0.3],
  [0.1, 0.16, 0.34],
  [0.38, 0.16, 0.2],
];
const HATS = ['colander', 'brim', 'wrap'] as const;

/** Gli altri visitatori collegati. Ogni posto ha i suoi colori. */
export class Avatars {
  private readonly bodies = new Map<number, THREE.Group>();

  constructor(
    private readonly scene: THREE.Scene,
    private readonly shared: SharedUniforms,
  ) {}

  /** Restituisce true se qualcuno si è mosso, è arrivato o è uscito. */
  update(players: PlayerState[], self: number, driver: number | null): boolean {
    let changed = false;
    const present = new Set<number>();
    for (const player of players) {
      // Chi guida non si vede da fuori: dai finestrini si nota solo il defunto.
      if (player.id === self || player.id === driver) continue;
      present.add(player.id);
      let body = this.bodies.get(player.id);
      if (!body) {
        body = this.build(player.id);
        this.bodies.set(player.id, body);
        this.scene.add(body);
        changed = true;
      }
      const y = player.y - EYE_HEIGHT;
      const yaw = player.yaw + Math.PI / 2;
      const { position, rotation } = body;
      if (
        Math.abs(position.x - player.x) +
          Math.abs(position.y - y) +
          Math.abs(position.z - player.z) +
          Math.abs(rotation.y - yaw) >
        1e-3
      )
        changed = true;
      position.set(player.x, y, player.z);
      rotation.y = yaw;
    }
    for (const [id, body] of this.bodies) {
      if (present.has(id)) continue;
      this.scene.remove(body);
      for (const child of body.children) (child as THREE.Mesh).geometry.dispose();
      this.bodies.delete(id);
      changed = true;
    }
    return changed;
  }

  private build(id: number): THREE.Group {
    const model = new THREE.Group();
    addPerson(model, [0, 0, 0], 0, {
      coat: COATS[id % COATS.length],
      poncho: true,
      goggles: true,
      scarf: [0.5, 0.42, 0.28],
      hat: HATS[id % HATS.length],
      left: { elbow: [0.03, 1.1, -0.27], hand: [0.14, 0.84, -0.3], curl: 0.6 },
      right: { elbow: [0.03, 1.1, 0.27], hand: [0.14, 0.84, 0.3], curl: 0.6 },
    });
    return bake(model, this.shared);
  }
}
