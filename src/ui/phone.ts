import { vault } from '../sim/den';
import type { Action, Device } from '../input/input';
import { label, meter } from '../sim/missions';
import { build, diagnosis, goal, tasks } from '../sim/phone';
import { ready, target } from '../sim/job';
import { hot } from '../sim/claw';
import { boss, wares } from '../sim/fence';
import { ledger } from '../sim/business';
import { accept, FEE, giveUp, money, pay, RATE, doors, stake, stakes, standing, stars, worth } from '../sim/trade';
import type { World } from '../sim/world';
import { TOP_GRADE } from '../sim/parts';
import type { Kind } from '../sim/missions';
import { jobIcon } from './jobIcons';
import { progress } from '../sim/progress';
import { choose, duty, picks } from '../sim/route';
import { late, time } from '../sim/clock';
import { MiniMap, TRAIL } from './map';

const PAGES = ['Mappa', 'Lavori', 'Banca', 'Auto', 'Messaggi'] as const, POST = 4, W = 180, H = 340, TOP = 46, FOOT = 26;
const INK = '#14110c', PAPER = '#e9dfc6', GOLD = '#e0b322', FAINT = '#a59b83';

function star(c: CanvasRenderingContext2D, x: number, y: number, r: number, on: number, ink = INK): void {
  c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? r * 0.45 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath();
  c.strokeStyle = c.fillStyle = ink; c.lineWidth = 1; c.stroke(); if (on >= 1) c.fill(); else if (on > 0) { c.save(); c.beginPath(); c.rect(x - r - 1, y - r - 1, r + 1, 2 * r + 2); c.clip(); c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? r * 0.45 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.fill(); c.restore(); }
}
/** Schermo del telefono aziendale. Lo stesso disegno va nell'angolo dell'interfaccia e sul cruscotto. */
export class Phone {
  /** Cambia a ogni ridisegno: chi copia lo schermo sul cruscotto sa quando rifarlo. */
  frame = 0; private page = 0; /** Voce scelta nella pagina, -1 se nessuna. */ private at = -1; private read = 0; private key = ''; private tick = 0; private device: Device = 'tastiera';
  private readonly c: CanvasRenderingContext2D; private readonly u: number; readonly map: MiniMap;

  constructor(private readonly w: World, readonly el: HTMLCanvasElement) {
    this.u = Math.max(1.5, Math.min(2, devicePixelRatio)); el.width = W * this.u; el.height = H * this.u; this.c = el.getContext('2d')!; this.map = new MiniMap(w);
  }
  get current(): number { return this.page; }
  turn(d: number): void { this.page = (this.page + d + PAGES.length) % PAGES.length; this.at = -1; this.key = ''; }
  /** Cose che si possono fare dalla pagina aperta. */
  private items(): { label: string; note: string; no?: boolean; /** Tipo di lavoro, `null` per la consegna normale. */ kind?: Kind | null; stars?: number; tell?: string; run: () => void }[] {
    const { w } = this, j = w.job, c = j.contract;
    if (this.page === 1) return c ? (c.stage !== 'consegna' ? [{ label: 'Rinuncia', note: hot(w) ? 'Prima levateli di torno' : 'Ne arriveranno altri. Purtroppo', no: hot(w), run: () => giveUp(w) }] : []) : j.offers.map((o, i) => ({ label: label(j, o)?.[0] ?? `${j.stops[o.from]!.name} ▸ ${j.stops[o.to]!.name}`, note: `${money(o.pay)}${o.night ? ' di notte' : ''} · ${label(j, o)?.[1] ?? `${o.limit} s${o.house ? ' · Mezzavita' : ''}`}`, no: j.phase === 'fuga', kind: o.kind ?? null, stars: stake(o), tell: j.boom ? stakes(j, o) : '', run: () => { if (accept(w, i)) this.home(); } }));
    if (this.page === 2) { const some = Math.min(RATE, j.debt), all = j.debt > 0 && j.account >= j.debt + FEE; return [{ label: `Paga ${money(some || RATE)} di debito`, note: !j.debt ? 'Nessun debito' : j.account < some + FEE ? 'Conto insufficiente' : `Commissione ${money(FEE)}`, no: !some || j.account < some + FEE, run: () => { pay(w, 'account', RATE); } }, ...(all ? [{ label: 'Estingui il debito', note: `${money(j.debt)}, commissione ${money(FEE)}`, run: () => { pay(w, 'account', Infinity); } }] : [])]; }
    return [];
  }
  /** Vero se il tasto è servito al telefono: su e giù scelgono, il tasto per parlare conferma, B lascia stare. */
  act(a: Action): boolean {
    // sulla mappa si sceglie dove andare, se non lo ha già deciso un lavoro. Da tastiera solo con Z: le frecce guidano
    if (!this.page && (a === 'pick' || (this.device === 'pad' && (a === 'up' || a === 'down'))) && this.free()) { choose(this.w, a === 'up' ? -1 : 1); this.key = ''; return true; }
    const l = this.items(); if (!l.length) return false;
    if (a === 'down' || a === 'up' || a === 'pick') { this.at = a === 'up' ? (this.at <= 0 ? l.length - 1 : this.at - 1) : (this.at + 1) % l.length; this.key = ''; return true; }
    if (this.at < 0 || this.at >= l.length) return false;
    if (a === 'interact') { const i = l[this.at]!; if (i.no) return true; this.at = -1; this.key = ''; i.run(); return true; }
    if (a === 'back') { this.at = -1; this.key = ''; return true; } return false;
  }
  private free(): boolean { return this.w.job.phase !== 'fuga' && !duty(this.w) && picks(this.w).length > 0; }
  /** Durante una fuga serve la mappa, non la posta. */
  home(): void { this.at = -1; if (this.page) { this.page = 0; this.key = ''; } }
  /** Dopo un caricamento: niente avvisi arretrati, quello che c'era era già stato letto. */
  reset(): void { this.page = 0; this.at = -1; this.key = ''; this.read = this.w.job.mail[0]?.at ?? 0; }

  update(device: Device): void {
    this.device = device;
    if (this.page === POST) this.read = this.w.job.mail[0]?.at ?? 0;
    const { c, u, w } = this, j = w.job, fresh = (j.mail[0]?.at ?? 0) > this.read;
    // la mappa si muove a fotogrammi alterni, il resto solo quando cambia qualcosa
    const full = progress(w), free = !this.page && this.free(), to = this.map.guide.to, pin = !this.page && !j.contract && !j.prologue && j.phase !== 'fuga' && to?.name !== 'il rottame' ? to : null, hour = time(j), red = late(j), key = [this.page, hour, red, full, free, pin?.letter, stars(j.rep), j.city, w.car === w.hero, j.cash, fresh, goal(j), meter(w)?.text ?? '', device, j.mail.length, this.at, j.contract && target(j)?.name, this.page === 1 || this.page === 2 ? this.items().map((i) => i.label + i.note).join() + tasks(j).map((t) => +t.done).join('') + (j.contract ? worth(j.contract) : '') + [j.debt, j.account, j.rep, j.home, j.stash, vault(j), j.wash, ledger(w).join()].join() : '', this.page === 3 ? diagnosis(w).join() + JSON.stringify(build(w)) : ''].join('|'), changed = key !== this.key;
    this.tick ^= 1; if (!changed && (this.page || this.tick)) return; this.key = key; this.frame++;
    c.setTransform(1, 0, 0, 1, 0, 0);
    if (this.page === 0) this.map.draw(c, 0, TOP * u, W * u, (H - TOP - FOOT - 46) * u, u);
    c.setTransform(u, 0, 0, u, 0, 0);
    if (!changed) return;
    c.textBaseline = 'alphabetic'; c.fillStyle = GOLD; c.fillRect(0, 0, W, TOP); c.fillStyle = INK; c.textAlign = 'left'; c.font = `400 ${hour ? 13 : 15}px "Saira Stencil One"`; c.fillText('MEZZAVITA', 10, 18.5); c.textAlign = 'right'; c.font = '500 12px Oswald'; c.fillText(`${full}%`, W - 28, 18); if (hour) { const x = W - 33 - c.measureText(`${full}%`).width; c.font = `${red ? 600 : 500} 12.5px Oswald`; if (red) { const n = c.measureText(hour).width; c.fillStyle = '#a3170c'; c.fillRect(x - n - 4, 6, n + 7, 15); c.fillStyle = '#fff3d6'; } c.fillText(hour, x, 18); c.fillStyle = INK; }
    c.strokeStyle = INK; c.lineWidth = 1.5; c.strokeRect(W - 25, 8, 15, 9); c.fillRect(W - 10, 10.5, 2.5, 4); c.fillRect(W - 23, 10, Math.max(2, (11 * full) / 100), 5);
    const n = stars(j.rep); for (let i = 0; i < 5; i++) star(c, 16 + i * 13, 34, 6, n - i); c.textAlign = 'left'; c.fillStyle = INK; c.font = '500 13px Oswald'; c.fillText(standing(j.rep), 82, 38.5, W - 90);
    if (this.page === 0) { const y = H - FOOT - 46; c.fillStyle = '#211c14'; c.fillRect(0, y, W, 46); c.fillStyle = PAPER; c.textAlign = 'left'; c.font = '400 14px Oswald'; if (pin) { c.fillStyle = TRAIL; c.font = '500 14px Oswald'; } this.wrap(pin ? `Verso ${pin.name}` : goal(j), 10, y + 19, W - 20, 17, 2); }
    else { c.fillStyle = '#1a160f'; c.fillRect(0, TOP, W, H - TOP - FOOT); c.fillStyle = GOLD; c.textAlign = 'left'; c.font = '500 17px Oswald'; c.fillText(PAGES[this.page]!, 10, TOP + 25); this.body(); }
    c.fillStyle = INK; c.fillRect(0, H - FOOT, W, FOOT); c.textAlign = 'right'; c.font = '400 12px Oswald'; c.fillStyle = FAINT; c.fillText(free ? (device === 'pad' ? 'croce ▴ ▾ meta' : 'Z meta') : this.at >= 0 ? (device === 'pad' ? 'X conferma' : 'E conferma') : this.items().length ? (device === 'pad' ? 'croce ▴ ▾' : 'tasto Z') : device === 'pad' ? 'croce ◂ ▸' : 'tasto Q', W - 10, H - 9);
    PAGES.forEach((_, i) => { c.beginPath(); c.arc(16 + i * 14, H - 13, i === this.page ? 4 : 2.6, 0, 7); c.fillStyle = i === this.page ? GOLD : i === POST && fresh ? '#d8502c' : FAINT; c.fill(); });
  }

  private body(): void {
    const { c, w } = this; let y = TOP + 48;
    const j = w.job, line = (t: string, colour = PAPER, size = 14, step = 17, rows = 3) => { c.fillStyle = colour; c.font = `400 ${size}px Oswald`; y = this.wrap(t, 10, y, W - 20, step, rows) + step + 4; };
    if (this.page === 1 && j.contract) { const o = j.contract; jobIcon(c, o.kind, W - 32, TOP + 8, 22, GOLD, '#1a160f'); line(goal(j), PAPER, 15); line(o.cargo[0]!.toUpperCase() + o.cargo.slice(1), FAINT, 13, 16); line(`Vale ${money(worth(o))}${o.kind === 'blindato' ? ' a cassaforte' : ''}${o.hits && !o.kind ? `, botte ${o.hits}` : ''}`, GOLD); const m = meter(w); if (m) line(m.text, m.bad ? '#e0653f' : PAPER, 14); }
    if (this.page === 2) { line('Debito', FAINT, 12, 14); c.fillStyle = PAPER; c.font = '500 26px Oswald'; c.fillText(money(j.debt), 10, y + 8); y += 34; line('Conto', FAINT, 12, 14); c.fillStyle = PAPER; c.font = '500 20px Oswald'; c.fillText(money(j.account), 10, y + 3); y += 28; }
    this.items().forEach((i, k) => {
      const on = k === this.at; c.fillStyle = on ? GOLD : '#2a241a'; c.fillRect(6, y - 14, W - 12, 38); c.fillStyle = on ? INK : i.no ? FAINT : PAPER; c.font = '500 13px Oswald'; const side = i.kind === undefined ? 0 : 24; if (side) jobIcon(c, i.kind ?? undefined, 11, y - 4, 18, on ? INK : i.no ? FAINT : GOLD, on ? GOLD : '#2a241a'); c.fillText(i.label, 12 + side, y + 1, W - 24 - side); c.fillStyle = on ? INK : i.no ? FAINT : GOLD; c.font = '400 12px Oswald'; c.fillText(i.note, 12 + side, y + 17, W - side - (i.stars === undefined ? 24 : 58)); if (i.stars !== undefined) { c.textAlign = 'right'; c.fillText(i.stars ? `${i.stars > 0 ? '+' : '−'}${Math.abs(i.stars) > 1 ? '1' : '½'}` : '±1', W - 26, y + 17); c.textAlign = 'left'; star(c, W - 17, y + 13, 5.5, 1, on ? INK : i.no ? FAINT : GOLD); } y += 43;
    });
    if (this.page === 2) { if (j.home) line(`In garage ${money(j.stash)} su ${money(vault(j))}`, PAPER, 13, 16); for (const t of ledger(w)) line(t, PAPER, 13, 16); line(j.debt > RATE * 365 ? `A ${money(RATE)} al giorno, ${Math.ceil(j.debt / RATE / 365)} anni.` : 'Il conto ti segue ovunque.', FAINT, 12, 15, 3); }
    if (this.page === 1 && !j.contract && j.boom) { const tell = this.items()[this.at]?.tell; line(tell || doors(j), tell ? GOLD : PAPER, 12, 15, tell ? 3 : 2); const can = ready(j), g = wares(j); line(`${boss(j).name}: ${g.name}, ${money(g.value)}. ${can ? 'Ci si può provare' : 'Serve più auto'}`, can ? PAPER : FAINT, 12, 15, 2); }
    if (this.page === 1) for (const t of tasks(w.job).filter((q) => !q.done).slice(0, 1)) { c.strokeStyle = t.done ? FAINT : GOLD; c.lineWidth = 1.5; c.strokeRect(11, y - 11, 11, 11); if (t.done) { c.beginPath(); c.moveTo(13, y - 6); c.lineTo(16, y - 2.5); c.lineTo(22, y - 12); c.stroke(); } c.fillStyle = t.done ? FAINT : PAPER; c.font = '400 14px Oswald'; y = this.wrap(t.text, 30, y, W - 40, 17, 2) + 26; }
    if (this.page === 3) { const b = build(w); c.fillStyle = FAINT; c.font = '400 13px Oswald'; c.fillText(b ? b.title : w.job.city ? 'Fuoristrada aziendale, in prestito' : 'Fuoristrada aziendale, in preavviso', 10, y - 2, W - 20); y += 22; if (b) this.sheet(b, y - 5); else for (const [k, v] of diagnosis(w)) { c.fillStyle = FAINT; c.font = '400 12px Oswald'; c.fillText(k, 10, y); c.fillStyle = PAPER; c.font = '400 14px Oswald'; y = this.wrap(v, 10, y + 17, W - 20, 17, 2) + 21; } }
    if (this.page === POST) { if (!w.job.mail.length) { c.fillStyle = FAINT; c.font = '400 14px Oswald'; c.fillText('Nessuno. Goditi il silenzio.', 10, y); } for (const m of w.job.mail) { if (y > H - FOOT - 40) break; c.fillStyle = GOLD; c.font = '500 12px Oswald'; c.fillText(m.from, 10, y); c.fillStyle = PAPER; c.font = '400 13px Oswald'; y = this.wrap(m.text, 10, y + 16, W - 20, 16, 4) + 24; } }
  }
  /** Scheda del rottame: tre tacche per impianto, accessori con la casella, e che cosa comprare dopo. */
  private sheet(b: NonNullable<ReturnType<typeof build>>, y: number): void {
    const { c } = this, full = b.extras.length > 6; // con tutti i pezzi unici le righe si stringono
    for (const g of b.gear) {
      c.fillStyle = FAINT; c.font = '400 12px Oswald'; c.fillText(g.what, 10, y); c.fillStyle = PAPER; c.font = '400 13px Oswald'; c.fillText(g.name, 10, y + (full ? 13 : 15), W - 20);
      for (let i = 0; i < TOP_GRADE; i++) { const x = W - 10 - (TOP_GRADE - i) * 19; c.fillStyle = c.strokeStyle = i < g.grade ? GOLD : FAINT; c.lineWidth = 1; if (i < g.grade) c.fillRect(x, y - 8, 16, 8); else c.strokeRect(x + 0.5, y - 7.5, 15, 7); } y += full ? 26 : 30;
    }
    b.extras.forEach((e, i) => { const n = full ? 4 : 3, x = i < n ? 10 : 78, q = y + (i % n) * (n > 3 ? 13 : 16); c.fillStyle = c.strokeStyle = e.on ? GOLD : FAINT; c.lineWidth = 1; if (e.on) { c.fillRect(x, q - 9, 9, 9); } else c.strokeRect(x + 0.5, q - 8.5, 8, 8); c.fillStyle = e.on ? PAPER : FAINT; c.font = '400 12px Oswald'; c.fillText(e.what, x + 14, q, W - x - 20); }); y += full ? 52 : 47;
    for (const [k, v] of b.rest) { c.fillStyle = FAINT; c.font = '400 12px Oswald'; c.fillText(k, 10, y); c.fillStyle = PAPER; c.textAlign = 'right'; c.fillText(v, W - 10, y, W - 76); c.textAlign = 'left'; y += 16; }
    c.fillStyle = GOLD; c.font = `400 ${full ? 11 : 13}px Oswald`; this.wrap(b.next, 10, y + (full ? 1 : 5), W - 20, full ? 12 : 15, 3);
  }
  /** Scrive a capo e restituisce la quota dell'ultima riga. */
  private wrap(t: string, x: number, y: number, max: number, step: number, lines: number): number {
    const { c } = this; let l = '', n = 1;
    for (const word of t.split(' ')) { const q = l ? `${l} ${word}` : word; if (c.measureText(q).width > max && l && n < lines) { c.fillText(l, x, y); y += step; n++; l = word; } else l = q; }
    c.fillText(l, x, y); return y;
  }
}
