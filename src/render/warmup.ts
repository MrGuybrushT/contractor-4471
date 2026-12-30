// @ts-nocheck: vedi materials.ts
import * as THREE from 'three/webgpu';

/** Lascia respirare il browser. Il timer serve alle schede in secondo piano, dove i fotogrammi si fermano. */
const breathe = () => new Promise<void>((ok) => { const t = setTimeout(ok, 60); requestAnimationFrame(() => { clearTimeout(t); setTimeout(ok, 0); }); });

/**
 * Compila gli shader prima di partire, a scaglioni e con un avanzamento vero. Compilati tutti al primo
 * fotogramma bloccherebbero la scheda per decine di secondi; compilati alla prima apparizione, farebbero scatti in corsa.
 */
export async function warmUp(renderer, scene: THREE.Scene, pipe, progress: (p: number) => void): Promise<void> {
  const all: { o; visible: boolean; culled: boolean; count: number }[] = [];
  scene.traverse((o) => { if (o.isMesh || o.isPoints || o.isLine) all.push({ o, visible: o.visible, culled: o.frustumCulled, count: o.count }); });
  // anche ciò che ora è lontano o spento: prima o poi comparirà
  for (const a of all) { a.o.visible = true; a.o.frustumCulled = false; if (a.o.isInstancedMesh) a.o.count = Math.max(1, a.count); }
  const settle = async () => { if (renderer.backend.isWebGPUBackend) await Promise.race([renderer.backend.device.queue.onSubmittedWorkDone().catch(() => undefined), new Promise((ok) => setTimeout(ok, 4000))]); await breathe(); };
  progress(0); await breathe();
  try {
    // pochi materiali alla volta: la scena in parallelo dove si può, poi un disegno che scopre ombre, riflessi ed effetti
    const seen = new Set<string>(), one = all.filter(({ o }) => { if (o.userData.mirror) return false; const k = [o.material].flat().map((m) => m.uuid).concat(o.castShadow, o.receiveShadow, o.layers.mask, !!o.isInstancedMesh, !!o.geometry.index, Object.keys(o.geometry.attributes).sort()).join(); return !seen.has(k) && seen.add(k); });
    // la strada resta sempre: è lei che chiede il riflesso, e senza riflesso quegli shader non verrebbero fuori
    for (const a of all) a.o.visible = !!a.o.userData.mirror;
    pipe.render(); await settle();
    for (let i = 0; i < one.length; i += 4) { for (const a of one.slice(i, i + 4)) a.o.visible = true; await pipe.scenePass.compileAsync(renderer); pipe.render(); await settle(); for (const a of one.slice(i, i + 4)) a.o.visible = false; progress(Math.min(1, (i + 4) / one.length)); }
  } finally { for (const a of all) { a.o.visible = a.visible; a.o.frustumCulled = a.culled; if (a.o.isInstancedMesh) a.o.count = a.count; } }
  pipe.render(); await settle();
}
