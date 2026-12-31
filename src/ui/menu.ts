import type { Action, Device } from '../input/input';
import type { Settings } from '../settings';

export type Deed = 'nuova' | 'torna' | 'esporta' | 'importa';
type Row = { key: keyof Settings; label: string; note: string; values?: [unknown, string][]; range?: [number, number, number, (v: number) => string] };
const pc = (v: number) => `${Math.round(v * 100)}%`, yes: [unknown, string][] = [[false, 'No'], [true, 'Sì']];
const ROWS: Row[] = [
  { key: 'counter', label: 'Aiuto al controsterzo', note: 'A zero ti giri da solo, a cento l’auto si tiene quasi da sé.', range: [0, 1.25, 0.05, pc] },
  { key: 'curve', label: 'Curva dello sterzo', note: 'Solo pad. Più alta, più dolce al centro.', range: [1, 2.6, 0.1, (v) => v.toFixed(1)] },
  { key: 'deadzone', label: 'Zona morta', note: 'Solo pad. Alzala se l’auto sterza da sola.', range: [0, 0.3, 0.01, pc] },
  { key: 'keySteer', label: 'Rapidità sterzo tastiera', note: 'Quanto in fretta A e D arrivano a fine corsa.', range: [0.5, 2, 0.1, pc] },
  { key: 'look', label: 'Velocità visuale', note: 'Mouse e levetta destra.', range: [0.3, 2.5, 0.1, pc] },
  { key: 'recentre', label: 'Visuale che si raddrizza', note: 'Torna dietro l’auto quando riparti.', values: yes },
  { key: 'shake', label: 'Scossoni', note: 'Tremore della camera negli urti.', range: [0, 1.5, 0.1, pc] },
  { key: 'hints', label: 'Suggerimenti', note: 'Una riga alla volta, solo finché serve. A No, te la cavi.', values: yes },
  { key: 'volume', label: 'Volume', note: '', range: [0, 1, 0.05, pc] },
  { key: 'quality', label: 'Dettaglio', note: 'Alto disegna a 1440p. Ultra è 4K ricostruito.', values: [['basso', 'Basso'], ['medio', 'Medio'], ['alto', 'Alto'], ['ultra', 'Ultra']] },
  { key: 'fps', label: 'Fotogrammi al secondo', note: 'A 60 il computer lavora metà e scalda meno. Su uno schermo a 120 Hz, 80 va a scatti: meglio 60 o 120.', values: [[60, '60'], [80, '80'], [120, '120']] },
];
const DEEDS: { deed: Deed; label: string; note: string; sure?: boolean }[] = [
  { deed: 'nuova', label: 'Nuova partita', note: 'Cancella quella in corso e si riparte con le scorie sul tetto.', sure: true },
  { deed: 'torna', label: 'Torna al garage', note: 'Riprende dall’ultima dormita nel garage. Quello che è successo dopo non è successo.', sure: true },
  { deed: 'esporta', label: 'Salva su file', note: 'La partita si salva da sola nel browser. Questa è la copia per chi non si fida.' },
  { deed: 'importa', label: 'Carica da file', note: 'Sostituisce la partita in corso. Serve mouse o tastiera.', sure: true },
];
const HELP: Record<Device, [string, string][]> = {
  pad: [['RT', 'gas'], ['LT', 'freno e retro'], ['A', 'freno a mano'], ['Levetta destra', 'visuale'], ['X', 'parla, monta, conferma'], ['Croce ◂ ▸', 'schermate del telefono'], ['Croce ▴ ▾', 'scegli sul telefono: meta, lavori, pagamenti'], ['Y', 'prima o terza persona'], ['RB', 'fari: spenti, di notte, ti vedono meno'], ['LB', 'protossido, quando ce l’hai'], ['Vista', 'rimettiti in strada'], ['Menu', 'pausa e regolazioni']],
  tastiera: [['W', 'gas'], ['S', 'freno e retro'], ['A D', 'sterzo'], ['Spazio', 'freno a mano'], ['Mouse', 'visuale'], ['E', 'parla, monta, conferma'], ['Q', 'schermate del telefono'], ['Z', 'scegli sul telefono: meta, lavori, pagamenti'], ['V', 'prima o terza persona'], ['L', 'fari: spenti, di notte, ti vedono meno'], ['X', 'protossido, quando ce l’hai'], ['R', 'rimettiti in strada'], ['Esc', 'pausa e regolazioni']],
};

/** Menu di pausa: si usa tutto con croce direzionale, tastiera o mouse. */
export class Menu {
  open = true; /** Riga sotto le voci quando non ne è scelta nessuna. */ status = ''; private asked = -1; private at = 0; private device: Device | '' = ''; private readonly rows: HTMLElement[] = [];
  private readonly root = document.getElementById('menu')!; private readonly go = document.getElementById('go') as HTMLButtonElement;
  constructor(private readonly s: Settings, private readonly play: () => void, private readonly changed: (k: keyof Settings) => void, private readonly deed: (d: Deed) => void) {
    const list = document.getElementById('voci')!;
    ROWS.forEach((r, i) => {
      const el = document.createElement('div'); el.className = 'voce'; el.innerHTML = '<span></span><button type="button" aria-label="Meno">‹</button><output></output><button type="button" aria-label="Più">›</button>';
      el.querySelector('span')!.textContent = r.label; const [a, b] = el.querySelectorAll('button'); a!.onclick = () => { this.at = i + 1; this.change(-1); }; b!.onclick = () => { this.at = i + 1; this.change(1); }; a!.tabIndex = b!.tabIndex = -1; el.onpointerenter = () => { this.at = i + 1; this.draw(); };
      list.append(el); this.rows.push(el);
    });
    DEEDS.forEach((r, i) => {
      const el = document.createElement('div'), n = ROWS.length + 1 + i; el.className = 'voce azione'; el.innerHTML = '<button type="button"></button><output></output>'; const b = el.querySelector('button')!; b.textContent = r.label; b.tabIndex = -1; b.onclick = () => { this.at = n; this.perform(); }; el.onpointerenter = () => { this.at = n; this.draw(); };
      list.append(el); this.rows.push(el);
    });
    this.go.onclick = () => this.play(); this.go.onpointerenter = () => { this.at = 0; this.draw(); }; this.draw(); this.help('tastiera');
  }
  show(on: boolean, label = 'Riprendi'): void { this.open = on; this.root.hidden = !on; this.at = 0; this.go.textContent = label; this.draw(); }
  /** Risposta a un'azione, al posto della nota. */
  answer(t: string): void { document.getElementById('nota')!.textContent = t; }
  help(d: Device): void {
    if (d === this.device) return; this.device = d; const dl = document.getElementById('aiuto')!; dl.replaceChildren();
    for (const [k, v] of HELP[d]) { const a = document.createElement('dt'), b = document.createElement('dd'); a.textContent = k; b.textContent = v; dl.append(a, b); }
  }
  act(a: Action): void {
    const n = ROWS.length + DEEDS.length + 1;
    if (a === 'down') this.at = (this.at + 1) % n; else if (a === 'up') this.at = (this.at + n - 1) % n; else if (a === 'left') this.change(-1); else if (a === 'right') this.change(1); else if (a === 'accept') { if (this.at > ROWS.length) this.perform(); else if (this.at) this.change(1); else this.play(); return; } else return;
    this.draw();
  }
  private perform(): void {
    const i = this.at - 1 - ROWS.length, d = DEEDS[i]; if (!d) return;
    if (d.sure && this.asked !== i) { this.asked = i; this.draw(); return; } this.asked = -1; this.draw(); this.deed(d.deed);
  }
  private change(d: number): void {
    const r = ROWS[this.at - 1]; if (!r) return; const s = this.s as unknown as Record<string, unknown>;
    if (r.values) { const i = r.values.findIndex(([v]) => v === s[r.key]); s[r.key] = r.values[(i + d + r.values.length) % r.values.length]![0]; } else { const [lo, hi, st] = r.range!; s[r.key] = Math.min(hi, Math.max(lo, Math.round(((s[r.key] as number) + d * st) / st) * st)); }
    this.changed(r.key); this.draw();
  }
  private draw(): void {
    this.go.classList.toggle('qui', this.at === 0); if (this.open && this.at) this.rows[this.at - 1]!.scrollIntoView({ block: 'nearest' });
    ROWS.forEach((r, i) => { const v = (this.s as unknown as Record<string, unknown>)[r.key]; this.rows[i]!.classList.toggle('qui', this.at === i + 1); this.rows[i]!.querySelector('output')!.textContent = r.values ? (r.values.find(([x]) => x === v)?.[1] ?? '') : r.range![3](v as number); });
    if (this.asked !== this.at - 1 - ROWS.length) this.asked = -1;
    DEEDS.forEach((_, i) => { const el = this.rows[ROWS.length + i]!; el.classList.toggle('qui', this.at === ROWS.length + 1 + i); el.querySelector('output')!.textContent = this.asked === i ? 'Sicuro? Ancora' : ''; });
    document.getElementById('nota')!.textContent = this.at ? (ROWS[this.at - 1] ?? DEEDS[this.at - 1 - ROWS.length])!.note : this.status;
  }
}
