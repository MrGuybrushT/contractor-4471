import * as THREE from 'three';
import { WHEEL_RADIUS, type CarState } from '../../sim/car.ts';
import {
  GEAR_NAMES,
  PLACE,
  gearIndex,
  gearName,
  isGear,
  placePoint,
  seatOf,
  placesOf,
} from '../../sim/gear.ts';
import { MODELS, shiftOf, type ModelId } from '../../sim/models.ts';
import { PART, PARTS, createPart, type Fit, type Part } from '../../sim/parts.ts';
import { STEERING, STEERING_TILT } from './models/cockpit.ts';
import { GEAR_MODELS, addFakery, addRack, isTailored } from './models/gear.ts';
import { PART_MODELS, TOWERS } from './models/parts.ts';
import { bake } from './render/bake.ts';
import { createMaterial, surface, type SharedUniforms } from './render/surfaces.ts';

const FITS: readonly Fit[] = [0, 1, 2];
/** I tetti in cortile sono in scala: a grandezza vera coprirebbero gli altri pezzi. */
const LOOSE_ROOF_SCALE = 0.5;

/** I modelli dei pezzi, costruiti una volta sola: chi li usa ne riceve copie con le stesse geometrie. */
export class PartLibrary {
  private readonly models: THREE.Group[][];
  private readonly looseModels: THREE.Group[][];
  /** Per ogni accessorio e ogni auto, quello vero e quello finto. */
  private readonly gear: Record<ModelId, THREE.Group[]>[];
  private readonly looseGear: THREE.Group[][];
  /** Castelli per il tetto che manca, la tenda e l'ombrellone. */
  private readonly racks: THREE.Group[];
  private readonly ghosts: Record<'empty' | 'aimed', THREE.Material>;

  constructor(shared: SharedUniforms) {
    this.models = PARTS.map((name) =>
      FITS.map((fit) => {
        const root = new THREE.Group();
        PART_MODELS[name][fit](root);
        return bake(root, shared);
      }),
    );
    this.looseModels = PARTS.map((_, part) => FITS.map((fit) => this.buildLoose(part, fit)));
    this.gear = GEAR_NAMES.map((name) => {
      const build = (model: ModelId) =>
        [false, true].map((fake) => {
          const root = new THREE.Group();
          GEAR_MODELS[name](root, model);
          if (fake) addFakery(root, name, model);
          if (isTailored(name)) {
            const [place] = placesOf(gearIndex(name)).slice(-1);
            const [x, y, z] = seatOf(model, place!);
            root.children.forEach(({ position }) => position.sub(new THREE.Vector3(x, y, z)));
          }
          return bake(root, shared);
        });
      const common = build('vedova');
      const own = (model: ModelId) =>
        isTailored(name) && model !== 'vedova' ? build(model) : common;
      return { vedova: common, cavalletta: own('cavalletta'), mulo: own('mulo') };
    });
    this.looseGear = GEAR_NAMES.map((_, i) =>
      [0, 1].map((fake) => layDown(this.gear[i]!.vedova[fake]!.clone(), i)),
    );
    this.racks = FITS.map((fit) => {
      const parts = PARTS.map(() => createPart(1, fit));
      const root = new THREE.Group();
      addRack(root, placePoint({ model: 'vedova', parts }, PLACE.tetto));
      return bake(root, shared);
    });
    const ghost = (opacity: number) => {
      const material = createMaterial(surface('ghost', [1, 1, 1], { glass: true }), shared);
      Object.assign(material, { opacity, polygonOffset: true, polygonOffsetFactor: -2 });
      return material;
    };
    this.ghosts = { empty: ghost(0.55), aimed: ghost(0.16) };
  }

  /** Il pezzo come si disegna sull'auto. Per ruote e sospensioni è uno solo, nell'origine. */
  mounted(part: number, fit: Fit): THREE.Group {
    return this.models[part]![fit]!.clone();
  }

  /** Il pezzo smontato, appoggiato sull'origine. */
  loose(part: number, { fit, flaw }: Part): THREE.Group {
    if (isGear(part)) return this.looseGear[part - PARTS.length]![Number(flaw)]!.clone();
    return this.looseModels[part]![fit]!.clone();
  }

  /** Un accessorio al suo posto, in coordinate dell'auto. */
  fitted(car: CarState, place: number, part: number, fake: boolean): THREE.Group {
    const group = this.gear[part - PARTS.length]![car.model][Number(fake)]!.clone();
    group.position.set(...placePoint(car, place));
    // Senza un tetto di lamiera sotto, l'accessorio porta con sé un castello di tubi.
    const roof = car.parts[PART.carrozzeria]!;
    if (place === PLACE.tetto && (roof.missing || roof.fit > 0))
      group.add(this.racks[roof.missing ? 0 : roof.fit]!.clone());
    if (place === PLACE.dietro) group.rotation.y = Math.PI;
    if (place === PLACE.sinistra) group.scale.z = -1;
    return group;
  }

  /** Sagoma gialla: mostra dove va un pezzo, o quale si sta guardando. */
  ghost(source: THREE.Object3D, kind: 'empty' | 'aimed'): THREE.Object3D {
    const copy = source.clone();
    copy.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.material = this.ghosts[kind];
      o.castShadow = o.receiveShadow = false;
    });
    return copy;
  }

  /** Il pezzo completo in coordinate dell'auto, comprese ruote e volante. */
  inPlace(model: ModelId, part: number, fit: Fit): THREE.Group {
    const group = new THREE.Group();
    if (part !== PART.ruote) group.position.set(...shiftOf(model, part, fit));
    if (part === PART.ruote)
      for (const { x, z } of MODELS[model].wheels) {
        const wheel = this.mounted(part, fit);
        wheel.position.set(x, WHEEL_RADIUS, z);
        if (z < 0) wheel.rotation.y = Math.PI;
        group.add(wheel);
      }
    else if (part === PART.sospensioni)
      TOWERS.forEach((place, i) => {
        const tower = this.mounted(part, fit);
        tower.position.set(...place);
        tower.rotation.y = i * 2;
        group.add(tower);
      });
    else if (part === PART.sterzo) {
      const wheel = this.mounted(part, fit);
      wheel.position.set(...STEERING);
      wheel.rotation.set(-STEERING_TILT, -Math.PI / 2, 0, 'YXZ');
      group.add(wheel);
    } else group.add(this.mounted(part, fit));
    return group;
  }

  private buildLoose(part: number, fit: Fit): THREE.Group {
    const inner = new THREE.Group();
    if (part === PART.ruote)
      for (let i = 0; i < 4; i++) {
        const wheel = this.mounted(part, fit);
        wheel.position.set(0.02 * Math.sin(i * 5), i * 0.205, 0.02 * Math.cos(i * 3));
        wheel.rotation.x = -Math.PI / 2;
        inner.add(wheel);
      }
    else if (part === PART.sospensioni)
      for (const x of [-0.17, 0.17]) {
        const tower = this.mounted(part, fit);
        tower.position.x = x;
        // Le balestre sono lunghe: si appoggiano fianco a fianco.
        tower.rotation.y = Math.PI / 2;
        inner.add(tower);
      }
    else inner.add(this.mounted(part, fit));
    if (part === PART.sterzo) inner.rotation.x = -Math.PI / 2 + 0.12;
    if (part === PART.carrozzeria) inner.scale.setScalar(LOOSE_ROOF_SCALE);
    const box = new THREE.Box3().setFromObject(inner);
    const center = box.getCenter(new THREE.Vector3());
    inner.position.set(-center.x, -box.min.y, -center.z);
    return new THREE.Group().add(inner);
  }
}

/** Le portiere si sdraiano, il resto si appoggia com'è. Una bara intera ingombra: è in scala. */
function layDown(source: THREE.Group, index: number): THREE.Group {
  const name = gearName(PARTS.length + index);
  const inner = new THREE.Group().add(source);
  if (name === 'portiera' || name === 'blindata') source.rotation.x = -Math.PI / 2 + 0.06;
  if (name === 'bara') inner.scale.setScalar(0.75);
  const box = new THREE.Box3().setFromObject(inner);
  const center = box.getCenter(new THREE.Vector3());
  inner.position.set(-center.x, -box.min.y, -center.z);
  return new THREE.Group().add(inner);
}
