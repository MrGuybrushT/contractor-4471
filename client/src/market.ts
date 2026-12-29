import * as THREE from 'three';
import { CLIENT_SPOTS } from '../../sim/bazaar.ts';
import type { ClientId, Site } from '../../sim/trade.ts';
import { CLIENT_LOOKS } from './models/clients.ts';
import { addPerson } from './models/person.ts';
import { bake } from './render/bake.ts';
import type { SharedUniforms } from './render/surfaces.ts';

/** Entro questa distanza un cliente si gira verso chi arriva. */
const NOTICE = 5;

/** I clienti di un bazar. Cambiano a ogni tratta, quindi si costruiscono quando servono. */
export class Market {
  private readonly bodies: (THREE.Group | null)[] = CLIENT_SPOTS.map(() => null);
  private readonly root = new THREE.Group();
  private shown = '';

  constructor(
    scene: THREE.Scene,
    private readonly shared: SharedUniforms,
  ) {
    scene.add(this.root);
  }

  /** `site` è null quando quel bazar non c'è più. */
  update(site: Site | null, viewer: THREE.Vector3, dt: number): void {
    this.root.visible = !!site;
    if (!site) return;
    const { bazaar } = site;
    this.root.position.set(site.x, site.y, site.z);
    const key = bazaar.clients.map(({ id }) => id).join(' ');
    if (key !== this.shown) {
      this.shown = key;
      bazaar.clients.forEach(({ id }, i) => this.replace(i, id));
    }
    const settle = 1 - Math.exp(-4 * dt);
    bazaar.clients.forEach(({ gone }, i) => {
      const body = this.bodies[i]!;
      body.visible = !gone;
      const { x, z, yaw } = CLIENT_SPOTS[i]!;
      const [dx, dz] = [viewer.x - site.x - x, viewer.z - site.z - z];
      const near = Math.hypot(dx, dz) < NOTICE;
      const wanted = near ? Math.atan2(-dz, dx) : yaw;
      const turn = wanted - body.rotation.y;
      body.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * settle;
    });
  }

  private replace(index: number, id: ClientId): void {
    const previous = this.bodies[index];
    if (previous) {
      this.root.remove(previous);
      for (const child of previous.children) (child as THREE.Mesh).geometry.dispose();
    }
    const model = new THREE.Group();
    addPerson(model, [0, 0, 0], 0, CLIENT_LOOKS[id]);
    const body = bake(model, this.shared);
    const { x, z, yaw } = CLIENT_SPOTS[index]!;
    body.position.set(x, 0, z);
    body.rotation.y = yaw;
    this.bodies[index] = body;
    this.root.add(body);
  }
}
