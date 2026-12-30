// @ts-nocheck: vedi materials.ts
import * as THREE from 'three/webgpu';
import type { Mats } from './materials';

/** Il telefono vero, sul cruscotto dell'auto che si guida: mostra lo stesso schermo dell'interfaccia. */
export function createPhoneView(M: Mats, screen: HTMLCanvasElement) {
  const g = new THREE.Group(), t = new THREE.CanvasTexture(screen); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter;
  const glass = new THREE.MeshStandardNodeMaterial({ map: t, roughness: 0.15, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.5 }), black = M.flat(0x0a0a0a, 0.4); let shown = -1, clock = 0;
  const b = new THREE.Mesh(new THREE.BoxGeometry(0.084, 0.151, 0.01), black), arm = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.09, 0.015), black); b.position.z = -0.007; arm.position.set(0, -0.1, -0.012); g.add(new THREE.Mesh(new THREE.PlaneGeometry(0.076, 0.1436), glass), b, arm);
  return {
    mount(car: THREE.Object3D, at: { x: number; y: number; z: number; yaw: number }) { g.position.set(at.x, at.y, at.z); g.rotation.set(0, at.yaw, 0, 'YXZ'); car.add(g); },
    night(n: boolean) { glass.emissiveIntensity = n ? 1.1 : 0.5; },
    /** Copia lo schermo al massimo venti volte al secondo, e solo se da qui si vede. */
    update(frame: number, inside: boolean, dt: number) { clock += dt; if (!inside || frame === shown || clock < 0.05) return; shown = frame; clock = 0; t.needsUpdate = true; },
  };
}
