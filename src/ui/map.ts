import { ruin } from '../sim/tow';
import type { World } from '../sim/world';
import { rival, wanted } from '../sim/job';
import { hunter } from '../sim/fence';
import { sees } from '../sim/nav';
import { business, NAMES } from '../sim/business';
import { placeOf, NX, NZ, PITCH_X, PITCH_Z, ROAD, town } from '../sim/city';
import type { Point } from '../sim/plan';
import { createGuide } from '../sim/route';

/** Metri dal centro al bordo, pixel della mappa stampata per metro, margine attorno al quartiere. */
export const TRAIL = '#ff4f9a';
const REACH = 72, INK = 4, EDGE = 14;

const length = (l: Point[]): number => l.reduce((s, [x, z], i) => (i ? s + Math.hypot(x - l[i - 1]![0], z - l[i - 1]![1]) : 0), 0);

/** Mappa che gira con l'auto. Il quartiere si disegna una volta sola, poi si copia ruotato nel riquadro richiesto. */
export class MiniMap {
  private readonly paper = document.createElement('canvas');
  /** Ultimo punto in cui si è visto chi insegue. */
  private seen: { x: number; z: number } | null = null;

  readonly guide;

  constructor(private readonly w: World) {
    this.guide = createGuide(w);
    const p = this.paper, { city } = w, { x: SX, z: SZ } = city.size; p.width = (SX + 2 * EDGE) * INK; p.height = (SZ + 2 * EDGE) * INK;
    const g = p.getContext('2d')!; g.scale(INK, INK); g.translate(EDGE, EDGE);
    const trace = (l: Point[]) => { g.beginPath(); l.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z))); };
    if (city.plan) { g.strokeStyle = '#8d8268'; g.lineWidth = 2 * ROAD + 2; g.lineJoin = g.lineCap = 'round'; for (const s of city.plan.streets) { trace(s.points); g.stroke(); } for (const b of city.plan.blocks) { trace(b.edge); g.closePath(); g.fillStyle = b.kind === 'binari' ? '#4b4437' : b.kind === 'cimitero' ? '#45503f' : b.kind === 'canale' ? '#6e5f41' : '#574f3d'; g.fill(); } g.lineWidth = 0.5; g.strokeStyle = '#221d15'; for (const r of city.plan.rails) { trace(r); g.stroke(); } g.fillStyle = '#3f7376'; for (const l of city.plan.lakes) { trace(l); g.closePath(); g.fill(); } g.lineWidth = 1.9; g.lineCap = 'butt'; g.strokeStyle = '#8f8a7c'; for (const [x, z, a, l] of city.plan.graves) { trace([[x - Math.cos(a) * l, z + Math.sin(a) * l], [x + Math.cos(a) * l, z - Math.sin(a) * l]]); g.stroke(); } }
    else { g.fillStyle = '#8d8268'; g.fillRect(-7, -7, SX + 14, SZ + 14); g.fillRect(SX + 6, city.exit.z - 5, EDGE, 10); } for (const l of city.lots) { g.fillStyle = l.kind === 'piazza' ? '#6f6750' : '#574f3d'; g.fillRect(l.x0, l.z0, l.x1 - l.x0, l.z1 - l.z0); }
    g.fillStyle = '#221d15'; for (const b of [...city.buildings, ...city.wagons.map((o) => ({ ...o, hx: o.hl, hz: o.hw }))]) { g.save(); g.translate(b.x, b.z); g.rotate(-(b.yaw ?? 0)); g.fillRect(-b.hx, -b.hz, b.hx * 2, b.hz * 2); g.restore(); }
    g.fillStyle = '#3d3526'; for (const h of city.heaps) { g.beginPath(); g.ellipse(h.x, h.z, h.rx, h.rz, 0, 0, 7); g.fill(); }
    g.fillStyle = '#221d15'; for (const s of city.statics) if (s.radius && s.radius > 2) { g.beginPath(); g.arc(s.x, s.z, s.radius, 0, 7); g.fill(); }
    if (city.palace) g.fillRect(city.palace.x, city.palace.z, 28.5, 9); if (city.station) { g.fillStyle = '#8d8268'; g.fillRect(city.station.x + 5, city.station.z, 38, 13.6); g.fillStyle = '#221d15'; g.fillRect(city.station.x + 16.3, city.station.z + 7.2, 10, 3.4); }
    g.fillRect(city.garage.x - 3.3, city.garage.z, 6.6, 9); g.fillStyle = '#8d8268'; g.fillRect(city.garage.x - 2.6, city.garage.z - 3, 5.2, 11);
    g.fillStyle = '#221d15'; g.fillRect(city.home.x - 3.3, city.home.z, 6.6, 9); if (placeOf(w.seed)) for (const s of [-1, 1]) g.fillRect(city.wash.x + s * 2.6 - 0.4, city.wash.z - 3.6, 0.8, 8.6);
    g.fillStyle = '#d8502c'; g.fillRect(city.exit.x - 0.8, city.exit.z - 5.6, 1.6, 11.2);
    if (city.entry) { if (!city.plan) { g.fillStyle = '#8d8268'; g.fillRect(-EDGE, city.entry.z - 5, EDGE, 10); } g.fillStyle = '#7fb069'; g.fillRect(city.entry.x - 0.8, city.entry.z - 5.6, 1.6, 11.2); }
  }

  /** I luoghi fissi, con lettera e colore. Gli stessi sul telefono e sulla mappa grande. */
  private places(): [{ x: number; z: number }, string, string, string][] {
    const { w } = this, j = w.job; if (j.prologue) return []; const l: [{ x: number; z: number }, string, string, string][] = [[j.places.ines, 'I', '#e0b322', 'Ines, benzina e ricambi'], [j.bank.bay, 'B', '#8fb58a', 'Banca Mezzavita'], [j.garage.bay, 'O', '#d99a5b', 'Officina Bielle'], [{ x: w.city.home.x, z: w.city.home.z + 4 }, 'G', '#9fb7d6', j.home ? 'Garage, tuo' : 'Garage in vendita'], [{ x: w.city.exit.x - 3, z: w.city.exit.z }, 'U', '#c9b8e0', j.open ? 'Uscita, pagata' : 'Uscita, a pagamento']]; const k = business(j); if (k) l.push([w.city.wash, NAMES[k].letter, NAMES[k].colour, `${NAMES[k].name}${j.wash ? ', tuo' : ', in vendita'}`]); if (w.city.entry && j.city) l.push([{ x: w.city.entry.x + 3, z: w.city.entry.z }, 'V', '#9fce86', `Si torna a ${town(j.city - 1)}, gratis`]);
    if (j.runs) j.hulks.forEach((h, i) => { if (!j.stripped.includes(i)) l.push([h, 'C', '#a59b83', 'Carcassa da smontare']); });
    for (const i of j.ward.dead) l.push([w.city.wrecks[i]!, 'C', '#d98f7a', 'Auto venduta, morta di nuovo']); for (const [i, n] of j.ward.fresh) l.push([w.city.wrecks[i]!, 'C', '#c9a07a', `Auto del Collaboratore ${n}`]); if (j.ward.stall) l.push([w.city.wrecks[j.ward.stall.i]!, 'M', '#e0b322', 'In vendita, causa decesso']);
    if (!j.runs && !j.crank) l.push([w.heap.body, 'R', '#e9dfc6', 'Rottame, di nessuno']); if (ruin(w) && j.told.includes('fattura')) l.push([w.hero.body, 'F', '#7fc4bd', 'Fuoristrada esploso, tuo']); if (!j.boom && w.car !== w.hero) l.push([w.hero.body, 'F', '#7fc4bd', 'Fuoristrada aziendale']);
    if (j.hole) l.push([j.hole, '!', '#a8d94a', 'Buco, tuo']);
    return l;
  }
  /** Chi lavora per Mezzavita e ti guarda: le scorte, o i controlli. */
  private eyes(): { x: number; z: number }[] { const { w } = this; return [...w.guards, ...(w.job.contract?.kind === 'carro' ? [w.mark] : [])].map((g) => g.body).filter((b) => b.x > -300); }
  /** Mappa intera, con i nomi delle vie: sta nel menu di pausa. */
  full(el: HTMLCanvasElement): void {
    const { w } = this, { streets, plan, size: { x: SX, z: SZ } } = w.city, k = plan ? 2.8 : 3.4, mx = 26, mz = 26, c = el.getContext('2d')!; el.width = (SX + 2 * mx) * k; el.height = (SZ + 2 * mz) * k;
    c.fillStyle = '#14110c'; c.fillRect(0, 0, el.width, el.height); c.setTransform(k, 0, 0, k, mx * k, mz * k); c.drawImage(this.paper, -EDGE, -EDGE, SX + 2 * EDGE, SZ + 2 * EDGE);
    c.fillStyle = '#e9dfc6'; c.font = '400 5px Oswald'; c.textBaseline = 'middle'; c.textAlign = 'center';
    if (plan) { const done = new Set<string>(); for (const s of [...plan.streets].sort((a, b) => length(b.points) - length(a.points))) { if (!s.name || done.has(s.name)) continue; done.add(s.name); if (s.name.startsWith('Rotonda')) { c.fillText(s.name, plan.hub[0] - 6, plan.hub[1] + 23); continue; } let left = length(s.points) / 2; for (let i = 1; i < s.points.length; i++) { const [ax, az] = s.points[i - 1]!, [bx, bz] = s.points[i]!, d = Math.hypot(bx - ax, bz - az); if (left > d) { left -= d; continue; } const a = Math.atan2(bz - az, bx - ax); c.save(); c.translate(ax + ((bx - ax) * left) / d, az + ((bz - az) * left) / d); c.rotate(Math.cos(a) < -0.01 ? a + Math.PI : a); c.fillText(s.name, 0, 0, Math.max(30, length(s.points) - 6)); c.restore(); break; } } }
    else { for (let j = 0; j <= NZ; j++) c.fillText(streets.ew[j]!, PITCH_X * (j % 2 ? 2.5 : 0.5), j * PITCH_Z, 50);
    for (let i = 0; i <= NX; i++) { c.save(); c.translate(i * PITCH_X, PITCH_Z * (i % 2 ? 2.5 : 1.5)); c.rotate(-Math.PI / 2); c.fillText(streets.ns[i]!, 0, 0, 38); c.restore(); } }
    c.font = '400 11px "Saira Stencil One"'; c.fillStyle = '#e0b322'; c.textAlign = 'left'; c.fillText(w.city.name.toUpperCase(), -8, -16);
    const dot = (p: { x: number; z: number }, t: string, colour: string) => { c.beginPath(); c.arc(p.x, p.z, 5.4, 0, 7); c.fillStyle = colour; c.fill(); c.strokeStyle = '#14110c'; c.lineWidth = 1.2; c.stroke(); c.fillStyle = '#14110c'; c.font = '600 7.6px Oswald'; c.textAlign = 'center'; c.fillText(t, p.x, p.z + 0.5); };
    this.guide.update(); const { to, path } = this.guide; if (path.length) { this.trail(c, 1); }
    for (const [p, t, colour] of this.places()) dot(p, t, colour); if (w.job.phase === 'calma' && !w.job.prologue) dot(w.chaser.body, hunter(w.job).letter, hunter(w.job).colour); const two = rival(w.job), D = wanted(w); if (two) dot(two, '2', '#f0b8d8'); if (D && D.x > -300) dot(D, 'D', '#ff8a3c'); for (const g of this.eyes()) dot(g, 'E', '#d8502c'); if (to) dot(to, to.letter, TRAIL);
    const { x, z, yaw } = w.car.body; c.save(); c.translate(x, z); c.rotate(-yaw); c.fillStyle = '#fff'; c.strokeStyle = '#14110c'; c.lineWidth = 1; c.beginPath(); c.moveTo(6, 0); c.lineTo(-4, 4); c.lineTo(-2, 0); c.lineTo(-4, -4); c.closePath(); c.fill(); c.stroke();
    c.restore();
  }
  /** Il percorso fino alla meta, in metri di gioco: bordo scuro, così si legge su ogni fondo. */
  private trail(c: CanvasRenderingContext2D, k: number): void {
    c.lineJoin = c.lineCap = 'round'; c.beginPath(); this.guide.path.forEach(([x, z], i) => (i ? c.lineTo(x, z) : c.moveTo(x, z)));
    for (const [ink, wide] of [['#14110c', 7], [TRAIL, 4]] as const) { c.strokeStyle = ink; c.lineWidth = wide / (k === 1 ? 2 : k); c.stroke(); }
  }
  /** Che cosa vogliono dire i segni che si vedono adesso: lettera, colore e nome, una riga per segno. */
  legend(): [string, string, string][] {
    const j = this.w.job, m = new Map<string, [string, string, string]>(), add = (t: string, colour: string, n: string): void => { if (!m.has(t + colour)) m.set(t + colour, [t, colour, n]); };
    add('', '#ffffff', 'Tu'); const { to } = this.guide; if (to) add(to.letter, TRAIL, `Destinazione: ${to.name}`); if (rival(j)) add('2', '#f0b8d8', 'Chi paga il doppio');
    const D = wanted(this.w); if (D && D.x > -300) add('D', '#ff8a3c', 'Il tuo lavoro, su ruote'); if (this.eyes().length) add('E', '#d8502c', j.contract?.kind === 'carro' ? 'I controlli di Mezzavita' : 'La scorta del blindato');
    const f = hunter(j); if (!j.prologue) add(f.letter, f.colour, `${f.name}, ${f.role}`); for (const [, t, colour, n] of this.places()) add(t, colour, n); return [...m.values()];
  }

  /** `u` è l'unità di misura: pixel per punto dello schermo. */
  draw(c: CanvasRenderingContext2D, x0: number, y0: number, W: number, H: number, u: number): void {
    const { w } = this, me = w.car.body, X = x0 + W / 2, Y = y0 + H * 0.6, k = (W * 0.5) / REACH, turn = me.yaw - Math.PI / 2, cos = Math.cos(turn), sin = Math.sin(turn), j = w.job, pad = 9 * u;
    c.save(); c.beginPath(); c.rect(x0, y0, W, H); c.clip(); c.fillStyle = '#14110c'; c.fillRect(x0, y0, W, H);
    c.save(); c.translate(X, Y); c.rotate(turn); c.scale(k / INK, k / INK); c.drawImage(this.paper, -(me.x + EDGE) * INK, -(me.z + EDGE) * INK); c.restore();
    this.guide.update(); const { to, path } = this.guide; if (path.length) { c.save(); c.translate(X, Y); c.rotate(turn); c.scale(k, k); c.translate(-me.x, -me.z); this.trail(c, k / u); c.restore(); }
    const dot = (p: { x: number; z: number }, letter: string, colour: string, hollow = false) => {
      const px = p.x - me.x, pz = p.z - me.z, dx = (px * cos - pz * sin) * k, dy = (px * sin + pz * cos) * k;
      // fuori dal riquadro resta appoggiato al bordo, nella direzione giusta
      const s = Math.min(1, (W / 2 - pad) / Math.max(1e-6, Math.abs(dx)), (dy < 0 ? H * 0.6 - pad : H * 0.4 - pad) / Math.max(1e-6, Math.abs(dy))), x = X + dx * s, y = Y + dy * s, r = (s < 1 ? 7.5 : 9) * u;
      c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = hollow ? '#14110c' : colour; c.fill(); c.lineWidth = 2 * u; c.strokeStyle = hollow ? colour : '#14110c'; c.stroke();
      c.fillStyle = hollow ? colour : '#14110c'; c.font = `600 ${Math.round(r * 1.5)}px Oswald`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(letter, x, y + r * 0.08);
    };
    for (const [p, t, colour] of this.places()) if ((t !== 'C' && t !== '!') || Math.hypot(p.x - me.x, p.z - me.z) < REACH) dot(p, t, colour);
    const two = rival(w.job), D = wanted(w); if (two) dot(two, '2', '#f0b8d8'); if (D && D.x > -300) dot(D, 'D', '#ff8a3c'); for (const g of this.eyes()) dot(g, 'E', '#d8502c');
    // chi insegue si vede solo se è in vista o a un passo; poi resta l'ultimo punto noto, finché non torna a casa
    const him = w.chaser.body, { letter: A, colour: red } = hunter(j);
    if (j.prologue) this.seen = null; else if (j.phase === 'calma') { this.seen = null; dot(him, A, red); }
    else { const near = Math.hypot(him.x - me.x, him.z - me.z) < 25 || sees(w, me.x, me.z, him.x, him.z); if (near || !this.seen) this.seen = { x: him.x, z: him.z }; dot(this.seen, A, red, !near); }
    if (to) dot(to, to.letter, TRAIL);
    const a = 10 * u; c.fillStyle = '#e9dfc6'; c.strokeStyle = '#14110c'; c.lineWidth = 1.6 * u; c.beginPath(); c.moveTo(X, Y - a); c.lineTo(X + a * 0.7, Y + a * 0.75); c.lineTo(X, Y + a * 0.4); c.lineTo(X - a * 0.7, Y + a * 0.75); c.closePath(); c.fill(); c.stroke();
    // la via in cui ci si trova
    const i = Math.max(0, Math.min(NX, Math.round(me.x / PITCH_X))), n = Math.max(0, Math.min(NZ, Math.round(me.z / PITCH_Z))), here = w.city.roads ? (w.city.roads(me.x, me.z, 1e9)?.street.name || w.city.name) : Math.abs(me.x - i * PITCH_X) < Math.abs(me.z - n * PITCH_Z) ? w.city.streets.ns[i]! : w.city.streets.ew[n]!;
    c.fillStyle = '#14110cc8'; c.fillRect(x0, y0 + H - 18 * u, W, 18 * u); c.fillStyle = '#e9dfc6'; c.font = `400 ${11 * u}px Oswald`; c.textAlign = to ? 'left' : 'center'; c.textBaseline = 'middle'; c.fillText(here, to ? x0 + 6 * u : X, y0 + H - 8.5 * u, W - (to ? 62 : 8) * u); if (to) { c.textAlign = 'right'; c.font = `600 ${13 * u}px Oswald`; c.fillStyle = TRAIL; c.fillText(`${this.guide.left} m`, x0 + W - 6 * u, y0 + H - 8.5 * u); } c.restore();
  }
}
