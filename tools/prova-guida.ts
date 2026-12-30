import { createWorld, stepWorld, STEP } from '../src/sim/world';
import { IDLE, type Controls } from '../src/sim/car';
const go = (name: string, set: (w: any) => void, c: Partial<Controls>, T: number, every = 0.25) => { const w = createWorld(7); set(w); console.log('--', name); let n = 0, air = 0, maxy = 0; const ev: string[] = [];
  for (let t = 0; t < T; t += STEP) { stepWorld(w, { ...IDLE, ...c }, { counter: .75 }); for (const e of w.events) ev.push(`${t.toFixed(2)}:${e.kind}${e.what ?? ''}${e.speed.toFixed(1)}`); w.events.length = 0; if (!w.car.grounded) air += STEP; maxy = Math.max(maxy, w.car.y);
    if (++n % (every * 120) === 0) console.log(t.toFixed(2), 'x', w.car.body.x.toFixed(1), 'z', w.car.body.z.toFixed(1), 'y', w.car.y.toFixed(2), 'v', (w.car.speed * 3.6).toFixed(0), 'pit', (w.car.pitch * 57).toFixed(0), 'rol', (w.car.roll * 57).toFixed(0), 'yaw', (w.car.body.yaw * 57).toFixed(0)); }
  console.log('aria', air.toFixed(2), 'alto', maxy.toFixed(2), ev.slice(0, 14).join(' ')); };
const w0 = createWorld(7), at = (x: number, z: number, yaw: number, v: number) => (w: any) => { Object.assign(w.car.body, { x, z, yaw, vx: v * Math.cos(yaw), vz: -v * Math.sin(yaw) }); w.car.y = w.ground(x, z); w.loose.length = 0; };
const r = w0.city.ramps.find((q) => q.h >= 1.6)!, d = (k: number): [number, number] => [r.x - Math.cos(r.yaw) * k, r.z + Math.sin(r.yaw) * k];
go('rampa a 60', at(...d(10), r.yaw, 16.6), { gas: .5 }, 2.5); go('rampa a 30', at(...d(8), r.yaw, 8.5), { gas: .3 }, 3, .5);
go('marciapiede di sbieco a 60', at(90, 2, -0.35, 16.6), {}, 1.25, .125);
const wr = w0.city.wrecks[0]!; go('relitto a 60', (w) => { Object.assign(w.car.body, { x: wr.x - 12, z: wr.z, yaw: 0, vx: 16.6 }); }, { gas: 1 }, 2);
go('muro a 60', at(20, -3, 1.2, 16), { gas: 1 }, 1.5);
const clean = (w: any) => w.city.heaps.every((h: any) => Math.hypot(h.x - cx, h.z + 7) > 14); let cx = 0; for (cx = 5; cx < 240 && !clean(w0); cx++); console.log('muro pulito a', cx);
for (const a of [.2, .45, .8]) go('muro a ' + a, at(cx - 4, -4.5, a, 16), { gas: .6 }, 1.5);
const h = w0.city.heaps.find((q) => q.h > 1.8)!; go('cumulo dritto a 50', at(h.x - h.rx - 8, h.z < 0 ? -5 : h.z, 0, 14), { gas: 1 }, 2.5); go('cumulo di petto contro il muro', at(h.x, 0, Math.sign(-h.z) * Math.PI / 2, 12), { gas: 1 }, 3, .5);
