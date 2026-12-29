import * as THREE from 'three';
import { CENTER_HEIGHT, type CarState } from '../../sim/car.ts';
import { groundHeight, roadCenter, roadSlope, type Leg } from '../../sim/leg.ts';
import type { Controls } from './controls.ts';
import type { Connection } from './net.ts';
import { createPose } from './prediction.ts';
import { QUALITIES, QUALITY_IDS, type QualityId } from './render/quality.ts';
import type { View } from './view.ts';

const SETTLE_MS = 800;
const RECORD_MS = 5000;
const BURST_FRAMES = 24;

interface Sample {
  livello: QualityId;
  momento: 'giorno' | 'notte';
  luogo: 'bazar' | 'strada' | 'officina';
  larghezza: number;
  altezza: number;
  fps: number;
  /** Durata del 95% dei fotogrammi, in ms: qui si vedono gli scatti. */
  fotogrammaP95: number;
  /** Costo di un fotogramma senza il limite dello schermo, in ms. */
  costoFotogramma: number;
}

export interface Measurement {
  versione: 3;
  data: string;
  browser: string;
  gpu: string;
  schermo: string;
  origineSicura: boolean;
  caricamentoMs: number;
  gamepad: { disponibile: boolean; rilevato: string | null };
  ritardoComandoMs: { mediana: number; p95: number } | null;
  passoServerMs: number;
  memoriaJsMB: number | null;
  scena: { triangoli: number; chiamate: number; texture: number };
  prove: Sample[];
}

export function percentile(values: readonly number[], p: number): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))] ?? NaN;
}

const round = (v: number, digits = 1) => Number(v.toFixed(digits));

interface Scene {
  id: QualityId;
  luogo: Sample['luogo'];
  night: 0 | 1;
}

/** Il bazar di notte ha più luci, la strada di giorno ha più terreno, polvere e ombre mobili. */
const SCENES: Scene[] = QUALITY_IDS.flatMap((id): Scene[] => [
  { id, luogo: 'strada', night: 0 },
  { id, luogo: 'bazar', night: 1 },
  { id, luogo: 'officina', night: 1 },
]);
/** Metri di strada percorsi durante una prova. */
const DRIVE = 115;

/** Percorso fisso: un giro del bazar, oppure un tratto di strada dietro l'auto. */
function place(view: View, trip: Trip, luogo: Sample['luogo'], t: number, dt: number): void {
  const { camera } = view;
  const { leg, car } = trip;
  if (luogo === 'bazar') {
    const angle = t * 2 * Math.PI + 1.5;
    const radius = 6.5 + 2.2 * Math.sin(t * 4 * Math.PI);
    camera.position.set(
      Math.cos(angle) * radius,
      1.7 + 0.7 * Math.sin(t * 6),
      Math.sin(angle) * radius,
    );
    camera.lookAt(0.2, 1.2, 0);
    view.follow(camera.position, true);
    return;
  }
  if (luogo === 'officina') {
    const { position } = view.workshop.root;
    const pose = createPose();
    pose.position.fromArray(car.position);
    pose.rotation.fromArray(car.rotation);
    view.vehicle.update(pose, car, leg, 1, dt);
    const angle = t * 2 * Math.PI;
    camera.position.set(Math.cos(angle) * 5, 1.6, Math.sin(angle) * 5).add(position);
    camera.lookAt(position.x, position.y + 0.9, position.z);
    view.follow(camera.position, true);
    return;
  }
  const z = leg.length - 200 - DRIVE * t;
  const x = roadCenter(leg, z);
  const yaw = Math.PI / 2 + Math.atan(roadSlope(leg, z));
  const pose = createPose();
  pose.position.set(x, groundHeight(leg, x, z) + CENTER_HEIGHT, z);
  pose.rotation.setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
  const moving: CarState = {
    ...car,
    position: pose.position.toArray(),
    velocity: [-Math.cos(yaw), 0, -23],
  };
  view.vehicle.showHands(false);
  view.vehicle.update(pose, moving, leg, 0, dt);
  view.effects.update(moving, view.vehicle.root, leg, dt);
  const back = z + 6.5;
  const behind = roadCenter(leg, back);
  camera.position.set(behind, groundHeight(leg, behind, back) + 2.4, back);
  camera.lookAt(x, pose.position.y + 0.8, z);
  view.follow(pose.position, true);
}

/** Tratta e auto su cui misurare. */
export interface Trip {
  leg: Leg;
  car: CarState;
}

const nextFrame = () => new Promise<number>((resolve) => requestAnimationFrame(resolve));

export async function measure(
  view: View,
  connection: Connection,
  controls: Controls,
  trip: Trip,
  loadMs: number,
  onProgress: (text: string) => void,
): Promise<Measurement> {
  const previous = view.quality;
  view.workshop.clear();
  const latencies = [...connection.latencies];
  const samples: Sample[] = [];
  let scene = { triangoli: 0, chiamate: 0, texture: 0 };
  try {
    for (const { id, luogo, night } of SCENES) {
      const label = `${QUALITIES[id].name}, ${luogo}`;
      onProgress(`${label} (${samples.length + 1} di ${SCENES.length})`);
      const height = QUALITIES[id].maxHeight;
      view.setQuality(id);
      view.forceSize({ width: Math.round((height * 16) / 9), height });
      view.setNight(night);
      const show = (t: number, dt: number) => {
        place(view, trip, luogo, t, dt);
        view.render();
      };
      show(0, 0);
      view.terrain.update(view.camera.position.z, Infinity);
      samples.push(await record(view, { id, luogo, night }, show));
      const { render, memory } = view.renderer.info;
      scene = { triangoli: render.triangles, chiamate: render.calls, texture: memory.textures };
    }
  } finally {
    view.forceSize(null);
    view.setQuality(previous);
  }

  const memory = (performance as { memory?: { usedJSHeapSize: number } }).memory;
  return {
    versione: 3,
    data: new Date().toISOString(),
    browser: navigator.userAgent,
    gpu: gpuName(view.renderer.getContext()),
    schermo: `${screen.width}x${screen.height} @${window.devicePixelRatio}`,
    origineSicura: window.isSecureContext,
    caricamentoMs: Math.round(loadMs),
    gamepad: { disponibile: controls.gamepadAvailable, rilevato: controls.gamepad },
    ritardoComandoMs: latencies.length
      ? { mediana: round(percentile(latencies, 0.5)), p95: round(percentile(latencies, 0.95)) }
      : null,
    passoServerMs: round(connection.tickMs, 3),
    memoriaJsMB: memory ? Math.round(memory.usedJSHeapSize / 1e6) : null,
    scena: scene,
    prove: samples,
  };
}

type Show = (t: number, dt: number) => void;

async function record(view: View, { id, luogo, night }: Scene, show: Show): Promise<Sample> {
  const start = await nextFrame();
  let now = start;
  while (now - start < SETTLE_MS) {
    show(0, 0);
    now = await nextFrame();
  }
  const begin = now;
  const frames: number[] = [];
  while (now - begin < RECORD_MS) {
    show((now - begin) / RECORD_MS, (frames.at(-1) ?? 0) / 1000);
    const next = await nextFrame();
    frames.push(next - now);
    now = next;
  }
  const { width, height } = view.size;
  return {
    livello: id,
    momento: night ? 'notte' : 'giorno',
    luogo,
    larghezza: width,
    altezza: height,
    fps: round((frames.length * 1000) / (now - begin)),
    fotogrammaP95: round(percentile(frames, 0.95)),
    costoFotogramma: round(measureBurst(view, show), 2),
  };
}

/** Disegna una raffica senza aspettare lo schermo e forza la GPU a finire. */
function measureBurst(view: View, show: Show): number {
  const gl = view.renderer.getContext();
  const pixel = new Uint8Array(4);
  const finish = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
  show(0, 0);
  finish();
  const start = performance.now();
  for (let i = 0; i < BURST_FRAMES; i++) {
    show(i / BURST_FRAMES, 1 / 60);
    finish();
  }
  return (performance.now() - start) / BURST_FRAMES;
}

function gpuName(gl: WebGLRenderingContext | WebGL2RenderingContext): string {
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  return String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
}

export async function saveMeasurement(result: Measurement): Promise<string> {
  const response = await fetch('/api/misure', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(result),
  });
  const body = (await response.json()) as { file?: string; error?: string };
  if (!response.ok || !body.file) throw new Error(body.error ?? `Errore ${response.status}`);
  return body.file;
}
