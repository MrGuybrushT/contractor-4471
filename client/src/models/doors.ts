import * as THREE from 'three';
import type { ModelId } from '../../../sim/models.ts';
import { PI, addMesh, cylinder, parametric, roundedBox, tube, type Vec3 } from '../geometry.ts';
import { surface, type Surface } from '../render/surfaces.ts';
import { addBolts } from './fittings.ts';
import { palette } from './palette.ts';
import { DOORWAY, WINDOW, cabinSide, flank, pillarAt } from './shape.ts';

/**
 * Le portiere, in coordinate dell'auto e per il lato destro: riempiono il vano, seguono la fiancata
 * e portano con sé la cornice del finestrino. Il lato sinistro è lo stesso, allo specchio.
 */

type Side = (x: number, y: number) => number;
interface Rect {
  x: number;
  y: number;
  hx: number;
  hy: number;
  r: number;
}

/** Luce tra portiera e vano: abbastanza da vederla, non da infilarci un dito. */
const GAP = 0.009;
const THICK = 0.045;

/** Inclina un punto come il finestrino, senza passare davanti al montante del parabrezza. */
const tilt = (x: number, y: number, lean: number) =>
  lean ? Math.min(x - lean * (y - 1.2), pillarAt(y)) : x;

/** Un foglio con gli angoli tondi, appoggiato a una superficie. `lean` lo inclina come il finestrino. */
function sheet({ x, y, hx, hy, r }: Rect, side: Side, lean = 0, flip = false) {
  return parametric(
    (u, v) => {
      const dy = (2 * v - 1) * hy;
      const over = Math.max(0, Math.abs(dy) - (hy - r));
      const half = hx - (r - Math.sqrt(Math.max(0, r * r - over * over)));
      const py = y + dy;
      const px = tilt(x + (flip ? 1 - 2 * u : 2 * u - 1) * half, py, lean);
      return [px, py, side(px, py)];
    },
    36,
    30,
  );
}

/** Giro completo attorno a un rettangolo dagli angoli tondi. */
function outline({ x, y, hx, hy, r }: Rect, t: number, lean = 0): [number, number] {
  const angle = t * 2 * PI;
  const corner = Math.min(3, Math.floor(t * 4));
  const [sx, sy] = [corner === 0 || corner === 3 ? 1 : -1, corner < 2 ? 1 : -1];
  const px = x + sx * (hx - r) + r * Math.cos(angle);
  const py = y + sy * (hy - r) + r * Math.sin(angle);
  return [tilt(px, py, lean), py];
}

/** Il bordo tra faccia esterna e interna. */
const rim = (rect: Rect, side: Side, depth: number, lean = 0) =>
  parametric(
    (u, v) => {
      const [px, py] = outline(rect, 1 - Math.min(u, 0.9999), lean);
      return [px, py, side(px, py) - depth * v];
    },
    96,
    2,
  );

function slab(root: THREE.Group, rect: Rect, side: Side, depth: number, paint: Surface, lean = 0) {
  addMesh(root, sheet(rect, side, lean), paint);
  addMesh(root, rim(rect, side, depth, lean), paint);
}

const PANEL: Rect = { ...DOORWAY, hx: DOORWAY.hx - GAP, hy: DOORWAY.hy - GAP };

/** Interno: rivestimento, maniglia e manovella di un vetro che non c'è. */
function addLining(root: THREE.Group, side: Side): void {
  const lining = surface('leather', [0.3, 0.17, 0.09]);
  addMesh(
    root,
    sheet(PANEL, (x, y) => side(x, y) - THICK, 0, true),
    lining,
  );
  const inside = side(DOORWAY.x, 0.75) - THICK;
  addMesh(root, roundedBox(0.3, 0.035, 0.05, 0.012), palette.woodDark, [-0.02, 0.8, inside - 0.02]);
  addMesh(root, cylinder(0.022, 0.022, 0.03, 12).rotateX(PI / 2), palette.chrome, [
    0.3,
    0.73,
    inside - 0.012,
  ]);
  addMesh(
    root,
    roundedBox(0.1, 0.016, 0.012, 0.004),
    palette.chrome,
    [0.27, 0.71, inside - 0.032],
    [0, 0, 0.5],
  );
}

/** Cornice attorno al vetro, e le due gambe che la portano fin lì. */
function addFrame(root: THREE.Group, metal: Surface): void {
  const rect = { ...WINDOW, hx: WINDOW.hx + 0.012, hy: WINDOW.hy + 0.012, r: 0.06 };
  const on = ([x, y]: [number, number]): Vec3 => [x, y, cabinSide(x, y) + 0.012];
  const ring = Array.from({ length: 49 }, (_, i) =>
    on(outline(rect, Math.min(i / 48, 0.9999), WINDOW.lean)),
  );
  addMesh(root, tube(ring, [0.015, 0.015], { segments: 120, sides: 8 }), metal);
  for (const s of [-1, 1]) {
    const x = WINDOW.x + s * (WINDOW.hx - 0.03);
    const leg = [0.9, 0.96, 1.03].map((y) => on([x - WINDOW.lean * (y - 1.2), y]));
    addMesh(root, tube(leg, [0.016, 0.016], { segments: 6, sides: 8 }), metal);
  }
}

export function addDoor(root: THREE.Group, model: ModelId): void {
  const { chrome, cream } = palette;
  const paint = surface('paint', [0.5, 0.13, 0.06], { wear: 0.6 });
  const side: Side = (x, y) => flank[model](x, y) + 0.003;
  slab(root, PANEL, side, THICK, paint);
  addMesh(
    root,
    sheet({ ...PANEL, y: 0.7, hy: 0.02, r: 0.005 }, (x, y) => side(x, y) + 0.004),
    cream,
  );
  addMesh(root, roundedBox(0.13, 0.024, 0.03, 0.01), chrome, [
    -0.27,
    0.84,
    side(-0.27, 0.84) + 0.02,
  ]);
  for (const y of [0.52, 0.8])
    addMesh(root, cylinder(0.014, 0.014, 0.07, 10), chrome, [0.615, y, side(0.6, y) + 0.008]);
  addLining(root, side);
  addFrame(root, chrome);
}

/** Lamiera imbullonata al posto della portiera, con una feritoia al posto del vetro. */
export function addArmour(root: THREE.Group, model: ModelId): void {
  const { rust } = palette;
  const plate = surface('metal', [0.27, 0.29, 0.31], { wear: 0.6 });
  const side: Side = (x, y) => flank[model](x, y) + 0.02;
  slab(root, PANEL, side, THICK + 0.017, plate);
  for (const y of [0.48, 0.84]) {
    addMesh(
      root,
      sheet({ ...PANEL, y, hy: 0.035, r: 0.005 }, (x, py) => side(x, py) + 0.012),
      rust,
    );
    addBolts(
      root,
      [-0.3, -0.02, 0.26, 0.54].map((x): Vec3 => [x, y, side(x, y) + 0.022]),
      'z',
    );
  }
  addLining(root, side);
  // Quattro lamiere attorno a una feritoia vera: poca vista, ma è vista.
  const above: Side = (x, y) => cabinSide(x, y) + 0.028;
  for (const [x, y, hx, hy] of [
    [0, 0.115, 0.355, 0.055],
    [0, -0.085, 0.355, 0.085],
    [-0.29, 0.03, 0.065, 0.035],
    [0.29, 0.03, 0.065, 0.035],
  ] as const) {
    const strip = { x: WINDOW.x + x, y: WINDOW.y + y, hx, hy, r: 0.004 };
    slab(root, strip, above, 0.02, plate, WINDOW.lean);
    addMesh(
      root,
      sheet(strip, (px, py) => above(px, py) - 0.02, WINDOW.lean, true),
      rust,
    );
  }
  for (const s of [-1, 1]) {
    const strap = [0.86, 0.95, 1.08].map((y): Vec3 => {
      const x = WINDOW.x + s * 0.22 - WINDOW.lean * (y - 1.2);
      return [x, y, (y < 0.9 ? side(x, y) : above(x, y)) + 0.01];
    });
    addMesh(root, tube(strap, [0.018, 0.018], { segments: 10, sides: 6 }), rust);
  }
}
