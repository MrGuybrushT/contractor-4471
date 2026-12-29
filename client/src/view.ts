import * as THREE from 'three';
import type { Vec3 } from './geometry.ts';
import { GARAGE } from '../../sim/bazaar.ts';
import { groundHeight, type Leg } from '../../sim/leg.ts';
import { buildBackdrop, buildBazaar } from './models/bazaar.ts';
import { buildProps } from './models/roadside.ts';
import { Effects } from './effects.ts';
import { bake } from './render/bake.ts';
import { createNoiseTexture } from './render/noiseTexture.ts';
import { Mirror } from './render/mirror.ts';
import { Pipeline } from './render/pipeline.ts';
import { QUALITIES, type QualityId } from './render/quality.ts';
import { Sky } from './render/sky.ts';
import type { SharedUniforms } from './render/surfaces.ts';
import { Terrain } from './terrain.ts';
import { PartLibrary } from './partLibrary.ts';
import { Market } from './market.ts';
import { Raiders } from './raiders.ts';
import { Vehicle, buildVehicleKit, repaint } from './vehicle.ts';
import { Workshop } from './workshop.ts';

/** Le lampadine sono 15, le luci vere solo quante ne servono a farlo credere. */
const LIT_BULBS = [1, 4, 7, 10, 13];
const LIT_LAMPS = [0, 1, 3];

const NIGHT_LIGHT = 11;
/** Bianco ente pubblico, ingiallito. */
/** Il concorrente ha appena lavato l'auto. */
const RIVAL_PAINT: Vec3 = [0.4, 0.09, 0.27];
const RAIDER_PAINT: Vec3 = [0.66, 0.6, 0.44];
const ARRIVAL_GARAGE = new THREE.Vector3(GARAGE.x, 0, GARAGE.z);

/** Tempo per fotogramma dedicato a costruire il deserto che sta per comparire. */
const TERRAIN_BUDGET_MS = 1.5;

/** Tutto ciò che si vede: scena, luci, telecamera e livello grafico. */
export class View {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.07, 900);
  readonly renderer: THREE.WebGLRenderer;
  readonly shared: SharedUniforms;
  readonly sky: Sky;
  readonly terrain: Terrain;
  readonly vehicle: Vehicle;
  readonly workshop: Workshop;
  /** I clienti del bazar d'arrivo e di quello di partenza. */
  readonly market: Market;
  readonly farewell: Market;
  readonly raiders: Raiders;
  readonly effects: Effects;
  quality: QualityId = 'alto';
  private readonly pipeline: Pipeline;
  private readonly mirror: Mirror;
  /** Ogni luce sta nel bazar o nel garage, e segue l'estremo della tratta a cui si è più vicini. */
  private readonly nightLights: { light: THREE.Light; home: THREE.Vector3; indoors: boolean }[] =
    [];
  /** Il bazar da cui si parte. */
  private readonly departure: THREE.Group;
  private leg: Leg | null = null;
  private forcedSize: { width: number; height: number } | null = null;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      depth: false,
      powerPreference: 'high-performance',
    });
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.info.autoReset = false;
    this.camera.rotation.order = 'YXZ';

    this.shared = { uNoise: { value: createNoiseTexture() }, uNight: { value: 0 } };
    const { root, bulbs } = buildBazaar();
    const bazaar = bake(root, this.shared);
    this.departure = bazaar.clone();
    this.departure.visible = false;
    this.scene.add(bazaar, this.departure, bake(buildBackdrop(), this.shared));
    this.terrain = new Terrain(this.shared, buildProps(this.shared));
    this.scene.add(this.terrain.root);
    const library = new PartLibrary(this.shared);
    const kit = buildVehicleKit(this.shared);
    this.vehicle = new Vehicle(this.scene, library, kit);
    const others = [RAIDER_PAINT, RIVAL_PAINT].map(
      (paint) => new Vehicle(this.scene, library, repaint(kit, paint), false),
    ) as [Vehicle, Vehicle];
    this.raiders = new Raiders(this.scene, others, library, this.shared);
    this.workshop = new Workshop(this.scene, library, this.vehicle, this.shared);
    this.market = new Market(this.scene, this.shared);
    this.farewell = new Market(this.scene, this.shared);
    this.addNightLights(bulbs);
    this.effects = new Effects(this.scene, this.shared);
    this.sky = new Sky(this.renderer, this.scene, this.shared);
    this.pipeline = new Pipeline(this.renderer, this.shared);
    this.mirror = new Mirror(this.renderer, this.shared);
    window.addEventListener('resize', () => this.resize());
  }

  /** Compila gli shader senza bloccare la pagina. */
  async prepare(): Promise<void> {
    this.setQuality(this.quality);
    this.setNight(0);
    this.renderer.setRenderTarget(this.pipeline.sceneTarget);
    await this.renderer.compileAsync(this.scene, this.camera);
  }

  setLeg(leg: Leg, z: number): void {
    this.leg = leg;
    this.workshop.setLeg(leg);
    this.raiders.setLeg(leg);
    this.terrain.setLeg(leg, z);
    this.departure.visible = !!leg.departure;
    if (leg.departure) {
      const { x, z } = leg.departure;
      this.departure.position.set(x, groundHeight(leg, x, z), z);
    }
    this.sky.invalidateShadows();
  }

  setQuality(id: QualityId): void {
    this.quality = id;
    const { shadow } = this.sky.sun;
    const size = QUALITIES[id].shadowSize;
    shadow.mapSize.set(size, size);
    shadow.map?.dispose();
    shadow.map = null;
    this.sky.invalidateShadows();
    this.resize();
  }

  /** Dimensione interna fissa, per misure confrontabili. Con null torna quella della finestra. */
  forceSize(size: { width: number; height: number } | null): void {
    this.forcedSize = size;
    this.resize();
  }

  get size() {
    return { width: this.pipeline.width, height: this.pipeline.height };
  }

  setNight(night: number): void {
    this.sky.update(night);
    const lit = Math.min(1, Math.max(0, night * 2.5 - 1));
    for (const { light } of this.nightLights) light.intensity = NIGHT_LIGHT * lit;
  }

  /** Sposta cielo, ombre e terreno attorno a ciò che si guarda. */
  follow(center: THREE.Vector3, moving: boolean): void {
    this.sky.follow(this.camera.position, center);
    // Le stesse luci servono la partenza e l'arrivo: tanto non si vedono mai insieme.
    const leaving = !!this.leg && center.z > this.leg.length / 2;
    for (const { light, home, indoors } of this.nightLights) {
      light.position.copy(home);
      if (leaving) light.position.add((indoors ? this.workshop.root : this.departure).position);
      else if (indoors) light.position.add(ARRIVAL_GARAGE);
    }
    const rebuilt = this.terrain.update(this.camera.position.z, TERRAIN_BUDGET_MS);
    if (moving || rebuilt) this.sky.invalidateShadows();
  }

  /** `onBoard`: si guarda dal posto di guida, quindi lo specchietto serve. */
  render(onBoard = false): void {
    this.renderer.info.reset();
    this.pipeline.render(this.scene, this.camera);
    // Dopo la scena: le ombre sono già pronte e non si rifanno.
    if (onBoard) this.mirror.render(this.scene, this.vehicle.root);
  }

  private resize(): void {
    const quality = QUALITIES[this.quality];
    const cssWidth = Math.max(1, window.innerWidth);
    const cssHeight = Math.max(1, window.innerHeight);
    let size = this.forcedSize;
    if (!size) {
      const height = Math.min(quality.maxHeight, cssHeight * window.devicePixelRatio);
      size = {
        width: Math.max(1, Math.round((height * cssWidth) / cssHeight)),
        height: Math.max(1, Math.round(height)),
      };
    }
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(size.width, size.height, false);
    this.pipeline.configure(quality, size.width, size.height);
    this.camera.aspect = size.width / size.height;
    this.camera.updateProjectionMatrix();
  }

  private addNightLights(bulbs: Vec3[]): void {
    const add = (home: THREE.Vector3, indoors: boolean) => {
      const light = new THREE.PointLight(0xffae5c, 0, 11, 1.7);
      this.scene.add(light);
      this.nightLights.push({ light, home, indoors });
    };
    for (const index of LIT_BULBS) add(new THREE.Vector3(...bulbs[index]), false);
    for (const index of LIT_LAMPS) add(this.workshop.lamps[index].clone(), true);
  }
}
