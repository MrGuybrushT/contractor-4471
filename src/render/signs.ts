import * as THREE from 'three/webgpu';

type Ctx = CanvasRenderingContext2D;
export type Draw = (x: Ctx, W: number, H: number) => void;
const ST = '"Saira Stencil One"', OS = 'Oswald', BR = '"Caveat Brush"', { PI } = Math;

export function signTexture(w: number, h: number, draw: Draw, res = 160): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = w * res; c.height = h * res;
  draw(c.getContext('2d')!, c.width, c.height);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
export function grime(x: Ctx, W: number, H: number, a = 0.5): void {
  let s = 5; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(${60 + r() * 40},${32 + r() * 20},14,${r() * 0.2 * a})`; const w = r() * W * 0.05; x.fillRect(r() * W, r() * H * 0.5, w * 0.25 + 1, r() * H); }
  for (let i = 0; i < 500; i++) { x.fillStyle = `rgba(20,16,12,${r() * 0.35 * a})`; x.beginPath(); x.arc(r() * W, r() * H, r() * r() * H * 0.06, 0, 7); x.fill(); }
}
export function fit(x: Ctx, t: string, f: string, W: number, s: number, y: number, cx = W / 2): void { x.font = `${s}px ${f}`; const k = Math.min(1, (W * 0.92) / x.measureText(t).width); x.font = `${s * k}px ${f}`; x.fillText(t, cx, y); }
function trefoil(x: Ctx, cx: number, cy: number, r: number, ink: string, paper: string): void {
  x.save(); x.translate(cx, cy); x.fillStyle = ink;
  for (let k = 0; k < 3; k++) { x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, r, -PI / 2 + (k * 2 * PI) / 3 + PI / 6, -PI / 2 + (k * 2 * PI) / 3 + PI / 2); x.fill(); }
  x.fillStyle = paper; x.beginPath(); x.arc(0, 0, r / 3, 0, 7); x.fill(); x.fillStyle = ink; x.beginPath(); x.arc(0, 0, r / 5, 0, 7); x.fill(); x.restore();
}
const shop = (bg: string, ink: string, name: string, sub: string, subInk = ink, font = OS): Draw => (x, W, H) => { x.fillStyle = bg; x.fillRect(0, 0, W, H); x.textAlign = 'center'; x.fillStyle = ink; fit(x, name, font, W, H * 0.6, H * 0.6); x.fillStyle = subInk; fit(x, sub, BR, W * 0.85, H * 0.26, H * 0.9); grime(x, W, H, 0.6); };

/** Insegne lunghe, da mettere sopra il piano terra. */
export const SHOPS: Draw[] = [
  shop('#c9b48a', '#7a1e12', 'RICAMBI USATI E RIMPIANTI', 'se era tuo, te lo rivendiamo', '#2b241c'),
  shop('#143a34', '#e8d9a0', 'BANCA MEZZAVITA', 'il tuo debito è al sicuro con noi', '#e8d9a0', ST),
  shop('#d9c9a4', '#1c3d5a', 'DENTISTA E GOMMISTA', 'stessi attrezzi', '#8a2a18'),
  shop('#3b1512', '#f0c27a', 'POMPE FUNEBRI RAPIDE', 'si accettano prenotazioni', '#e0a060'),
  shop('#26323a', '#d8d2bc', 'ASSICURAZIONI', 'no', '#ff7a4a'),
  shop('#6a5a1c', '#17140c', 'SCUOLA GUIDA', 'uscita su ruote non garantita', '#17140c'),
  shop('#4a2a3a', '#ecd6c0', 'PARRUCCHIERE', 'per chi ne ha ancora', '#ecd6c0'),
  shop('#c2b59a', '#23402a', 'ERBORISTERIA', 'brilla al buio, è normale', '#6a1c10'),
  shop('#1b1b1e', '#e8e0c8', 'NOTAIO', 'eredità in giornata', '#c0a060'),
  shop('#7a3a18', '#f3e2bd', 'TRATTORIA DA QUEL CHE RESTA', 'coperto escluso, tetto pure', '#f3e2bd'),
];
export const BIELLE: Draw = (x, W, H) => { x.fillStyle = '#d8d2bc'; x.fillRect(0, 0, W, H); x.textAlign = 'center'; x.fillStyle = '#7a1e12'; fit(x, 'DOTT.SSA BIELLE', ST, W, H * 0.5, H * 0.5); x.fillStyle = '#23352c'; fit(x, 'ex veterinaria. Motori, protesi, eutanasie', BR, W * 0.92, H * 0.3, H * 0.86); grime(x, W, H, 0.6); };
export const VARCO = (name: string, sub: string): Draw => (x, W, H) => { x.fillStyle = '#1c4a3a'; x.fillRect(0, 0, W, H); x.strokeStyle = '#e8e0c8'; x.lineWidth = H * 0.03; x.strokeRect(H * 0.06, H * 0.06, W - H * 0.12, H * 0.88); x.textAlign = 'center'; x.fillStyle = '#e8e0c8'; fit(x, name, OS, W * 0.94, H * 0.44, H * 0.5); fit(x, sub, BR, W * 0.9, H * 0.28, H * 0.84); grime(x, W, H, 0.9); };
export const VIA = (name: string): Draw => (x, W, H) => { x.fillStyle = '#d9d2ba'; x.fillRect(0, 0, W, H); x.strokeStyle = '#23405a'; x.lineWidth = H * 0.07; x.strokeRect(H * 0.08, H * 0.08, W - H * 0.16, H * 0.84); x.textAlign = 'center'; x.fillStyle = '#1b2a38'; fit(x, name.toUpperCase(), OS, W * 0.93, H * 0.5, H * 0.68); grime(x, W, H, 0.6); };
export const ATM: Draw = (x, W, H) => { x.fillStyle = '#0c2a1c'; x.fillRect(0, 0, W, H); x.textAlign = 'center'; x.fillStyle = '#9fe0a8'; fit(x, 'MEZZAVITA', ST, W, H * 0.2, H * 0.27); fit(x, 'INSERIRE CONTANTI', OS, W, H * 0.15, H * 0.55); fit(x, 'speranze non accettate', OS, W * 0.9, H * 0.11, H * 0.78); };
export const HOTEL: Draw = (x, W, H) => { x.fillStyle = '#1a0f10'; x.fillRect(0, 0, W, H); x.textAlign = 'center'; x.font = `${W * 0.62}px ${OS}`; [...'HOTEL'].forEach((c, i) => { x.fillStyle = i === 3 ? '#4a201a' : '#ff5a36'; x.fillText(c, W / 2, H * (0.17 + i * 0.175)); }); x.fillStyle = '#ffb08a'; fit(x, 'acqua quasi', BR, W, W * 0.2, H * 0.97); grime(x, W, H, 0.25); };
export const BILLBOARD: Draw = (x, W, H) => { const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#d8b21c'); g.addColorStop(1, '#b98a12'); x.fillStyle = g; x.fillRect(0, 0, W, H); trefoil(x, W * 0.13, H * 0.5, H * 0.3, '#17140c', '#c9a018'); x.fillStyle = '#17140c'; x.textAlign = 'center'; fit(x, 'MEZZAVITA', ST, W * 0.76, H * 0.42, H * 0.47, W * 0.6); fit(x, 'In 30 minuti, o decade il corriere.', OS, W * 0.74, H * 0.16, H * 0.74, W * 0.6); grime(x, W, H, 0.5); };
export const DRUM: Draw = (x, W, H) => { x.fillStyle = '#c99a12'; x.fillRect(0, 0, W, H); for (const c of [0.25, 0.75]) trefoil(x, W * c, H * 0.42, H * 0.27, '#17140c', '#c99a12'); x.fillStyle = '#17140c'; x.textAlign = 'center'; x.font = `${H * 0.11}px ${ST}`; for (const c of [0.25, 0.75]) x.fillText('MEZZAVITA', W * c, H * 0.87); x.fillRect(0, 0, W, H * 0.06); x.fillRect(0, H * 0.94, W, H * 0.06); grime(x, W, H, 1.3); };
export const LOGO: Draw = (x, W, H) => { x.fillStyle = '#d1a81c'; x.fillRect(0, 0, W, H); trefoil(x, W / 2, H * 0.37, H * 0.3, '#17140c', '#d1a81c'); x.fillStyle = '#17140c'; x.textAlign = 'center'; fit(x, 'MEZZAVITA', ST, W, H * 0.2, H * 0.87); grime(x, W, H, 0.8); };

/** Matricola da corriere, su fondo trasparente. */
export const BADGE = (n: string, bold = false): Draw => (x, W, H) => { x.clearRect(0, 0, W, H); x.textAlign = 'center'; x.fillStyle = bold ? 'rgba(236,228,204,.95)' : 'rgba(214,170,60,.8)'; fit(x, n, bold ? BR : ST, W * 0.9, H * 0.8, H * 0.56); x.globalCompositeOperation = 'destination-out'; for (let i = 0; i < (bold ? 16 : 70); i++) { const a = (i * 61) % 97 / 97, b = (i * 37) % 89 / 89; x.fillRect(a * W, b * H, W * (0.01 + ((i * 7) % 5) * 0.012), 1 + (i % 3)); } x.globalCompositeOperation = 'source-over'; };

/** Vernice in strada davanti a Bielle: dove si lasciano le auto e dove si vendono. */
export const PAINTED = (a: string, b: string): Draw => (x, W, H) => { x.clearRect(0, 0, W, H); x.strokeStyle = x.fillStyle = 'rgba(224,186,62,.9)'; x.lineWidth = H * 0.035; x.strokeRect(H * 0.04, H * 0.04, W - H * 0.08, H * 0.92); x.textAlign = 'center'; fit(x, a, ST, W * 0.88, H * 0.36, H * 0.5); fit(x, b, BR, W * 0.8, H * 0.2, H * 0.78); x.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 260; i++) { const p = ((i * 61) % 97) / 97, q = ((i * 37) % 89) / 89; x.fillRect(p * W, q * H, W * (0.004 + ((i * 7) % 5) * 0.004), 1 + (i % 4)); } x.globalCompositeOperation = 'source-over'; };
const board = (paper: string, ink: string, a: string, b: string): Draw => (x, W, H) => { x.fillStyle = paper; x.fillRect(0, 0, W, H); x.textAlign = 'center'; x.fillStyle = ink; fit(x, a, ST, W, H * 0.5, H * 0.52); fit(x, b, BR, W * 0.92, H * 0.3, H * 0.88); grime(x, W, H, 0.7); };
export const VAULT = board('#5b615a', '#e0b322', 'MEZZAVITA TESORERIA', 'non contiene contanti');
export const SALE = board('#d9d2ba', '#7a1e12', 'VENDESI GARAGE', 'causa decesso'), CAR_SALE = board('#d9d2ba', '#7a1e12', 'VENDESI', 'causa decesso'), HOME = board('#3b4a52', '#d9d2ba', 'CASA', 'più o meno'), LAVA = board('#1f5a4a', '#d8e6b0', 'AUTOLAVAGGIO RADIOATTIVO', 'esci pulito. O luminoso');

/** Insegna dell'autolavaggio: la stessa disegnata due volte, vernice e luce. Le lettere fulminate restano solo nella vernice. */
export const LAVA_NEON = (lit: boolean): Draw => (x, W, H) => {
  x.fillStyle = lit ? '#000' : '#12302b'; x.fillRect(0, 0, W, H); if (!lit) { x.fillStyle = '#c9bd98'; x.fillRect(0, H * 0.7, W, H * 0.3); }
  const t = 'AUTOLAVAGGIO', out = [3, 7, 8]; x.textAlign = 'left'; x.font = `${H * 0.6}px ${ST}`; const k = Math.min(1, (W * 0.92) / x.measureText(t).width); x.font = `${H * 0.6 * k}px ${ST}`; let a = (W - x.measureText(t).width) / 2;
  [...t].forEach((c, i) => { const off = out.includes(i); x.save(); x.translate(a, H * 0.58); if (i === 8) { x.rotate(0.13); x.translate(0, H * 0.02); } if (lit) { if (!off) { x.shadowColor = '#38ff30'; x.shadowBlur = H * 0.07; x.fillStyle = '#a8ff8a'; x.fillText(c, 0, 0); } } else { x.fillStyle = off ? '#4d5b4c' : '#cfe6b4'; x.fillText(c, 0, 0); } x.restore(); a += x.measureText(c).width; });
  if (!lit) { x.textAlign = 'center'; x.fillStyle = '#7a1e12'; fit(x, 'radioattivo: esci pulito, o luminoso', BR, W * 0.96, H * 0.25, H * 0.91); grime(x, W, H, 0.9); }
};
export const LAVA_PRICES: Draw = (x, W, H) => { x.fillStyle = '#d3c9a9'; x.fillRect(0, 0, W, H); x.fillStyle = '#7a1e12'; x.fillRect(0, 0, W, H * 0.2); x.textAlign = 'center'; x.fillStyle = '#e8dfc2'; fit(x, 'LAVAGGI', ST, W, H * 0.15, H * 0.15); x.fillStyle = '#1f1a12'; [['BASE', 'solo la macchia grossa'], ['COMPLETO', 'anche le impronte'], ['LUTTO', 'nero lucido, due candele']].forEach(([a, b], i) => { fit(x, a!, OS, W, H * 0.12, H * (0.35 + i * 0.2)); fit(x, b!, BR, W, H * 0.075, H * (0.43 + i * 0.2)); }); x.fillStyle = '#7a1e12'; fit(x, 'non aprire la bocca', BR, W, H * 0.085, H * 0.95); grime(x, W, H, 0.7); };

/** Insegna del garage al massimo della sua carriera: la matricola, in rosso. */
export const NEON = (lit: boolean): Draw => (x, W, H) => {
  x.fillStyle = lit ? '#000' : '#1a1412'; x.fillRect(0, 0, W, H); x.textAlign = 'center'; const l = (t: string, f: string, h: number, y: number, on: string, off: string, glow: string) => { if (lit) { x.shadowColor = glow; x.shadowBlur = H * 0.08; } x.fillStyle = lit ? on : off; fit(x, t, f, W * 0.86, h, y); x.shadowBlur = 0; };
  l('4471', ST, H * 0.7, H * 0.66, '#ff6a50', '#d9a090', '#ff2a10'); l('casa, più o meno', BR, H * 0.24, H * 0.92, '#ffd58a', '#cdb78a', '#ffa030'); if (!lit) grime(x, W, H, 0.5);
};
/** Targhetta sulla cassaforte. */
export const SAFE: Draw = (x, W, H) => { x.fillStyle = '#9a7430'; x.fillRect(0, 0, W, H); x.strokeStyle = '#3a2810'; x.lineWidth = H * 0.05; x.strokeRect(H * 0.08, H * 0.08, W - H * 0.16, H * 0.84); x.textAlign = 'center'; x.fillStyle = '#2a1c0a'; fit(x, 'QUI RIPOSANO', ST, W * 0.86, H * 0.34, H * 0.48); fit(x, 'i risparmi', BR, W * 0.8, H * 0.32, H * 0.82); };

/** Insegna di Pony Pizzo, vernice e luce: la seconda P non si accende più, e nessuno ha reclamato. */
export const PIZZO_NEON = (lit: boolean): Draw => (x, W, H) => {
  x.fillStyle = lit ? '#000' : '#5c1712'; x.fillRect(0, 0, W, H); if (!lit) { x.fillStyle = '#d9cba6'; x.fillRect(0, H * 0.7, W, H * 0.3); }
  const t = 'PONY PIZZO', out = [5]; x.textAlign = 'left'; x.font = `${H * 0.62}px ${ST}`; const k = Math.min(1, (W * 0.9) / x.measureText(t).width); x.font = `${H * 0.62 * k}px ${ST}`; let a = (W - x.measureText(t).width) / 2;
  [...t].forEach((c, i) => { const off = out.includes(i); if (lit) { if (!off) { x.shadowColor = '#ff3a18'; x.shadowBlur = H * 0.07; x.fillStyle = '#ffb48a'; x.fillText(c, a, H * 0.58); } } else { x.fillStyle = off ? '#7a4a3c' : '#f0d9b0'; x.fillText(c, a, H * 0.58); } a += x.measureText(c).width; });
  if (!lit) { x.textAlign = 'center'; x.fillStyle = '#23402a'; fit(x, 'il pizzo a domicilio', BR, W * 0.9, H * 0.26, H * 0.91); grime(x, W, H, 0.9); }
};
const list = (paper: string, band: string, title: string, rows: [string, string][], foot: string): Draw => (x, W, H) => { x.fillStyle = paper; x.fillRect(0, 0, W, H); x.fillStyle = band; x.fillRect(0, 0, W, H * 0.2); x.textAlign = 'center'; x.fillStyle = '#e8dfc2'; fit(x, title, ST, W, H * 0.15, H * 0.15); x.fillStyle = '#1f1a12'; rows.forEach(([a, b], i) => { fit(x, a, OS, W, H * 0.115, H * (0.35 + i * 0.2)); fit(x, b, BR, W * 0.96, H * 0.08, H * (0.43 + i * 0.2)); }); x.fillStyle = band; fit(x, foot, BR, W * 0.96, H * 0.085, H * 0.95); grime(x, W, H, 0.7); };
export const PIZZO_MENU = list('#ddd2ae', '#7a1e12', 'MENÙ', [['MARGHERITA', 'un avvertimento'], ['DIAVOLA', 'con incendio'], ['QUATTRO STAGIONI', 'rate trimestrali']], 'del calzone non chiedere');
export const PARTS_LIST = list('#c9c2a4', '#2b3a40', 'ARRIVI', [['MOTORE', 'tiepido'], ['PORTIERA', 'finestrino aperto a mano'], ['VOLANTE', 'con guanti compresi']], 'provenienza: sì');
export const PIZZA: Draw = (x, W, H) => { const R = W / 2, c = (a: number, b: number, r: number, f: string) => { x.fillStyle = f; x.beginPath(); x.arc(R + a * R, H / 2 + b * R, r * R, 0, 7); x.fill(); }; x.fillStyle = '#8a5a24'; x.fillRect(0, 0, W, H); c(0, 0, 0.98, '#b87a34'); c(0, 0, 0.84, '#a83018'); c(0, 0, 0.78, '#d8a848'); for (let i = 0; i < 11; i++) { const a = i * 2.4, d = 0.2 + (i % 4) * 0.15; c(Math.cos(a) * d, Math.sin(a) * d, 0.105, '#8c1c12'); } for (let i = 0; i < 7; i++) c(Math.cos(i * 1.7 + 0.5) * 0.45, Math.sin(i * 1.7 + 0.5) * 0.45, 0.04, '#17140c'); grime(x, W, H, 0.7); };
export const PIZZA_BOX: Draw = (x, W, H) => { x.fillStyle = '#c2ab7c'; x.fillRect(0, 0, W, H); x.textAlign = 'center'; x.fillStyle = '#7a1e12'; fit(x, 'PONY PIZZO', ST, W * 0.9, H * 0.3, H * 0.45); fit(x, 'non contare davanti al fattorino', BR, W * 0.9, H * 0.14, H * 0.7); grime(x, W, H, 0.6); };
export const PARTS_SIGN = shop('#2a2f2c', '#e0b322', 'RICAMBI «RECUPERATI»', 'se era tuo, dimostralo', '#d8d2bc', ST);
export const PLATES: Draw = (x, W, H) => { x.fillStyle = '#231d16'; x.fillRect(0, 0, W, H); ['ERA MIA', 'TR0 VAT4', '4B 0RSA', 'N0N S0', 'CH1 L0 SA', 'MAI V1STA', 'IGN 0TO', 'D1 N0TTE'].forEach((t, i) => { const c = i % 2, r = i >> 1; x.save(); x.translate(W * (0.27 + c * 0.47), H * (0.14 + r * 0.24)); x.rotate(((i * 37) % 11 - 5) * 0.012); x.fillStyle = i % 3 ? '#cfc7ad' : '#b79a3c'; x.fillRect(-W * 0.21, -H * 0.085, W * 0.42, H * 0.17); x.textAlign = 'center'; x.fillStyle = '#17140c'; fit(x, t, OS, W * 0.4, H * 0.13, H * 0.045, 0); x.restore(); }); grime(x, W, H, 0.8); };
export const ASIDE = board('#d9d2ba', '#7a1e12', 'PER IL CAPO', 'non annusare');
export const BERTO: Draw = (x, W, H) => { x.fillStyle = '#e8c04a'; x.fillRect(0, 0, W, H); x.textAlign = 'center'; x.fillStyle = '#1c1812'; fit(x, 'BERTO', ST, W * 0.7, H * 0.62, H * 0.6); fit(x, 'a noleggio, parla lui', BR, W * 0.95, H * 0.3, H * 0.9); };
export const RENT_SIGN: Draw = (x, W, H) => { x.fillStyle = '#e8c04a'; x.fillRect(0, 0, W, H); x.textAlign = 'center'; x.fillStyle = '#1c1812'; fit(x, 'AUTONOLEGGIO', ST, W, H * 0.62, H * 0.6); x.fillRect(0, H * 0.7, W, H * 0.3); x.fillStyle = '#e8dfc2'; fit(x, 'il graffio c’è già', BR, W * 0.9, H * 0.26, H * 0.91); grime(x, W, H, 0.35); };
export const RENT_MENU = list('#ddd6bc', '#1c1812', 'TARIFFE', [['UN GIORNO', 'due graffi'], ['UNA SETTIMANA', 'una portiera'], ['PER SEMPRE', 'dipende da te']], 'chilometri illimitati, pazienza no');
export const SCRATCHES = board('#e8dfc2', '#7a1e12', 'CAMPIONARIO GRAFFI', 'scegliere prima di partire');
export const SCRATCH = (n: number): Draw => (x, W, H) => { x.fillStyle = ['#8a2a20', '#27506a', '#8c8a80', '#2f5a3c'][n % 4]!; x.fillRect(0, 0, W, H); x.lineCap = 'round'; for (let i = 0; i <= n * 2; i++) { x.strokeStyle = i % 2 ? '#d8d4c8' : '#3a3630'; x.lineWidth = H * (0.012 + 0.012 * ((i * 5) % 3)); x.beginPath(); x.moveTo(W * (0.12 + ((i * 7) % 5) * 0.05), H * (0.25 + ((i * 3) % 6) * 0.08)); x.quadraticCurveTo(W * 0.5, H * (0.3 + ((i * 5) % 7) * 0.06), W * (0.75 + ((i * 3) % 4) * 0.05), H * (0.3 + ((i * 11) % 6) * 0.07)); x.stroke(); } x.fillStyle = '#e8dfc2'; x.fillRect(W * 0.28, H * 0.76, W * 0.44, H * 0.2); x.fillStyle = '#1c1812'; x.textAlign = 'center'; fit(x, ['$900', '$4.000', '$12.000', 'TUTTA'][n % 4]!, OS, W * 0.42, H * 0.17, H * 0.915); };
/** Finestrino del carro funebre: tende raccolte ai lati, e in mezzo il buio che uno si aspetta. */
export const CURTAIN: Draw = (x, W, H) => { x.fillStyle = '#0a080c'; x.fillRect(0, 0, W, H); for (const s of [0, 1]) for (let i = 0; i < 13; i++) { const k = i / 13, a = s ? W - k * W * 0.46 : k * W * 0.46, w = W * 0.046, d = s ? -1 : 1; x.fillStyle = i % 2 ? '#b9ab92' : '#8d7f6a'; x.beginPath(); x.moveTo(a, 0); x.lineTo(a + w * d, 0); x.quadraticCurveTo(a + w * d - k * W * 0.2 * d, H * 0.45, (s ? W : 0) + d * (W * 0.03 + k * W * 0.1) + w * 0.5 * d, H * 0.62); x.lineTo((s ? W : 0) + d * (W * 0.02 + k * W * 0.16) + w * d, H); x.lineTo((s ? W : 0) + d * k * W * 0.15, H); x.lineTo((s ? W : 0) + d * (W * 0.02 + k * W * 0.1), H * 0.62); x.quadraticCurveTo(a - k * W * 0.2 * d, H * 0.45, a, 0); x.fill(); } x.fillStyle = '#9a7430'; for (const s of [0, 1]) x.fillRect(s ? W * 0.85 : 0, H * 0.6, W * 0.15, H * 0.045); x.fillStyle = '#5a3a6a'; for (let i = 0; i < 16; i++) { x.beginPath(); x.arc((i + 0.5) * W / 16, 0, W / 30, 0, Math.PI); x.fill(); } };
export const HEARSE_PLATE: Draw = (x, W, H) => { x.fillStyle = '#0a080c'; x.fillRect(0, 0, W, H); x.textAlign = 'center'; x.fillStyle = '#c9a24a'; fit(x, 'RIPOSO', ST, W * 0.8, H * 0.6, H * 0.56); fit(x, 'non suonate, tanto non sente', BR, W * 0.9, H * 0.28, H * 0.88); };
