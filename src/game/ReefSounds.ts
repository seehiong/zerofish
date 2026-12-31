import { GameAudio } from '../../vendor/seahill-engine/index.js';

/**
 * ZeroFish's sounds, from the rendered `seahill_sfx/zerofish` OGG files. Effects and dance music are
 * synthesized instead while a file loads, and on browsers that cannot decode OGG, such as older iPhones.
 */
export type BgmTrack = 'menu' | 'reef' | 'boss';

/** One synthesized note. Times are in seconds from its start. */
interface Note {
  type: OscillatorType;
  /** Pitches in Hz to glide through, each with the time it is reached. */
  pitch: [hz: number, at: number][];
  peak: number;
  length: number;
  start?: number;
  attack?: number;
  lowpass?: number;
}

interface Effect {
  takes: number;
  volume: number;
  notes: Note[];
}

/** The same note at several pitches, one after the other. */
const run = (step: number, pitches: number[], note: Omit<Note, 'pitch' | 'start'>): Note[] =>
  pitches.map((hz, i) => ({ ...note, pitch: [[hz, 0]], start: i * step }));

const EFFECTS = {
  select: { takes: 2, volume: 0.55, notes: [{ type: 'triangle', pitch: [[520, 0], [680, 0.065]], peak: 0.11, attack: 0.01, length: 0.09 }] },
  match: {
    takes: 2,
    volume: 0.68,
    notes: run(0.045, [523.25, 659.25, 783.99, 1046.5], { type: 'triangle', peak: 0.11, attack: 0.015, length: 0.24 })
      .map((note, i) => (i === 3 ? { ...note, type: 'sine' } : note)),
  },
  sonar_blast: { takes: 1, volume: 0.78, notes: [{ type: 'sine', pitch: [[1180, 0], [290, 0.52]], peak: 0.18, attack: 0.02, length: 0.56 }] },
  mismatch: {
    takes: 2,
    volume: 0.62,
    notes: [
      { type: 'sawtooth', pitch: [[250, 0], [205, 0.11]], peak: 0.14, attack: 0.012, length: 0.11, lowpass: 1150 },
      { type: 'sawtooth', pitch: [[190, 0], [132, 0.17]], peak: 0.14, attack: 0.012, length: 0.17, lowpass: 1150, start: 0.125 },
    ],
  },
  shield_block: { takes: 2, volume: 0.68, notes: [{ type: 'sine', pitch: [[880, 0], [340, 0.2]], peak: 0.14, length: 0.22 }] },
  life_lost: {
    takes: 1,
    volume: 0.72,
    notes: [
      { type: 'sawtooth', pitch: [[160, 0], [104, 0.22]], peak: 0.12, length: 0.24 },
      { type: 'sawtooth', pitch: [[118, 0], [76.7, 0.22]], peak: 0.12, length: 0.24, start: 0.1 },
    ],
  },
  reshuffle: { takes: 1, volume: 0.58, notes: run(0.055, [330, 392, 493.88, 587.33, 659.25], { type: 'sine', peak: 0.07, length: 0.16 }) },
  victory: {
    takes: 1,
    volume: 0.76,
    notes: run(0.08, [523.25, 659.25, 783.99, 1046.5, 1318.5], { type: 'triangle', peak: 0.12, attack: 0.02, length: 0.55 }),
  },
  game_over: { takes: 1, volume: 0.7, notes: run(0.14, [392, 349.23, 311.13, 261.63], { type: 'triangle', peak: 0.11, length: 0.35 }) },
  koi_bonus: { takes: 1, volume: 0.72, notes: run(0.04, [659.25, 880, 1174.66, 1567.98], { type: 'sine', peak: 0.11, attack: 0.012, length: 0.28 }) },
  boss_intro: {
    takes: 1,
    volume: 0.78,
    notes: [
      { type: 'sawtooth', pitch: [[98, 0], [80.36, 0.72]], peak: 0.11, attack: 0.08, length: 0.78 },
      { type: 'triangle', pitch: [[130.81, 0], [107.26, 0.72]], peak: 0.09, attack: 0.08, length: 0.78 },
    ],
  },
  boss_hit: { takes: 2, volume: 0.72, notes: [{ type: 'sawtooth', pitch: [[280, 0], [85, 0.22]], peak: 0.14, length: 0.25 }] },
  boss_scramble: { takes: 1, volume: 0.68, notes: [{ type: 'triangle', pitch: [[440, 0], [240, 0.14], [520, 0.28]], peak: 0.1, length: 0.32 }] },
  boss_defeat: {
    takes: 1,
    volume: 0.8,
    notes: run(0.065, [392, 523.25, 659.25, 783.99, 1046.5, 1318.5], { type: 'triangle', peak: 0.13, attack: 0.02, length: 0.62 })
      .map((note, i) => (i % 2 ? { ...note, type: 'sine' } : note)),
  },
} satisfies Record<string, Effect>;

export type EffectName = keyof typeof EFFECTS;

/** Synthesized dance music, in half beats. 0 is a rest. */
const DANCES = [
  {
    bpm: 132,
    melody: [523.25, 659.25, 783.99, 659.25, 880, 783.99, 659.25, 587.33, 523.25, 659.25, 783.99, 1046.5, 880, 783.99, 659.25, 0],
    bass: [130.81, 0, 196, 0, 174.61, 0, 196, 0, 130.81, 0, 196, 0, 146.83, 0, 196, 0],
  },
  {
    bpm: 138,
    melody: [587.33, 739.99, 880, 1174.66, 987.77, 880, 739.99, 659.25, 587.33, 0, 739.99, 880, 987.77, 880, 739.99, 0],
    bass: [146.83, 0, 220, 0, 196, 0, 220, 0, 146.83, 0, 185, 0, 196, 0, 220, 0],
  },
  {
    bpm: 126,
    melody: [659.25, 783.99, 987.77, 783.99, 1046.5, 987.77, 783.99, 659.25, 587.33, 659.25, 783.99, 987.77, 783.99, 659.25, 523.25, 0],
    bass: [164.81, 0, 196, 0, 130.81, 0, 196, 0, 146.83, 0, 196, 0, 130.81, 0, 196, 0],
  },
];

const BGM = { volume: 0.28, fade: 0.45 };
const DANCE = { volume: 0.36, fade: 0.45 };
const AMBIENCE = { volume: 0.14, fade: 0.8 };

const audioUrl = (file: string) => `${import.meta.env.BASE_URL}audio/${file}.ogg`;

export class ReefSounds {
  private readonly audio = new GameAudio({
    sounds: {
      ...Object.fromEntries(Object.entries(EFFECTS).map(([name, { takes }]) =>
        [name, Array.from({ length: takes }, (_, take) => audioUrl(`sfx/${name}_${take}`))])),
      ...Object.fromEntries(['menu_0', 'reef_0', 'reef_1', 'boss_0', 'dance_0', 'dance_1', 'dance_2'].map((name) =>
        [name, audioUrl(`bgm/${name}`)])),
      underwater: audioUrl('ambience/underwater_0'),
    },
  });
  /** The background music to go back to after a dance. */
  private bgm: string | null = null;
  private dance: number | null = null;
  private danceTimer: number | undefined;

  constructor() {
    void this.audio.preload();
  }

  get muted(): boolean { return this.audio.muted; }
  set muted(muted: boolean) { this.audio.muted = muted; }

  /** Silences everything, and carries on from the same place afterwards. */
  set paused(paused: boolean) { this.audio.paused = paused; }

  public play(name: EffectName, rate = 1): void {
    const effect: Effect = EFFECTS[name];
    if (this.audio.play(name, { volume: effect.volume, rate })) return;
    effect.notes.forEach((note) => this.playNote(note, rate));
  }

  /** The match sound, higher for each step of a combo. */
  public playMatch(combo: number): void {
    this.play('match', Math.min(1 + combo * 0.05, 1.45));
  }

  public playBgm(track: BgmTrack, variant = 0): void {
    this.bgm = track === 'reef' ? `reef_${Math.abs(variant) % 2}` : `${track}_0`;
    if (this.dance === null) this.startBgm();
  }

  public stopBgm(): void {
    this.bgm = null;
    this.audio.stopLoop('music');
    this.audio.stopLoop('ambience');
  }

  public startDanceMusic(index = 0): void {
    const dance = index % DANCES.length;
    this.dance = dance;
    window.clearInterval(this.danceTimer);
    this.audio.stopLoop('ambience');
    this.audio.playLoop('music', `dance_${dance}`, DANCE);
    void this.audio.preload([`dance_${dance}`]).then((failed) => {
      if (failed.length && this.dance === dance) this.synthesizeDance(dance);
    });
  }

  public stopDanceMusic(): void {
    if (this.dance === null) return;
    this.dance = null;
    window.clearInterval(this.danceTimer);
    if (this.bgm) this.startBgm();
    else this.audio.stopLoop('music');
  }

  public dispose(): void {
    this.dance = null;
    window.clearInterval(this.danceTimer);
    this.audio.dispose();
  }

  private startBgm(): void {
    this.audio.playLoop('music', this.bgm!, BGM);
    this.audio.playLoop('ambience', 'underwater', AMBIENCE);
  }

  private synthesizeDance(dance: number): void {
    window.clearInterval(this.danceTimer);
    const { bpm, melody, bass } = DANCES[dance];
    let step = 0;
    const playStep = () => {
      if (!this.audio.output) return;
      const lead = melody[step % melody.length];
      const low = bass[step % bass.length];
      if (lead) this.playNote({ type: 'triangle', pitch: [[lead, 0]], peak: 0.075, attack: 0.012, length: 0.22 });
      if (low) this.playNote({ type: 'sine', pitch: [[low, 0]], peak: 0.08, attack: 0.015, length: 0.26 });
      step++;
    };
    playStep();
    this.danceTimer = window.setInterval(playStep, Math.round(30000 / bpm));
  }

  private playNote({ type, pitch, peak, length, start = 0, attack = 0, lowpass }: Note, rate = 1): void {
    const { output } = this.audio;
    if (!output) return;
    const { context } = output;
    const at = context.currentTime + start;
    const oscillator = new OscillatorNode(context, { type });
    const gain = new GainNode(context, { gain: 0 });
    pitch.forEach(([hz, time], i) => {
      if (i) oscillator.frequency.exponentialRampToValueAtTime(hz * rate, at + time);
      else oscillator.frequency.setValueAtTime(hz * rate, at + time);
    });
    gain.gain.setValueAtTime(attack ? 0.001 : peak, at);
    if (attack) gain.gain.linearRampToValueAtTime(peak, at + attack);
    gain.gain.exponentialRampToValueAtTime(0.001, at + length);
    oscillator.connect(gain);
    if (lowpass) gain.connect(new BiquadFilterNode(context, { type: 'lowpass', frequency: lowpass })).connect(output);
    else gain.connect(output);
    oscillator.start(at);
    oscillator.stop(at + length + 0.02);
  }
}
