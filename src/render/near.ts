import * as THREE from 'three/webgpu';

/**
 * Le istanze cambiano posto nell'elenco quando questo si ricompone, ma non si sono mosse. three.js terrebbe la
 * matrice del fotogramma prima, che è di un altro oggetto: vettori di moto falsi e un lampo sulle facciate.
 * Qui la matrice precedente è quella attuale: resta giusto il moto della camera, l'unico che conta.
 */
export function steady(mesh: THREE.InstancedMesh): THREE.InstancedMesh { const m = mesh.instanceMatrix; m.clone = () => m; return mesh; }

/**
 * Istanze disegnate solo vicino alla camera. L'elenco si ricompone quando la camera cambia casella,
 * quindi il numero di chiamate di disegno non dipende dalla grandezza del quartiere.
 */
export class NearInstances {
  private sets = new Map<string, { g: THREE.BufferGeometry; m: THREE.Material; at: number[]; mat: number[]; cast: boolean; small: boolean; mesh?: THREE.InstancedMesh }>();
  readonly centre = new THREE.Vector2(1e9, 1e9);
  constructor(readonly radius: number, private readonly cell = 8) {}

  add(g: THREE.BufferGeometry, m: THREE.Material, matrix: THREE.Matrix4, x: number, z: number, cast = false, small = false): void {
    const k = g.uuid + m.uuid; let s = this.sets.get(k);
    if (!s) this.sets.set(k, (s = { g, m, at: [], mat: [], cast, small }));
    s.at.push(x, z); s.mat.push(...matrix.elements);
  }
  build(scene: THREE.Scene, min: [number, number], max: [number, number]): void {
    for (const s of this.sets.values()) {
      let cap = 1;
      for (let x = min[0]; x <= max[0]; x += this.cell) for (let z = min[1]; z <= max[1]; z += this.cell) { let n = 0; for (let i = 0; i < s.at.length; i += 2) if ((s.at[i]! - x) ** 2 + (s.at[i + 1]! - z) ** 2 < (this.radius + this.cell) ** 2) n++; cap = Math.max(cap, n); }
      const mesh = (s.mesh = steady(new THREE.InstancedMesh(s.g, s.m, cap)));
      mesh.frustumCulled = false; mesh.castShadow = s.cast; mesh.receiveShadow = true; mesh.count = 0; if (s.small) mesh.layers.set(1);
      scene.add(mesh);
    }
  }
  update(x: number, z: number): boolean {
    const cx = Math.round(x / this.cell) * this.cell, cz = Math.round(z / this.cell) * this.cell;
    if (cx === this.centre.x && cz === this.centre.y) return false;
    this.centre.set(cx, cz); const r2 = this.radius ** 2;
    for (const s of this.sets.values()) {
      const a = s.mesh!.instanceMatrix.array as Float32Array, cap = a.length / 16; let n = 0;
      for (let i = 0; i < s.at.length && n < cap; i += 2) if ((s.at[i]! - cx) ** 2 + (s.at[i + 1]! - cz) ** 2 < r2) { const o = i * 8; for (let k = 0; k < 16; k++) a[n * 16 + k] = s.mat[o + k]!; n++; }
      s.mesh!.count = n; s.mesh!.visible = n > 0; s.mesh!.instanceMatrix.needsUpdate = true;
    }
    return true;
  }
}
