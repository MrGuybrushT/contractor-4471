import { CITIES } from '../sim/city';
import { travel as carry } from '../sim/exit';
import { hunter } from '../sim/fence';
import { canSave, parse, restore, save, type Save } from '../sim/save';
import { begin } from '../sim/prologue';
import { createWorld } from '../sim/world';
import type { World } from '../sim/world';

const KEY = 'c4471.partita', BROKEN = 'c4471.partita.illeggibile', KEEP = 'c4471.garage', OLD = 'vcd.partita', EVERY = 5;

/** Partita da riprendere, o niente. Se il browser non la conserva, il cambio di città passa dal nome della finestra. */
export function pending(): string | null {
  try { if (window.name.startsWith('{"gioco":"contractor')) { const t = window.name; window.name = ''; return t; } } catch { /* pazienza */ }
  try { return localStorage.getItem(KEY) ?? localStorage.getItem(OLD); } catch { return null; }
}
/** Il quartiere da costruire, prima di sapere se il resto del salvataggio è sano. */
export function seedIn(text: string | null): number { try { const s = (JSON.parse(text ?? '{}') as { seed?: number }).seed; return (CITIES as readonly unknown[]).includes(s) ? s! : CITIES[0]; } catch { return CITIES[0]; } }

/** Partita nella memoria del browser, con copia su file per chi non si fida del browser. Fa bene. */
export class Saves {
  /** Ora dell'ultimo salvataggio riuscito, o perché non si riesce. */
  status = ''; private clock = 0;
  /** Il primo confronto con la città intatta costa: si paga durante il caricamento. */
  constructor(private readonly w: World, private readonly text: string | null) { save(w); }

  /** Vero se c'era una partita da riprendere. */
  load(): boolean {
    const { text } = this; try { void localStorage.length; } catch { this.status = 'Questo browser non conserva la partita: usa Salva su file.'; }
    if (!text) return false;
    const why = this.apply(text); if (!why) return true;
    // non si butta: finisce da parte, così la partita nuova non la copre
    try { localStorage.setItem(BROKEN, text); } catch { /* pazienza */ } this.status = `Partita salvata non caricata. ${why}`; return false;
  }
  private apply(text: string): string {
    const s = parse(text); if (typeof s === 'string') return s;
    if (s.seed !== this.w.seed) { this.travel(s); return ''; }
    restore(this.w, s); return '';
  }
  store(): void {
    if (this.leaving || !canSave(this.w)) return; this.clock = 0;
    try { localStorage.setItem(KEY, JSON.stringify(save(this.w))); this.status = `Partita salvata alle ${new Date().toLocaleTimeString('it', { hour: '2-digit', minute: '2-digit' })}.`; } catch { this.status = 'Il browser non riesce a salvare: usa Salva su file.'; }
  }
  /** Il momento a cui si può tornare: si segna dormendo nel garage. */
  keep(): void { try { localStorage.setItem(KEEP, JSON.stringify(save(this.w))); } catch { this.status = 'Il browser non riesce a salvare: usa Salva su file.'; } }
  /** Torna all'ultima dormita. Restituisce perché non si può, o niente. */
  back(): string { let t: string | null = null; try { t = localStorage.getItem(KEEP); } catch { /* pazienza */ } if (!t) return 'Non hai ancora dormito in un garage.'; const why = this.apply(t); if (!why) this.store(); return why; }
  tick(dt: number): void { if ((this.clock += dt) > EVERY) this.store(); }
  /** Un altro quartiere: la scena si costruisce una volta sola, quindi si mette via la partita e si ricarica la pagina. */
  travel(s: Save): void { const t = JSON.stringify(s); this.leaving = true; try { localStorage.setItem(KEY, t); } catch { window.name = t; } location.reload(); }
  leaving = false;
  /** Passa il varco e riapre la partita nell'altro quartiere. */
  cross(to: number): void { this.travel(carry(this.w, to)); }
  fresh(): void { if (this.w.seed !== CITIES[0]) { const n = createWorld(CITIES[0]); begin(n); this.travel(save(n)); return; } restore(this.w, null); begin(this.w); this.store(); }

  export(): string {
    if (!canSave(this.w)) return `Non durante una fuga. Prima semina ${hunter(this.w.job).the}.`;
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(save(this.w))], { type: 'application/json' })); a.download = `contractor-4471-${new Date().toISOString().slice(0, 16).replace(/[T:]/g, '-')}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    return 'Salvata nei Download.';
  }
  /** Apre la scelta del file. `done` riceve il motivo del rifiuto, o una stringa vuota se è andata bene. */
  import(done: (why: string) => void): void {
    const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json';
    i.onchange = () => { const f = i.files?.[0]; if (!f) return; if (f.size > 2e6) { done('Troppo grande per essere una partita.'); return; } void f.text().then((t) => { const why = this.apply(t); if (!why) this.store(); done(why); }, () => done('Il file non si apre.')); }; i.click();
  }
}
