// @ts-nocheck: vedi materials.ts
import * as THREE from 'three/webgpu';
import * as T from 'three/tsl';
import { ruin } from '../sim/tow';
import type { World } from '../sim/world';
import type { Mats } from './materials';
import { THUD, type Serve } from '../sim/shop';
import { target } from '../sim/job';
import { ATM, BIELLE, fit, grime, SHOPS, signTexture, VARCO, VIA } from './signs';
import { createDenView } from './denView';
import { fuse } from './fuse';
import { createWashView } from './washView';
import { createPartsView, createPizzoView, createRentView } from './tradeView';
import { found } from '../sim/business';
import { placeOf } from '../sim/city';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { boss } from '../sim/fence';
import { FALL } from '../sim/prologue';
import { FITTING } from '../sim/shop';
import { NX, NZ, PITCH_X, PITCH_Z, ROAD } from '../sim/city';
import { along } from '../sim/plan';
import type { Assets } from './assets';

const BOARD = (x, W, H) => { x.fillStyle = '#c9b48a'; x.fillRect(0, 0, W, H); x.textAlign = 'center'; x.fillStyle = '#7a1e12'; fit(x, 'INES · RICAMBI', '"Saira Stencil One"', W, H * 0.5, H * 0.52); x.fillStyle = '#2b241c'; fit(x, 'bussare forte, aspettarsi poco', '"Caveat Brush"', W * 0.9, H * 0.27, H * 0.86); grime(x, W, H, 0.7); };
const CARTON = ([a, b]) => (x, W, H) => { x.fillStyle = '#a88a5c'; x.fillRect(0, 0, W, H); x.textAlign = 'center'; x.fillStyle = '#1b140c'; fit(x, a, '"Caveat Brush"', W, H * 0.34, H * 0.42); fit(x, b, '"Caveat Brush"', W * 0.8, H * 0.26, H * 0.78); grime(x, W, H, 0.5); };

const NOTE = (x, W, H) => { x.fillStyle = '#b9a67c'; x.fillRect(0, 0, W, H); x.textAlign = 'center'; x.fillStyle = '#1b140c'; fit(x, 'RESTARE IN AUTO', '"Saira Stencil One"', W * 0.92, H * 0.36, H * 0.45); fit(x, 'premere e sperare', '"Caveat Brush"', W * 0.85, H * 0.32, H * 0.82); grime(x, W, H, 0.4); };

/** Il gabbiotto blindato di Ines e il cartello di Attilio. Chi ci sta dentro si vede poco, apposta. */
export function createPlacesView(scene: THREE.Scene, w: World, M: Mats, A: Assets) {
  const g = new THREE.Group(), { ines, attilio } = w.job.places, lamp = M.flat(0xfff0d8, 0.4, 0, { emissive: 0xffb469, emissiveIntensity: 0 }), eyes = M.flat(0xe8e0c8, 0.3, 0, { emissive: 0xffe2a8, emissiveIntensity: 0.6 }), rust = M.flat(0x3a1c0f, 0.9, 0.3), black = M.flat(0x050403, 1), den = M.flat(0x070504, 1, 0, { emissive: 0x5a2c0c, emissiveIntensity: 0.05 });
  const metres = (geo, k = 0.7) => { const u = geo.attributes.uv, p = geo.attributes.position, n = geo.attributes.normal; for (let i = 0; i < u.count; i++) u.setXY(i, (Math.abs(n.getX(i)) > 0.5 ? p.getZ(i) : p.getX(i)) * k, (Math.abs(n.getY(i)) > 0.5 ? p.getZ(i) : p.getY(i)) * k); return geo; };
  const put = (geo, m, x, y, z, rx = 0, ry = 0, rz = 0, to = g) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = o.receiveShadow = true; to.add(o); return o; };
  const box = (a, b, c) => metres(new THREE.BoxGeometry(a, b, c));
  // sportello verso la strada, cioè verso z minore
  put(box(3, 0.95, 0.06), M.iron, 0, 0.5, -1.1); put(box(3, 0.85, 0.06), M.iron, 0, 2.15, -1.1); for (const x of [-1.05, 1.05]) put(box(0.9, 0.75, 0.05), M.iron, x, 1.35, -1.09);
  put(box(3, 2.55, 0.06), M.iron, 0, 1.28, 1.1); for (const x of [-1.5, 1.5]) put(box(0.06, 2.55, 2.2), M.iron, x, 1.28, 0); put(box(3.5, 0.05, 2.9), M.iron, 0, 2.66, -0.15, 0.06);
  put(new THREE.BoxGeometry(1.3, 0.8, 0.05), den, 0, 1.35, -0.6); put(box(1.5, 0.07, 0.5), M.concrete, 0, 0.98, -1.25); for (let i = 0; i < 7; i++) put(new THREE.CylinderGeometry(0.012, 0.012, 0.56, 6), rust, -0.54 + i * 0.18, 1.46, -1.12); put(new THREE.BoxGeometry(1.24, 0.03, 0.03), rust, 0, 1.18, -1.12);
  const look = new THREE.Group(); look.position.set(0.05, 1.42, -0.64); g.add(look); for (const x of [-0.045, 0.045]) put(new THREE.SphereGeometry(0.017, 10, 8), eyes, x, 0, 0, 0, 0, 0, look);
  const st = signTexture(2.9, 0.62, BOARD, 260); put(new THREE.PlaneGeometry(2.9, 0.62), new THREE.MeshStandardNodeMaterial({ map: st, roughness: 0.6 }), 0, 2.2, -1.2, 0, Math.PI); put(new THREE.BoxGeometry(2.98, 0.7, 0.04), rust, 0, 2.2, -1.16);
  put(new THREE.SphereGeometry(0.07, 12, 8), lamp, 0, 1.86, -1.22); for (const [x, z, r] of [[-1.9, -0.6, 0.2], [-1.95, 0.5, 1.2], [1.95, -0.3, 0.4]]) put(new THREE.TorusGeometry(0.27, 0.1, 8, 18), M.flat(0x14120f, 0.95), x, 0.12, z, Math.PI / 2, 0, r);
  // citofono, cassetto scorrevole, guide a terra e paranco: tutto quello che serve a non scendere
  put(new THREE.BoxGeometry(0.34, 0.46, 0.12), M.flat(0x9a8f70, 0.7), 1.0, 1.36, -1.17); for (let i = 0; i < 6; i++) put(new THREE.BoxGeometry(0.24, 0.014, 0.02), black, 1.0, 1.5 - i * 0.034, -1.235);
  const led = M.flat(0x3a0604, 0.3, 0, { emissive: 0xff2a10, emissiveIntensity: 0.5 }), key = M.flat(0x8c1a10, 0.5); put(new THREE.SphereGeometry(0.018, 10, 8), led, 1.1, 1.24, -1.235); put(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 14), key, 0.96, 1.22, -1.24, Math.PI / 2);
  const nt = signTexture(0.62, 0.3, NOTE, 420); put(new THREE.PlaneGeometry(0.62, 0.3), new THREE.MeshStandardNodeMaterial({ map: nt, roughness: 0.95 }), -1.03, 1.45, -1.17, 0, Math.PI, 0.04);
  const tray = new THREE.Group(), steel = M.flat(0x77736a, 0.35, 0.8), cash = M.flat(0x6d7a55, 0.9); g.add(tray); put(new THREE.BoxGeometry(0.52, 0.02, 0.5), steel, 0, 0, 0, 0, 0, 0, tray); put(new THREE.BoxGeometry(0.56, 0.08, 0.03), steel, 0, 0.025, -0.26, 0, 0, 0, tray); for (const x of [-0.26, 0.26]) put(new THREE.BoxGeometry(0.02, 0.1, 0.5), steel, x, 0.05, 0, 0, 0, 0, tray);
  const notes = new THREE.Group(); tray.add(notes); for (let i = 0; i < 3; i++) put(new THREE.BoxGeometry(0.16, 0.012, 0.07), cash, -0.06 + i * 0.05, 0.05 + i * 0.016, -0.06 + i * 0.03, 0, 0.5 - i * 0.45, 0, notes);
  const paint = M.flat(0xb98a12, 0.85); for (const z of [-1.75, -4.05]) put(new THREE.BoxGeometry(5.4, 0.07, 0.12), paint, 0, 0.03, z);
  const crane = new THREE.Group(); g.add(crane); put(new THREE.BoxGeometry(0.09, 0.12, 3.4), rust, 0, 3.42, -0.7, 0, 0, 0, crane); for (const z of [0.7, -0.9]) put(new THREE.BoxGeometry(0.08, 0.8, 0.08), rust, 0, 3.04, z, 0, 0, 0, crane);
  const load = new THREE.Group(), rope = put(new THREE.CylinderGeometry(0.008, 0.008, 1, 6), black, 0, 0, 0, 0, 0, 0, crane), block = put(new THREE.BoxGeometry(0.14, 0.14, 0.18), rust, 0, 3.32, 0, 0, 0, 0, crane); crane.add(load);
  put(new THREE.BoxGeometry(0.2, 0.13, 0.15), steel, 0, 0, 0, 0, 0, 0, load); for (const x of [-0.05, 0.05]) { put(new THREE.CylinderGeometry(0.042, 0.036, 0.12, 14), steel, x, 0.11, 0, 0, 0, 0, load); put(new THREE.CylinderGeometry(0.034, 0.034, 0.012, 14), black, x, 0.168, 0, 0, 0, 0, load); } put(new THREE.BoxGeometry(0.26, 0.02, 0.19), rust, 0, -0.07, 0, 0, 0, 0, load); put(new THREE.CylinderGeometry(0.03, 0.03, 0.1, 10), key, 0.12, 0, 0.03, 0, 0, Math.PI / 2, load);
  const ease = (t) => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k); }, hang = new THREE.Vector3();
  /** Posizione di cassetto e carico in ogni momento del servizio. */
  const pose = (s) => {
    const d = s?.step === 'cassetto' ? ease(s.t / 0.55) - ease((s.t - 1.15) / 0.5) : 0; tray.position.set(0, 1.035, -0.84 - 0.74 * d); notes.visible = s?.step === 'cassetto' && s.t > 0.62;
    const t = s?.step === 'paranco' ? s.t / THUD : 0, go = ease(t / 0.3), down = ease((t - 0.3) / 0.45), into = ease((t - 0.78) / 0.22), on = s?.step === 'paranco' && t < 1; crane.position.x = (s?.rear ?? 1) * 0.62;
    load.position.set(Math.sin(t * 9) * 0.03 * down, 2.98 - 1.72 * down, 0.75 - 2.47 * go - 0.62 * into); load.rotation.y = Math.sin(t * 5) * 0.4; load.visible = on; const z = Math.max(-1.75, load.position.z), top = 3.3, y = on ? load.position.y + 0.1 : 3.0; block.position.z = z;
    rope.position.set(load.position.x / 2, (top + y) / 2, on ? (z + load.position.z) / 2 : z); rope.scale.y = top - y; rope.rotation.x = on ? Math.atan2(load.position.z - z, y - top) + (load.position.z < z ? Math.PI : Math.PI) : 0;
    return on ? g.localToWorld(hang.copy(load.position).setX(load.position.x + crane.position.x)) : null;
  };
  const still = [g]; g.position.set(ines.x, 0.15, ines.z); g.rotation.y = 0; scene.add(g);
  const sign = new THREE.Group(); put(new THREE.CylinderGeometry(0.025, 0.025, 1.6, 6), rust, 0, 0.8, 0, 0, 0, 0.06, sign); const ct = signTexture(1.1, 0.7, CARTON(boss(w.job).sign), 320), cm = new THREE.MeshStandardNodeMaterial({ map: ct, roughness: 0.95, side: THREE.DoubleSide }); put(new THREE.PlaneGeometry(1.1, 0.7), cm, 0.02, 1.35, 0.04, 0, 0, 0.05, sign);
  sign.position.set(attilio.x + 3.2, 0.15, attilio.z - 0.4); scene.add(sign); still.push(sign);
  // sportello della banca: stessa posa di Ines, metà della cortesia
  const vault = new THREE.Group(), green = M.flat(0x1c4a3a, 0.6, 0.2), glow = signTexture(0.8, 0.5, ATM, 400), screen = new THREE.MeshStandardNodeMaterial({ map: glow, emissive: 0xffffff, emissiveMap: glow, emissiveIntensity: 1.2, roughness: 0.3 }), brand = signTexture(2.2, 0.46, SHOPS[1], 260), { bank, stops } = w.job;
  put(new THREE.BoxGeometry(2, 2.1, 1.5), M.concrete, 0, 1.05, 0, 0, 0, 0, vault); put(new THREE.BoxGeometry(2.3, 0.12, 2), green, 0, 2.62, -0.2, 0.05, 0, 0, vault); put(new THREE.BoxGeometry(1.5, 1.05, 0.12), green, 0, 1.3, -0.82, 0, 0, 0, vault);
  put(new THREE.PlaneGeometry(0.8, 0.5), screen, 0.22, 1.48, -0.94, 0, Math.PI, 0, vault); put(new THREE.BoxGeometry(0.36, 0.05, 0.06), black, 0.22, 1.06, -0.9, 0, 0, 0, vault); for (let i = 0; i < 12; i++) put(new THREE.BoxGeometry(0.06, 0.05, 0.03), i === 11 ? key : steel, -0.6 + (i % 3) * 0.09, 1.6 - Math.floor(i / 3) * 0.09, -0.9, 0, 0, 0, vault);
  put(new THREE.PlaneGeometry(2.2, 0.46), new THREE.MeshStandardNodeMaterial({ map: brand, roughness: 0.6 }), 0, 2.32, -0.86, 0, Math.PI, 0, vault); put(new THREE.BoxGeometry(2.26, 0.52, 0.05), rust, 0, 2.32, -0.81, 0, 0, 0, vault); /* contro una facciata le guide stanno in strada, sotto il cordolo */ for (const z of [-1.95, -4.05]) put(new THREE.BoxGeometry(5.4, 0.07, 0.12), paint, 0, w.ground(bank.bay.x, bank.bay.z + 2.9 + z) - 0.12, z, 0, 0, 0, vault);
  vault.position.set(bank.bay.x, 0.15, bank.bay.z + 2.9); scene.add(vault); still.push(vault);
  // cassette di chi spedisce e riceve; un lume solo, acceso dove si deve andare
  const beacon = M.flat(0xffc04a, 0.4, 0, { emissive: 0xffa21a, emissiveIntensity: 0 }), bulb = put(new THREE.SphereGeometry(0.11, 14, 10), beacon, 0, 0, 0, 0, 0, 0, scene);
  for (const s of stops) {
    const b = new THREE.Group(), t = signTexture(1.7, 0.42, SHOPS[s.sign], 260); b.position.set(s.x, 0.15, s.z); b.rotation.y = s.yaw; scene.add(b); still.push(b);
    put(new THREE.BoxGeometry(0.78, 1.15, 0.38), M.iron, 0, 0.62, 0, 0, 0, 0, b); put(new THREE.BoxGeometry(0.62, 0.34, 0.03), green, 0, 0.9, -0.21, 0, 0, 0, b); put(new THREE.BoxGeometry(0.46, 0.04, 0.03), black, 0, 0.98, -0.24, 0, 0, 0, b); put(new THREE.BoxGeometry(0.62, 0.38, 0.03), green, 0, 0.42, -0.21, 0, 0, 0, b);
    for (const x of [-0.6, 0.6]) put(new THREE.CylinderGeometry(0.03, 0.03, 2.1, 8), rust, x, 1.05, 0.12, 0, 0, 0, b); put(new THREE.BoxGeometry(1.76, 0.48, 0.04), rust, 0, 1.85, 0.04, 0, 0, 0, b); put(new THREE.PlaneGeometry(1.7, 0.42), new THREE.MeshStandardNodeMaterial({ map: t, roughness: 0.6 }), 0, 1.85, -0.03, 0, Math.PI, 0, b);
  }
  // ---------- officina: capannone di lamiera, ponte, tavolo operatorio e una saracinesca che piange
  const shed = new THREE.Group(), { garage, exit, entry } = w.city, S = (geo, m, x, y, z, rx = 0, ry = 0, rz = 0) => put(geo, m, x, y, z, rx, ry, rz, shed), sb = (a, b, c, m, x, y, z, rx = 0, ry = 0, rz = 0) => S(box(a, b, c), m, x, y, z, rx, ry, rz); shed.position.set(garage.x, 0.15, garage.z); scene.add(shed); still.push(shed);
  for (const x of [-3.1, 3.1]) { sb(0.16, 3.3, 8.6, M.iron, x, 1.65, 4.5); for (const z of [0.3, 3, 5.8, 8.5]) sb(0.12, 3.4, 0.12, rust, x * 0.965, 1.7, z); }
  sb(6.36, 3.3, 0.16, M.iron, 0, 1.65, 8.8); sb(6.9, 0.07, 9.4, M.iron, 0, 3.52, 4.4, 0.03); for (const z of [2, 5, 7.8]) sb(6.1, 0.14, 0.1, rust, 0, 3.28, z); sb(6.36, 0.62, 0.2, M.iron, 0, 3.05, 0.2);
  { const t = signTexture(5.2, 0.95, BIELLE, 220); S(new THREE.PlaneGeometry(5.2, 0.95), new THREE.MeshStandardNodeMaterial({ map: t, roughness: 0.6 }), 0, 3.72, -0.52, 0, Math.PI); S(new THREE.BoxGeometry(5.3, 1.05, 0.08), rust, 0, 3.72, -0.46); }
  sb(6.0, 0.06, 8.3, M.concrete, 0, 0.0, 4.55); for (const x of [-1.15, 1.15]) S(new THREE.BoxGeometry(0.12, 0.05, 5.4), paint, x, 0.055, 4.4);
  // banco e finestrella sul fianco destro: la Dottoressa opera da dietro un vetro, come tutti quelli che hanno visto troppo
  sb(0.5, 0.9, 1.9, M.concrete, 2.72, 0.45, 4.2); S(new THREE.BoxGeometry(0.05, 0.95, 1.7), den, 2.98, 1.5, 4.2); for (let i = 0; i < 6; i++) S(new THREE.CylinderGeometry(0.012, 0.012, 0.95, 6), rust, 2.78, 1.5, 3.5 + i * 0.28); const doctor = new THREE.Group(); doctor.position.set(2.92, 1.52, 4.25); shed.add(doctor); for (const z of [-0.045, 0.045]) put(new THREE.SphereGeometry(0.017, 10, 8), eyes, 0, 0, z, 0, 0, 0, doctor); put(new THREE.TorusGeometry(0.07, 0.014, 8, 20), steel, 0, 0.13, 0, 0, Math.PI / 2, 0, doctor);
  { const tools = [[0.05, 0.4], [0.035, 0.3], [0.06, 0.34], [0.03, 0.46], [0.045, 0.26]]; S(new THREE.BoxGeometry(0.03, 1, 1.8), M.flat(0x3a4038, 0.8), -2.98, 1.7, 5); tools.forEach(([a, h], i) => S(new THREE.BoxGeometry(0.03, h, a), steel, -2.95, 1.72, 4.3 + i * 0.32, 0.06 * (i % 3 - 1))); sb(0.55, 0.85, 1.2, M.flat(0x7a1e12, 0.5, 0.2), -2.65, 0.43, 6.6); for (let i = 0; i < 4; i++) S(new THREE.BoxGeometry(0.02, 0.02, 0.9), steel, -2.37, 0.2 + i * 0.19, 6.6); }
  const theatre = S(new THREE.CylinderGeometry(0.42, 0.5, 0.14, 24), M.flat(0xb8b4a4, 0.4, 0.3), 0, 2.95, 4.4), bulbs = M.flat(0xfff6e0, 0.3, 0, { emissive: 0xffe8bc, emissiveIntensity: 2 }); void theatre; for (let i = 0; i < 6; i++) S(new THREE.CylinderGeometry(0.1, 0.1, 0.02, 14), bulbs, Math.cos(i * 1.047) * 0.27, 2.87, 4.4 + Math.sin(i * 1.047) * 0.27); S(new THREE.CylinderGeometry(0.02, 0.02, 0.45, 8), rust, 0, 3.2, 4.4);
  // il ponte: due pedane e quattro colonne corte, sotto le ruote
  const lift = new THREE.Group(); shed.add(lift); for (const x of [-0.76, 0.76]) put(new THREE.BoxGeometry(0.42, 0.06, 4.6), steel, x, 0, 4.4, 0, 0, 0, lift); const rams = [-0.76, 0.76].flatMap((x) => [2.9, 5.9].map((z) => S(new THREE.CylinderGeometry(0.06, 0.06, 1, 12), steel, x, 0, z)));
  const shutter = new THREE.Group(); shed.add(shutter); { const slats = []; for (let i = 0; i < 15; i++) { const q = new THREE.BoxGeometry(5.86, 0.17, 0.05); q.translate(0, 0.1 + i * 0.19, 0); slats.push(q); } put(mergeGeometries(slats), M.flat(0x4a473f, 0.9, 0.1), 0, 0, 0.34, 0, 0, 0, shutter); S(new THREE.CylinderGeometry(0.2, 0.2, 5.8, 16), rust, 0, 3.05, 0.5, 0, 0, Math.PI / 2); }
  let shut = 0, raise = 0;

  // ---------- garage: quattro lamiere da comprare, e tutto quello che ci si mette dentro
  const { home, wash } = w.city, den2 = createDenView(M); den2.group.position.set(home.x, 0.15, home.z); scene.add(den2.group); still.push(den2.group);
  // ---------- l'attività del quartiere, una sola: vedi `sim/business.ts`
  const place = placeOf(w.seed), tub = place === 'lavaggio' ? createWashView(M) : place === 'pizzo' ? createPizzoView(M) : place === 'ricambi' ? createPartsView(M) : place === 'noleggio' ? createRentView(M, A) : { group: new THREE.Group(), turn() {} }; tub.group.position.set(wash.x, 0.15, wash.z); scene.add(tub.group); still.push(tub.group);

  // ---------- varco: cancello che si alza, garitta, e una strada che va altrove
  const passage = (at, side: 1 | -1, title: string, sub: string) => {
    const g2 = new THREE.Group(), P = (...a) => put(...a, g2); g2.position.set(at.x, 0, at.z); scene.add(g2); still.push(g2);
    for (const s of [-1, 1]) { P(box(1, 4.2, 3.3), M.concrete, 0, 2.1, s * 7.35, 0, 0, 0); for (let k = 0; k < 13; k++) P(box(4.04, 3.3 + ((k * 7) % 5) * 0.12, 0.05), M.iron, side * (3 + k * 4), 1.75, s * (8.4 + (k % 2) * 0.06), 0, 0, ((k * 5) % 3 - 1) * 0.012); for (let k = 0; k < 13; k++) P(new THREE.BoxGeometry(0.14, 3.7, 0.14), rust, side * (1 + k * 4), 1.85, s * 8.6, 0, 0, 0); }
    P(box(0.9, 0.7, 14.4), M.concrete, 0, 4.86, 0, 0, 0, 0); for (let i = 0; i < 12; i++) P(new THREE.ConeGeometry(0.05, 0.4, 5), rust, 0, 5.38, -6 + i * 1.09, 0, 0, 0);
    for (const e of [1, -1]) { const t = signTexture(6.4, 1.2, VARCO(title, sub), 180); P(new THREE.PlaneGeometry(6.4, 1.2), new THREE.MeshStandardNodeMaterial({ map: t, roughness: 0.6 }), -side * e * 0.56, 4.9, 0, 0, (-side * e * Math.PI) / 2, 0); if (e > 0) P(new THREE.BoxGeometry(0.06, 1.3, 6.5), rust, -side * 0.5, 4.9, 0, 0, 0, 0); else P(new THREE.BoxGeometry(0.06, 1.3, 6.5), rust, side * 0.5, 4.9, 0, 0, 0, 0); }
    return g2;
  };
  const far = passage(exit, 1, 'VARCO EST', 'si esce in contanti'), gate = new THREE.Group(); far.add(gate); if (entry) passage(entry, -1, 'VARCO OVEST', 'di là ti conoscono');
  { const bars = []; for (let i = 0; i < 23; i++) { const q = new THREE.CylinderGeometry(0.035, 0.035, 3.6, 8); q.translate(0, 1.85, -5.5 + i * 0.5); bars.push(q.toNonIndexed()); } for (const y of [0.35, 1.7, 3.3]) { const q = new THREE.BoxGeometry(0.09, 0.12, 11.2); q.translate(0, y, 0); bars.push(q.toNonIndexed()); } put(mergeGeometries(bars), rust, 0, 0, 0, 0, 0, 0, gate); for (let i = 0; i < 8; i++) put(new THREE.BoxGeometry(0.05, 0.22, 0.7), i % 2 ? key : M.flat(0xcfc6ac, 0.7), -0.08, 1.05, -4.9 + i * 1.4, 0, 0, 0, gate); }
  // garitta: due occhi, una lampadina e una fessura per i soldi
  const hut = new THREE.Group(); hut.position.set(exit.x - 2.2, 0.15, exit.z - 7.1); scene.add(hut); still.push(hut); { const H = (...a) => put(...a, hut); H(box(1.9, 1, 1.9), M.iron, 0, 0.5, 0, 0, 0, 0); H(box(1.9, 0.75, 1.9), M.iron, 0, 2.2, 0, 0, 0, 0); H(box(1.9, 0.84, 0.08), M.iron, 0, 1.41, -0.9, 0, 0, 0); for (const x of [-0.9, 0.9]) H(box(0.1, 0.84, 1.8), M.iron, x, 1.41, 0, 0, 0, 0); H(new THREE.BoxGeometry(1.7, 0.84, 0.05), den, 0, 1.41, 0.35, 0, 0, 0); for (let i = 0; i < 8; i++) H(new THREE.CylinderGeometry(0.014, 0.014, 0.84, 6), rust, -0.77 + i * 0.22, 1.41, 0.88, 0, 0, 0); H(box(2.4, 0.06, 2.5), M.iron, 0, 2.63, 0.1, 0.05, 0, 0); H(new THREE.SphereGeometry(0.07, 12, 8), lamp, 0, 2.5, 1.02, 0, 0, 0); H(new THREE.BoxGeometry(0.5, 0.06, 0.2), steel, 0.3, 0.97, 1.02, 0, 0, 0); }
  const guard = new THREE.Group(); guard.position.set(0.1, 1.5, 0.4); hut.add(guard); for (const x of [-0.05, 0.05]) put(new THREE.SphereGeometry(0.019, 10, 8), eyes, x, 0, 0, 0, 0, 0, guard); put(new THREE.BoxGeometry(0.26, 0.05, 0.16), black, 0, 0.09, -0.02, 0, 0, 0, guard);
  let up = w.job.open ? 1 : 0;

  // ---------- targhe delle vie: una per incrocio, due nomi
  { const plates = new Map(), poles = [], plate = (name, x, z, ry) => { if (!plates.has(name)) plates.set(name, []); for (const e of [0, Math.PI]) { const q = new THREE.PlaneGeometry(1.5, 0.3); q.translate(0, 0, 0.022); q.rotateY(ry + e); q.translate(x, 2.75 + (ry ? 0.34 : 0), z); plates.get(name).push(q); } const c = new THREE.BoxGeometry(1.52, 0.32, 0.03); c.rotateY(ry); c.translate(x, 2.75 + (ry ? 0.34 : 0), z); poles.push(c); };
    if (w.city.plan) for (const o of along(w.city.plan, 58, 15)) { const x = o.x + Math.sin(o.yaw) * (ROAD + 0.55), z = o.z + Math.cos(o.yaw) * (ROAD + 0.55), p = new THREE.CylinderGeometry(0.03, 0.03, 3.2, 8); if (!o.street.name) continue; p.translate(x, 1.7, z); poles.push(p); plate(o.street.name, x + Math.cos(o.yaw) * 0.78, z - Math.sin(o.yaw) * 0.78, o.yaw); }
    else for (let i = 0; i <= NX; i++) for (let j = 0; j <= NZ; j++) { const sx = i === NX ? -1 : 1, sz = j === NZ ? -1 : 1, x = i * PITCH_X + sx * (ROAD + 0.55), z = j * PITCH_Z + sz * (ROAD + 0.55), p = new THREE.CylinderGeometry(0.03, 0.03, 3.2, 8); p.translate(x, 1.7, z); poles.push(p); plate(w.city.streets.ew[j], x + sx * 0.78, z, 0); plate(w.city.streets.ns[i], x, z + sz * 0.78, Math.PI / 2); }
    for (const [name, l] of plates) { const o = new THREE.Mesh(mergeGeometries(l), new THREE.MeshStandardNodeMaterial({ map: signTexture(1.5, 0.3, VIA(name), 220), roughness: 0.55 })); o.receiveShadow = true; scene.add(o); } const o = new THREE.Mesh(mergeGeometries(poles), rust); o.castShadow = true; scene.add(o); }

  // ---------- carcasse da smontare: uno straccio rosso su un'asta
  const rags = w.job.hulks.map(() => { const r = new THREE.Group(); scene.add(r); put(new THREE.CylinderGeometry(0.018, 0.018, 1.5, 6), rust, 0, 1.5, 0, 0, 0, 0.12, r); put(new THREE.BoxGeometry(0.42, 0.26, 0.015), key, -0.33, 2.08, 0, 0, 0, 0.18, r); return r; });

  // ---------- il fuoristrada dopo il preavviso
  const embers = T.uniform(0), char = M.flat(0x0d0b09, 0.95, 0.1); { const n = M.fbm(T.positionGeometry.mul(3.1)).mul(0.5).add(0.5); char.colorNode = T.mix(T.vec3(0.012, 0.01, 0.009), T.vec3(0.1, 0.045, 0.02), T.smoothstep(0.45, 0.8, n)); char.emissiveNode = T.vec3(1, 0.22, 0.03).mul(T.smoothstep(0.62, 0.8, n)).mul(embers); char.side = THREE.DoubleSide; }
  const husk = new THREE.Group(); husk.rotation.order = 'YZX'; scene.add(husk); { const l = []; A.hero.updateMatrixWorld(true); A.hero.traverse((o) => { if (!o.isMesh || /Glass|Steering|WheelStock_(FL|RR)|Wheel_(FL|RR)/i.test(o.name + o.parent.name)) return; const q = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(o.matrixWorld), p = q.attributes.position; for (const a of Object.keys(q.attributes)) if (a !== 'position') q.deleteAttribute(a); for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = Math.sin(x * 4.3 + z * 3.1) * Math.cos(z * 5.1 - y * 2.7), hi = Math.max(0, y - 1.1); p.setXYZ(i, x + n * 0.05, y - hi * (0.42 + 0.2 * n) + n * 0.03 - 0.12, z + n * 0.06 + hi * 0.16); } l.push(q); }); const q = mergeGeometries(l); q.computeVertexNormals(); const o = new THREE.Mesh(q, char); o.castShadow = o.receiveShadow = true; husk.add(o); }
  const fire = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false }), heat = T.uniform(0); { const n = M.fbm(T.positionWorld.mul(0.9).add(T.vec3(0, T.time.mul(-2), 0))).mul(0.5).add(0.5), rim = T.abs(T.dot(T.normalView, T.positionViewDirection)); fire.colorNode = T.mix(T.vec3(3.2, 0.5, 0.06), T.vec3(9, 5, 1.6), n.mul(rim)); fire.opacityNode = T.saturate(rim.pow(1.4).mul(n.mul(1.5)).mul(heat)); } const ball = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 18), fire); ball.layers.set(1); scene.add(ball);

  // ---------- il buco del prologo: asfalto rotto, fondo che brilla, e la cassa in volo
  const pit = new THREE.Group(), ooze = T.uniform(0.6); scene.add(pit); {
    const slime = new THREE.MeshStandardNodeMaterial({ roughness: 0.25 }), r = T.length(T.positionLocal.xz), n = M.fbm(T.positionLocal.mul(2.3)).mul(0.5).add(0.5), bubbles = T.smoothstep(0.62, 0.8, M.fbm(T.positionLocal.mul(6).add(T.vec3(0, T.time.mul(0.35), 0))).mul(0.5).add(0.5)); slime.colorNode = T.vec3(0.02, 0.025, 0.012);
    slime.emissiveNode = T.vec3(0.3, 1, 0.08).mul(T.smoothstep(1.25, 0.2, r).mul(n.mul(1.2).add(bubbles.mul(1.6)))).mul(ooze);
    const hole = new THREE.CircleGeometry(1.5, 30), p = hole.attributes.position; for (let i = 1; i < p.count; i++) { const k = (i - 1) % 30, f = 1 + 0.13 * Math.sin(k * 2.4) + 0.09 * Math.sin(k * 5.1); p.setXY(i, p.getX(i) * f, p.getY(i) * f); } hole.rotateX(-Math.PI / 2); put(hole, slime, 0, 0.06, 0, 0, 0, 0, pit).castShadow = false;
    const slabs = [], cracks = []; for (let k = 0; k < 17; k++) { const a = (k / 17) * 6.283, d = 1.42 + 0.16 * Math.sin(k * 3.7), q = new THREE.BoxGeometry(0.34 + 0.16 * Math.sin(k * 1.9), 0.11, 0.42 + 0.14 * Math.cos(k * 2.7)); q.rotateZ(0.42 + 0.22 * Math.sin(k * 4.3)); q.rotateY(-a + 0.25 * Math.sin(k * 5)); q.translate(Math.cos(a) * d, 0.07, Math.sin(a) * d); slabs.push(q); }
    for (let k = 0; k < 7; k++) { const a = k * 0.93 + 0.3, l = 0.8 + 0.5 * Math.sin(k * 2.2), q = new THREE.BoxGeometry(l, 0.02, 0.06); q.rotateY(-a); q.translate(Math.cos(a) * (1.5 + l / 2), 0.055, Math.sin(a) * (1.5 + l / 2)); cracks.push(q); }
    put(mergeGeometries(slabs), M.flat(0x2b2824, 0.95), 0, 0, 0, 0, 0, 0, pit); put(mergeGeometries(cracks), black, 0, 0, 0, 0, 0, 0, pit).castShadow = false;
    const plank = M.flat(0x8a6410, 0.8); put(new THREE.BoxGeometry(0.62, 0.05, 0.46), plank, 0.35, 0.2, -0.3, 0.5, 0.7, 0.35, pit); put(new THREE.BoxGeometry(0.6, 0.05, 0.4), plank, -0.45, 0.16, 0.35, -0.4, 2.1, 0.2, pit); put(new THREE.BoxGeometry(0.5, 0.04, 0.05), black, 0.1, 0.24, 0.5, 0, 0.4, 0.3, pit);
  }
  // tutto ciò che non si muove, si fonde per materiale: disegnati uno a uno, questi pezzi costavano più del quartiere
  { const moving = new Set(rams); scene.updateMatrixWorld(true); fuse(still.filter((r) => r !== den2.group).flatMap((r) => r.children.filter((o) => o.isMesh && !moving.has(o))), scene); }
  const from = new THREE.Vector3(); let falling = false, roof = null;

  return {
    /** Quanto è salita l'auto sul ponte, in metri. */
    get raised() { return raise; },
    /** Saracinesca, ponte, cancello, carcassa del fuoristrada: tutto ciò che si muove da solo. */
    live(dt: number, cam: THREE.Vector3, cargo: THREE.Object3D) {
      const h = w.job.hole, d = w.job.drop; pit.visible = !!h && d < 0; if (h) pit.position.set(h.x, 0, h.z);
      // la cassa lascia il tetto e raggiunge il punto dove sta per esserci un buco
      if (h && d >= 0) { const o = w.hero; if (!falling) { falling = true; from.set(o.body.x + Math.cos(o.body.yaw) * -0.35, 2.21, o.body.z + Math.sin(o.body.yaw) * 0.35); } const f = Math.min(1, d / FALL), box = cargo.children[0]!; if (cargo.parent !== scene) { roof = { on: cargo.parent, at: box.position.clone(), as: box.rotation.clone() }; scene.add(cargo); } box.position.set(from.x + (h.x - from.x) * f, 2.21 + 1.1 * f - 3.1 * f * f, from.z + (h.z - from.z) * f); box.rotation.set(f * 1.7, 0.05, f * 3.9); }
      cargo.visible = w.job.prologue || d >= 0; if (w.job.prologue && falling) { falling = false; w.job.drop = -1; }
      // partita nuova senza ricaricare la pagina: la cassa torna sul tetto
      if (w.job.prologue && d < 0 && roof) { const box = cargo.children[0]!; roof.on.add(cargo); box.position.copy(roof.at); box.rotation.copy(roof.as); roof = null; }
      const j = w.job, s = j.serve?.shop === j.garage ? j.serve : null, near = (a, b, r) => (Math.abs(b - a) < r ? b : a + Math.sign(b - a) * r); shut = near(shut, s ? 1 : 0, dt * 0.9); shutter.position.y = 2.9 * (1 - ease(shut)) + 0.02; shutter.scale.y = 0.12 + 0.88 * ease(shut);
      raise = near(raise, s?.step === 'lavoro' && s.t < FITTING - 0.55 ? 0.75 : 0, dt * 1.5); lift.position.y = 0.075 + raise; for (const r of rams) { r.scale.y = Math.max(0.02, raise); r.position.y = 0.05 + raise / 2; r.visible = raise > 0.03; }
      den2.live(w, dt); tub.turn(dt, j.wash, !!found(j));
      up = near(up, j.open ? 1 : 0, dt * 0.45); gate.position.y = 3.95 * ease(up); gate.visible = up < 0.99;
      rags.forEach((r, i) => { const h = j.hulks[i]; r.visible = !j.stripped.includes(i); r.position.set(h.x, w.ground(h.x, h.z), h.z); r.rotation.y = h.yaw; }); guard.rotation.y = Math.atan2(cam.x - hut.position.x, cam.z - hut.position.z) * 0.6; doctor.rotation.y = Math.max(-0.6, Math.min(0.6, (cam.z - garage.z - 4.2) * 0.2));
      const b = w.hero.body, t = j.blast; husk.visible = ruin(w); if (husk.visible) { const f = t >= 0 && t < 1.1 ? t / 1.1 : 1; husk.position.set(b.x, w.ground(b.x, b.z) + 14 * f * (1 - f), b.z); husk.rotation.set(0.9 * Math.sin(f * Math.PI), b.yaw, -0.7 * Math.sin(f * Math.PI)); }
      embers.value = husk.visible ? (t >= 0 ? 0.5 + 5 * Math.max(0, 1 - t / 6) : 0.35) : 0; const k = t >= 0 && t < 1.5 ? t / 1.5 : 1; heat.value = 1.3 * (1 - k); ball.visible = k < 1; ball.position.set(b.x, 1.2 + k * 4.5, b.z); ball.scale.setScalar(1.2 + 5.5 * Math.sqrt(k));
    },
    night(n: number) { den2.night(n); ooze.value = 0.7 + 0.9 * n; bulbs.emissiveIntensity = 2 + 7 * n; lamp.emissiveIntensity = 3 + 17 * n; den.emissiveIntensity = 0.05 + 0.07 * n; },
    /** Dove guardare durante il servizio: la merce appesa, se c'è, o lo sportello. */
    update(cam: THREE.Vector3, t: number, s: Serve | null = null) { const at = pose(s), aim = target(w.job) ?? stops[0]; bulb.position.set(aim.x, 2.42, aim.z + 0.04); beacon.emissiveIntensity = target(w.job) ? 6 + 5 * Math.sin(t * 5) : 0; led.emissiveIntensity = s?.step === 'parla' && Math.sin(t * 23) * Math.sin(t * 7.3) > -0.1 ? 9 : 0.5; look.rotation.y = Math.atan2(cam.x - ines.x, -(cam.z - ines.z)) * -0.5; look.position.x = 0.05 + Math.max(-0.35, Math.min(0.35, (cam.x - ines.x) * 0.03)); look.scale.y = t % 4.3 < 0.12 ? 0.1 : 1; return at; },
  };
}
