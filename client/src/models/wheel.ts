import type * as THREE from 'three';
import { PI, addGroup, addMesh, cylinder, lathe, type Vec3 } from '../geometry.ts';
import { surface, type Surface } from '../render/surfaces.ts';
import { palette } from './palette.ts';

export function tyreGeometry(radius: number, width: number) {
  const profile: [number, number][] = [
    [0.6, -0.42],
    [0.7, -0.5],
    [0.9, -0.52],
    [0.975, -0.44],
    [1, -0.3],
    [1.005, 0],
    [1, 0.3],
    [0.975, 0.44],
    [0.9, 0.52],
    [0.7, 0.5],
    [0.6, 0.42],
  ];
  return lathe(
    profile.map(([r, w]) => [r * radius, w * width]),
    56,
  ).rotateX(PI / 2);
}

export const tyreSurface = (radius: number) => surface('rubber', [0, 0, 0], { extra: radius });

export function addWheel(
  parent: THREE.Object3D,
  position: Vec3,
  radius: number,
  width: number,
  rim: Surface,
  facing: 1 | -1 = 1,
) {
  const wheel = addGroup(parent, position);
  addMesh(wheel, tyreGeometry(radius, width), tyreSurface(radius));
  const hub = addGroup(wheel, [0, 0, 0], [0, facing < 0 ? PI : 0, 0]);
  const disc: [number, number][] = [
    [0.62, 0.4],
    [0.6, 0.44],
    [0.56, 0.4],
    [0.53, 0.2],
    [0.4, 0.16],
    [0.33, 0.26],
    [0.2, 0.3],
    [0.001, 0.3],
  ];
  const cap: [number, number][] = [
    [0.17, 0.3],
    [0.16, 0.38],
    [0.08, 0.43],
    [0.001, 0.44],
  ];
  const scaled = (p: [number, number][]) =>
    p.map(([r, w]) => [r * radius, w * width] as [number, number]);
  addMesh(hub, lathe(scaled(disc), 40).rotateX(PI / 2), rim);
  for (let i = 0; i < 5; i++) {
    const a = i * 1.2566;
    addMesh(
      hub,
      cylinder(0.013, 0.013, 0.03, 6),
      palette.steel,
      [Math.cos(a) * radius * 0.25, Math.sin(a) * radius * 0.25, width * 0.32],
      [PI / 2, 0, 0],
    );
    addMesh(
      hub,
      cylinder(0.03, 0.03, 0.012, 14),
      palette.dark,
      [Math.cos(a + 0.6) * radius * 0.45, Math.sin(a + 0.6) * radius * 0.45, width * 0.185],
      [PI / 2, 0, 0],
    );
  }
  addMesh(hub, lathe(scaled(cap), 20).rotateX(PI / 2), palette.rust);
  return wheel;
}
