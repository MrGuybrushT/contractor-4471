import '@fontsource/caveat-brush/latin-400.css';
import '@fontsource/oswald/latin-500.css';
import * as THREE from 'three';
import './style.css';
import { autopilot } from '../../sim/autopilot.ts';
import { CENTER_HEIGHT, toWorld, type CarState } from '../../sim/car.ts';
import { createLeg, groundHeight, roadCenter, type Leg } from '../../sim/leg.ts';
import { peopleOf, type Site } from '../../sim/trade.ts';
import { STOW_DISTANCE, bestPlace } from '../../sim/workshop.ts';
import { ENTRANCE } from '../../sim/yard.ts';
import { isGear, placePoint } from '../../sim/gear.ts';
import { PART, emptySlot } from '../../sim/parts.ts';
import { MODELS } from '../../sim/models.ts';
import { WINCH } from '../../sim/cable.ts';
import { MUZZLE, RIVETER, armed, present, prize, trace, type Raid } from '../../sim/raid.ts';
import { TICK_RATE, siteOf, type PlayerState, type Snapshot } from '../../sim/world.ts';
import { Audio } from './audio.ts';
import { Avatars } from './avatars.ts';
import { Controls } from './controls.ts';
import type { Dialogue } from './conversation.ts';
import { Hud } from './hud.ts';
import { Journey } from './journey.ts';
import { nameOf } from './lines.ts';
import { measure, saveMeasurement } from './measure.ts';
import { Connection } from './net.ts';
import { Prediction, createPose, readPose } from './prediction.ts';
import { raidPrompt } from './raidPrompt.ts';
import { QUALITY_IDS, type QualityId } from './render/quality.ts';
import { View } from './view.ts';
import type { Workshop } from './workshop.ts';

const QUALITY_KEY = 'livello-grafico';
const HUD_INTERVAL_MS = 500;
const TICK_SECONDS = 1 / TICK_RATE;
/** Dopo una pausa lunga i passi persi non si recuperano. */
const MAX_TICKS_PER_FRAME = 6;
/** Il bazar d'arrivo sta nell'origine del mondo. */
const ORIGIN = { x: 0, y: 0, z: 0 };
const TOW_SECONDS = 1.5;
const REPLY_DELAY_MS = 300;
const FOV = { onFoot: 60, onBoard: 66, chase: 58 };
/** Occhi di chi guida, rispetto alla base del modello. */
const EYES = new THREE.Vector3(-0.1, 1.29, -0.34);

async function start(hud: Hud): Promise<void> {
  // I cartelli si disegnano su canvas: servono i caratteri già pronti.
  await Promise.all([
    document.fonts.load('40px Oswald'),
    document.fonts.load('40px "Caveat Brush"'),
  ]);
  const canvas = document.querySelector<HTMLCanvasElement>('#scena')!;
  const view = new View(canvas);
  const stored = localStorage.getItem(QUALITY_KEY) as QualityId | null;
  if (stored && QUALITY_IDS.includes(stored)) view.quality = stored;

  const connection = new Connection();
  const avatars = new Avatars(view.scene, view.shared);
  const prediction = new Prediction();
  const audio = new Audio();
  const journey = new Journey(hud, audio, view);
  const pose = createPose();
  const camera = new ChaseCamera();
  let leg: Leg | null = null;
  let car: CarState | null = null;
  let trip = 0;
  let measuring = false;
  let driving = false;
  let outside = false;
  /** Conversazione aperta: quante risposte ci sono e quale è evidenziata. */
  let dialogue: Dialogue | null = null;
  let selected = 0;
  /** Alla guida, il mirino è su qualcosa di predone. */
  let onTarget = false;
  /** Accessorio che l'arpione prenderebbe adesso, -1 nessuno. */
  let quarry = -1;
  let dialogueAt = 0;
  /** Su che cosa si sta lavorando a piedi. */
  let hands: ReturnType<Workshop['update']> = { target: null, held: null };

  const setQuality = (id: QualityId) => {
    view.setQuality(id);
    localStorage.setItem(QUALITY_KEY, id);
  };

  const runMeasure = async () => {
    if (!leg || !car) return;
    measuring = true;
    document.exitPointerLock();
    hud.setIntroVisible(false);
    audio.silence();
    try {
      const result = await measure(view, connection, controls, { leg, car }, loadMs, (step) =>
        hud.setMessage(
          `Misura in corso, circa 60 secondi: lasciare la finestra in primo piano. ${step}`,
        ),
      );
      const saved = await saveMeasurement(result).then(
        (file) => `Salvato in dati/misure/${file}`,
        (error: Error) => `Non salvato: ${error.message}`,
      );
      hud.showResults(result, saved);
    } finally {
      hud.setMessage('');
      measuring = false;
      view.effects.clear();
      requestAnimationFrame(frame);
    }
  };

  const controls = new Controls(canvas, (code) => {
    if (measuring) return;
    audio.start();
    // Chi usa la tastiera ha già letto le istruzioni, o non le leggerà mai.
    if (code !== 'Escape' && code !== 'KeyH') hud.setIntroVisible(false);
    if (dialogue && answer(code)) return;
    if (code === 'KeyN') connection.toggleSky();
    else if (code === 'KeyE') connection.act('use');
    else if (code === 'KeyF' && !driving)
      hud.setHit('L’arpione sta sull’auto: si usa al volante. A piedi, F è il volo', 2200);
    else if (code === 'KeyG') connection.act('stow');
    else if (code === 'KeyV') outside = !outside;
    else if (code === 'KeyU') audio.toggleMute();
    else if (code === 'KeyH') hud.toggle();
    else if (code === 'KeyM') void runMeasure();
    else if (code === 'Tab') hud.toggleBooklet();
    else if (/^Digit[1-3]$/.test(code)) setQuality(QUALITY_IDS[Number(code.at(-1)) - 1]);
  });
  /** Tasti che durante una conversazione scelgono la risposta. */
  const answer = (code: string): boolean => {
    const { turn, options } = dialogue!;
    const count = options.length;
    // Una battuta appena apparsa non si è ancora letta: è un tasto premuto due volte.
    const send = (choice: number) => {
      if (performance.now() - dialogueAt > REPLY_DELAY_MS) connection.reply(choice, turn);
    };
    const digit = /^(?:Digit|Numpad)([1-9])$/.exec(code);
    if (digit) {
      const choice = Number(digit[1]) - 1;
      if (choice < count) send(choice);
    } else if (code === 'ArrowUp') selected = (selected + count - 1) % count;
    else if (code === 'ArrowDown') selected = (selected + 1) % count;
    else if (code === 'Enter' || code === 'KeyE') send(selected);
    else return false;
    return true;
  };
  canvas.addEventListener('click', () => audio.start());
  document.addEventListener('pointerlockchange', () => {
    if (!measuring) hud.setIntroVisible(!controls.locked);
  });

  // Un errore a ogni fotogramma sembra un gioco piantato: almeno si dice quale.
  let reported = '';
  window.addEventListener('error', ({ message, error }) => {
    if (message === reported) return;
    reported = message;
    connection.report(error instanceof Error ? (error.stack ?? message) : message);
    hud.setMessage(
      `Errore nel gioco: ${message}. Ricaricare la pagina: la partita resta sul server.`,
    );
  });

  let last = performance.now();
  let hudAt = last;
  let frames = 0;
  let loadMs = 0;
  let time = 0;
  let reconciled = -1;
  let towing = 0;

  const enterLeg = (state: Snapshot) => {
    // Comprato il rottame si resta dove si è: cambia solo ciò che c'è attorno.
    const staying = trip > 0 && !!state.departure;
    leg = createLeg(state.seed, state.trip > 1);
    trip = state.trip;
    prediction.reset();
    view.vehicle.reset();
    view.vehicle.showPassenger(trip === 1);
    view.setLeg(leg, state.car.position[2]!);
    if (staying) hud.blink();
    else controls.face(Math.atan2(ENTRANCE.x, ENTRANCE.z), -0.22);
    view.effects.clear();
    journey.reset(state.car, state.raid, staying);
    camera.reset();
    reconciled = -1;
  };

  /** Un passo per volta: legge i comandi, li spedisce e, alla guida, li applica subito. */
  const tick = () => {
    const input = connection.sendInput(controls.read(TICK_SECONDS), performance.now());
    if (driving && leg) prediction.step(input, leg);
    const state = connection.latest?.state;
    if (driving && state) journey.harpoon(input.hook, state.raid, state.car);
    towing = controls.isHeld('KeyT') ? towing + TICK_SECONDS : 0;
    if (towing >= TOW_SECONDS) {
      towing = -Infinity;
      connection.act('tow');
    }
  };

  const updateScene = (state: Snapshot, dt: number) => {
    if (!leg) return;
    const site = siteOf(state, leg);
    const latest = connection.latest!;
    const nowDriving = state.driver === connection.id;
    if (nowDriving !== driving) {
      driving = nowDriving;
      prediction.reset();
      reconciled = -1;
      const facing = new THREE.Vector3(1, 0, 0).applyQuaternion(pose.rotation);
      controls.setDriving(driving, Math.atan2(-facing.x, -facing.z));
    }
    if (driving) {
      if (latest.state.tick !== reconciled) {
        prediction.reconcile(latest.state.car, latest.ack, leg);
        reconciled = latest.state.tick;
      }
      car = prediction.car!;
      prediction.pose(time / TICK_SECONDS, dt, pose);
    } else {
      car = state.car;
      readPose(car, pose);
    }

    const self = state.players.find((p) => p.id === connection.id);
    view.vehicle.openBoot(!driving && !!self && nearBench(self, car), dt);
    view.vehicle.update(pose, car, leg, state.night, dt);
    view.vehicle.showHands(driving && !outside && !car.parts[PART.sterzo]!.missing);
    view.effects.update(car, view.vehicle.root, leg, dt);
    journey.update(car, state, driving, dt);
    audio.update(car, leg, driving && !outside);
    audio.setHorn(controls.isHeld('KeyB'));
    // Sotto tiro lo sguardo resta dove lo si mette.
    const hunted = state.raid.phase === 'chase' || !!state.raid.hook;
    controls.relax(dt, Math.hypot(...car.velocity) > 2 && !hunted);

    if (driving && !outside) onBoard(view.camera, controls);
    else if (driving) {
      const { rear } = MODELS[car.model].hull;
      camera.update(view.camera, pose.position, pose.rotation, controls, leg, rear, dt);
    } else if (self) {
      view.camera.position.set(self.x, self.y, self.z);
      view.camera.rotation.set(controls.pitch, controls.yaw, 0);
    }
    setFov(driving ? (outside ? FOV.chase : FOV.onBoard) : FOV.onFoot);
    view.camera.updateMatrixWorld();
    view.raiders.update(state.raid, car, view.vehicle.root, state.night, view.camera.position, dt);
    if (driving) takeAim(state.raid);
    const { raid } = state;
    const chased = driving && (raid.phase === 'chase' || raid.phase === 'race');
    view.raiders.mark(raid, chased ? (raid.hook?.place ?? quarry) : -1);
    // La rivettatrice ingombra la vista: compare quando spara, o quando c'è un cavo da tagliare.
    const shooting = state.raid.trigger > 0 || !!state.raid.grapple;
    const ready = driving && !outside && shooting;
    view.raiders.hold(view.camera, ready && state.car.rivets > 0, dt);
    hands = view.workshop.update(
      state.items,
      state.players,
      driving || controls.fly ? null : (self ?? null),
      view.camera,
      car,
      site ? peopleOf(site) : [],
      state.raid.loot,
      dt,
    );
    view.raiders.highlight(hands.target, state.raid, time);
    view.market.update({ bazaar: state.bazaar, ...ORIGIN }, view.camera.position, dt);
    view.farewell.update(state.departure && site, view.camera.position, dt);
    showHands(state, car, self ?? null, site);
    showTalk(state, site);
    const stored = state.items.filter((item) => item.boot >= 0).length;
    hud.setPurse(state.career, car, stored, !!state.bazaar.sold);
    avatars.update(state.players, connection.id, state.driver);
    view.setNight(state.night);
    view.follow(driving ? pose.position : view.camera.position, true);
  };

  const showTalk = (state: Snapshot, site: Site | null) => {
    const next = journey.talk(state, site?.bazaar ?? state.bazaar, connection.id);
    if (next?.key !== dialogue?.key) {
      selected = 0;
      dialogueAt = performance.now();
    }
    dialogue = next;
    controls.talking = !!next;
    hud.setTalk(next, selected);
  };

  /** Suggerimento, mirino e cartellino del pezzo. */
  const showHands = (
    world: Snapshot,
    state: CarState,
    self: PlayerState | null,
    site: Site | null,
  ) => {
    if (driving || !self || controls.fly) {
      const { raid } = world;
      const ready = driving && armed(raid) && !dialogue;
      hud.setReticle(ready && nearby(raid, state) ? onTarget : null);
      const advice = ready ? raidPrompt(raid, state, quarry) : null;
      hud.setPointer(advice ? pointTo(raid) : null);
      hud.setCard(0, null, null, world.bazaar);
      if (advice) hud.setPrompt(advice.text, advice.progress);
      else hud.setPrompt(driving ? journey.prompt(state, world, leg!) : '', state.repair);
      return;
    }
    const { target, held } = hands;
    journey.work(self);
    hud.setPointer(null);
    hud.setReticle(!!target);
    const near =
      Math.hypot(self.x - state.position[0]!, self.z - state.position[2]!) < STOW_DISTANCE;
    hud.setPrompt(
      dialogue
        ? ''
        : journey.handsPrompt(state, target, held, world, leg!, near, site?.bazaar ?? world.bazaar),
      self.progress,
    );
    const item = held ?? (target?.type === 'item' ? target.item : null);
    const extra = target?.type === 'gear' && !item ? state.extras[target.place]! : null;
    const index = item?.part ?? extra?.part ?? (target?.type === 'slot' ? target.part : -1);
    const part = item?.state ?? extra?.state ?? state.parts[index] ?? null;
    const shown = part && !part.missing && !dialogue ? part : null;
    const place = item && target?.type === 'gear' ? target.place : bestPlace(state, index);
    const rival = isGear(index) ? (state.extras[place]?.state ?? emptySlot()) : state.parts[index]!;
    const mounted = item && !world.bazaar.sold ? rival : null;
    hud.setCard(index, shown, mounted, world.bazaar);
  };

  /** Dove guardare: il pezzo da prendere, il cavo da tagliare o i predoni, se sono fuori vista. */
  const pointTo = ({ car: theirs, hook, grapple }: Raid) => {
    const { camera } = view;
    const place = hook ? hook.place : quarry;
    const gear = grapple ? null : theirs.extras[place];
    const spot = gear ? placePoint(theirs, place) : WINCH[theirs.model];
    const point = new THREE.Vector3(...toWorld(theirs, spot));
    const local = camera.worldToLocal(point.clone());
    const { x, y } = point.project(camera);
    const text = grapple ? 'Il loro cavo' : gear ? nameOf(gear.part) : 'Predoni';
    if (local.z < 0 && Math.abs(x) < 0.85 && Math.abs(y) < 0.75)
      return gear || grapple ? { x, y: y + 0.14, text: `${text} ▼` } : null;
    return local.x < 0 ? { x: -0.8, y: 0, text: `◀ ${text}` } : { x: 0.8, y: 0, text: `${text} ▶` };
  };

  /** Il colpo parte dal tetto, non dagli occhi: si mira al punto che sta sotto il mirino. */
  const takeAim = (raid: Raid) => {
    const eye = view.camera.position;
    const direction = view.camera.getWorldDirection(new THREE.Vector3());
    const { along } = trace(raid.car, eye.toArray(), direction.toArray(), true);
    onTarget = present(raid) && along < RIVETER.range;
    const muzzle = new THREE.Vector3(...MUZZLE)
      .setY(MUZZLE[1] - CENTER_HEIGHT)
      .applyQuaternion(pose.rotation)
      .add(pose.position);
    const shot = eye
      .clone()
      .addScaledVector(direction, onTarget ? along : RIVETER.range)
      .sub(muzzle)
      .normalize();
    controls.aim.yaw = Math.atan2(-shot.x, -shot.z);
    controls.aim.pitch = Math.asin(shot.y);
    const { yaw, pitch } = controls.aim;
    quarry = car && armed(raid) && !raid.grapple ? prize({ car, raid }, yaw, pitch) : -1;
  };

  const onBoard = (target: THREE.Camera, { yaw, pitch }: Controls) => {
    target.position
      .copy(EYES)
      .setY(EYES.y - CENTER_HEIGHT)
      .applyQuaternion(pose.rotation)
      .add(pose.position);
    target.quaternion
      .copy(pose.rotation)
      .multiply(
        new THREE.Quaternion().setFromEuler(
          new THREE.Euler(pitch - 0.06, yaw - Math.PI / 2, 0, 'YXZ'),
        ),
      );
  };

  const setFov = (fov: number) => {
    if (view.camera.fov === fov) return;
    view.camera.fov = fov;
    view.camera.updateProjectionMatrix();
  };

  const frame = (now: number) => {
    if (measuring) return;
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
    last = now;
    const state = connection.sample(performance.now());
    if (state && (state.seed !== leg?.seed || state.trip !== trip)) enterLeg(state);
    time = Math.min(MAX_TICKS_PER_FRAME * TICK_SECONDS, time + dt);
    while (time >= TICK_SECONDS) {
      time -= TICK_SECONDS;
      tick();
    }
    if (state) updateScene(state, dt);
    view.render(driving && !outside);
    if (!loadMs) loadMs = performance.now();

    frames++;
    if (now - hudAt >= HUD_INTERVAL_MS) {
      hud.update({
        connection: connection.status,
        visitors: state?.players.length ?? 0,
        quality: view.quality,
        fps: (frames * 1000) / (now - hudAt),
        gamepad: controls.gamepad
          ? 'Gamepad collegato'
          : controls.gamepadAvailable
            ? ''
            : 'Gamepad: serve il link HTTPS',
        fly: controls.fly,
        muted: audio.muted,
      });
      if (car && state) hud.updateBooklet(car, state.career, state.bazaar);
      hudAt = now;
      frames = 0;
    }
  };

  // La prima tratta si costruisce prima di compilare gli shader, così ci sono tutti.
  const waiting = setInterval(() => hud.waiting(connection.status), 1500);
  const first = await connection.firstState();
  clearInterval(waiting);
  enterLeg(first);
  await view.prepare();
  hud.ready();
  requestAnimationFrame(frame);
  if (import.meta.env.DEV || new URLSearchParams(location.search).has('prova'))
    Object.assign(window, {
      prova: {
        view,
        connection,
        controls,
        avatars,
        prediction,
        autopilot,
        trip: () => ({ leg, car, pose }),
        roadAt: (z: number, offset: number) => {
          const x = roadCenter(leg!, z) + offset;
          return [x, groundHeight(leg!, x, z)];
        },
      },
    });
}

/** Abbastanza vicino perché mirare abbia senso. */
function nearby({ car }: Raid, { position }: CarState): boolean {
  const [x, , z] = car.position as [number, number, number];
  return Math.hypot(position[0]! - x, position[2]! - z) < RIVETER.range;
}

/** Chi si avvicina agli attrezzi trova il vano già aperto. */
function nearBench({ x, z }: PlayerState, car: CarState): boolean {
  const [tx, , tz] = toWorld(car, MODELS[car.model].bench);
  return Math.hypot(x - tx, z - tz) < 2.1;
}

/** Segue l'auto da dietro con un po' di ritardo e non entra mai nel terreno. */
class ChaseCamera {
  private yaw: number | null = null;
  private readonly target = new THREE.Vector3();

  reset(): void {
    this.yaw = null;
  }

  update(
    camera: THREE.Camera,
    position: THREE.Vector3,
    rotation: THREE.Quaternion,
    controls: Controls,
    leg: Leg,
    rear: number,
    dt: number,
  ): void {
    const facing = new THREE.Vector3(1, 0, 0).applyQuaternion(rotation);
    const heading = Math.atan2(-facing.x, -facing.z);
    if (this.yaw === null) {
      this.yaw = heading;
      this.target.copy(position);
    }
    const turn = Math.atan2(Math.sin(heading - this.yaw), Math.cos(heading - this.yaw));
    this.yaw += turn * (1 - Math.exp(-4.5 * dt));
    this.target.x = position.x;
    this.target.z = position.z;
    this.target.y += (position.y - this.target.y) * (1 - Math.exp(-9 * dt));

    const yaw = this.yaw + controls.yaw;
    const pitch = Math.min(0.5, Math.max(-0.9, controls.pitch)) - 0.17;
    // Un'auto più lunga si guarda da più lontano.
    const distance = 4.3 - rear;
    camera.position.set(
      this.target.x + Math.sin(yaw) * Math.cos(pitch) * distance,
      this.target.y + 0.9 - Math.sin(pitch) * distance,
      this.target.z + Math.cos(yaw) * Math.cos(pitch) * distance,
    );
    const floor = groundHeight(leg, camera.position.x, camera.position.z) + 0.5;
    camera.position.y = Math.max(floor, camera.position.y);
    camera.lookAt(this.target.x, this.target.y + 0.9, this.target.z);
  }
}

const hud = new Hud(document.querySelector('#interfaccia')!);
start(hud).catch((error) => {
  console.error(error);
  hud.fail('L’auto non parte. Serve un browser con WebGL 2: il motivo esatto è nella console.');
});
