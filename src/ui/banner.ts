import type { World } from '../sim/world';

/** Quanto resta un messaggio, s: il tempo di leggerlo, un po' meno se dietro c'è la fila. */
export const reading = (text: string, queue: number): number => Math.max(3.5, 2.5 + text.length * (queue > 1 ? 0.035 : 0.05));
/** I messaggi passano in alto al centro, uno alla volta: la mappa serve a guidare e non si copre. Durante una fuga aspettano. Lo storico è nel telefono. */
export class Banner {
  /** Arrivati e non ancora mostrati: sono i primi della posta, dal più vecchio. */ private waiting = 0; private left = 0;
  constructor(private readonly w: World, private readonly el: HTMLElement) {}
  get shown(): boolean { return this.left > 0; }
  ring(): void { this.waiting = Math.min(this.waiting + 1, this.w.job.mail.length); }
  reset(): void { this.waiting = this.left = 0; this.el.hidden = true; }
  update(dt: number): void {
    const { w, el } = this, chased = w.job.phase === 'fuga'; this.left = chased && this.left > 1.5 ? 1.5 : this.left - dt; if (this.left > 0) return;
    const m = !chased && this.waiting > 0 ? w.job.mail[this.waiting - 1] : undefined; if (!m) { el.hidden = true; return; }
    this.left = reading(m.text, this.waiting--); el.children[0]!.textContent = m.from; el.children[1]!.textContent = m.text; el.hidden = false;
  }
}
