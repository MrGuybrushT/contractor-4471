/** Scatola nera delle prestazioni: gli ultimi trenta secondi giocati, pause escluse, in memoria. Un file solo alla fine. */
export const COLUMNS = ['istante', 'durata', 'comandi', 'simulazione', 'preparazione', 'disegno', 'gpu', 'velocita', 'gas', 'freno', 'mano', 'slittamento', 'polvere', 'triangoli', 'disegni', 'programmi', 'passi', 'fuga', 'x', 'z', 'ricomposto'] as const;
const W = COLUMNS.length, MAX = 120 * 45;

export class Recorder {
  on = false; private readonly data = new Float32Array(W * MAX); private n = 0; private t0 = 0;
  start(now: number): void { this.on = true; this.n = 0; this.t0 = now; }
  /** Riga del fotogramma corrente; restituisce l'indice, per il tempo della scheda video che arriva dopo. */
  add(now: number, row: readonly number[]): number { const i = this.n++; this.data[(i % MAX) * W] = now - this.t0; this.data.set(row, (i % MAX) * W + 1); return i; }
  gpu(i: number, ms: number): void { if (this.on && this.n - i < MAX) this.data[(i % MAX) * W + 6] = ms; }
  /** Chiude la registrazione e consegna il file al browser. */
  save(head: Record<string, unknown>): number {
    this.on = false; const rows: number[][] = []; let time = 0;
    // la durata del fotogramma che segue una pausa la comprende tutta: più di mezzo secondo non è gioco
    for (let i = this.n - 1; i >= Math.max(0, this.n - MAX) && time <= 30_000; i--) { const o = (i % MAX) * W, d = this.data[o + 1]!; time += d < 500 ? d : 0; rows.unshift([...this.data.subarray(o, o + W)].map((v) => Math.round(v * 100) / 100)); }
    if (!rows.length) return 0;
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ ...head, colonne: COLUMNS, righe: rows }).replaceAll('],[', '],\n[')], { type: 'application/json' }));
    a.download = `prestazioni-${new Date().toISOString().slice(0, 19).replaceAll(':', '-')}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); return rows.length;
  }
}
