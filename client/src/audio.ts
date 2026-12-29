import { engineRunning, forwardSpeed, type CarState } from '../../sim/car.ts';
import { groundAt, type Leg } from '../../sim/leg.ts';
import type { ModelId } from '../../sim/models.ts';
import { PART, output } from '../../sim/parts.ts';

const VOLUME = 0.5;
/** Escursione della sospensione in un passo della simulazione, in metri, che conta come un colpo. */
const JOLT = 0.03;

/** Voce del motore: la sportiva strilla, il pickup brontola. */
const VOICE: Record<ModelId, number> = { vedova: 1, cavalletta: 1.4, mulo: 0.74 };

/** Sotto questo regime il motore è spento. */
export const ENGINE_OFF = 0.06;

/** Tutti i suoni nascono qui da oscillatori e rumore: nessun campione registrato. */
export class Audio {
  muted = false;
  private context: AudioContext | null = null;
  private master!: GainNode;
  private noise!: AudioBuffer;
  private engine!: {
    low: OscillatorNode;
    high: OscillatorNode;
    filter: BiquadFilterNode;
    gain: GainNode;
  };
  private wind!: Loop;
  private road!: Loop;
  private skid!: Loop;
  private steam!: Loop;
  /** Il motore di chi insegue: uno solo, e si sente quanto è vicino. */
  private rival!: { voice: OscillatorNode; gain: GainNode };
  private horn: { stop: () => void } | null = null;
  private nextRattle = 0;
  private readonly compressions = [0, 0, 0, 0];

  /** I browser lasciano suonare solo dopo un gesto dell'utente. */
  private nextCreak = 0;

  start(): void {
    if (this.context) {
      void this.context.resume();
      return;
    }
    const context = new AudioContext();
    this.context = context;
    this.master = context.createGain();
    this.master.gain.value = this.muted ? 0 : VOLUME;
    const limiter = context.createDynamicsCompressor();
    this.master.connect(limiter).connect(context.destination);

    this.noise = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
    const samples = this.noise.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;

    const [low, high] = [context.createOscillator(), context.createOscillator()];
    low.type = 'sawtooth';
    high.type = 'square';
    const [filter, gain, highGain] = [
      context.createBiquadFilter(),
      context.createGain(),
      context.createGain(),
    ];
    filter.type = 'lowpass';
    gain.gain.value = 0;
    highGain.gain.value = 0.35;
    low.connect(filter);
    high.connect(highGain).connect(filter);
    filter.connect(gain).connect(this.master);
    low.start();
    high.start();
    this.engine = { low, high, filter, gain };
    this.wind = this.loop('bandpass', 500, 0.6);
    this.road = this.loop('lowpass', 240, 0.8);
    this.skid = this.loop('bandpass', 1500, 5);
    this.steam = this.loop('highpass', 3200, 0.7);
    const voice = context.createOscillator();
    const muffler = context.createBiquadFilter();
    const distance = context.createGain();
    voice.type = 'sawtooth';
    muffler.type = 'lowpass';
    muffler.frequency.value = 520;
    distance.gain.value = 0;
    voice.connect(muffler).connect(distance).connect(this.master);
    voice.start();
    this.rival = { voice, gain: distance };
  }

  toggleMute(): void {
    this.muted = !this.muted;
    if (this.context)
      this.master.gain.setTargetAtTime(this.muted ? 0 : VOLUME, this.context.currentTime, 0.05);
  }

  update(car: CarState, leg: Leg, inside: boolean): void {
    if (!this.context) return;
    const now = this.context.currentTime;
    const ease = (param: AudioParam, value: number, time = 0.04) =>
      param.setTargetAtTime(value, now, time);
    const speed = Math.abs(forwardSpeed(car));
    const health = output(car.parts[PART.motore]!);
    const running = engineRunning(car) && car.rpm > ENGINE_OFF;

    // Un motore malandato gira a singhiozzo: la frequenza oscilla e ogni tanto un colpo manca.
    const lump = Math.sin(now * 31) * Math.sin(now * 13.7) * (0.9 - health) * 0.16;
    const pitch = VOICE[car.model] * (24 + 82 * car.rpm) * (1 + lump);
    ease(this.engine.low.frequency, pitch);
    ease(this.engine.high.frequency, pitch * 0.502);
    ease(this.engine.filter.frequency, 190 + 850 * car.rpm + 700 * car.throttle);
    const loud = running && car.misfire <= 0 ? 0.1 + 0.16 * car.throttle : 0;
    ease(this.engine.gain.gain, loud * (inside ? 1 : 1.2), 0.02);

    const { asphalt } = groundAt(leg, car.position[0]!, car.position[2]!);
    const contact = car.wheels.filter((w) => w.contact).length / 4;
    ease(this.wind.gain.gain, Math.min(0.2, speed ** 2 / 3200));
    ease(this.road.gain.gain, contact * Math.min(0.5, speed / 38) * (1.15 - 0.6 * asphalt));
    const slip = Math.max(...car.wheels.map((w) => (w.contact ? w.slip : 0)));
    ease(
      this.skid.gain.gain,
      speed > 2 ? Math.min(0.16, slip * 0.12) * (0.25 + 0.75 * asphalt) : 0,
    );
    ease(this.steam.gain.gain, Math.min(0.09, Math.max(0, car.heat - 0.72) * 0.22), 0.2);

    // La lamiera suona solo quando una ruota prende davvero un colpo, e più forte se è lenta.
    let jolt = 0;
    car.wheels.forEach((wheel, i) => {
      jolt = Math.max(jolt, Math.abs(wheel.compression - this.compressions[i]!));
      this.compressions[i] = wheel.compression;
    });
    const loose = 1 - car.parts[PART.carrozzeria]!.health;
    if (jolt > JOLT && speed > 3 && now > this.nextRattle) {
      this.nextRattle = now + 0.18;
      const strength = Math.min(1, jolt / (4 * JOLT));
      this.burst('lowpass', 260 + 160 * loose, strength * (0.1 + 0.22 * loose), 0.13);
    }
  }

  /** `distance` in metri, null se nessuno insegue. */
  setRival(car: CarState, distance: number | null): void {
    if (!this.context) return;
    const now = this.context.currentTime;
    const loud = distance === null ? 0 : 0.3 / (1 + (distance / 9) ** 1.6);
    this.rival.gain.gain.setTargetAtTime(loud, now, 0.08);
    this.rival.voice.frequency.setTargetAtTime(VOICE[car.model] * (30 + 78 * car.rpm), now, 0.05);
  }

  silence(): void {
    if (!this.context) return;
    for (const { gain } of [this.engine, this.wind, this.road, this.skid, this.steam, this.rival])
      gain.gain.setTargetAtTime(0, this.context.currentTime, 0.1);
  }

  hit(force: number): void {
    this.burst('lowpass', 420, 0.5 * (0.35 + force), 0.28);
    this.tone('sine', 120, 38, 0.6 * (0.3 + force), 0.25);
    this.clank(0.2 * (0.4 + force), 700);
    this.clank(0.14 * (0.4 + force), 1650, 0.06);
  }

  landing(force: number): void {
    this.tone('sine', 85, 34, 0.35 + 0.4 * force, 0.22);
    this.clank(0.08, 1200, 0.03);
  }

  backfire(): void {
    this.burst('lowpass', 1300, 0.75, 0.12);
    this.tone('square', 95, 40, 0.3, 0.1);
  }

  stall(): void {
    this.tone('sawtooth', 70, 18, 0.25, 0.6);
  }

  gearSlip(): void {
    for (let i = 0; i < 7; i++) this.burst('bandpass', 1900 + i * 90, 0.16, 0.035, i * 0.045);
  }

  puncture(): void {
    this.burst('lowpass', 2400, 0.8, 0.07);
    this.burst('highpass', 2600, 0.3, 1.1, 0.05);
  }

  partLost(): void {
    [900, 1500, 620, 1150].forEach((f, i) => this.clank(0.22 - i * 0.04, f, i * 0.17));
  }

  /** Motorino d'avviamento: un lamento a scatti. */
  crank(seconds: number): void {
    for (let t = 0; t < seconds; t += 0.13) {
      this.tone('sawtooth', 62, 48, 0.2, 0.11, t);
      this.burst('lowpass', 480, 0.12, 0.06, t);
    }
  }

  started(): void {
    this.burst('lowpass', 900, 0.4, 0.16);
    this.tone('sawtooth', 45, 80, 0.25, 0.3);
  }

  noStart(): void {
    this.tone('sawtooth', 50, 22, 0.2, 0.35);
    this.clank(0.08, 420, 0.3);
  }

  /** Un pezzo che smette di esserlo. */
  scrapped(): void {
    this.burst('lowpass', 700, 0.4, 0.14);
    [620, 990, 1480, 2100].forEach((f, i) => this.clank(0.14, f, 0.05 + i * 0.07));
  }

  coins(): void {
    [2100, 2650, 2380, 2900].forEach((f, i) => this.clank(0.09, f, i * 0.06));
  }

  /** Una battuta di un cliente: un borbottio, non una voce. */
  mumble(syllables: number): void {
    for (let i = 0; i < syllables; i++) {
      const pitch = 120 + 50 * Math.random();
      this.tone('triangle', pitch, pitch * (0.8 + 0.4 * Math.random()), 0.09, 0.09, i * 0.1);
    }
  }

  /** Un rivetto che entra. */
  rivet(): void {
    this.burst('highpass', 1800, 0.22, 0.05);
    this.clank(0.1, 2300, 0.03);
  }

  /** Un rivetto sparato. Da lontano è solo uno schiocco. */
  shot(mine: boolean): void {
    this.burst('highpass', mine ? 900 : 1500, mine ? 0.4 : 0.2, 0.07);
    this.tone('square', mine ? 210 : 320, 70, mine ? 0.16 : 0.07, 0.07);
  }

  /** Un rivetto che arriva sulla lamiera di qualcuno. */
  struck(near: boolean): void {
    this.clank(near ? 0.2 : 0.12, 1250 + 700 * Math.random());
    if (near) this.tone('sine', 170, 60, 0.3, 0.12);
  }

  /** L'arpione che parte: molla, sibilo, ferro. */
  harpoon(mine: boolean): void {
    const loud = mine ? 1 : 0.6;
    this.tone('sawtooth', 130, 60, 0.22 * loud, 0.12);
    this.burst('bandpass', 2200, 0.3 * loud, 0.22);
    this.clank(0.16 * loud, 880, 0.14);
  }

  /** Un cavo che si spezza, o che qualcuno ha spezzato. */
  snapped(): void {
    this.tone('triangle', 900, 190, 0.3, 0.3);
    this.burst('highpass', 1600, 0.35, 0.09);
  }

  /** Lamento del cavo: più tira, più è acuto. Si guida guardando la strada, quindi si ascolta. */
  setStrain(tension: number): void {
    if (!this.context || tension < 0.12) return;
    const now = this.context.currentTime;
    if (now < this.nextCreak) return;
    this.nextCreak = now + 0.16 - 0.08 * Math.min(1, tension);
    const pitch = 160 + 420 * Math.min(1.2, tension);
    this.tone('sawtooth', pitch, pitch * 1.08, 0.03 + 0.05 * tension, 0.07);
  }

  /** Megafono: autorità presunta. */
  megaphone(): void {
    this.tone('square', 740, 720, 0.07, 0.16);
    this.tone('square', 560, 540, 0.07, 0.3, 0.2);
    for (let i = 0; i < 9; i++) {
      const pitch = 170 + 70 * Math.random();
      this.tone('sawtooth', pitch, pitch * 0.85, 0.05, 0.09, 0.55 + i * 0.11);
    }
  }

  /** Un pezzo preso o posato. */
  handle(): void {
    this.burst('lowpass', 520, 0.3, 0.09);
    this.clank(0.05, 640, 0.02);
  }

  /** Una passata di chiave inglese. */
  wrench(): void {
    this.burst('bandpass', 1300, 0.2, 0.07);
    this.tone('triangle', 240, 170, 0.1, 0.09);
  }

  mounted(): void {
    this.tone('sine', 130, 55, 0.5, 0.16);
    this.clank(0.2, 560, 0.03);
  }

  unmounted(): void {
    this.clank(0.16, 760);
    this.tone('sine', 90, 60, 0.25, 0.12, 0.08);
  }

  repaired(): void {
    this.clank(0.22, 880);
    this.clank(0.2, 1320, 0.12);
  }

  setHorn(on: boolean): void {
    if (!this.context || on === !!this.horn) return;
    if (!on) {
      this.horn?.stop();
      this.horn = null;
      return;
    }
    // Due trombe che non vanno d'accordo.
    const { context } = this;
    const gain = context.createGain();
    gain.gain.value = 0.11;
    gain.connect(this.master);
    const reeds = [311, 382].map((frequency) => {
      const reed = context.createOscillator();
      reed.type = 'sawtooth';
      reed.frequency.setValueAtTime(frequency * 0.8, context.currentTime);
      reed.frequency.exponentialRampToValueAtTime(frequency, context.currentTime + 0.09);
      reed.connect(gain);
      reed.start();
      return reed;
    });
    this.horn = {
      stop: () => {
        const end = context.currentTime + 0.12;
        for (const reed of reeds) {
          reed.frequency.exponentialRampToValueAtTime(140, end);
          reed.stop(end);
        }
        gain.gain.linearRampToValueAtTime(0, end);
      },
    };
  }

  /** Interferenza prima di una comunicazione dell'ufficio recupero crediti. */
  radio(): void {
    this.burst('bandpass', 1700, 0.16, 0.35);
    this.tone('square', 880, 880, 0.035, 0.09, 0.3);
    this.tone('square', 660, 660, 0.035, 0.12, 0.42);
  }

  private loop(type: BiquadFilterType, frequency: number, q: number): Loop {
    const context = this.context!;
    const source = context.createBufferSource();
    source.buffer = this.noise;
    source.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    filter.Q.value = q;
    const gain = context.createGain();
    gain.gain.value = 0;
    source.connect(filter).connect(gain).connect(this.master);
    source.start(0, Math.random());
    return { gain };
  }

  private envelope(volume: number, length: number, delay: number) {
    const context = this.context!;
    const start = context.currentTime + delay;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0, context.currentTime);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.0005, start + length);
    gain.connect(this.master);
    return { gain, start, end: start + length };
  }

  private burst(
    type: BiquadFilterType,
    frequency: number,
    volume: number,
    length: number,
    delay = 0,
  ) {
    if (!this.context) return;
    const { gain, start, end } = this.envelope(volume, length, delay);
    const source = this.context.createBufferSource();
    source.buffer = this.noise;
    source.loop = true;
    const filter = this.context.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    source.connect(filter).connect(gain);
    source.start(start, Math.random());
    source.stop(end);
  }

  private tone(
    type: OscillatorType,
    from: number,
    to: number,
    volume: number,
    length: number,
    delay = 0,
  ) {
    if (!this.context) return;
    const { gain, start, end } = this.envelope(volume, length, delay);
    const source = this.context.createOscillator();
    source.type = type;
    source.frequency.setValueAtTime(from, start);
    source.frequency.exponentialRampToValueAtTime(to, end);
    source.connect(gain);
    source.start(start);
    source.stop(end);
  }

  /** Lamiera: tre parziali che non stanno in nessuna scala. */
  private clank(volume: number, frequency: number, delay = 0): void {
    for (const [ratio, level] of [
      [1, 1],
      [1.51, 0.6],
      [2.83, 0.35],
    ])
      this.tone(
        'triangle',
        frequency * ratio,
        frequency * ratio * 0.985,
        volume * level,
        0.16 / ratio,
        delay,
      );
  }
}

interface Loop {
  gain: GainNode;
}
