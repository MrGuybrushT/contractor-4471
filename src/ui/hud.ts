import { fire, ripe } from '../sim/claw';
import type { Device } from '../input/input';
import type { Action } from '../input/input';
import { money } from '../sim/trade';
import { SIEGE, choose, leaveCrank, nearby, patience, PINNED_AFTER, PRICE, talk, target, type Talk } from '../sim/job';
import { closeShop, openShop, parked } from '../sim/shop';
import { meter } from '../sim/missions';
import { business, NAMES as TRADES } from '../sim/business';
import { boss } from '../sim/fence';
import { hook, unhook } from '../sim/tow';
import { lesson } from '../sim/story';
import type { World } from '../sim/world';

const $ = (id: string): HTMLElement => document.getElementById(id)!;
const set = (el: HTMLElement, t: string): void => { if (el.textContent !== t) el.textContent = t; };
const NAMES = { ines: 'suona a Ines', attilio: 'parla con ', rottame: 'guarda il rottame', auto: 'guarda il fuoristrada', banca: 'usa lo sportello', sosta: 'ritira o consegna', officina: 'chiama la Dottoressa Bielle', carcassa: 'guarda la carcassa', guardia: 'parla con la guardia', casa: 'guarda il garage', lavaggio: 'guarda ', debitore: 'parla col debitore', preda: 'guarda il fuoristrada', tubo: 'tira fuori il tubo', resti: 'guarda i resti', gancio: 'aggancia la carcassa', accettazione: 'suona in accettazione', ricovero: 'chiama Bielle per la carcassa' } as const;

/** Tutto ciò che si legge guidando: soldi, direzioni, dialoghi, fuga e avviamento. */
export class Hud {
  talk: Talk | null = null; /** Suggerimenti accesi, e pagina aperta sul telefono. */ hints = true; page = 0; private at = 0;
  constructor(private readonly w: World, private readonly swapped: () => void) {
  }
  /** Vero se il tasto è stato usato qui. */
  act(a: Action, device: Device): boolean {
    if (this.talk) {
      const n = this.talk.choices.length;
      if (a === 'down') this.at = (this.at + 1) % n; else if (a === 'up') this.at = (this.at + n - 1) % n;
      else if (a === 'back' || a === 'menu') { this.close(); closeShop(this.w); return true; } else if (a === 'accept' || a === 'interact') { this.pick(this.at); return true; } else return a !== 'view';
      this.draw(); return true;
    }
    // mentre si avvia il rottame restano solo visuale e pausa: il carro attrezzi può aspettare
    if (this.w.job.crank) { if (a === 'back' || a === 'interact') { if (this.w.job.crank.stall === undefined) { leaveCrank(this.w); this.swapped(); } return true; } return !['view', 'menu', 'phone', 'left', 'right', 'lights'].includes(a); }
    if (this.w.job.serve) return !['menu', 'phone', 'left', 'right'].includes(a);
    if (a === 'interact' && fire(this.w)) return true; const s = a === 'interact' ? nearby(this.w) : null; if (s === 'gancio') { hook(this.w); return true; } if (a === 'interact' && this.w.job.tow && s !== 'ricovero') { unhook(this.w); return true; } if (!s) return false; this.w.job.desk = '';
    if (s === 'ines') openShop(this.w, this.w.job.shop, PRICE); if (s === 'banca') openShop(this.w, this.w.job.bank, 0); if (s === 'officina') openShop(this.w, this.w.job.garage, 0);
    this.talk = talk(this.w, s); this.at = Math.max(0, this.talk.choices.findIndex((c) => !c.no)); this.draw(); void device; return true;
  }
  private pick(i: number): void {
    const c = this.talk?.choices[i]; if (!c || c.no) return; this.close(); const was = this.w.car; choose(this.w, c.act); if (this.w.car !== was) this.swapped();
    if (this.w.job.serve?.step === 'parla') this.again(i); else if (/^(lavor|gira-|ponte|chiudi)/.test(c.act)) { this.talk = talk(this.w, 'casa'); const l = this.talk.choices; this.at = c.act === 'chiudi' || l[i]?.no || !/-/.test(c.act) ? Math.max(0, l.findIndex((x) => !x.no)) : i; this.draw(); }
  }
  /** Il servizio continua: stesso banco, stessa conversazione. */
  private again(i: number): void { const j = this.w.job, bank = j.serve!.shop === j.bank; this.talk = talk(this.w, bank ? 'banca' : j.serve!.shop === j.garage ? 'officina' : 'ines'); this.at = bank && !this.talk.choices[i]?.no ? i : Math.max(0, this.talk.choices.findIndex((x) => !x.no)); this.draw(); }
  reset(): void { this.close(); }
  private close(): void { this.talk = null; $('dialogo').hidden = true; }
  private draw(): void {
    const t = this.talk!; $('dialogo').hidden = false; $('dialogo').classList.toggle('sportello', !!this.w.job.serve); if (this.w.job.serve && $('detto').textContent !== t.text) this.w.notices.push({ kind: 'citofono', text: '' }); set($('chi'), t.who); set($('detto'), t.text);
    $('scelte').replaceChildren(...t.choices.map((c, i) => { const b = document.createElement('button'); b.type = 'button'; b.tabIndex = -1; b.textContent = c.label; b.disabled = !!c.no; b.classList.toggle('qui', i === this.at); if (c.no) { const s = document.createElement('small'); s.textContent = c.no; b.append(s); } b.onclick = () => this.pick(i); return b; }));
  }
  update(device: Device): void {
    if (!this.talk && this.w.job.serve?.shop === this.w.job.garage && this.w.job.serve.step === 'parla' && this.w.job.serve.slide >= 1) this.again(-1);
    const { job: j, car } = this.w, key = device === 'pad' ? 'X' : 'E';
    set($('soldi'), money(j.cash)); set($('roba'), [j.have.batteria && 'batteria', j.have.carburatore && 'carburatore', j.loot && `${j.loot.name}, non tuo`, j.contract?.stage === 'consegna' && `${j.contract.cargo}${j.contract.limit ? `, ${j.contract.left > 0 ? `${Math.ceil(j.contract.left)} s` : 'in ritardo'}` : ''}`].filter(Boolean).join(' · '));
    const run = j.phase === 'fuga', m = run ? null : meter(this.w); $('caccia').hidden = !run && !m; if (m) { $('caccia').classList.toggle('male', m.bad); set($('caccia').children[0] as HTMLElement, m.text); ($('barra').firstElementChild as HTMLElement).style.transform = `scaleX(${Math.max(0, Math.min(1, m.value)).toFixed(3)})`; }
    if (run && j.door.siege >= 0) { $('caccia').classList.remove('male'); set($('caccia').children[0] as HTMLElement, j.door.siege > 0 ? 'Bussa' : 'Sta arrivando'); ($('barra').firstElementChild as HTMLElement).style.transform = `scaleX(${Math.min(1, j.door.siege / SIEGE).toFixed(3)})`; } else if (run) { const p = j.pinned > 0.3 ? j.pinned / PINNED_AFTER : j.lost / patience(this.w); $('caccia').classList.toggle('male', j.pinned > 0.3); set($('caccia').children[0] as HTMLElement, j.pinned > 0.3 ? 'Ti sta bloccando' : j.lost > 0.2 ? 'Non ti vede' : 'Ti vede'); ($('barra').firstElementChild as HTMLElement).style.transform = `scaleX(${Math.min(1, p).toFixed(3)})`; }
    const c = j.crank; $('avvia').hidden = !c; if (c) { $('avvia').classList.toggle('ora', c.window > 0); set($('tosse'), c.window > 0 ? 'GAS!' : 'gira…'); [...$('colpi').children].forEach((e, i) => e.classList.toggle('si', i < c.hits)); set($('come'), `Quando tossisce, un colpo di ${device === 'pad' ? 'RT' : 'W'}.${c.stall === undefined ? ` ${key} per smettere.` : ''}`); }
    const s = this.talk ? null : nearby(this.w); set($('invito'), !this.talk && ripe(this.w) ? `${key}: lancia il gancio` : j.tow && s !== 'ricovero' && !this.talk ? (Math.hypot(this.w.desk.x - car.body.x, this.w.desk.z - car.body.z) < 40 ? 'Fermati sull’accettazione dipinta in strada: non serve entrare' : car.speed < 6 ? `${key}: sgancia` : '') : s ? `${key}: ${NAMES[s]}${s === 'attilio' ? boss(j).name : s === 'lavaggio' ? TRADES[business(j)!].the : ''}` : !this.talk && !j.serve && !j.crank && j.phase !== 'fuga' && car.speed < 6 && [j.shop, j.bank].some((p) => parked(this.w, p) === 'vicino') ? 'Accosta tra le guide gialle, di fianco allo sportello' : !s && !this.talk && !j.serve && !j.crank && j.phase !== 'fuga' && car.speed < 6 && parked(this.w, j.garage) === 'vicino' ? 'Entra fino in fondo, tra le guide gialle' : !s && !this.talk && target(j) && Math.hypot(target(j)!.x - car.body.x, target(j)!.z - car.body.z) < 14 ? 'Fermati accanto alla cassetta' : '');
    const pad = device === 'pad'; set($('lezione'), this.hints && !this.talk && !j.serve ? lesson(this.w, pad ? { gas: 'RT', act: 'X', page: 'Croce ▸', pick: 'Croce ▾' } : { gas: 'W', act: 'E', page: 'Q', pick: 'Z' }, this.page) : '');
  }
}
