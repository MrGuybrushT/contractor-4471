import * as THREE from 'three';
import { createRandom } from '../../../sim/noise.ts';
import { addGroup, addMesh, roundedBox, type Vec3 } from '../geometry.ts';
import { surface, type SurfaceKind } from '../render/surfaces.ts';

const WIDTH = 1024;
const random = createRandom(23);

export interface SignOptions {
  text: string;
  width: number;
  height: number;
  background: string;
  ink: string;
  handwritten?: boolean;
  line?: number;
  corner?: number;
  backing?: SurfaceKind;
  backingTint?: Vec3;
  wear?: number;
  dust?: number;
}

export function addSign(
  parent: THREE.Object3D,
  options: SignOptions,
  position: Vec3,
  rotation: Vec3 = [0, 0, 0],
): THREE.Group {
  const { width, height, backing = 'wood', backingTint = [0.42, 0.27, 0.16] } = options;
  const group = addGroup(parent, position, rotation);
  const back = surface(backing, backingTint);
  addMesh(group, roundedBox(width, height, 0.03, 0.006), back, [0, 0, -0.017]);
  addMesh(
    group,
    new THREE.PlaneGeometry(width - 0.01, height - 0.01),
    surface('paint', [1, 1, 1], {
      map: drawText(options),
      wear: (options.wear ?? 0.25) * 0.35 - 0.22,
      dust: options.dust ?? 0.4,
    }),
    [0, 0, 0.0005],
  );
  return group;
}

function drawText(options: SignOptions): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = Math.round((WIDTH * options.height) / options.width);
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = options.background;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = ctx.strokeStyle = options.ink;
  ctx.lineWidth = options.line ?? 10;
  ctx.beginPath();
  ctx.roundRect(24, 24, canvas.width - 48, canvas.height - 48, options.corner ?? 10);
  ctx.stroke();

  const lines = options.text.split('\n');
  const family = options.handwritten ? 'Caveat Brush' : 'Oswald';
  let size = ((canvas.height - 90) / lines.length) * 0.86;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `${size}px "${family}"`;
  const widest = Math.max(...lines.map((line) => ctx.measureText(line).width));
  size *= Math.min(1, (canvas.width - 130) / widest);
  ctx.font = `${size}px "${family}"`;
  lines.forEach((line, i) => {
    const y = canvas.height / 2 + (i - (lines.length - 1) / 2) * size * 1.12 + size * 0.05;
    ctx.save();
    ctx.translate(canvas.width / 2 + (options.handwritten ? random(-14, 14) : 0), y);
    if (options.handwritten) ctx.rotate(random(-0.015, 0.015));
    ctx.fillText(line, 0, 0);
    ctx.restore();
  });
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}
