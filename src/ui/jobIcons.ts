import type { Kind } from '../sim/missions';

const T = Math.PI * 2;
const lines = (c: CanvasRenderingContext2D, ...paths: number[][]): void => { c.beginPath(); for (const p of paths) for (let i = 0; i < p.length; i += 2) i ? c.lineTo(p[i]!, p[i + 1]!) : c.moveTo(p[i]!, p[i + 1]!); };
/** Una sagoma per ogni tipo di lavoro, in un quadrato di sedici unità. Si riconoscono dalla forma: il colore è quello della riga. `hole` è lo sfondo, per i vuoti. */
const DRAW: Record<Kind | 'pacco', (c: CanvasRenderingContext2D, hole: string) => void> = {
  // la scatola col nastro
  pacco: (c, h) => { c.fillRect(1.5, 3, 13, 11); c.fillStyle = h; c.fillRect(1.5, 6, 13, 1.2); c.fillRect(7, 3, 2, 6.5); },
  // il calice delle spedizioni
  fragile: (c, h) => { lines(c, [3.5, 1, 12.5, 1, 11.6, 6.5, 9, 9, 9, 13, 12, 13, 12, 15, 4, 15, 4, 13, 7, 13, 7, 9, 4.4, 6.5]); c.closePath(); c.fill(); c.strokeStyle = h; c.lineWidth = 1.2; lines(c, [8.6, 1, 7.2, 3.2, 9, 4.6, 7.8, 6.6]); c.stroke(); },
  // la strada che cambia idea
  doppio: (c) => { lines(c, [8, 15, 8, 9.5, 3.5, 5], [8, 9.5, 12.5, 5]); c.lineWidth = 2.2; c.stroke(); lines(c, [1, 1.5, 6.8, 2.6, 2.2, 7.4]); c.closePath(); c.fill(); lines(c, [15, 1.5, 9.2, 2.6, 13.8, 7.4]); c.closePath(); c.fill(); },
  // due frecce sullo stesso pacco
  conteso: (c) => { c.fillRect(5.6, 5.6, 4.8, 4.8); lines(c, [0, 3.5, 4.6, 8, 0, 12.5]); c.closePath(); c.fill(); lines(c, [16, 3.5, 11.4, 8, 16, 12.5]); c.closePath(); c.fill(); },
  // la moneta
  credito: (c, h) => { c.beginPath(); c.arc(8, 8, 7, 0, T); c.fill(); c.fillStyle = h; c.textAlign = 'center'; c.font = '700 12px Oswald'; c.fillText('$', 8, 12.4); },
  // la lapide
  funebre: (c, h) => { c.beginPath(); c.moveTo(2.5, 13); c.lineTo(2.5, 6.5); c.arc(8, 6.5, 5.5, Math.PI, T); c.lineTo(13.5, 13); c.fill(); c.fillRect(1, 13, 14, 2); c.fillStyle = h; c.fillRect(7.2, 3.6, 1.7, 7); c.fillRect(5.2, 5.4, 5.7, 1.7); },
  // la bara, vista da sopra
  estinto: (c, h) => { lines(c, [5.5, 0.5, 10.5, 0.5, 13, 5, 10.5, 15.5, 5.5, 15.5, 3, 5]); c.closePath(); c.fill(); c.strokeStyle = h; c.lineWidth = 1.2; lines(c, [6.4, 2.2, 9.6, 2.2, 11.4, 5.2, 9.4, 13.8, 6.6, 13.8, 4.6, 5.2]); c.closePath(); c.stroke(); },
  // l'auto, di chi è non importa
  ordine: (c, h) => { lines(c, [0.5, 8, 3, 7.2, 5, 3.5, 11, 3.5, 13, 7.2, 15.5, 8, 15.5, 12, 0.5, 12]); c.closePath(); c.fill(); for (const x of [4.2, 11.8]) { c.beginPath(); c.arc(x, 12, 2.3, 0, T); c.fill(); } c.fillStyle = h; lines(c, [4.8, 7, 6, 4.8, 10, 4.8, 11.2, 7]); c.closePath(); c.fill(); for (const x of [4.2, 11.8]) { c.beginPath(); c.arc(x, 12, 0.9, 0, T); c.fill(); } },
  // la spunta di chi si fida
  fidato: (c, h) => { c.beginPath(); for (let i = 0; i < 16; i++) { const a = (i * Math.PI) / 8, r = i % 2 ? 6 : 7.6; c.lineTo(8 + Math.cos(a) * r, 8 + Math.sin(a) * r); } c.closePath(); c.fill(); c.strokeStyle = h; c.lineWidth = 1.9; lines(c, [4.8, 8.2, 7.2, 10.6, 11.4, 5.6]); c.stroke(); },
  // roba che scotta
  sporco: (c, h) => { c.beginPath(); c.moveTo(8.6, 0.3); c.bezierCurveTo(9.6, 4, 14, 6, 14, 10.3); c.bezierCurveTo(14, 13.6, 11.2, 15.7, 8, 15.7); c.bezierCurveTo(4.8, 15.7, 2, 13.6, 2, 10.3); c.bezierCurveTo(2, 7.8, 3.6, 6.4, 4.4, 4.4); c.bezierCurveTo(5.4, 5.4, 5.9, 6.2, 6.1, 7); c.bezierCurveTo(7.6, 5.4, 8.7, 3.4, 8.6, 0.3); c.fill(); c.fillStyle = h; c.beginPath(); c.moveTo(8.2, 8.4); c.bezierCurveTo(9, 10, 10.8, 10.8, 10.8, 12.6); c.bezierCurveTo(10.8, 14.6, 5.3, 14.6, 5.3, 12.4); c.bezierCurveTo(5.3, 11, 7.6, 10.4, 8.2, 8.4); c.fill(); },
  // il gancio
  sabota: (c) => { c.lineWidth = 2.4; c.lineCap = 'round'; c.beginPath(); c.moveTo(8, 1.5); c.lineTo(8, 10); c.arc(5, 10, 3, 0, Math.PI * 0.95); c.stroke(); c.beginPath(); c.arc(8, 2.6, 2.2, 0, T); c.fill(); lines(c, [0.4, 11, 2.2, 6.6, 4.6, 10.4]); c.closePath(); c.fill(); lines(c, [11, 15, 12.4, 11, 15.4, 13.2]); c.closePath(); c.fill(); },
  // la cassaforte
  blindato: (c, h) => { c.fillRect(1.5, 1, 13, 12.5); c.fillRect(2.5, 13, 3, 2.4); c.fillRect(10.5, 13, 3, 2.4); c.strokeStyle = h; c.lineWidth = 1.1; c.strokeRect(3.4, 2.9, 9.2, 8.7); c.fillStyle = h; c.beginPath(); c.arc(8, 7.2, 2.5, 0, T); c.fill(); for (const a of [0.5, 2.6, 4.7]) c.fillRect(8 + Math.cos(a) * 3.1 - 0.6, 7.2 + Math.sin(a) * 3.1 - 0.6, 1.2, 1.2); },  // la bara che scappa
  corteo: (c, h) => { lines(c, [8, 0.5, 12, 0.5, 14.2, 5, 12, 15.5, 8, 15.5, 5.8, 5]); c.closePath(); c.fill(); c.strokeStyle = h; c.lineWidth = 1.1; lines(c, [10, 3, 10, 11], [8, 5.4, 12, 5.4]); c.stroke(); c.strokeStyle = c.fillStyle; c.lineWidth = 1.7; lines(c, [0.5, 4, 3.8, 4], [1.6, 8, 4.8, 8], [0.5, 12, 5.4, 12]); c.stroke(); },
  // la chiave
  rientro: (c, h) => { c.beginPath(); c.arc(4.8, 8, 4.3, 0, T); c.fill(); c.fillRect(8, 6.8, 7.6, 2.4); c.fillRect(11, 8, 1.7, 4); c.fillRect(13.9, 8, 1.7, 3.2); c.fillStyle = h; c.beginPath(); c.arc(3.9, 8, 1.7, 0, T); c.fill(); },
  // il carro, con la tendina
  carro: (c, h) => { c.fillRect(0.5, 3, 11, 8.5); lines(c, [11.5, 5, 14, 6.5, 15.5, 8.5, 15.5, 11.5, 11.5, 11.5]); c.closePath(); c.fill(); for (const x of [3.8, 12]) { c.beginPath(); c.arc(x, 12, 2.2, 0, T); c.fill(); } c.fillStyle = h; c.fillRect(2, 4.6, 8, 3.4); c.fillRect(5.6, 1, 1, 0); c.strokeStyle = c.fillStyle = h; c.lineWidth = 1; for (const x of [3.8, 12]) { c.beginPath(); c.arc(x, 12, 0.9, 0, T); c.fill(); } },
};
export function jobIcon(c: CanvasRenderingContext2D, kind: Kind | undefined, x: number, y: number, size: number, ink: string, hole: string): void {
  c.save(); c.translate(x, y); c.scale(size / 16, size / 16); c.fillStyle = c.strokeStyle = ink; c.lineJoin = 'round'; DRAW[kind ?? 'pacco'](c, hole); c.restore();
}
