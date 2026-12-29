import { FLAWS, GEAR_TEXT, HABITS, MODEL_TEXT, condition, nameOf } from './lines.ts';
import type { CarState } from '../../sim/car.ts';
import { PLACES, gearMass, gearName, gearSpec, isGear } from '../../sim/gear.ts';
import { MODELS } from '../../sim/models.ts';
import { PARTS, type Part } from '../../sim/parts.ts';
import type { Career, Bazaar } from '../../sim/trade.ts';
import { CLIENTS, debtOf } from '../../sim/trade.ts';
import { carValue, partValue } from '../../sim/value.ts';
import { compare, fame, money, type Dialogue } from './conversation.ts';
import { CLIENT_TEXT } from './tradeLines.ts';
import type { Measurement } from './measure.ts';
import { QUALITIES, type QualityId } from './render/quality.ts';

export interface HudState {
  connection: string;
  visitors: number;
  quality: QualityId;
  fps: number;
  gamepad: string;
  fly: boolean;
  muted: boolean;
}

function element(tag: string, className: string, parent: Element): HTMLElement {
  const node = document.createElement(tag);
  node.className = className;
  parent.append(node);
  return node;
}

/**
 * AGPL, sezione 13: chi gioca può avere i sorgenti. Chi pubblica una versione modificata deve far
 * puntare questo indirizzo ai propri.
 */
const SOURCE_URL = 'https://github.com/MrGuybrushT/vendesi-causa-decesso';

const KEYS: [string, string][] = [
  ['WASD', 'camminare, guidare'],
  ['Clic o E', 'prendere, montare, salire'],
  ['Clic destro o Q', 'esaminare un pezzo'],
  ['Spazio', 'freno a mano'],
  ['Clic o C', 'alla guida: sparare rivetti dove si guarda'],
  ['Clic destro o F', 'alla guida: arpione. Aggancia e tira da solo, a noi tocca frenare'],
  ['X', 'alla guida: accendere o spegnere il motore'],
  ['R', 'da fermi: rattoppare. Al banco: riparare'],
  ['X al banco', 'smantellare il pezzo in rivetti'],
  ['G', 'mettere nel bagagliaio, o tirare fuori'],
  ['Tab', 'libretto dell’auto'],
  ['V', 'vista da fuori'],
  ['B', 'clacson'],
  ['T (premuto)', 'carro attrezzi fino al bazar, a debito'],
  ['N', 'giorno o notte'],
  ['U', 'audio'],
  ['1 2 3', 'risposte, oppure livello grafico'],
  ['M / H', 'misurare / nascondere i testi'],
];

export interface Panel {
  title: string;
  lines: string[];
  action: string;
}

/** Testi sopra la scena. */
export class Hud {
  private readonly root: HTMLElement;
  private readonly curtain: HTMLElement;
  private readonly loading: HTMLElement;
  private readonly intro: HTMLElement;
  private readonly status: HTMLElement;
  private readonly message: HTMLElement;
  private readonly results: HTMLElement;
  private readonly subtitle: HTMLElement;
  private readonly prompt: HTMLElement;
  private readonly booklet: HTMLElement;
  private readonly panel: HTMLElement;
  private readonly reticle: HTMLElement;
  private readonly card: HTMLElement;
  private readonly purse: HTMLElement;
  private readonly talk: HTMLElement;
  private readonly hit: HTMLElement;
  private readonly pointer: HTMLElement;
  private hitUntil = 0;
  private talkKey = '';
  private cardKey = '';
  private subtitleUntil = 0;
  private promptText = '';

  constructor(root: HTMLElement) {
    this.root = root;
    this.curtain = element('div', 'sipario', root);
    this.loading = element('div', 'caricamento', root);
    this.loading.textContent = 'Si arrugginiscono i rottami…';
    this.intro = element('div', 'introduzione', root);
    this.intro.hidden = true;
    element('h1', '', this.intro).textContent = 'Vendesi Causa Decesso';
    element('p', '', this.intro).textContent =
      'Il bazar è in fondo alla strada, i pezzi dell’auto un po’ dappertutto. Il passeggero non ha fretta.';
    const list = element('dl', '', this.intro);
    for (const [key, action] of KEYS) {
      element('dt', '', list).textContent = key;
      element('dd', '', list).textContent = action;
    }
    element('p', 'invito', this.intro).textContent = 'Clic sulla scena per partire';
    const source = element('p', 'sorgente', this.intro);
    source.textContent = 'Software libero, licenza AGPL-3.0: ';
    const link = element('a', '', source) as HTMLAnchorElement;
    link.textContent = 'codice sorgente';
    link.href = SOURCE_URL;
    link.target = '_blank';
    link.rel = 'noopener';
    this.status = element('div', 'stato', root);
    this.message = element('div', 'messaggio', root);
    this.message.setAttribute('role', 'status');
    this.booklet = element('div', 'libretto', root);
    this.booklet.hidden = true;
    this.panel = element('div', 'arrivo', root);
    this.panel.hidden = true;
    this.reticle = element('div', 'mirino', root);
    this.reticle.hidden = true;
    this.hit = element('div', 'colpito', root);
    this.pointer = element('div', 'freccia', root);
    this.pointer.hidden = true;
    this.card = element('div', 'scheda', root);
    this.card.hidden = true;
    this.purse = element('div', 'borsa', root);
    this.talk = element('div', 'dialogo', root);
    this.talk.hidden = true;
    const bottom = element('div', 'fondo', root);
    this.subtitle = element('div', 'sottotitolo', bottom);
    this.subtitle.setAttribute('role', 'log');
    this.prompt = element('div', 'suggerimento', bottom);
    this.results = element('div', 'risultati', root);
    this.results.hidden = true;
  }

  /** Il server non ha ancora mandato la partita. */
  waiting(connection: string): void {
    this.loading.textContent = CONNECTION_TEXT[connection] ?? 'Si arrugginiscono i rottami…';
  }

  ready(): void {
    this.loading.remove();
    this.intro.hidden = false;
  }

  fail(text: string): void {
    this.loading.textContent = text;
  }

  get introVisible(): boolean {
    return !this.intro.hidden;
  }

  setIntroVisible(visible: boolean): void {
    this.intro.hidden = !visible;
  }

  toggle(): void {
    this.root.classList.toggle('nascosta');
  }

  setMessage(text: string): void {
    this.message.textContent = text;
  }

  /** Mostra una battuta per il tempo che serve a leggerla. */
  say(text: string, speaker: 'narratore' | 'radio' = 'narratore'): void {
    this.subtitle.textContent = text;
    this.subtitle.dataset.voce = speaker;
    this.subtitleUntil = performance.now() + 2200 + text.length * 55;
  }

  get speaking(): boolean {
    return performance.now() < this.subtitleUntil;
  }

  /** Suggerimento e avanzamento (0-1) dell'azione tenuta premuta. */
  setPrompt(text: string, progress = 0): void {
    if (text !== this.promptText) this.prompt.textContent = this.promptText = text;
    this.prompt.style.setProperty('--avanzamento', `${Math.round(progress * 100)}%`);
    if (!this.speaking && this.subtitle.textContent) this.subtitle.textContent = '';
  }

  /** Punto al centro dello schermo: vuoto se non c'è niente da toccare, null per nasconderlo. */
  setReticle(active: boolean | null): void {
    if (this.hit.textContent && performance.now() > this.hitUntil) this.hit.textContent = '';
    this.reticle.hidden = active === null;
    this.reticle.classList.toggle('attivo', !!active);
  }

  /** Freccia verso qualcosa da guardare: posizione sullo schermo da −1 a 1, null per toglierla. */
  setPointer(pointer: { x: number; y: number; text: string } | null): void {
    this.pointer.hidden = !pointer;
    if (!pointer) return;
    this.pointer.textContent = pointer.text;
    this.pointer.style.left = `${50 + 50 * pointer.x}%`;
    this.pointer.style.top = `${50 - 50 * pointer.y}%`;
  }

  /** Che cosa ha preso l'ultimo colpo, accanto al mirino. */
  setHit(text: string, milliseconds = 900): void {
    this.hit.textContent = text;
    this.hitUntil = performance.now() + milliseconds;
  }

  /**
   * Cartellino del pezzo in mano o sotto gli occhi: stato, valore e, se è smontato, confronto con
   * quello sull'auto (`mounted`).
   */
  setCard(index: number, part: Part | null, mounted: Part | null, bazaar: Bazaar): void {
    const value = part ? partValue(part, index) : 0;
    const gain = mounted ? value - partValue(mounted, index) : 0;
    const wanted = part ? wantedBy(index, part, bazaar) : '';
    const key = part
      ? [
          index,
          part.fit,
          part.flaw,
          part.known,
          condition(part.health),
          part.patched,
          value,
          gain,
          wanted,
        ]
          .concat(mounted ? [mounted.missing, mounted.fit, mounted.known] : [])
          .join(' ')
      : '';
    if (key === this.cardKey) return;
    this.cardKey = key;
    this.card.hidden = !part;
    this.card.replaceChildren();
    if (!part) return;
    element('h2', '', this.card).textContent = nameOf(index, part);
    element('p', 'valore', this.card).textContent = part.known
      ? `Vale ${money(value)} crediti`
      : `Varrebbe ${money(value)} crediti, se è sano`;
    if (mounted) {
      const line = element('p', gain > 0 ? 'meglio' : gain < 0 ? 'peggio' : '', this.card);
      line.textContent = mounted.missing
        ? `+${money(gain)}: sull’auto quel posto è vuoto`
        : `${gain > 0 ? '+' : gain < 0 ? '−' : ''}${compareLine(gain, mounted, index)}`;
    }
    element('p', '', this.card).textContent = part.known
      ? condition(part.health)
      : 'Mai esaminato. Q premuto: guardarci dentro';
    if (wanted) element('p', '', this.card).textContent = `Prossimi clienti: ${wanted}`;
    if (!part.known) return;
    if (isGear(index)) {
      const { use, fake } = GEAR_TEXT[gearName(index)];
      const { mass } = gearSpec(index);
      element('p', part.flaw ? 'difetto' : '', this.card).textContent = part.flaw ? fake! : use;
      if (part.flaw) element('p', '', this.card).textContent = 'Il cliente la paga come vera.';
      element('p', '', this.card).textContent = `Pesa ${mass} kg`;
      return;
    }
    const name = PARTS[index]!;
    if (part.flaw) element('p', 'difetto', this.card).textContent = FLAWS[name];
    if (part.fit === 2) element('p', '', this.card).textContent = HABITS[name];
    if (part.patched) element('p', '', this.card).textContent = 'Tenuto insieme dai rivetti.';
  }

  /** Soldi e rivetti, sempre in vista: sono le due cose che mancano. */
  setPurse(career: Career, car: CarState, stored: number, sold: boolean): void {
    const text = [
      `${money(career.credits)} crediti`,
      `${car.rivets} rivetti`,
      `Bagagliaio ${stored} di ${MODELS[car.model].boot.length}`,
      `Debito ${money(debtOf(career))}`,
      sold ? 'Auto venduta' : `Valore dell’auto ${money(carValue(car))}`,
    ].join(' · ');
    if (this.purse.textContent !== text) this.purse.textContent = text;
  }

  /** Conversazione in corso, con la risposta `selected` evidenziata. */
  setTalk(dialogue: Dialogue | null, selected = 0): void {
    const key = dialogue ? `${dialogue.key} ${dialogue.options.join('|')} ${selected}` : '';
    if (key === this.talkKey) return;
    this.talkKey = key;
    this.talk.hidden = !dialogue;
    this.talk.replaceChildren();
    if (!dialogue) return;
    const { speaker, patience, text, options } = dialogue;
    const title = element('h2', '', this.talk);
    title.textContent = speaker;
    if (patience !== null)
      element('p', 'pazienza', this.talk).textContent = `Pazienza: ${Math.max(0, patience)}`;
    element('p', 'battuta', this.talk).textContent = text;
    const list = element('ol', '', this.talk);
    options.forEach((option, i) => {
      const row = element('li', i === selected ? 'scelta' : '', list);
      row.textContent = option;
    });
  }

  get bookletOpen(): boolean {
    return !this.booklet.hidden;
  }

  toggleBooklet(): void {
    this.booklet.hidden = !this.booklet.hidden;
  }

  updateBooklet(car: CarState, career: Career, bazaar: Bazaar): void {
    if (this.booklet.hidden) return;
    this.booklet.replaceChildren();
    const { name: model, trait } = MODEL_TEXT[car.model];
    element('h2', '', this.booklet).textContent = `Libretto: ${model}`;
    element('p', '', this.booklet).textContent =
      `Auto ${trait}. Valore apparente: ${money(carValue(car))} crediti`;
    const table = element('table', '', this.booklet);
    PARTS.forEach((_, i) => {
      const { health, known, missing, flaw } = car.parts[i]!;
      const row = element('tr', '', table);
      const bad = missing || (known && health < 0.25);
      const doubtful = known && (health < 0.5 || flaw);
      row.dataset.stato = bad ? 'grave' : doubtful ? 'guasto' : '';
      element('td', '', row).textContent = nameOf(i, car.parts[i]!);
      element('td', '', row).textContent = missing
        ? 'Manca'
        : known
          ? condition(health)
          : 'Da esaminare';
      element('td', 'cifra', row).textContent = missing ? '0' : money(partValue(car.parts[i]!, i));
    });
    car.extras.forEach((gear, place) => {
      if (!gear) return;
      const row = element('tr', '', table);
      row.dataset.stato = gear.state.known && gear.state.flaw ? 'guasto' : '';
      element('td', '', row).textContent = nameOf(gear.part, gear.state);
      element('td', '', row).textContent = PLACE_TEXT[PLACES[place]!];
      element('td', 'cifra', row).textContent = money(partValue(gear.state, gear.part));
    });
    element('p', '', this.booklet).textContent =
      `Accessori: ${gearMass(car)} kg in più. Chi compra l’auto compra tutto questo; il bagagliaio resta a noi.`;
    element('p', '', this.booklet).textContent =
      `Reputazione: ${fame(career.reputation).toLowerCase()} (${career.reputation})`;
    element('h2', '', this.booklet).textContent = 'Clienti al bazar';
    const clients = element('table', 'clienti', this.booklet);
    for (const { id, gone } of bazaar.clients) {
      const row = element('tr', '', clients);
      element('td', '', row).textContent = CLIENT_TEXT[id].name;
      element('td', '', row).textContent = gone
        ? 'Andato'
        : `${CLIENT_TEXT[id].need}. Impazzisce per: ${GEAR_TEXT[CLIENTS[id].fancies].name.toLowerCase()}`;
    }
  }

  /** Un battito di ciglia: il tempo che il mondo cambi alle spalle di chi guarda. */
  blink(): void {
    this.curtain.classList.remove('chiuso');
    void this.curtain.offsetWidth;
    this.curtain.classList.add('chiuso');
  }

  setPanel(panel: Panel | null): void {
    this.panel.hidden = !panel;
    this.panel.replaceChildren();
    if (!panel) return;
    element('h2', '', this.panel).textContent = panel.title;
    for (const line of panel.lines) element('p', '', this.panel).textContent = line;
    element('p', 'invito', this.panel).textContent = panel.action;
  }

  update(s: HudState): void {
    this.status.textContent = [
      s.connection === 'collegato'
        ? s.visitors > 1
          ? `${s.visitors} persone`
          : ''
        : CONNECTION_TEXT[s.connection],
      `${QUALITIES[s.quality].name}, ${Math.round(s.fps)} fotogrammi al secondo`,
      s.gamepad,
      s.muted ? 'Audio spento' : '',
      s.fly ? 'In volo' : '',
    ]
      .filter(Boolean)
      .join('\n');
  }

  showResults(result: Measurement, saved: string): void {
    this.results.replaceChildren();
    this.results.hidden = false;
    element('h2', '', this.results).textContent = 'Referto';
    const table = element('table', '', this.results);
    const row = (tag: 'th' | 'td', cells: (string | number)[]) => {
      const tr = element('tr', '', table);
      for (const cell of cells) element(tag, '', tr).textContent = String(cell);
    };
    row('th', ['Livello', 'Luogo', 'Fotogrammi/s', 'P95 ms', 'Costo ms']);
    for (const p of result.prove)
      row('td', [
        QUALITIES[p.livello].name,
        `${p.luogo}, ${p.momento}`,
        p.fps,
        p.fotogrammaP95,
        p.costoFotogramma,
      ]);
    element('p', '', this.results).textContent = saved;
    const close = element('button', '', this.results);
    close.textContent = 'Chiudi';
    close.addEventListener('click', () => (this.results.hidden = true));
  }
}

const PLACE_TEXT = {
  cofano: 'Davanti a chi guida',
  davanti: 'Sul muso',
  dietro: 'In coda',
  sinistra: 'Lato guida',
  destra: 'Lato passeggero',
  tetto: 'Sul tetto',
} as const;

/** Confronto col pezzo montato, con il suo nome. */
function compareLine(gain: number, mounted: Part, index: number): string {
  const name = nameOf(index, mounted);
  const text = compare(gain);
  return `${text.charAt(0).toUpperCase()}${text.slice(1)} (${name}${mounted.known ? '' : ', mai esaminato'})`;
}

/** I clienti del prossimo bazar a cui quel pezzo interessa. */
function wantedBy(index: number, part: Part, bazaar: Bazaar): string {
  if (bazaar.sold) return '';
  if (isGear(index))
    return bazaar.clients
      .filter(({ id, gone }) => !gone && CLIENTS[id].fancies === gearName(index))
      .map(({ id }) => `${CLIENT_TEXT[id].name} (la paga di più)`)
      .join(', ');
  const name = PARTS[index]!;
  return bazaar.clients
    .filter(({ id, gone }) => !gone && CLIENTS[id].wants.includes(name))
    .map(({ id }) => {
      const { likes, backwards } = CLIENTS[id];
      const note = backwards
        ? ' (lo vuole rotto)'
        : likes?.[name] === undefined
          ? ''
          : likes[name] === part.fit
            ? ' (cerca proprio questo)'
            : ' (ne cerca un altro tipo)';
      return CLIENT_TEXT[id].name + note;
    })
    .join(', ');
}

const CONNECTION_TEXT: Record<string, string> = {
  connessione: 'Il server non risponde, si riprova…',
  pieno: 'Tutti i posti occupati, si aspetta…',
  versione: 'Versione diversa dal server: ricaricare la pagina',
};
