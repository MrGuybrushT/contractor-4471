import { inside } from './sim/den';
import * as THREE from 'three/webgpu';
import { Input } from './input/input';
import { Sound } from './audio/sound';
import { Menu } from './ui/menu';
import { loadSettings, saveSettings } from './settings';
import { createWorld, rescue, STEP, stepWorld } from './sim/world';
import { damp, lerp, wrap } from './sim/math';
import { loadAssets } from './render/assets';
import { createMaterials } from './render/materials';
import { createCityView } from './render/cityView';
import { createCarView, HOLDER } from './render/carView';
import { createGauges } from './render/gauges';
import { begin } from './sim/prologue';
import { crossing } from './sim/exit';
import { boss, FENCES } from './sim/fence';
import { borrowed, dirge } from './sim/missions';
import { createPace } from './render/pace';
import { createHearseView } from './render/hearseView';
import { createSedanView } from './render/sedanView';
import { hearsing } from './sim/carro';
import { createHookView } from './render/hookView';
import { createTowView } from './render/towView';
import { charred, ruin } from './sim/tow';
import { HUNT } from './sim/claw';
import { FORK } from './sim/patto';
import { createClawView } from './render/clawView';
import { createWardView } from './render/wardView';
import { createPlacesView } from './render/placesView';
import { Hud } from './ui/hud';
import { Phone } from './ui/phone';
import { Banner } from './ui/banner';
import { Cluster } from './ui/cluster';
import { rads } from './sim/fuel';
import { createPhoneView } from './render/phoneView';
import { pending, Saves, seedIn } from './ui/saves';
import { Recorder } from './ui/recorder';
import { version } from '../package.json';
import { laugh, stepCrank, level } from './sim/job';
import { dark } from './sim/clock';
import { IDLE, type Car } from './sim/car';
import { lookOf } from './render/look';
import { createAtmosphere } from './render/atmosphere';
import { createEffects } from './render/effects';
import { createPipeline, QUALITY } from './render/pipeline';
import { createWatchView } from './render/watchView';
import { createFlareView } from './render/flareView';
import { warmUp } from './render/warmup';
import { createCamera, type Pose } from './render/camera';

const $ = <E extends HTMLElement>(id: string) => document.getElementById(id) as E;
const canvas = $<HTMLCanvasElement>('gioco'), go = $<HTMLButtonElement>('go'), query = new URLSearchParams(location.search);

async function main(): Promise<void> {
  const settings = loadSettings(), sound = new Sound(), stored = pending(), world = createWorld(seedIn(stored)), scene = new THREE.Scene(), camera = createCamera();
  let playing = false, ready = false;
  const hud = new Hud(world, () => swapped()), input = new Input(canvas, () => playing, () => hud.talk !== null);
  const saves = new Saves(world, stored), resumed = saves.load(); if (!resumed) begin(world);
  const banner = new Banner(world, document.getElementById('messaggio')!), cluster = new Cluster(world, document.getElementById('cruscotto') as HTMLCanvasElement);
  const phone = new Phone(world, document.getElementById('telefono') as HTMLCanvasElement);
  const forceWebGL = settings.engine === 'webgl' || query.has('gl') || !(navigator as { gpu?: unknown }).gpu;
  const renderer = new THREE.WebGPURenderer({ canvas, antialias: false, forceWebGL, powerPreference: 'high-performance' });
  await renderer.init();
  const webgpu = (renderer.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend === true;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;

  const menu = new Menu(settings, start, (k) => { saveSettings(settings); if (k === 'quality') quality(); if (k === 'volume') sound.volume(settings.volume); if (k === 'hints') hud.hints = settings.hints; }, (d) => {
    if (d === 'esporta') menu.answer(saves.export());
    if (d === 'nuova') { saves.fresh(); reloaded(); menu.status = saves.status; menu.show(true, 'Guida'); }
    if (d === 'torna') { const why = saves.back(); if (why) menu.answer(why); else if (!saves.leaving) { reloaded(); menu.status = 'Di nuovo in garage.'; menu.show(true, 'Continua'); } }
    if (d === 'importa') saves.import((why) => { if (why) { menu.answer(why); return; } reloaded(); menu.status = 'Partita caricata.'; menu.show(true, 'Continua'); });
  });
  const assets = await loadAssets((p) => { go.textContent = `Scarico… ${Math.round(p * 100)}%`; });
  go.textContent = 'Tiro su i palazzi…'; await new Promise((ok) => setTimeout(ok, 30));
  const mood0 = lookOf(world.city.look), mats = createMaterials(assets.tex, world.city.bites, { x: -22, z: -22, w: world.city.size.x + 44, d: world.city.size.z + 44 }, mood0, world.city.buildings);
  const city = createCityView(scene, world, assets, mats, { reflection: null }), air = createAtmosphere(scene, renderer, assets.sky, city.night.lamps, world.city.size, mood0), hero = createCarView(assets, mats), fx = createEffects(scene, world);
  const heap = createSedanView(assets, mats, [0.34, 0.27, 0.16], 0.4, false, true), chaser = createSedanView(assets, mats, boss(world.job).paint, 1.7, true, false, boss(world.job).badge, world.job.city > 1), places = createPlacesView(scene, world, mats, assets), gauges = createGauges(mats), handset = createPhoneView(mats, phone.el);
  // le comparse dei contratti: il debitore, il cliente delle Pompe Funebri, i parenti. Quando non servono stanno fuori dal quartiere
  // nel primo quartiere la prima comparsa è l'auto dei fratelli Sbrega: la stessa che si ritroverà nel terzo
  const thugs = FENCES[2]!, first = world.job.city === 0, mark = first ? createSedanView(assets, mats, thugs.paint, 1.7, true, false, thugs.badge, true) : createSedanView(assets, mats, [0.09, 0.11, 0.1], 2.6), hook = first ? createHookView(scene, mats, mark.group) : null; if (first) mark.tune(1);
  const tail = createSedanView(assets, mats, [0.035, 0.033, 0.036], 3.9);
  const towing = createTowView(scene, mats), ward = createWardView(scene, world, assets, mats), claw = world.job.city >= HUNT && world.city.plan ? createClawView(scene, assets, mats, hero) : null;
  // il carro funebre occupa il posto del fuoristrada: si vede l'uno o l'altro
  const hearse = world.job.city >= FORK && world.city.plan ? createHearseView(assets, mats) : null; if (hearse) scene.add(hearse.group);
  const flare = createFlareView(scene), watch = createWatchView(scene, world, mats);
  handset.mount(hero.group, HOLDER.hero); gauges.mount(heap.group, { x: 0.52, y: 0.965, z: -0.36, yaw: -Math.PI / 2, tilt: -0.12 });
  scene.add(hero.group, heap.group, chaser.group, mark.group, tail.group);

  let pipe: THREE.RenderPipeline | null = null, dirty = 2, height = 1440;
  function quality(): void {
    // con WebGL 2 il nativo a 1440p di notte sfora i 16,7 ms (17,8 misurati): lì si ricostruisce
    const q = { ...(QUALITY[settings.quality] ?? QUALITY.alto!) }; if (!webgpu && q.height >= 1440) q.scale = 0.667;
    if (query.has('h')) q.height = Number(query.get('h'));
    air.shadowSize(q.shadow); pipe?.dispose(); pipe = createPipeline(renderer, scene, camera.cam, city.reflection, q) as THREE.RenderPipeline; height = q.height; resize(height); dirty = 3;
  }
  // l'altezza scelta vale per un 16:9: una finestra più larga abbassa le righe invece di aggiungere pixel
  function resize(h: number): void { const a = Math.max(0.5, innerWidth / Math.max(1, innerHeight)), k = Math.min(h, innerHeight * devicePixelRatio, h * Math.sqrt(16 / 9 / a)); renderer.setSize(Math.round(k * a), Math.round(k), false); camera.cam.aspect = a; camera.cam.updateProjectionMatrix(); }
  // il buio cambia poco alla volta: si riscrivono i numeri solo quando si vedrebbe la differenza
  let dusk = -1, beam = -1, lit = 1;
  function mood(dt = 0): void {
    const n = dark(world.job), want = world.job.lights ? Math.min(1, n * 3) : 0, v = !dt || beam < 0 ? want : Math.abs(want - beam) < 0.01 ? want : damp(beam, want, 14, dt);
    if (Math.abs(n - dusk) > 0.003 || (n !== dusk && (n === 0 || n === 1)) || !dt) { dusk = n; air.night(n, city.night.emissive); for (const o of [hero, hearse, heap, chaser, mark, claw, ward.show, tail, places, handset, gauges, fx, flare]) o?.night(n); dirty = Math.max(dirty, 3); }
    const on = world.job.lights ? 1 : 0; beam = v; lit = !dt || Math.abs(on - lit) < 0.01 ? on : damp(lit, on, 14, dt); hero.beams(v, inside(world), lit); heap.lit(world.car === world.heap ? lit : 1); hearse?.lit(lit);
  }
  addEventListener('resize', () => { resize(height); dirty = 3; });

  // ---------- stato interpolato tra due passi fissi
  const snap = ({ body: b, y, pitch, roll }: Car): Pose => ({ x: b.x, y, z: b.z, yaw: b.yaw, pitch, roll }), cars = [world.hero, world.heap, world.chaser, world.mark, world.tail, ...world.guards];
  let prev = cars.map(snap), pose = snap(world.car), acc = 0, last = performance.now(), frames = 0, since = last, notice = 0, slow = 0, worst = 0, missed = 0, heavy = 0, work = 0, window_ = 0, hung: { x: number; y: number; z: number } | null = null;
  const say = (t: string, ms = 2600) => { $('avviso').textContent = t; notice = performance.now() + ms; };

  const between = (c: Car, p: Pose, t: number): Pose => { const b = c.body; if (Math.hypot(b.x - p.x, b.z - p.z) > 4) return snap(c); return { x: lerp(p.x, b.x, t), y: lerp(p.y, c.y, t), z: lerp(p.z, b.z, t), yaw: b.yaw - wrap(b.yaw - p.yaw) * (1 - t), pitch: lerp(p.pitch, c.pitch, t), roll: lerp(p.roll, c.roll, t) }; };
  function swapped(): void { const inn = hearse && hearsing(world) ? hearse.group : world.car === world.hero ? hero.group : heap.group; hero.lend(inn); handset.mount(inn, inn === hero.group ? HOLDER.hero : HOLDER.heap); camera.snap(); }

  /** Il mondo è cambiato di colpo: chi disegna riparte da qui. */
  function reloaded(): void { hud.reset(); chart(); phone.reset(); banner.reset(); swapped(); city.loose(world.car.body, true); prev = cars.map(snap); acc = 0; dirty = 6; }

  /** Mappa grande e legenda del menu: si ridisegnano solo quando si apre. */
  function chart(): void { phone.map.full($<HTMLCanvasElement>('pianta')); $('legenda').replaceChildren(...phone.map.legend().map(([l, colour, n]) => { const r = document.createElement('li'), b = document.createElement('b'); b.textContent = l; b.style.background = colour; if (!l) b.className = 'tu'; r.append(b, n); return r; })); }

  function start(): void {
    if (!ready || playing) return;
    playing = true; menu.show(false); $('hud').hidden = false; sound.start(settings.volume); sound.pause(false); last = performance.now(); canvas.focus();
    setTimeout(() => { if (playing && sound.muted) say('Audio bloccato dal browser: un clic qui e parte.', 6000); }, 600);
    if (input.device === 'tastiera') void Promise.resolve(canvas.requestPointerLock?.()).catch(() => undefined);
  }
  for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => { if (playing) sound.pause(false); });
  function pause(): void { if (!playing) return; playing = false; saves.store(); menu.status = saves.status; chart(); menu.show(true); sound.pause(true); dirty = 3; if (document.pointerLockElement) document.exitPointerLock(); }
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); }); addEventListener('blur', pause);
  document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && playing && input.device === 'tastiera') pause(); });

  const pace = createPace();
  function frame(now: number): void {
    requestAnimationFrame(frame);
    // il limite di fps salta i fotogrammi di troppo, senza accumulare ritardo: a 60 il computer lavora metà e non decolla
    if (playing && !pace(now, settings.fps)) return;
    const gap = now - last, begun = performance.now(), dt = Math.min(0.1, gap / 1000); last = now; if (playing) { worst = Math.max(worst, gap); if (gap > 12.5) missed++; }
    for (const a of input.poll(settings, world.car.speed, dt)) {
      if (!playing) { if (a === 'menu' || a === 'back') { if (go.textContent === 'Riprendi') start(); } else menu.act(a); continue; }
      if (!hud.talk && !world.job.serve && !world.job.crank && phone.act(a)) continue;
      if (hud.act(a, input.device)) continue;
      if (a === 'menu') pause(); else if (a === 'phone') phone.turn(1); else if (input.device === 'pad' && (a === 'left' || a === 'right')) phone.turn(a === 'left' ? -1 : 1); else if (a === 'view') camera.toggle(); else if (a === 'lights') { const j = world.job; j.lights = !j.lights; say(dusk < 0.3 ? (j.lights ? 'Fari accesi, di giorno. Prudenza sospetta.' : 'Fari spenti. Di giorno ti vedono lo stesso.') : j.lights ? 'Fari accesi.' : 'Fari spenti. Ti vedono meno. Anche tu.'); } else if (a === 'gas') laugh(world); else if (a === 'rescue') { rescue(world); prev = cars.map(snap); camera.snap(); say('Carro attrezzi immaginario: gratis, per ora.'); }
    }
    menu.help(input.device); $('pad').textContent = input.padName ? 'Controller collegato.' : 'Hai un controller? Collegalo e premi un tasto: il browser lo vede solo così.';
    const polled = performance.now(); let steps = 0;
    if (playing) {
      acc += dt; let n = 0;
      while (acc >= STEP && n++ < 14) { prev = cars.map(snap); const was = world.car, free = !hud.talk && (!world.job.crank || world.job.crank.stall !== undefined) && !world.job.serve; if (!hud.talk) stepCrank(world, input.controls.gas, STEP); stepWorld(world, free ? input.controls : { ...IDLE, brake: world.car.speed > 0.5 ? 0.6 : 0, handbrake: true }, { counter: settings.counter }); if (world.car !== was) swapped(); acc -= STEP; }
      steps = n; if (n >= 14) acc = 0;
      const { car } = world, b = car.body;
      for (const n of world.notices) { if (n.text) say(n.text, 4200); sound.cue(n.kind); if (['seminato', 'pezzo', 'acceso', 'soldi', 'tonfo', 'boom', 'crollo', 'argano', 'scoppio'].includes(n.kind)) saves.store(); if (n.kind === 'risata') { camera.kick(0.2); input.rumble(0.6, 400); } if (n.kind === 'messaggio' || n.kind === 'squillo') banner.ring(); if (n.kind === 'salvato') saves.keep(); if (n.kind === 'sonno') { const b = $('buio'); b.classList.add('ora'); mood(); setTimeout(() => b.classList.remove('ora'), 700); } if (n.kind === 'fuga') phone.home(); if (n.kind === 'colpo' || n.kind === 'acceso' || n.kind === 'tonfo') { input.rumble(0.5, 160); camera.kick(0.3); } if (n.kind === 'boom') { const h = world.hero.body; camera.kick(1); input.rumble(1, 900); for (let i = 0; i < 26; i++) fx.smoke(h.x, 0.6 + i * 0.12, h.z, 1.6); } if (n.kind === 'scoppio') { camera.kick(0.9); input.rumble(1, 600); fx.burst(b.x, 1.2, b.z, 14); for (let i = 0; i < 16; i++) fx.smoke(b.x, 1 + i * 0.1, b.z, 1); } if (n.kind === 'sparo') camera.kick(0.15); if (n.kind === 'gancio') { camera.kick(0.75); input.rumble(1, 260); fx.burst(b.x - Math.cos(b.yaw) * 0.35, 2.3, b.z + Math.sin(b.yaw) * 0.35, 5); } if (n.kind === 'strappo') { camera.kick(0.6); input.rumble(0.8, 420); } if (n.kind === 'crollo') { const h = world.job.hole!; camera.kick(0.35); input.rumble(0.7, 300); for (let i = 0; i < 9; i++) fx.smoke(h.x, 0.3, h.z, 0.5); } if (n.kind === 'acceso') fx.burst(b.x - Math.cos(b.yaw) * 2, 0.4, b.z + Math.sin(b.yaw) * 2, 9); } world.notices.length = 0;
      for (const e of world.events) { const far = Math.hypot(e.x - b.x, e.z - b.z); if (far > 9) { if (far < 60) sound.impact({ ...e, speed: e.speed * (1 - far / 60) * 0.5 }); continue; } sound.impact(e); if (e.kind === 'crash') { camera.kick(Math.min(1, e.speed / 12)); input.rumble(e.speed / 12, 180); fx.burst(e.x, e.y, e.z, e.speed); } else if (e.kind === 'land') { camera.kick(Math.min(0.8, e.speed / 9)); input.rumble(e.speed / 10, 140); } else input.rumble(e.speed / 30, 60); }
      const door = crossing(world); if (door !== null && !saves.leaving) { playing = false; sound.pause(true); $('hud').hidden = true; menu.show(true, 'Si cambia aria…'); saves.cross(door); return; }
      if (ruin(world)) { const h = world.hero.body, d = Math.hypot(h.x - b.x, h.z - b.z), t = world.job.blast; if (d < 70 && Math.random() < dt * (t >= 0 ? 9 : 2.2)) fx.smoke(h.x, 1.1, h.z, t >= 0 ? 0.9 : 0.25); }
      { const r = rads(world), k = Math.cos(b.yaw), s = Math.sin(b.yaw); if (r && Math.random() < dt * (1.5 + 26 * r * r)) sound.tick(); if (r && car.speed > 4 && Math.random() < dt * 24) fx.glow(b.x - k * 2.1, car.y + 0.45, b.z + s * 2.1); }
      if (charred(world) && Math.random() < dt * 7) fx.fume(b.x + Math.cos(b.yaw) * 1.5, world.car.y + 1.25, b.z - Math.sin(b.yaw) * 1.5);
      saves.tick(dt); world.events.length = 0; car.hit = 0; sound.update(world.job.crank ? { ...car, rpm: world.job.crank.rev, load: world.job.crank.rev / 4000 } : world.job.serve?.off ? { ...car, rpm: 0, load: 0 } : car, camera.first, 0.5); { const raid = !['attesa', 'finita'].includes(world.raid.phase), o = raid ? world.mark : world.chaser; sound.extras(!raid && world.job.phase === 'calma' ? 0 : o.rpm, o.load, Math.hypot(o.body.x - b.x, o.body.z - b.z), world.job.crank !== null); }
      // piantata col gas aperto: suggerisce come uscirne
      slow = input.controls.gas > 0.5 && car.speed < 0.5 && !world.job.crank && !world.job.serve && !hud.talk ? slow + dt : 0; if (slow > 2.5) { say(input.device === 'pad' ? 'Incastrato? Tasto Vista e torni in strada.' : 'Incastrato? R e torni in strada.'); slow = 0; }
    } else if (dirty <= 0) return;
    else dirty--;
    const stepped = performance.now(), t = playing ? acc / STEP : 1, { car } = world, poses = cars.map((c, i) => between(c, prev[i]!, t)); pose = poses[cars.indexOf(car)]!;
    if (world.job.phase === 'calma') chaser.tune(level(world.job)); places.live(playing ? dt : 0, camera.cam.position, hero.cargo); heap.wear(world, now / 1000); mood(dt || 0.016); { const { shine } = world.job, k = (s: number) => Math.min(1, s / 35) ** 1.5 * (1.1 - 0.2 * dusk) * (0.92 + 0.08 * Math.sin(now / 420)); hero.shine(k(shine.hero)); heap.shine(k(shine.heap)); } const lifted = world.job.serve?.shop === world.job.garage || places.raised > 0 ? places.raised : 0; if (lifted && car === world.heap) pose = { ...pose, y: pose.y + lifted };
    const serve = world.job.serve, mine = hearse && hearsing(world) ? hearse : car === world.hero ? hero : heap, spy = serve ? null : watch.spot; if (serve || spy || camera.visiting) camera.visit(spy ?? (serve ? hung ?? (serve.step === 'cassetto' ? { ...serve.shop.hatch, y: 1.12 } : serve.shop.hatch) : null), mine.windows, spy ? -0.55 : 0);
    window_ = damp(window_, serve || spy ? 1 : 0, 4, playing ? dt : 0); mine.panes(window_);
    camera.update(world, pose, input.look, settings.recentre, settings.shake, playing ? dt : 0.016);
    const braking = !hud.talk && !world.job.crank && !world.job.serve && (input.controls.brake > 0 || input.controls.handbrake);
    const mourn = !!hearse && hearsing(world); hero.group.visible = !ruin(world) && !mourn; if (hearse) { hearse.group.visible = mourn; if (mourn) hearse.update(world.hero, poses[0]!, braking, true); } hero.revived(world.job.mule.fatto && !borrowed(world.job.contract?.kind), world.job.mule.rotto); hero.rented(world.job.contract?.kind === 'rientro'); towing.update(world, poses[0]!); hero.update(world.hero, poses[0]!, braking && car === world.hero, car === world.hero); heap.update(world.heap, poses[1]!, braking && car === world.heap, world.job.runs || (world.job.crank?.rev ?? 0) > 700, lifted); if (car === world.heap || mourn) hero.tail(braking); chaser.update(world.chaser, poses[2]!, false, world.job.phase !== 'calma'); { const on = world.job.contract?.stage === 'caccia' && world.job.contract.hits < 3; mark.update(world.mark, poses[3]!, world.mark.load < 0, on || dirge(world.job.contract?.kind) || !['attesa', 'finita'].includes(world.raid.phase)); hook?.update(world, hero.cargo.children[0]!); tail.update(world.tail, poses[4]!, false, world.job.contract?.kind === 'estinto'); mark.group.visible = !claw || !world.job.claw || world.job.claw.mode === 'fermo'; claw?.update(world, poses[3]!, poses.slice(5)); ward.update(world); if (world.job.client) { tail.update(world.chaser, poses[2]!, false, true); chaser.group.visible = false; } else chaser.group.visible = true; } hung = places.update(camera.cam.position, now / 1000, serve?.shop === world.job.shop ? serve : null); hud.page = phone.current; if (playing) { gauges.update(world, camera.first && car === world.heap, dt); hud.update(input.device); phone.update(input.device); handset.update(phone.frame, camera.first, dt); } city.loose(camera.cam.position); fx.update(camera.cam, playing ? dt : 0);
    phone.map.guide.update(); flare.update(phone.map.guide.to, pose, playing ? dt : 0);
    if (playing) watch.update(renderer, dt);
    const rebuilt = city.update(camera.cam.position); focus.set(Math.cos(pose.yaw), 0, -Math.sin(pose.yaw)).multiplyScalar(14).add(look.set(pose.x, pose.y, pose.z)); air.follow(focus);
    const ready4 = performance.now(), timer = box.on && gpuTime ? new THREE.GPUTimer(renderer) : null; timer?.begin(); air.cast(); pipe!.render(); frames++; const done = performance.now(), spent = done - begun, gpu = timer?.end();
    if (box.on && playing) {
      const c = input.controls, i = box.add(now, [gap, polled - begun, stepped - polled, ready4 - stepped, done - ready4, -1, car.speed * 3.6, c.gas, c.brake, c.handbrake ? 1 : 0, Math.max(...car.slip), fx.count(), renderer.info.render.triangles, renderer.info.render.drawCalls, (renderer.info.memory as unknown as { programs?: number }).programs ?? -1, steps, world.job.phase === 'fuga' ? 1 : 0, car.body.x, car.body.z, rebuilt ? 1 : 0]);
      void gpu?.then((ms) => box.gpu(i, typeof ms === 'number' ? ms : (ms?.delta ?? -1))).catch(() => undefined);
    }
    heavy = Math.max(heavy, spent); work += spent;
    if (playing) { cluster.update(dt); banner.update(dt); } /* sulla mappa il piede non serve: il telefono sta più basso, e la strada si vede */ phone.el.classList.toggle('giu', !phone.current); if (now > notice) $('avviso').textContent = '';
    if (now - since > 1000) { $('fps').textContent = `${webgpu ? 'WebGPU' : 'WebGL 2'} · ${settings.quality} · ${renderer.domElement.width}×${renderer.domElement.height}\n${((frames * 1000) / (now - since)).toFixed(0)} fps · peggiore ${worst.toFixed(1)} ms · oltre 12,5 ms: ${missed}\ncodice ${(work / Math.max(1, frames)).toFixed(1)} ms, picco ${heavy.toFixed(1)}\n${renderer.info.render.triangles.toLocaleString('it')} triangoli · ${renderer.info.render.drawCalls} disegni`; since = now; frames = missed = worst = heavy = work = 0; }
  }
  const focus = new THREE.Vector3(), look = new THREE.Vector3();
  // F accende contatore e registrazione, F di nuovo salva il file
  const box = new Recorder(), gpuTime = webgpu && renderer.hasFeature('timestamp-query');
  addEventListener('keydown', (e) => {
    if (e.code !== 'KeyF' || e.repeat) return;
    if (!box.on) { box.start(performance.now()); $('fps').hidden = false; since = performance.now(); frames = missed = worst = heavy = work = 0; say('Registro. Premi ancora F per salvare gli ultimi 30 secondi.', 4000); return; }
    $('fps').hidden = true; const n = box.save({ gioco: version, motore: webgpu ? 'WebGPU' : 'WebGL 2', qualita: settings.quality, limite: settings.fps, notte: dusk > 0.5, risoluzione: `${renderer.domElement.width}x${renderer.domElement.height}`, finestra: `${innerWidth}x${innerHeight}@${devicePixelRatio}`, tempoGpu: gpuTime, browser: navigator.userAgent });
    say(n ? `Salvati ${n} fotogrammi nei Download.` : 'Niente da salvare: guida un po’, prima.', 4000);
  });

  hud.hints = settings.hints; chart(); if (resumed) reloaded(); mood(); quality(); camera.update(world, pose, { x: 0, y: 0 }, true, 0, 0.016); hero.update(world.hero, pose, false); heap.update(world.heap, snap(world.heap), false, false); chaser.update(world.chaser, snap(world.chaser), false, false); mark.update(world.mark, snap(world.mark), false, false); tail.update(world.tail, snap(world.tail), false, false); city.loose(camera.cam.position); city.update(camera.cam.position); air.follow(hero.group.position);
  $('nota').textContent = 'La prima volta la scheda video deve digerire tutto: può metterci un po’. Poi se lo ricorda.';
  await warmUp(renderer, scene, pipe, (p) => { go.textContent = `Sveglio la scheda video… ${Math.round(p * 100)}%`; });
  watch.warm(renderer); menu.status = saves.status; $('nota').textContent = menu.status;
  if (import.meta.env.DEV || query.has('prova')) Object.assign(window, { partita: { get pipe() { return pipe; }, avanza: (n: number, c = IDLE) => { for (let i = 0; i < n; i++) { prev = cars.map(snap); stepCrank(world, world.job.crank !== null && world.job.crank.window > 0 && world.job.crank.window < 0.6 ? 1 : 0, STEP); stepWorld(world, c, { counter: 0.75 }); } }, world, camera, watch, input, settings, scene, renderer, start, mood, quality } });
  ready = true; go.disabled = false; go.textContent = resumed ? 'Continua' : 'Guida'; places.live(0, camera.cam.position, hero.cargo); go.focus(); requestAnimationFrame(frame);
}

main().catch((e: unknown) => { console.error(e); go.textContent = 'Non parte'; $('nota').textContent = `${e instanceof Error ? e.message : String(e)}. Prova con Chrome aggiornato, oppure aggiungi ?gl all’indirizzo.`; });
