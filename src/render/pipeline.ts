// @ts-nocheck: vedi materials.ts
import * as THREE from 'three/webgpu';
import * as T from 'three/tsl';
import { ao } from 'three/addons/tsl/display/GTAONode.js';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { traa } from 'three/addons/tsl/display/TRAANode.js';
import { taau } from 'three/addons/tsl/display/TAAUNode.js';

export interface Quality { height: number; reflect: number; ao: number; shadow: number; scale: number }
/** `scale` sotto 1 disegna a risoluzione ridotta e ricostruisce l'immagine nel tempo. */
export const QUALITY: Record<string, Quality> = {
  basso: { height: 720, reflect: 0.3, ao: 0, shadow: 2048, scale: 1 },
  medio: { height: 1080, reflect: 0.5, ao: 8, shadow: 2048, scale: 1 },
  alto: { height: 1440, reflect: 0.4, ao: 8, shadow: 4096, scale: 1 },
  ultra: { height: 2160, reflect: 0.4, ao: 8, shadow: 4096, scale: 0.667 },
};

export function createPipeline(renderer, scene, camera, reflection, q: Quality) {
  camera.layers.enable(1); reflection.reflector.getVirtualCamera(camera).layers.set(0); reflection.reflector.resolutionScale = q.reflect;
  const sp = T.pass(scene, camera); if (q.scale < 1) sp.setResolutionScale(q.scale);
  // i trasparenti (vetri, polvere) non scrivono la profondità: con alfa 0 lasciano anche normale e velocità di ciò che sta dietro.
  // Altrimenti l'occlusione calcola la strada con l'inclinazione del parabrezza e la annerisce.
  const solid = (v) => T.Fn(({ material }) => material.transparent && !material.depthWrite ? T.vec4(0) : T.vec4(v, 1))();
  const mrt = T.mrt({ output: T.output, normal: solid(T.packNormalToRGB(T.normalView)), velocity: solid(T.vec3(T.velocity, 0)) });
  for (const k of ['normal', 'velocity']) mrt.setBlendMode(k, new THREE.BlendMode(THREE.MaterialBlending));
  sp.setMRT(mrt);
  const col = sp.getTextureNode('output'), dep = sp.getTextureNode('depth'), vel = sp.getTextureNode('velocity'), nor = T.sample((uv) => T.unpackRGBToNormal(sp.getTextureNode('normal').sample(uv)));
  let c = col;
  if (q.ao) { const g = ao(dep, nor, camera); g.resolutionScale = 0.5; g.samples.value = q.ao; g.radius.value = 0.55; g.thickness.value = 1; g.distanceExponent.value = 1.4; c = T.vec4(col.rgb.mul(T.mix(g.getTextureNode().r, 1, T.saturate(T.luminance(col.rgb).mul(0.45)))), col.a); }
  c = q.scale < 1 ? taau(c, dep, vel, camera) : traa(c, dep, vel, camera);
  c = c.add(bloom(c, 0.22, 0.7, 1)); c = c.mul(T.mix(1, 0.72, T.smoothstep(0.35, 0.82, T.screenUV.sub(0.5).length())));
  const pp = new THREE.RenderPipeline(renderer); pp.outputNode = c; pp.scenePass = sp; return pp;
}
