import { WeatherPreset } from '../game/types';

export interface RadioTrackInfo {
  id: number;
  title: string;
  subtitle: string;
  bpm: number;
  rootHz: number;
  chords: ReadonlyArray<ReadonlyArray<number>>;
}

// Track #1 preserves the signature Night City Overdrive groove + adds Chorus spatial shimmer & Section 4 Solo!
// Tracks #2..#6 feature full Verse -> Pre-Chorus Build-Up -> Chorus -> Expressive Solo arrangements + Stereo Hall Reverb!
export const RADIO_TRACKS: ReadonlyArray<RadioTrackInfo> = [
  {
    id: 1,
    title: '01. Night City Overdrive',
    subtitle: 'Signature Synthwave · 132 BPM',
    bpm: 132,
    rootHz: 55.0, // A1
    chords: [
      [0, 3, 7],
      [-4, 0, 3],
      [3, 7, 10],
      [-2, 2, 5],
    ],
  },
  {
    id: 2,
    title: '02. Sunset OutRun',
    subtitle: 'Melodic OutRun Synthwave · 128 BPM',
    bpm: 128,
    rootHz: 55.0, // A1
    chords: [
      [0, 3, 7, 12], // Am
      [-4, 0, 3, 7], // Fmaj7
      [3, 7, 10, 15], // Cmaj
      [-2, 2, 5, 10], // Gmaj
    ],
  },
  {
    id: 3,
    title: '03. Club Pulse 2077',
    subtitle: 'Night Club Bass House · 124 BPM',
    bpm: 124,
    rootHz: 46.25, // F#1
    chords: [
      [0, 3, 7, 10], // F#m7
      [3, 7, 10, 14], // Amaj7
      [-2, 1, 5, 8], // E
      [-4, 0, 3, 7], // Dmaj7
    ],
  },
  {
    id: 4,
    title: '04. Cybernetic Rush',
    subtitle: 'Driving Cyber-Electro · 134 BPM',
    bpm: 134,
    rootHz: 41.2, // E1
    chords: [
      [0, 3, 7, 12], // Em
      [3, 7, 10, 14], // G
      [5, 8, 12, 17], // Am
      [7, 10, 14, 19], // Bm / D
    ],
  },
  {
    id: 5,
    title: '05. Velvet Afterhours',
    subtitle: 'Melodic Night House · 122 BPM',
    bpm: 122,
    rootHz: 49.0, // G1
    chords: [
      [0, 3, 7, 10], // Gm7
      [-4, 0, 3, 7], // Ebmaj7
      [3, 7, 10, 14], // Bbmaj7
      [-2, 2, 5, 9], // F6
    ],
  },
  {
    id: 6,
    title: '06. Starlight Autobahn',
    subtitle: 'Euphoric Retrowave Anthem · 136 BPM',
    bpm: 136,
    rootHz: 58.27, // Bb1 / Dm
    chords: [
      [4, 7, 11, 16], // Dm
      [0, 4, 7, 12], // Bbmaj7
      [7, 11, 14, 19], // Fmaj
      [2, 5, 9, 14], // Cmaj
    ],
  },
];

// Main Verse / Chorus 32-step (2-bar) melodic hooks in semitones above track leadBaseHz
const STUDIO_MELODIES: Record<number, ReadonlyArray<number | null>> = {
  // Track 2: Sunset OutRun — soaring Kavinsky/80s synth lead in A minor
  1: [
    12, null, 15, 14, 12, null, 7, null, 10, 12, 15, 19, 17, 15, 14, null,
    12, null, 15, 17, 19, null, 22, 19, 17, 15, 14, 15, 12, null, null, null,
  ],
  // Track 3: Club Pulse 2077 — infectious Night Club Bass House riff & vocal-synth hook
  2: [
    12, null, 12, 15, null, 10, 12, null, 7, null, 10, 12, null, 15, 14, 10,
    12, null, 12, 15, null, 19, 17, 15, 14, null, 12, 10, 12, null, null, null,
  ],
  // Track 4: Cybernetic Rush — fast futuristic Cyber-Electro lead motif
  3: [
    12, 15, 19, 15, 24, 22, 19, 15, 17, 19, 22, 19, 15, null, 14, 15,
    12, 15, 19, 22, 24, null, 27, 24, 22, 19, 17, 14, 15, null, 12, null,
  ],
  // Track 5: Velvet Afterhours — lush emotional Midnight Melodic House pluck melody
  4: [
    15, null, 14, null, 10, 12, null, 7, null, 10, 12, 15, 14, null, 10, null,
    15, null, 19, null, 17, 15, null, 14, 12, 10, 12, 14, 7, null, null, null,
  ],
  // Track 6: Starlight Autobahn — euphoric dual-oscillator Retrowave highway anthem
  5: [
    16, null, 19, 21, 23, null, 19, null, 16, 19, 21, 24, 23, 21, 19, null,
    16, null, 23, null, 26, 24, 23, 21, 19, 21, 16, 14, 16, null, null, null,
  ],
};

// Expressive Section-4 Guitar-Synth Solos (played with portamento glide + 5.8 Hz vibrato + Stereo Hall Reverb!)
const STUDIO_SOLOS: Record<number, ReadonlyArray<number | null>> = {
  // Track 1 Solo: High-octane A-minor synth-guitar solo over the signature Overdrive groove
  0: [
    12, null, 15, 17, 19, null, 17, 15, 19, 22, 24, null, 22, 19, 17, 15,
    17, null, 19, 22, 24, null, 27, 26, 24, 22, 19, 17, 19, null, 12, null,
  ],
  // Track 2 Solo: Emotional OutRun sunset guitar-synth lead
  1: [
    19, null, 22, 24, 26, 24, 22, 19, 17, null, 19, 22, 24, null, 19, null,
    17, 19, 22, 24, 27, null, 26, 24, 22, 19, 17, 15, 19, null, 12, null,
  ],
  // Track 3 Solo: Hypnotic Nightclub F#m pentatonic solo lead
  2: [
    15, null, 17, 19, null, 22, 19, 17, 15, 12, 15, 17, 19, null, 17, null,
    19, null, 22, 24, null, 26, 24, 22, 19, 17, 15, 14, 12, null, null, null,
  ],
  // Track 4 Solo: Virtuosic Cyber-Electro E-minor shred solo
  3: [
    19, 22, 24, 27, 26, 24, 22, 19, 22, 24, 27, 29, 27, 24, 22, 19,
    17, 19, 22, 24, 26, 27, 29, 31, 29, 27, 26, 24, 24, null, 19, null,
  ],
  // Track 5 Solo: Warm soulful Afterhours G-minor sax/synth solo
  4: [
    19, null, 22, null, 21, 19, 17, 15, 14, null, 15, 17, 19, null, 12, null,
    15, 17, 19, 22, 26, null, 24, 22, 19, 17, 15, 14, 15, null, null, null,
  ],
  // Track 6 Solo: Euphoric Starlight D-minor highway climax solo
  5: [
    21, null, 23, 24, 28, null, 26, 24, 23, 21, 19, 21, 23, null, 16, null,
    19, 21, 23, 26, 28, null, 31, 28, 26, 24, 23, 21, 23, null, 16, null,
  ],
};

// Club House syncopated bassline pattern (semitone offsets from chord root) for Track 3
const CLUB_HOUSE_BASS_STEPS: ReadonlyArray<number | null> = [
  0, null, 0, 12, null, 0, 3, null, 0, null, 7, 5, 3, null, -2, 0,
];

const noteFreq = (semitones: number, base: number) => base * Math.pow(2, semitones / 12);

// 512 16th-steps = 32 bars (~60s) per full 4-section song arrangement:
// [0..127] Verse -> [128..255] Pre-Chorus & Riser Build-Up -> [256..383] Full Chorus -> [384..511] Expressive Solo
const STEPS_PER_TRACK = 512;

export class CyberAudioEngine {
  private actx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private delaySendGain: GainNode | null = null;
  private reverbSendGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;

  private engineOsc1: OscillatorNode | null = null;
  private engineOsc2: OscillatorNode | null = null;
  private engineOsc3: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;

  private windSrc: AudioBufferSourceNode | null = null;
  private windGain: GainNode | null = null;

  private nitroJetSrc: AudioBufferSourceNode | null = null;
  private nitroJetFilter: BiquadFilterNode | null = null;
  private nitroJetGain: GainNode | null = null;

  private sirenOsc: OscillatorNode | null = null;
  private sirenGain: GainNode | null = null;

  private avRotorOsc: OscillatorNode | null = null;
  private avRotorFilter: BiquadFilterNode | null = null;
  private avRotorGain: GainNode | null = null;

  private rainSrc: AudioBufferSourceNode | null = null;
  private rainFilter: BiquadFilterNode | null = null;
  private rainGain: GainNode | null = null;

  private screechOsc1: OscillatorNode | null = null;
  private screechOsc2: OscillatorNode | null = null;
  private screechGain: GainNode | null = null;
  private screechNoiseSrc: AudioBufferSourceNode | null = null;
  private screechNoiseFilter: BiquadFilterNode | null = null;
  private screechNoiseGain: GainNode | null = null;

  private waterFlowSrc: AudioBufferSourceNode | null = null;
  private waterFlowFilter: BiquadFilterNode | null = null;
  private waterBubbleSrc: AudioBufferSourceNode | null = null;
  private waterBubbleFilter: BiquadFilterNode | null = null;
  private waterPanner: StereoPannerNode | null = null;
  private waterMasterGain: GainNode | null = null;

  private pinkNoiseBuffer: AudioBuffer | null = null;
  private musicTimer: ReturnType<typeof setInterval> | null = null;
  private musicStep = 0;
  private trackStepCounter = 0;
  private currentTrackIdx = 0;
  private musicNextTime = 0;
  private lastSoloHz = 0;
  private onTrackChangeCb: ((trackIndex: number) => void) | null = null;

  private visibilityHandler: (() => void) | null = null;
  private soundEnabled = true;
  private musicEnabled = true;
  private weatherPreset: WeatherPreset = 'clear';
  private isBoosting = false;
  private wasBoosting = false;
  private isAirborne = false;
  private heatLevel = 0;
  private lastGear = 1;
  private shiftDip = 0;

  private readonly MUSIC_NOMINAL_GAIN = 0.52;
  private readonly SFX_NOMINAL_GAIN = 0.62;

  public setOnTrackChange(cb: ((trackIndex: number) => void) | null): void {
    this.onTrackChangeCb = cb;
  }

  public getCurrentTrackIndex(): number {
    return this.currentTrackIdx;
  }

  public nextTrack(): number {
    this.currentTrackIdx = (this.currentTrackIdx + 1) % RADIO_TRACKS.length;
    this.musicStep = 0;
    this.trackStepCounter = 0;
    this.lastSoloHz = 0;
    if (this.musicGain && this.actx && this.musicEnabled && this.soundEnabled) {
      const now = this.actx.currentTime;
      this.musicGain.gain.setValueAtTime(0.24, now);
      this.musicGain.gain.setTargetAtTime(this.MUSIC_NOMINAL_GAIN, now + 0.03, 0.12);
    }
    this.onTrackChangeCb?.(this.currentTrackIdx);
    return this.currentTrackIdx;
  }

  public init(): void {
    if (this.actx) {
      if (this.actx.state === 'suspended') {
        this.actx.resume().catch(() => {});
      }
      return;
    }

    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const actx = new AudioCtx();
      this.actx = actx;

      // Transparent safety brickwall limiter only — prevents clipping without pumping music!
      const masterLimiter = actx.createDynamicsCompressor();
      masterLimiter.threshold.value = -2;
      masterLimiter.knee.value = 4;
      masterLimiter.ratio.value = 12;
      masterLimiter.attack.value = 0.002;
      masterLimiter.release.value = 0.12;

      const master = actx.createGain();
      master.gain.value = this.soundEnabled ? 0.78 : 0;
      master.connect(masterLimiter);
      masterLimiter.connect(actx.destination);
      this.masterGain = master;

      // Dedicated isolated Music Bus (never ducked or compressed by engine/SFX)
      const musicLimiter = actx.createDynamicsCompressor();
      musicLimiter.threshold.value = -6;
      musicLimiter.knee.value = 10;
      musicLimiter.ratio.value = 2.2;
      musicLimiter.attack.value = 0.004;
      musicLimiter.release.value = 0.18;

      const music = actx.createGain();
      music.gain.value = this.musicEnabled ? this.MUSIC_NOMINAL_GAIN : 0;
      music.connect(musicLimiter);
      musicLimiter.connect(master);
      this.musicGain = music;

      // 1. Studio Stereo Ping-Pong Delay Bus (wide cross-echo for leads, arps & house stabs)
      const delaySend = actx.createGain();
      delaySend.gain.value = 0.31;
      const delayL = actx.createDelay(1.0);
      const delayR = actx.createDelay(1.0);
      delayL.delayTime.value = 0.225;
      delayR.delayTime.value = 0.35;
      const fbGain = actx.createGain();
      fbGain.gain.value = 0.28;
      const delayFilter = actx.createBiquadFilter();
      delayFilter.type = 'lowpass';
      delayFilter.frequency.value = 2900;
      const panL = actx.createStereoPanner();
      panL.pan.value = -0.68;
      const panR = actx.createStereoPanner();
      panR.pan.value = 0.68;

      delaySend.connect(delayFilter);
      delayFilter.connect(delayL);
      delayL.connect(panL);
      panL.connect(music);
      delayL.connect(delayR);
      delayR.connect(panR);
      panR.connect(music);
      delayR.connect(fbGain);
      fbGain.connect(delayFilter);
      this.delaySendGain = delaySend;

      // 2. Studio Stereo Hall Reverb (ConvolverNode with early reflections + lush 2.05s stereo tail)
      const irLen = Math.floor(actx.sampleRate * 2.05);
      const irBuffer = actx.createBuffer(2, irLen, actx.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const chData = irBuffer.getChannelData(ch);
        let lp = 0;
        const earlyTap1 = Math.floor(actx.sampleRate * (ch === 0 ? 0.017 : 0.023));
        const earlyTap2 = Math.floor(actx.sampleRate * (ch === 0 ? 0.039 : 0.047));
        const earlyTap3 = Math.floor(actx.sampleRate * (ch === 0 ? 0.064 : 0.073));
        for (let i = 0; i < irLen; i++) {
          const decay = Math.pow(1 - i / irLen, 2.65);
          const white = Math.random() * 2 - 1;
          lp = lp * 0.62 + white * 0.38;
          chData[i] = lp * decay * 0.45;
        }
        if (earlyTap1 < irLen) chData[earlyTap1] += 0.34;
        if (earlyTap2 < irLen) chData[earlyTap2] -= 0.24;
        if (earlyTap3 < irLen) chData[earlyTap3] += 0.16;
      }

      const reverbSend = actx.createGain();
      reverbSend.gain.value = 0.44;
      const revHp = actx.createBiquadFilter();
      revHp.type = 'highpass';
      revHp.frequency.value = 250; // Keeps kick & bass 100% tight and mud-free!
      const revLp = actx.createBiquadFilter();
      revLp.type = 'lowpass';
      revLp.frequency.value = 5400;
      const convolver = actx.createConvolver();
      convolver.buffer = irBuffer;
      const reverbReturn = actx.createGain();
      reverbReturn.gain.value = 0.28;

      reverbSend.connect(revHp);
      revHp.connect(revLp);
      revLp.connect(convolver);
      convolver.connect(reverbReturn);
      reverbReturn.connect(music);
      this.reverbSendGain = reverbSend;

      // Dedicated SFX compressor so loud crashes/engine/wind never duck music
      const sfxCompressor = actx.createDynamicsCompressor();
      sfxCompressor.threshold.value = -16;
      sfxCompressor.knee.value = 12;
      sfxCompressor.ratio.value = 4.5;
      sfxCompressor.attack.value = 0.004;
      sfxCompressor.release.value = 0.18;

      const sfx = actx.createGain();
      sfx.gain.value = this.SFX_NOMINAL_GAIN;
      sfx.connect(sfxCompressor);
      sfxCompressor.connect(master);
      this.sfxGain = sfx;

      // Pink noise buffer
      const bufSize = actx.sampleRate * 2;
      const buffer = actx.createBuffer(1, bufSize, actx.sampleRate);
      const data = buffer.getChannelData(0);
      let b0 = 0,
        b1 = 0,
        b2 = 0,
        b3 = 0,
        b4 = 0,
        b5 = 0,
        b6 = 0;
      for (let i = 0; i < bufSize; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.969 * b2 + white * 0.153852;
        b3 = 0.8665 * b3 + white * 0.3104856;
        b4 = 0.55 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.016898;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.09;
        b6 = white * 0.115926;
      }
      this.pinkNoiseBuffer = buffer;

      // Warm, restrained 3-Oscillator Engine Synth (no harsh high-Q buzz masking music)
      const osc1 = actx.createOscillator();
      const osc2 = actx.createOscillator();
      const osc3 = actx.createOscillator();
      osc1.type = 'sawtooth';
      osc2.type = 'triangle';
      osc3.type = 'triangle';
      osc1.frequency.value = 50;
      osc2.frequency.value = 75;
      osc3.frequency.value = 25;

      const engFilter = actx.createBiquadFilter();
      engFilter.type = 'lowpass';
      engFilter.frequency.value = 260;
      engFilter.Q.value = 1.35;

      const engGain = actx.createGain();
      engGain.gain.value = 0.0001;

      osc1.connect(engFilter);
      osc2.connect(engFilter);
      osc3.connect(engFilter);
      engFilter.connect(engGain);
      engGain.connect(sfx);

      osc1.start();
      osc2.start();
      osc3.start();

      this.engineOsc1 = osc1;
      this.engineOsc2 = osc2;
      this.engineOsc3 = osc3;
      this.engineFilter = engFilter;
      this.engineGain = engGain;

      // Aerodynamic Wind Rush
      const windSrc = actx.createBufferSource();
      windSrc.buffer = buffer;
      windSrc.loop = true;
      const windFilter = actx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 820;
      windFilter.Q.value = 0.65;
      const windGain = actx.createGain();
      windGain.gain.value = 0.0001;
      windSrc.connect(windFilter);
      windFilter.connect(windGain);
      windGain.connect(sfx);
      windSrc.start();
      this.windSrc = windSrc;
      this.windGain = windGain;

      // Continuous Plasma N2O Jet Turbine
      const jetSrc = actx.createBufferSource();
      jetSrc.buffer = buffer;
      jetSrc.loop = true;
      const jetFilter = actx.createBiquadFilter();
      jetFilter.type = 'bandpass';
      jetFilter.frequency.value = 580;
      jetFilter.Q.value = 2.4;
      const jetGain = actx.createGain();
      jetGain.gain.value = 0.0001;
      jetSrc.connect(jetFilter);
      jetFilter.connect(jetGain);
      jetGain.connect(sfx);
      jetSrc.start();
      this.nitroJetSrc = jetSrc;
      this.nitroJetFilter = jetFilter;
      this.nitroJetGain = jetGain;

      // Police Siren & Rotor (idle unless heat active)
      const sirenOsc = actx.createOscillator();
      sirenOsc.type = 'triangle';
      sirenOsc.frequency.value = 680;
      const sirenGain = actx.createGain();
      sirenGain.gain.value = 0.0001;
      sirenOsc.connect(sirenGain);
      sirenGain.connect(sfx);
      sirenOsc.start();
      this.sirenOsc = sirenOsc;
      this.sirenGain = sirenGain;

      const rotorOsc = actx.createOscillator();
      rotorOsc.type = 'sawtooth';
      rotorOsc.frequency.value = 62;
      const rotorFilter = actx.createBiquadFilter();
      rotorFilter.type = 'lowpass';
      rotorFilter.frequency.value = 240;
      const rotorGain = actx.createGain();
      rotorGain.gain.value = 0.0001;
      rotorOsc.connect(rotorFilter);
      rotorFilter.connect(rotorGain);
      rotorGain.connect(sfx);
      rotorOsc.start();
      this.avRotorOsc = rotorOsc;
      this.avRotorFilter = rotorFilter;
      this.avRotorGain = rotorGain;

      // Night Rainfall & Wet Tire Spray Ambience Bus
      const rainSrc = actx.createBufferSource();
      rainSrc.buffer = buffer;
      rainSrc.loop = true;
      const rainFilter = actx.createBiquadFilter();
      rainFilter.type = 'bandpass';
      rainFilter.frequency.value = 1450;
      rainFilter.Q.value = 0.55;
      const rainGain = actx.createGain();
      rainGain.gain.value = 0.0001;
      rainSrc.connect(rainFilter);
      rainFilter.connect(rainGain);
      rainGain.connect(sfx);
      rainSrc.start();
      this.rainSrc = rainSrc;
      this.rainFilter = rainFilter;
      this.rainGain = rainGain;

      // Continuous Tire Screech & Wet Hydroplane Spray Synth
      const scOsc1 = actx.createOscillator();
      const scOsc2 = actx.createOscillator();
      scOsc1.type = 'triangle';
      scOsc2.type = 'sine';
      scOsc1.frequency.value = 960;
      scOsc2.frequency.value = 1235;
      const scFilter = actx.createBiquadFilter();
      scFilter.type = 'bandpass';
      scFilter.frequency.value = 1140;
      scFilter.Q.value = 4.2;
      const scGain = actx.createGain();
      scGain.gain.value = 0.0001;
      scOsc1.connect(scFilter);
      scOsc2.connect(scFilter);
      scFilter.connect(scGain);
      scGain.connect(sfx);
      scOsc1.start();
      scOsc2.start();
      this.screechOsc1 = scOsc1;
      this.screechOsc2 = scOsc2;
      this.screechGain = scGain;

      const scNoiseSrc = actx.createBufferSource();
      scNoiseSrc.buffer = buffer;
      scNoiseSrc.loop = true;
      const scNoiseFilter = actx.createBiquadFilter();
      scNoiseFilter.type = 'bandpass';
      scNoiseFilter.frequency.value = 2100;
      scNoiseFilter.Q.value = 1.1;
      const scNoiseGain = actx.createGain();
      scNoiseGain.gain.value = 0.0001;
      scNoiseSrc.connect(scNoiseFilter);
      scNoiseFilter.connect(scNoiseGain);
      scNoiseGain.connect(sfx);
      scNoiseSrc.start();
      this.screechNoiseSrc = scNoiseSrc;
      this.screechNoiseFilter = scNoiseFilter;
      this.screechNoiseGain = scNoiseGain;

      // Continuous Spatial Babbling Fountain Water Ambience (low rushing stream + high gurgling droplets)
      const waterPanner = actx.createStereoPanner();
      waterPanner.pan.value = 0;
      const waterMasterGain = actx.createGain();
      waterMasterGain.gain.value = 0.0001;
      waterMasterGain.connect(waterPanner);
      waterPanner.connect(sfx);

      const waterFlowSrc = actx.createBufferSource();
      waterFlowSrc.buffer = buffer;
      waterFlowSrc.loop = true;
      const waterFlowFilter = actx.createBiquadFilter();
      waterFlowFilter.type = 'bandpass';
      waterFlowFilter.frequency.value = 580;
      waterFlowFilter.Q.value = 0.85;
      const waterFlowSubGain = actx.createGain();
      waterFlowSubGain.gain.value = 0.62;
      waterFlowSrc.connect(waterFlowFilter);
      waterFlowFilter.connect(waterFlowSubGain);
      waterFlowSubGain.connect(waterMasterGain);
      waterFlowSrc.start();

      const waterBubbleSrc = actx.createBufferSource();
      waterBubbleSrc.buffer = buffer;
      waterBubbleSrc.loop = true;
      const waterBubbleFilter = actx.createBiquadFilter();
      waterBubbleFilter.type = 'bandpass';
      waterBubbleFilter.frequency.value = 1750;
      waterBubbleFilter.Q.value = 2.6;
      const waterBubbleSubGain = actx.createGain();
      waterBubbleSubGain.gain.value = 0.85;
      waterBubbleSrc.connect(waterBubbleFilter);
      waterBubbleFilter.connect(waterBubbleSubGain);
      waterBubbleSubGain.connect(waterMasterGain);
      waterBubbleSrc.start();

      this.waterFlowSrc = waterFlowSrc;
      this.waterFlowFilter = waterFlowFilter;
      this.waterBubbleSrc = waterBubbleSrc;
      this.waterBubbleFilter = waterBubbleFilter;
      this.waterPanner = waterPanner;
      this.waterMasterGain = waterMasterGain;

      this.musicNextTime = actx.currentTime + 0.05;
      this.scheduler();
      this.musicTimer = setInterval(() => this.scheduler(), 20);

      if (typeof document !== 'undefined') {
        const onVis = () => {
          if (document.visibilityState === 'visible' && this.actx) {
            if (this.actx.state === 'suspended' && this.soundEnabled) {
              this.actx.resume().catch(() => {});
            }
            if (this.musicNextTime < this.actx.currentTime - 0.05) {
              this.musicNextTime = this.actx.currentTime + 0.04;
            }
            this.scheduler();
          }
        };
        document.addEventListener('visibilitychange', onVis);
        this.visibilityHandler = onVis;
      }
    } catch {
      // autoplay restriction
    }
  }

  public setSoundEnabled(enabled: boolean): void {
    this.soundEnabled = enabled;
    if (this.masterGain && this.actx) {
      this.masterGain.gain.setTargetAtTime(enabled ? 0.78 : 0, this.actx.currentTime, 0.06);
    }
  }

  public setMusicEnabled(enabled: boolean): void {
    this.musicEnabled = enabled;
    if (this.musicGain && this.actx) {
      const target = enabled && this.soundEnabled ? this.MUSIC_NOMINAL_GAIN : 0;
      this.musicGain.gain.setTargetAtTime(target, this.actx.currentTime, 0.12);
    }
  }

  public setWeatherPreset(preset: WeatherPreset): void {
    this.weatherPreset = preset;
  }

  public updateTireScreech(intensity01: number, isWet: boolean): void {
    if (!this.actx || !this.screechGain || !this.screechNoiseGain) return;
    const now = this.actx.currentTime;
    const clamped = Math.max(0, Math.min(1, intensity01));
    if (!this.soundEnabled || clamped < 0.03) {
      this.screechGain.gain.setTargetAtTime(0.0001, now, 0.06);
      this.screechNoiseGain.gain.setTargetAtTime(0.0001, now, 0.06);
      return;
    }

    const wobble = Math.sin(now * 34) * 28 + Math.cos(now * 21) * 16;
    this.screechOsc1?.frequency.setTargetAtTime(930 + clamped * 190 + wobble, now, 0.04);
    this.screechOsc2?.frequency.setTargetAtTime(1195 + clamped * 235 - wobble * 0.7, now, 0.04);

    // Dry asphalt: crisp rubber squeal + scrub; Wet asphalt: hydroplane water hiss + muted squeal
    const squealVol = isWet ? clamped * 0.018 : clamped * 0.052;
    const scrubVol = isWet ? clamped * 0.13 : clamped * 0.068;
    this.screechNoiseFilter?.frequency.setTargetAtTime(isWet ? 2650 : 1850, now, 0.06);
    this.screechGain.gain.setTargetAtTime(Math.max(0.0001, squealVol), now, 0.045);
    this.screechNoiseGain.gain.setTargetAtTime(Math.max(0.0001, scrubVol), now, 0.045);
  }

  public updateTelemetry(
    active: boolean,
    speedKmh: number,
    maxBaseSpeed: number,
    isBoosting: boolean,
    isAirborne: boolean,
    heatLevel: number,
    _policeProximity01: number,
    _avProximity01: number,
    _avLocked: boolean,
    dt: number,
    manualGear = 0,
    revLimiterActive = false,
    engineRunning = true,
    soundProfile: 'superbike' | 'moped_2stroke' | 'quad_atv' | 'escooter_ev' | 'skateboard_street' = 'superbike'
  ): void {
    this.isBoosting = isBoosting && engineRunning;
    this.isAirborne = isAirborne && engineRunning;
    this.heatLevel = heatLevel;

    if (!this.actx) return;
    const now = this.actx.currentTime;
    const absSpeed = Math.abs(speedKmh);
    const ratio = Math.min(1.3, Math.max(0, absSpeed / maxBaseSpeed));

    if (soundProfile === 'superbike' && active && engineRunning && isBoosting && !this.wasBoosting) {
      this.playNitroIgnition();
    } else if (soundProfile === 'superbike' && active && engineRunning && !isBoosting && this.wasBoosting && absSpeed > 65) {
      this.playBlowOffValve();
    }
    this.wasBoosting = engineRunning && isBoosting;

    // 1:1 Synchronized 6-Speed Superbike Gear Ratios (Auto or Manual 6-Speed MT!)
    const gearThresholds = [0, 48, 92, 138, 185, 235, 310];
    let gear = 1;
    if (manualGear >= 1 && manualGear <= 6) {
      gear = manualGear;
      if (gear !== this.lastGear && active && engineRunning) {
        this.shiftDip = gear > this.lastGear ? 0.25 : 0.12;
      }
    } else {
      for (let g = 1; g <= 6; g++) {
        if (absSpeed >= gearThresholds[g - 1]) gear = g;
      }
      if (soundProfile === 'superbike' && gear > this.lastGear && active && engineRunning && speedKmh > 30 && !isAirborne) {
        this.shiftDip = 0.28;
        this.playGearShift();
      }
    }
    this.lastGear = gear;
    this.shiftDip = Math.max(0, this.shiftDip - dt * 2.2);

    const gearLow = gearThresholds[gear - 1];
    const gearHigh = gearThresholds[gear];
    let inGearPct = 0;
    if (manualGear >= 1 && manualGear <= 6) {
      // In Manual MT, RPM spans smoothly from 0 km/h up to the selected gear's redline ceiling!
      inGearPct = Math.min(1.06, Math.max(0, absSpeed / Math.max(30, gearHigh - 6)));
    } else {
      inGearPct = Math.min(
        1,
        Math.max(0, (absSpeed - gearLow) / Math.max(1, gearHigh - gearLow))
      );
    }

    const airRevBonus = isAirborne ? 0.24 : 0;
    const rpmNormalized =
      absSpeed < 1.5
        ? 0.06
        : Math.max(
            0.08,
            (0.18 + inGearPct * 0.82) * (1 - this.shiftDip) +
              (isBoosting ? 0.14 : 0) +
              airRevBonus
          );

    // Authentic 19Hz Ignition-Cut Rev Limiter ("Отсечка") when hitting redline in Manual Gearbox!
    const limiterChop = revLimiterActive && active ? (Math.sin(now * 122) > 0.1 ? 1.0 : 0.34) : 1.0;
    const limiterPitchJitter = revLimiterActive && active ? Math.sin(now * 122) * 8.5 : 0;

    // Music-priority background attenuation: keep motor gentle whenever music is playing
    const musicActive = this.musicEnabled && this.soundEnabled;
    const engineDuck = musicActive ? 0.65 : 1.0;

    if (
      this.engineOsc1 &&
      this.engineOsc2 &&
      this.engineOsc3 &&
      this.engineFilter &&
      this.engineGain
    ) {
      let baseHz =
        absSpeed < 1.5
          ? 38 + Math.sin(now * 9) * 1.1
          : 42 + gear * 8.5 + rpmNormalized * 136 + limiterPitchJitter;
      let filterHz =
        isBoosting || revLimiterActive
          ? 340 + rpmNormalized * 1120
          : 175 + rpmNormalized * 920;
      let baseEngGain =
        absSpeed < 1.5 ? 0.0045 : (0.009 + Math.min(1, ratio) * 0.028) * limiterChop;

      if (soundProfile === 'moped_2stroke') {
        baseHz = absSpeed < 1.5 ? 46 + Math.sin(now * 15) * 2.2 : 62 + Math.min(1, ratio) * 105;
        filterHz = 280 + Math.min(1, ratio) * 680;
        baseEngGain = absSpeed < 1.5 ? 0.004 : 0.007 + Math.min(1, ratio) * 0.017;
      } else if (soundProfile === 'quad_atv') {
        baseHz = absSpeed < 1.5 ? 29 + Math.sin(now * 7) * 1.2 : 34 + Math.min(1, ratio) * 72;
        filterHz = 160 + Math.min(1, ratio) * 560;
        baseEngGain = absSpeed < 1.5 ? 0.0055 : 0.01 + Math.min(1, ratio) * 0.024;
      } else if (soundProfile === 'escooter_ev') {
        baseHz = absSpeed < 1.5 ? 120 : 180 + Math.min(1, ratio) * 380;
        filterHz = 320 + Math.min(1, ratio) * 620;
        baseEngGain = absSpeed < 1.5 ? 0.0001 : 0.004 + Math.min(1, ratio) * 0.01;
      } else if (soundProfile === 'skateboard_street') {
        // Silent motor — urethane wheel vibration only when rolling on asphalt
        baseHz = 68 + Math.min(1, ratio) * 54 + Math.sin(now * 44) * 2.5;
        filterHz = isAirborne ? 130 : 220 + Math.min(1, ratio) * 380;
        baseEngGain = !isAirborne && absSpeed > 2 ? 0.003 + Math.min(1, ratio) * 0.009 : 0.0001;
      }

      this.engineOsc1.frequency.setTargetAtTime(baseHz, now, 0.045);
      this.engineOsc2.frequency.setTargetAtTime(
        soundProfile === 'escooter_ev' ? baseHz * 2.0 : baseHz * 1.498,
        now,
        0.045
      );
      this.engineOsc3.frequency.setTargetAtTime(baseHz * 0.5, now, 0.045);
      this.engineFilter.frequency.setTargetAtTime(filterHz, now, 0.055);
      this.engineGain.gain.setTargetAtTime(
        active && engineRunning ? Math.max(0.0001, baseEngGain * engineDuck) : 0.0001,
        now,
        revLimiterActive ? 0.015 : 0.1
      );
    }

    if (this.windGain) {
      const airWind = isAirborne ? 1.35 : 1.0;
      const windVol =
        active && engineRunning
          ? Math.min(1, ratio) * Math.min(1, ratio) * 0.095 * airWind * engineDuck
          : 0.0001;
      this.windGain.gain.setTargetAtTime(windVol, now, 0.12);
    }

    // Night Rainfall & Wet Tire Rolling Spray
    if (this.rainGain && this.rainFilter) {
      let targetRain = 0.0001;
      if (active && this.weatherPreset === 'rain') {
        targetRain = (0.048 + Math.min(1, ratio) * 0.048) * engineDuck;
        this.rainFilter.frequency.setTargetAtTime(1450 + Math.min(900, absSpeed * 4), now, 0.12);
      } else if (active && this.weatherPreset === 'wet') {
        targetRain = (0.003 + Math.min(1, ratio) * 0.036) * engineDuck;
        this.rainFilter.frequency.setTargetAtTime(980 + Math.min(850, absSpeed * 3.6), now, 0.12);
      }
      this.rainGain.gain.setTargetAtTime(targetRain, now, 0.18);
    }

    if (this.nitroJetGain && this.nitroJetFilter) {
      this.nitroJetGain.gain.setTargetAtTime(
        active && engineRunning && isBoosting ? 0.13 * engineDuck : 0.0001,
        now,
        isBoosting ? 0.04 : 0.12
      );
      this.nitroJetFilter.frequency.setTargetAtTime(
        520 + Math.min(700, absSpeed * 2.2),
        now,
        0.07
      );
    }

    if (!active && this.waterMasterGain) {
      this.waterMasterGain.gain.setTargetAtTime(0.0001, now, 0.12);
    }

    // Frame-level scheduler assist ensures 380ms hardware lookahead stays full even if setInterval jitters
    this.scheduler();
  }

  public updateFountainAmbience(active: boolean, proximity01: number, pan = 0): void {
    if (!this.actx || !this.waterMasterGain || !this.waterPanner) return;
    const now = this.actx.currentTime;
    const clamped = Math.max(0, Math.min(1, proximity01));
    if (!active || !this.soundEnabled || clamped < 0.02) {
      this.waterMasterGain.gain.setTargetAtTime(0.0001, now, 0.16);
      return;
    }

    // Organic babbling/gurgling modulation so the fountain murmurs continuously
    const gurgleA = Math.sin(now * 5.4) * 0.5 + Math.cos(now * 9.3) * 0.5;
    const gurgleB = Math.sin(now * 14.2) * 0.5 + Math.cos(now * 3.1) * 0.5;
    if (this.waterFlowFilter) {
      this.waterFlowFilter.frequency.setTargetAtTime(560 + gurgleA * 140, now, 0.08);
    }
    if (this.waterBubbleFilter) {
      this.waterBubbleFilter.frequency.setTargetAtTime(1680 + gurgleB * 480, now, 0.05);
    }

    this.waterPanner.pan.setTargetAtTime(Math.max(-1, Math.min(1, pan)), now, 0.08);
    const targetGain = 0.0001 + clamped * clamped * (0.21 + Math.max(0, gurgleA) * 0.05);
    this.waterMasterGain.gain.setTargetAtTime(targetGain, now, 0.12);
  }

  private scheduler(): void {
    if (!this.actx || !this.musicGain || !this.sfxGain) return;
    if (this.actx.state === 'suspended' && this.soundEnabled && this.musicEnabled) {
      this.actx.resume().catch(() => {});
      return;
    }

    const now = this.actx.currentTime;
    // If main thread paused or context resumed after idle, snap cursor cleanly instead of bunching notes
    if (this.musicNextTime < now - 0.04) {
      this.musicNextTime = now + 0.03;
    }

    const track = RADIO_TRACKS[this.currentTrackIdx];
    const baseBpm = track.bpm;
    const bpm = this.isBoosting ? baseBpm + 5 : baseBpm;
    const stepDur = 60 / bpm / 4;

    // Wide 380ms Web Audio hardware lookahead prevents any audible stutter during heavy frames
    let guard = 0;
    while (this.musicNextTime < now + 0.38 && guard < 12) {
      guard++;
      if (this.musicEnabled && this.soundEnabled) {
        this.scheduleStep(
          this.currentTrackIdx,
          this.musicStep,
          this.trackStepCounter,
          this.musicNextTime,
          stepDur
        );
      }
      this.musicNextTime += stepDur;
      this.musicStep = (this.musicStep + 1) % 64;
      this.trackStepCounter++;

      if (this.trackStepCounter >= STEPS_PER_TRACK) {
        this.trackStepCounter = 0;
        this.musicStep = 0;
        this.lastSoloHz = 0;
        this.currentTrackIdx = (this.currentTrackIdx + 1) % RADIO_TRACKS.length;
        this.onTrackChangeCb?.(this.currentTrackIdx);
      }
    }
  }

  private triggerDrumKick(t: number, punchFreq: number, subFreq: number, gainPeak: number): void {
    if (!this.actx || !this.musicGain) return;
    const o = this.actx.createOscillator();
    const g = this.actx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(punchFreq, t);
    o.frequency.exponentialRampToValueAtTime(subFreq, t + 0.11);
    g.gain.setValueAtTime(gainPeak, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
    o.connect(g);
    g.connect(this.musicGain);
    o.start(t);
    o.stop(t + 0.27);

    const click = this.actx.createOscillator();
    const cg = this.actx.createGain();
    click.type = 'triangle';
    click.frequency.setValueAtTime(880, t);
    click.frequency.exponentialRampToValueAtTime(110, t + 0.022);
    cg.gain.setValueAtTime(gainPeak * 0.22, t);
    cg.gain.exponentialRampToValueAtTime(0.0001, t + 0.026);
    click.connect(cg);
    cg.connect(this.musicGain);
    click.start(t);
    click.stop(t + 0.03);
  }

  private triggerSnareOrClap(t: number, isHouseClap: boolean, velocity = 1.0): void {
    if (!this.actx || !this.musicGain || !this.pinkNoiseBuffer) return;

    const ss = this.actx.createBufferSource();
    ss.buffer = this.pinkNoiseBuffer;
    const sf = this.actx.createBiquadFilter();
    sf.type = 'bandpass';
    sf.frequency.value = isHouseClap ? 1950 : 1720;
    sf.Q.value = isHouseClap ? 1.45 : 0.85;
    const sg = this.actx.createGain();
    sg.gain.setValueAtTime((isHouseClap ? 0.32 : 0.34) * velocity, t);
    sg.gain.exponentialRampToValueAtTime(0.001, t + (isHouseClap ? 0.14 : 0.2));
    ss.connect(sf);
    sf.connect(sg);
    sg.connect(this.musicGain);
    if (this.reverbSendGain) {
      const revTap = this.actx.createGain();
      revTap.gain.value = 0.22 * velocity;
      sg.connect(revTap);
      revTap.connect(this.reverbSendGain);
    }
    ss.start(t);
    ss.stop(t + 0.22);

    if (!isHouseClap) {
      const body = this.actx.createOscillator();
      const bg = this.actx.createGain();
      body.type = 'triangle';
      body.frequency.setValueAtTime(215, t);
      body.frequency.exponentialRampToValueAtTime(125, t + 0.075);
      bg.gain.setValueAtTime(0.22 * velocity, t);
      bg.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
      body.connect(bg);
      bg.connect(this.musicGain);
      body.start(t);
      body.stop(t + 0.11);
    }
  }

  private triggerHat(t: number, isOpenOffbeat: boolean, vol: number): void {
    if (!this.actx || !this.musicGain || !this.pinkNoiseBuffer) return;
    const hs = this.actx.createBufferSource();
    hs.buffer = this.pinkNoiseBuffer;
    const hf = this.actx.createBiquadFilter();
    hf.type = 'highpass';
    hf.frequency.value = isOpenOffbeat ? 6800 : 8200;
    const hg = this.actx.createGain();
    const decay = isOpenOffbeat ? 0.11 : 0.038;
    hg.gain.setValueAtTime(vol, t);
    hg.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    hs.connect(hf);
    hf.connect(hg);
    hg.connect(this.musicGain);
    hs.start(t);
    hs.stop(t + decay + 0.01);
  }

  private triggerCymbalCrash(t: number, intensity = 0.14): void {
    if (!this.actx || !this.musicGain || !this.pinkNoiseBuffer) return;
    const cs = this.actx.createBufferSource();
    cs.buffer = this.pinkNoiseBuffer;
    const cf = this.actx.createBiquadFilter();
    cf.type = 'highpass';
    cf.frequency.value = 5200;
    const cg = this.actx.createGain();
    cg.gain.setValueAtTime(intensity, t);
    cg.gain.exponentialRampToValueAtTime(0.0008, t + 1.15);
    cs.connect(cf);
    cf.connect(cg);
    cg.connect(this.musicGain);
    if (this.reverbSendGain) cg.connect(this.reverbSendGain);
    cs.start(t);
    cs.stop(t + 1.2);
  }

  private triggerBuildUpSweep(t: number, durationSec: number): void {
    if (!this.actx || !this.musicGain || !this.pinkNoiseBuffer) return;
    const ns = this.actx.createBufferSource();
    ns.buffer = this.pinkNoiseBuffer;
    ns.loop = true;
    const nf = this.actx.createBiquadFilter();
    nf.type = 'bandpass';
    nf.Q.value = 3.2;
    nf.frequency.setValueAtTime(420, t);
    nf.frequency.exponentialRampToValueAtTime(4600, t + durationSec);
    const ng = this.actx.createGain();
    ng.gain.setValueAtTime(0.001, t);
    ng.gain.linearRampToValueAtTime(0.14, t + durationSec * 0.94);
    ng.gain.exponentialRampToValueAtTime(0.0008, t + durationSec);
    ns.connect(nf);
    nf.connect(ng);
    ng.connect(this.musicGain);
    if (this.reverbSendGain) ng.connect(this.reverbSendGain);
    ns.start(t);
    ns.stop(t + durationSec + 0.04);
  }

  private triggerExpressiveSoloNote(
    t: number,
    hz: number,
    stepDur: number,
    isHouseTrack: boolean
  ): void {
    if (!this.actx || !this.musicGain) return;
    const prevHz = this.lastSoloHz > 40 ? this.lastSoloHz : hz * 0.985;
    this.lastSoloHz = hz;

    const s1 = this.actx.createOscillator();
    const s2 = this.actx.createOscillator();
    const vibOsc = this.actx.createOscillator();
    const vibGain = this.actx.createGain();
    const sf = this.actx.createBiquadFilter();
    const sg = this.actx.createGain();
    const pan = this.actx.createStereoPanner();

    s1.type = 'sawtooth';
    s2.type = isHouseTrack ? 'triangle' : 'square';

    // Smooth portamento pitch glide from previous solo note!
    s1.frequency.setValueAtTime(prevHz, t);
    s1.frequency.exponentialRampToValueAtTime(hz, t + 0.028);
    s2.frequency.setValueAtTime(prevHz * 1.003, t);
    s2.frequency.exponentialRampToValueAtTime(hz * 1.003, t + 0.028);

    // Expressive 5.8 Hz LFO pitch vibrato (±9 cents)
    vibOsc.type = 'sine';
    vibOsc.frequency.value = 5.8;
    vibGain.gain.setValueAtTime(1.5, t);
    vibGain.gain.linearRampToValueAtTime(9.5, t + stepDur * 0.9);
    vibOsc.connect(vibGain);
    vibGain.connect(s1.detune);
    vibGain.connect(s2.detune);

    sf.type = 'lowpass';
    sf.frequency.setValueAtTime(4800, t);
    sf.frequency.exponentialRampToValueAtTime(1650, t + stepDur * 2.25);
    sf.Q.value = 3.4;

    pan.pan.value = Math.sin(t * 1.7) * 0.24;

    const noteLen = stepDur * 2.35;
    sg.gain.setValueAtTime(0.0001, t);
    sg.gain.linearRampToValueAtTime(0.082, t + 0.012);
    sg.gain.exponentialRampToValueAtTime(0.0008, t + noteLen);

    s1.connect(sf);
    s2.connect(sf);
    sf.connect(sg);
    sg.connect(pan);
    pan.connect(this.musicGain);
    if (this.delaySendGain) sg.connect(this.delaySendGain);
    if (this.reverbSendGain) sg.connect(this.reverbSendGain);

    vibOsc.start(t);
    s1.start(t);
    s2.start(t);
    vibOsc.stop(t + noteLen + 0.02);
    s1.stop(t + noteLen + 0.02);
    s2.stop(t + noteLen + 0.02);
  }

  private scheduleStep(
    trackIdx: number,
    step: number,
    trackCounter: number,
    t: number,
    stepDur: number
  ): void {
    if (!this.actx || !this.musicGain) return;

    const posInTrack = trackCounter % STEPS_PER_TRACK;
    // 0: Verse (0..127), 1: Pre-Chorus & Build-Up (128..255), 2: Full Chorus (256..383), 3: Expressive Solo (384..511)
    const section = Math.floor(posInTrack / 128);
    const localStep = posInTrack % 128;
    const localBar = Math.floor(localStep / 16); // 0..7 within the 8-bar section
    const isBuildUpRiserBar = section === 1 && localBar === 7;

    if ((section === 2 || section === 3) && localStep === 0) {
      this.triggerCymbalCrash(t, 0.15);
    }
    if (isBuildUpRiserBar && localStep === 112) {
      this.triggerBuildUpSweep(t, stepDur * 16);
    }

    // =========================================================================
    // TRACK 0 ("01. Night City Overdrive") — SIGNATURE CORE + CHORUS & SOLO!
    // =========================================================================
    if (trackIdx === 0) {
      const bar = Math.floor(step / 16) % 4;
      const chord = RADIO_TRACKS[0].chords[bar];
      const s = step % 16;

      if (s % 4 === 0) {
        this.triggerDrumKick(t, 155, 40, section >= 2 ? 0.65 : 0.62);
      }

      if (s % 2 === 1 && this.pinkNoiseBuffer) {
        this.triggerHat(t, s % 4 === 3, s % 4 === 3 ? 0.12 : 0.055);
      }

      if (isBuildUpRiserBar) {
        const rollIdx = localStep - 112;
        if (rollIdx % 2 === 0 || rollIdx >= 12) {
          this.triggerSnareOrClap(t, false, 0.35 + (rollIdx / 16) * 0.65);
        }
      } else if (s === 4 || s === 12) {
        this.triggerSnareOrClap(t, false, 0.92);
      }

      if (s !== 4 && s !== 12 && !this.isAirborne) {
        const bo = this.actx.createOscillator();
        const bg = this.actx.createGain();
        const bf = this.actx.createBiquadFilter();
        bf.type = 'lowpass';
        bf.frequency.setValueAtTime(260, t);
        bf.frequency.exponentialRampToValueAtTime(
          this.isBoosting || section >= 2 ? 1520 : 980,
          t + 0.055
        );
        bf.Q.value = 5.2;
        bo.type = 'sawtooth';
        const octaveShift = s % 4 === 2 ? 0 : -12;
        bo.frequency.value = noteFreq(chord[0] + octaveShift, 55);
        bg.gain.setValueAtTime(0.0001, t);
        bg.gain.linearRampToValueAtTime(0.24, t + 0.01);
        bg.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
        bo.connect(bf);
        bf.connect(bg);
        bg.connect(this.musicGain);
        bo.start(t);
        bo.stop(t + 0.16);
      }

      // Signature crystalline square arpeggio (+ stereo spatial send in Chorus/Solo!)
      const ao = this.actx.createOscillator();
      const ag = this.actx.createGain();
      ao.type = 'square';
      const semi = chord[s % 3] + (s % 6 < 3 ? 12 : 24);
      ao.frequency.value = noteFreq(semi, 220);
      ag.gain.setValueAtTime(0.0001, t);
      ag.gain.linearRampToValueAtTime(section === 3 ? 0.046 : 0.06, t + 0.006);
      ag.gain.exponentialRampToValueAtTime(0.001, t + 0.095);
      ao.connect(ag);
      ag.connect(this.musicGain);
      if (section >= 2 && this.delaySendGain) ag.connect(this.delaySendGain);
      ao.start(t);
      ao.stop(t + 0.11);

      // Warm Stereo Hall Pad in Chorus & Solo
      if (section >= 2 && s === 0) {
        const barDur = stepDur * 16;
        for (let n = 0; n < chord.length; n++) {
          const po = this.actx.createOscillator();
          const pf = this.actx.createBiquadFilter();
          const pg = this.actx.createGain();
          po.type = 'sawtooth';
          po.detune.value = (n - 1) * 9;
          po.frequency.value = noteFreq(chord[n], 220);
          pf.type = 'lowpass';
          pf.frequency.value = 1850;
          pg.gain.setValueAtTime(0.0001, t);
          pg.gain.linearRampToValueAtTime(0.032, t + 0.1);
          pg.gain.exponentialRampToValueAtTime(0.0008, t + barDur * 0.98);
          po.connect(pf);
          pf.connect(pg);
          pg.connect(this.musicGain);
          if (this.reverbSendGain) pg.connect(this.reverbSendGain);
          po.start(t);
          po.stop(t + barDur);
        }
      }

      // Section 3: Soaring Overdrive Guitar-Synth Solo!
      if (section === 3) {
        const soloNote = STUDIO_SOLOS[0][step % 32];
        if (soloNote !== null && soloNote !== undefined) {
          this.triggerExpressiveSoloNote(t, noteFreq(soloNote, 220), stepDur, false);
        }
      }
      return;
    }

    // =========================================================================
    // TRACKS 2..6: VERSE -> BUILD-UP -> CHORUS -> EXPRESSIVE SOLO ARRANGEMENT!
    // =========================================================================
    const tr = RADIO_TRACKS[trackIdx];
    const bar = Math.floor(step / 16) % 4;
    const s = step % 16;
    const chord = tr.chords[bar];
    const isHouseTrack = trackIdx === 2 || trackIdx === 4;
    const isOnBeat = s % 4 === 0;

    // 1. Dynamic Kick (drops out on last 4 16ths of build-up bar for dramatic Chorus impact!)
    const muteKickForDrop = isBuildUpRiserBar && localStep >= 124;
    if (!muteKickForDrop && (isOnBeat || (trackIdx === 3 && s === 14 && bar % 2 === 1))) {
      this.triggerDrumKick(
        t,
        isHouseTrack ? 148 : 162,
        44,
        section >= 2 ? 0.66 : 0.62
      );
    }

    // 2. Snare / Nightclub Clap + Exciting 16th-Note Pre-Chorus Snare Crescendo Roll!
    if (isBuildUpRiserBar) {
      const rollStep = localStep - 112; // 0..15
      if (rollStep < 8 ? rollStep % 2 === 0 : true) {
        const vel = 0.32 + (rollStep / 15) * 0.72;
        this.triggerSnareOrClap(t, isHouseTrack, vel);
      }
    } else if (s === 4 || s === 12 || (bar === 3 && s === 15 && !isHouseTrack)) {
      this.triggerSnareOrClap(t, isHouseTrack, section >= 2 ? 1.05 : 0.92);
    }

    // 3. Groove Hi-Hats (brighter open offbeat hats in Chorus & Solo)
    const hatBoost = section >= 2 ? 1.18 : 0.92;
    if (isHouseTrack) {
      if (s % 4 === 2) {
        this.triggerHat(t, true, 0.12 * hatBoost);
      } else if (s % 2 === 1 && section >= 1) {
        this.triggerHat(t, false, 0.046 * hatBoost);
      }
    } else {
      this.triggerHat(t, s % 4 === 2, (s % 4 === 2 ? 0.092 : 0.04) * hatBoost);
    }

    // 4. Tight Audible Bassline (opens filter progressively from Verse -> Chorus!)
    const bassFilterBoost = section === 0 ? 0.82 : section === 1 ? 0.95 + localBar * 0.04 : 1.25;
    if (trackIdx === 2) {
      const bassOffset = CLUB_HOUSE_BASS_STEPS[s];
      if (bassOffset !== null) {
        const bo1 = this.actx.createOscillator();
        const bo2 = this.actx.createOscillator();
        const bf = this.actx.createBiquadFilter();
        const bg = this.actx.createGain();
        bo1.type = 'sawtooth';
        bo2.type = 'square';
        const hz = noteFreq(chord[0] + bassOffset, tr.rootHz);
        bo1.frequency.value = hz;
        bo2.frequency.value = hz * 1.006;
        bf.type = 'lowpass';
        bf.frequency.setValueAtTime(1380 * bassFilterBoost, t);
        bf.frequency.exponentialRampToValueAtTime(190, t + 0.13);
        bf.Q.value = 4.6;
        const sidechain = isOnBeat ? 0.13 : 0.26;
        bg.gain.setValueAtTime(0.0001, t);
        bg.gain.linearRampToValueAtTime(sidechain, t + 0.008);
        bg.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
        bo1.connect(bf);
        bo2.connect(bf);
        bf.connect(bg);
        bg.connect(this.musicGain);
        bo1.start(t);
        bo2.start(t);
        bo1.stop(t + 0.18);
        bo2.stop(t + 0.18);
      }
    } else if (trackIdx === 4) {
      if (s % 4 !== 0) {
        const bo = this.actx.createOscillator();
        const bf = this.actx.createBiquadFilter();
        const bg = this.actx.createGain();
        bo.type = 'sawtooth';
        const oct = s % 4 === 2 ? 12 : 0;
        bo.frequency.value = noteFreq(chord[0] + oct, tr.rootHz);
        bf.type = 'lowpass';
        bf.frequency.setValueAtTime(760 * bassFilterBoost, t);
        bf.frequency.exponentialRampToValueAtTime(175, t + 0.14);
        bf.Q.value = 3.2;
        bg.gain.setValueAtTime(0.0001, t);
        bg.gain.linearRampToValueAtTime(0.24, t + 0.01);
        bg.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
        bo.connect(bf);
        bf.connect(bg);
        bg.connect(this.musicGain);
        bo.start(t);
        bo.stop(t + 0.17);
      }
    } else {
      if (!isOnBeat) {
        const bo = this.actx.createOscillator();
        const bf = this.actx.createBiquadFilter();
        const bg = this.actx.createGain();
        bo.type = 'sawtooth';
        const oct = s % 2 === 0 ? 12 : 0;
        bo.frequency.value = noteFreq(chord[0] + oct, tr.rootHz);
        bf.type = 'lowpass';
        bf.frequency.setValueAtTime((trackIdx === 3 ? 1620 : 1180) * bassFilterBoost, t);
        bf.frequency.exponentialRampToValueAtTime(240, t + 0.11);
        bf.Q.value = trackIdx === 3 ? 5.6 : 4.2;
        bg.gain.setValueAtTime(0.0001, t);
        bg.gain.linearRampToValueAtTime(0.24, t + 0.008);
        bg.gain.exponentialRampToValueAtTime(0.001, t + 0.135);
        bo.connect(bf);
        bf.connect(bg);
        bg.connect(this.musicGain);
        bo.start(t);
        bo.stop(t + 0.15);
      }
    }

    // 5. Section-Aware House Stabs or Wide Stereo Juno Supersaw Pads (routed into Hall Reverb!)
    const padBaseHz = tr.rootHz * 4;
    const padCutoff =
      section === 0
        ? 1050
        : section === 1
          ? 1250 + localBar * 185
          : 2450;

    if (isHouseTrack) {
      if (s === 0 || s === 6 || s === 10 || (bar % 2 === 1 && s === 14)) {
        for (let n = 0; n < chord.length; n++) {
          const co = this.actx.createOscillator();
          const cf = this.actx.createBiquadFilter();
          const cg = this.actx.createGain();
          co.type = n % 2 === 0 ? 'sawtooth' : 'triangle';
          co.detune.value = (n - 1.5) * (section >= 2 ? 9 : 6);
          co.frequency.value = noteFreq(chord[n], padBaseHz);
          cf.type = 'lowpass';
          cf.frequency.setValueAtTime(padCutoff + 450, t);
          cf.frequency.exponentialRampToValueAtTime(480, t + 0.19);
          cg.gain.setValueAtTime(0.0001, t);
          cg.gain.linearRampToValueAtTime(section >= 2 ? 0.046 : 0.036, t + 0.01);
          cg.gain.exponentialRampToValueAtTime(0.0008, t + 0.23);
          co.connect(cf);
          cf.connect(cg);
          cg.connect(this.musicGain);
          if (this.delaySendGain) cg.connect(this.delaySendGain);
          if (this.reverbSendGain) cg.connect(this.reverbSendGain);
          co.start(t);
          co.stop(t + 0.25);
        }
      }
    } else if (s === 0) {
      const barDur = stepDur * 16;
      for (let n = 0; n < chord.length; n++) {
        const po = this.actx.createOscillator();
        const pf = this.actx.createBiquadFilter();
        const pg = this.actx.createGain();
        po.type = 'sawtooth';
        po.detune.value = (n - 1.5) * (section >= 2 ? 11 : 7);
        po.frequency.value = noteFreq(chord[n], padBaseHz);
        pf.type = 'lowpass';
        pf.frequency.value = padCutoff;
        pg.gain.setValueAtTime(0.0001, t);
        pg.gain.linearRampToValueAtTime(section >= 2 ? 0.042 : 0.03, t + 0.12);
        pg.gain.setValueAtTime(section >= 2 ? 0.036 : 0.026, t + barDur * 0.78);
        pg.gain.exponentialRampToValueAtTime(0.0008, t + barDur * 0.99);
        po.connect(pf);
        pf.connect(pg);
        pg.connect(this.musicGain);
        if (this.reverbSendGain) pg.connect(this.reverbSendGain);
        po.start(t);
        po.stop(t + barDur);
      }
    }

    // 6. Sparkling Crystalline Arpeggio (restrained in Verse, sparkling wide in Chorus!)
    if ((section >= 1 || s % 2 === 0) && (!isHouseTrack || s % 2 === 0)) {
      const ao = this.actx.createOscillator();
      const af = this.actx.createBiquadFilter();
      const ag = this.actx.createGain();
      ao.type = trackIdx === 3 ? 'sawtooth' : 'triangle';
      const highOctave = section === 2 && s % 4 === 3 ? 36 : s % 8 < 4 ? 12 : 24;
      const arpNote = chord[s % chord.length] + highOctave;
      ao.frequency.value = noteFreq(arpNote, padBaseHz);
      af.type = 'lowpass';
      af.frequency.value = section === 0 ? 2100 : 3500;
      ag.gain.setValueAtTime(0.0001, t);
      const arpVol =
        section === 0
          ? 0.028
          : section === 3
            ? 0.034
            : isHouseTrack
              ? 0.042
              : 0.054;
      ag.gain.linearRampToValueAtTime(arpVol, t + 0.006);
      ag.gain.exponentialRampToValueAtTime(0.0008, t + 0.115);
      ao.connect(af);
      af.connect(ag);
      ag.connect(this.musicGain);
      if (this.delaySendGain) ag.connect(this.delaySendGain);
      ao.start(t);
      ao.stop(t + 0.13);
    }

    // 7. SECTION-DRIVEN LEAD MELODY vs EXPRESSIVE VIBRATO/GLIDE SOLO!
    const leadBaseHz = tr.rootHz * 4;

    if (section === 3) {
      // Section 3 (Bars 25..32): Expressive Guitar-Synth Solo with Portamento & LFO Vibrato!
      const solo = STUDIO_SOLOS[trackIdx];
      const soloNote = solo ? solo[step % 32] : null;
      if (soloNote !== null && soloNote !== undefined) {
        this.triggerExpressiveSoloNote(t, noteFreq(soloNote, leadBaseHz), stepDur, isHouseTrack);
      }
    } else if (section >= 1 || localBar >= 4) {
      // Verse 2nd half (gentle), Pre-Chorus (building), and Section 2 Full Chorus (octave-shimmer anthem!)
      const melody = STUDIO_MELODIES[trackIdx];
      const melNote = melody ? melody[step % 32] : null;
      if (melNote !== null && melNote !== undefined) {
        const hz = noteFreq(melNote, leadBaseHz);
        const isChorus = section === 2;

        const l1 = this.actx.createOscillator();
        const l2 = this.actx.createOscillator();
        const lf = this.actx.createBiquadFilter();
        const lg = this.actx.createGain();

        l1.type = 'sawtooth';
        l2.type = isHouseTrack ? 'triangle' : 'square';
        l1.frequency.value = hz;
        // In Full Chorus, second oscillator shimmers +1 octave higher for a massive euphoric hook!
        l2.frequency.value = isChorus ? hz * 2 : hz;
        l1.detune.value = -7;
        l2.detune.value = 7;

        lf.type = 'lowpass';
        const leadBright = section === 0 ? 2400 : isChorus ? 4600 : 3600;
        lf.frequency.setValueAtTime(leadBright, t);
        lf.frequency.exponentialRampToValueAtTime(1150, t + stepDur * 1.9);
        lf.Q.value = 2.2;

        const leadGain = section === 0 ? 0.048 : isChorus ? 0.074 : 0.064;
        lg.gain.setValueAtTime(0.0001, t);
        lg.gain.linearRampToValueAtTime(leadGain, t + 0.012);
        lg.gain.exponentialRampToValueAtTime(0.0008, t + stepDur * 2.15);

        l1.connect(lf);
        l2.connect(lf);
        lf.connect(lg);
        lg.connect(this.musicGain);
        if (this.delaySendGain) lg.connect(this.delaySendGain);
        if (this.reverbSendGain) lg.connect(this.reverbSendGain);

        l1.start(t);
        l2.start(t);
        l1.stop(t + stepDur * 2.25);
        l2.stop(t + stepDur * 2.25);
      }
    }
  }

  public playNitroIgnition(): void {
    if (!this.actx || !this.sfxGain || !this.soundEnabled) return;
    const t = this.actx.currentTime;
    const o = this.actx.createOscillator();
    const g = this.actx.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(85, t);
    o.frequency.exponentialRampToValueAtTime(520, t + 0.28);
    g.gain.setValueAtTime(0.24, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
    o.connect(g);
    g.connect(this.sfxGain);
    o.start(t);
    o.stop(t + 0.36);
  }

  public playBlowOffValve(): void {
    if (!this.actx || !this.sfxGain || !this.soundEnabled || !this.pinkNoiseBuffer) return;
    const t = this.actx.currentTime;
    const ns = this.actx.createBufferSource();
    ns.buffer = this.pinkNoiseBuffer;
    const f = this.actx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(4200, t);
    f.frequency.exponentialRampToValueAtTime(1800, t + 0.16);
    f.Q.value = 3.5;
    const g = this.actx.createGain();
    g.gain.setValueAtTime(0.2, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    ns.connect(f);
    f.connect(g);
    g.connect(this.sfxGain);
    ns.start(t);
    ns.stop(t + 0.2);
  }

  public playGearShift(): void {
    if (!this.actx || !this.sfxGain || !this.soundEnabled) return;
    const t = this.actx.currentTime;
    const o = this.actx.createOscillator();
    const g = this.actx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(180, t);
    o.frequency.exponentialRampToValueAtTime(65, t + 0.07);
    g.gain.setValueAtTime(0.16, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
    o.connect(g);
    g.connect(this.sfxGain);
    o.start(t);
    o.stop(t + 0.09);
  }

  public playUiClick(): void {
    if (!this.actx || !this.sfxGain || !this.soundEnabled) return;
    const t = this.actx.currentTime;
    const o = this.actx.createOscillator();
    const g = this.actx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(680, t);
    o.frequency.exponentialRampToValueAtTime(980, t + 0.045);
    g.gain.setValueAtTime(0.11, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
    o.connect(g);
    g.connect(this.sfxGain);
    o.start(t);
    o.stop(t + 0.06);
  }

  public playDodge(): void {
    if (!this.actx || !this.sfxGain || !this.soundEnabled) return;
    const t = this.actx.currentTime;
    const o = this.actx.createOscillator();
    const g = this.actx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(240, t);
    o.frequency.exponentialRampToValueAtTime(640, t + 0.11);
    g.gain.setValueAtTime(0.18, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    o.connect(g);
    g.connect(this.sfxGain);
    o.start(t);
    o.stop(t + 0.15);
  }

  public playNearMiss(combo: number): void {
    if (!this.actx || !this.sfxGain || !this.soundEnabled) return;
    const t = this.actx.currentTime;
    const o = this.actx.createOscillator();
    const g = this.actx.createGain();
    o.type = 'triangle';
    const base = 360 + Math.min(combo, 6) * 65;
    o.frequency.setValueAtTime(base, t);
    o.frequency.exponentialRampToValueAtTime(base * 1.45, t + 0.14);
    g.gain.setValueAtTime(0.22, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    o.connect(g);
    g.connect(this.sfxGain);
    o.start(t);
    o.stop(t + 0.2);
  }

  public playOrbPickup(isJumpPad = false): void {
    if (!this.actx || !this.sfxGain || !this.soundEnabled) return;
    const t = this.actx.currentTime;
    const notes = isJumpPad ? [440, 554.37, 659.25, 880] : [523.25, 659.25, 783.99];
    notes.forEach((freq, idx) => {
      if (!this.actx || !this.sfxGain) return;
      const o = this.actx.createOscillator();
      const g = this.actx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(freq, t + idx * 0.045);
      g.gain.setValueAtTime(0.2, t + idx * 0.045);
      g.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.045 + 0.18);
      o.connect(g);
      g.connect(this.sfxGain);
      o.start(t + idx * 0.045);
      o.stop(t + idx * 0.045 + 0.2);
    });
  }

  public playUnlockFanfare(): void {
    if (!this.actx || !this.sfxGain || !this.soundEnabled) return;
    const t = this.actx.currentTime;
    const fanfare = [523.25, 659.25, 783.99, 1046.5];
    fanfare.forEach((freq, idx) => {
      if (!this.actx || !this.sfxGain) return;
      const o = this.actx.createOscillator();
      const g = this.actx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(freq, t + idx * 0.07);
      g.gain.setValueAtTime(0.24, t + idx * 0.07);
      g.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.07 + 0.32);
      o.connect(g);
      g.connect(this.sfxGain);
      o.start(t + idx * 0.07);
      o.stop(t + idx * 0.07 + 0.35);
    });
  }

  public playCrash(): void {
    if (!this.actx || !this.sfxGain || !this.soundEnabled || !this.pinkNoiseBuffer) return;
    const t = this.actx.currentTime;
    const ns = this.actx.createBufferSource();
    ns.buffer = this.pinkNoiseBuffer;
    const f = this.actx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(1400, t);
    f.frequency.exponentialRampToValueAtTime(120, t + 0.38);
    const g = this.actx.createGain();
    g.gain.setValueAtTime(0.55, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
    ns.connect(f);
    f.connect(g);
    g.connect(this.sfxGain);
    ns.start(t);
    ns.stop(t + 0.44);
  }

  public playBackfirePop(intensity = 1): void {
    if (!this.actx || !this.sfxGain || !this.soundEnabled || !this.pinkNoiseBuffer) return;
    const baseT = this.actx.currentTime;
    const pops = intensity > 0.72 ? [0, 0.062] : [0];

    for (let idx = 0; idx < pops.length; idx++) {
      const t = baseT + pops[idx];
      const vol = (idx === 0 ? 0.34 : 0.23) * Math.min(1.2, Math.max(0.4, intensity));

      // Sharp titanium pipe crackle
      const ns = this.actx.createBufferSource();
      ns.buffer = this.pinkNoiseBuffer;
      const bp = this.actx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(idx === 0 ? 920 : 760, t);
      bp.frequency.exponentialRampToValueAtTime(190, t + 0.085);
      bp.Q.value = 1.6;
      const ng = this.actx.createGain();
      ng.gain.setValueAtTime(vol, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.095);
      ns.connect(bp);
      bp.connect(ng);
      ng.connect(this.sfxGain);
      ns.start(t);
      ns.stop(t + 0.11);

      // Low-end exhaust thump
      const thump = this.actx.createOscillator();
      const tg = this.actx.createGain();
      thump.type = 'triangle';
      thump.frequency.setValueAtTime(idx === 0 ? 155 : 132, t);
      thump.frequency.exponentialRampToValueAtTime(46, t + 0.08);
      tg.gain.setValueAtTime(vol * 0.75, t);
      tg.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      thump.connect(tg);
      tg.connect(this.sfxGain);
      thump.start(t);
      thump.stop(t + 0.1);
    }
  }

  public playBikeHorn(): void {
    if (!this.actx || !this.sfxGain || !this.soundEnabled) return;
    const t = this.actx.currentTime;
    const lp = this.actx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1750, t);
    const g = this.actx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.22, t + 0.018);
    g.gain.setValueAtTime(0.2, t + 0.19);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.26);

    const o1 = this.actx.createOscillator();
    const o2 = this.actx.createOscillator();
    o1.type = 'sawtooth';
    o2.type = 'triangle';
    o1.frequency.setValueAtTime(415, t);
    o2.frequency.setValueAtTime(512, t);

    o1.connect(lp);
    o2.connect(lp);
    lp.connect(g);
    g.connect(this.sfxGain);
    o1.start(t);
    o2.start(t);
    o1.stop(t + 0.27);
    o2.stop(t + 0.27);
  }

  public playTrafficPassBy(pan: number, relSpeedKmh: number, withHorn = false): void {
    if (!this.actx || !this.sfxGain || !this.soundEnabled || !this.pinkNoiseBuffer) return;
    const t = this.actx.currentTime;
    const clampedPan = Math.max(-1, Math.min(1, pan));
    const speedFactor = Math.min(1.5, Math.max(0.35, relSpeedKmh / 145));

    const panner = this.actx.createStereoPanner();
    panner.pan.setValueAtTime(clampedPan, t);
    panner.connect(this.sfxGain);

    // Aerodynamic Doppler pass-by whoosh
    const ns = this.actx.createBufferSource();
    ns.buffer = this.pinkNoiseBuffer;
    const bp = this.actx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 1.4;
    const startHz = 620 + speedFactor * 520;
    const endHz = 180 + speedFactor * 95;
    bp.frequency.setValueAtTime(startHz, t);
    bp.frequency.exponentialRampToValueAtTime(endHz, t + 0.34);

    const wg = this.actx.createGain();
    wg.gain.setValueAtTime(0.001, t);
    wg.gain.linearRampToValueAtTime(0.16 * speedFactor, t + 0.08);
    wg.gain.exponentialRampToValueAtTime(0.001, t + 0.36);

    ns.connect(bp);
    bp.connect(wg);
    wg.connect(panner);
    ns.start(t);
    ns.stop(t + 0.38);

    // Optional oncoming car dual-tone horn with real Doppler pitch drop!
    if (withHorn) {
      const hg = this.actx.createGain();
      hg.gain.setValueAtTime(0.001, t);
      hg.gain.linearRampToValueAtTime(0.14, t + 0.03);
      hg.gain.setValueAtTime(0.13, t + 0.22);
      hg.gain.exponentialRampToValueAtTime(0.001, t + 0.38);

      const hFilter = this.actx.createBiquadFilter();
      hFilter.type = 'lowpass';
      hFilter.frequency.value = 1450;

      const h1 = this.actx.createOscillator();
      const h2 = this.actx.createOscillator();
      h1.type = 'sawtooth';
      h2.type = 'sawtooth';
      const dopplerDrop = Math.max(0.76, 1 - speedFactor * 0.14);
      h1.frequency.setValueAtTime(365, t);
      h1.frequency.exponentialRampToValueAtTime(365 * dopplerDrop, t + 0.36);
      h2.frequency.setValueAtTime(456, t);
      h2.frequency.exponentialRampToValueAtTime(456 * dopplerDrop, t + 0.36);

      h1.connect(hFilter);
      h2.connect(hFilter);
      hFilter.connect(hg);
      hg.connect(panner);
      h1.start(t);
      h2.start(t);
      h1.stop(t + 0.4);
      h2.stop(t + 0.4);
    }
  }

  public playConeHit(): void {
    if (!this.actx || !this.sfxGain || !this.soundEnabled) return;
    const t = this.actx.currentTime;
    const o = this.actx.createOscillator();
    const g = this.actx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(210, t);
    o.frequency.exponentialRampToValueAtTime(74, t + 0.09);
    g.gain.setValueAtTime(0.22, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
    o.connect(g);
    g.connect(this.sfxGain);
    o.start(t);
    o.stop(t + 0.12);
  }

  public playCurbBump(intensity01 = 0.7): void {
    if (!this.actx || !this.sfxGain || !this.soundEnabled) return;
    const t = this.actx.currentTime;
    const clamped = Math.max(0.2, Math.min(1.2, intensity01));

    // Low-frequency rubber tire & fork compression thud against granite curb
    const sub = this.actx.createOscillator();
    const sg = this.actx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(118 + clamped * 34, t);
    sub.frequency.exponentialRampToValueAtTime(42, t + 0.11);
    sg.gain.setValueAtTime(0.26 * clamped, t);
    sg.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
    sub.connect(sg);
    sg.connect(this.sfxGain);
    sub.start(t);
    sub.stop(t + 0.14);

    if (this.pinkNoiseBuffer) {
      const ns = this.actx.createBufferSource();
      ns.buffer = this.pinkNoiseBuffer;
      const lp = this.actx.createBiquadFilter();
      lp.type = 'bandpass';
      lp.frequency.setValueAtTime(340 + clamped * 220, t);
      lp.Q.value = 1.4;
      const ng = this.actx.createGain();
      ng.gain.setValueAtTime(0.14 * clamped, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.075);
      ns.connect(lp);
      lp.connect(ng);
      ng.connect(this.sfxGain);
      ns.start(t);
      ns.stop(t + 0.085);
    }
  }

  public playMarketPitStop(): void {
    if (!this.actx || !this.sfxGain || !this.soundEnabled) return;
    const t = this.actx.currentTime;

    // Quick pneumatic wrench / service click
    if (this.pinkNoiseBuffer) {
      for (let k = 0; k < 2; k++) {
        const ns = this.actx.createBufferSource();
        ns.buffer = this.pinkNoiseBuffer;
        const bp = this.actx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(1850 + k * 420, t + k * 0.055);
        bp.Q.value = 2.6;
        const ng = this.actx.createGain();
        ng.gain.setValueAtTime(0.14, t + k * 0.055);
        ng.gain.exponentialRampToValueAtTime(0.001, t + k * 0.055 + 0.045);
        ns.connect(bp);
        bp.connect(ng);
        ng.connect(this.sfxGain);
        ns.start(t + k * 0.055);
        ns.stop(t + k * 0.055 + 0.055);
      }
    }

    // Warm 24/7 Supermarket door & full-repair ascending chord
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((freq, idx) => {
      if (!this.actx || !this.sfxGain) return;
      const delay = 0.09 + idx * 0.055;
      const o = this.actx.createOscillator();
      const g = this.actx.createGain();
      o.type = idx === notes.length - 1 ? 'sine' : 'triangle';
      o.frequency.setValueAtTime(freq, t + delay);
      g.gain.setValueAtTime(0.2, t + delay);
      g.gain.exponentialRampToValueAtTime(0.001, t + delay + 0.28);
      o.connect(g);
      g.connect(this.sfxGain);
      o.start(t + delay);
      o.stop(t + delay + 0.3);
    });
  }

  public playCarWashSpray(): void {
    if (!this.actx || !this.sfxGain || !this.soundEnabled) return;
    const t = this.actx.currentTime;

    // Pressurized water/foam spray jet whoosh
    if (this.pinkNoiseBuffer) {
      const ns = this.actx.createBufferSource();
      ns.buffer = this.pinkNoiseBuffer;
      const bp = this.actx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1100, t);
      bp.frequency.exponentialRampToValueAtTime(2900, t + 0.28);
      bp.frequency.exponentialRampToValueAtTime(1450, t + 0.68);
      bp.Q.value = 1.25;

      const ng = this.actx.createGain();
      ng.gain.setValueAtTime(0.001, t);
      ng.gain.linearRampToValueAtTime(0.22, t + 0.08);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.72);
      ns.connect(bp);
      bp.connect(ng);
      ng.connect(this.sfxGain);
      ns.start(t);
      ns.stop(t + 0.75);
    }

    // Crisp wax-gleam sparkle arpeggio
    const gleamNotes = [659.25, 880, 1174.66, 1567.98];
    gleamNotes.forEach((freq, idx) => {
      if (!this.actx || !this.sfxGain) return;
      const delay = 0.14 + idx * 0.05;
      const o = this.actx.createOscillator();
      const g = this.actx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(freq, t + delay);
      g.gain.setValueAtTime(0.14, t + delay);
      g.gain.exponentialRampToValueAtTime(0.001, t + delay + 0.22);
      o.connect(g);
      g.connect(this.sfxGain);
      o.start(t + delay);
      o.stop(t + delay + 0.24);
    });
  }

  public playFuelRefill(): void {
    if (!this.actx || !this.sfxGain || !this.soundEnabled) return;
    const t = this.actx.currentTime;

    // Nozzle latch click + pressurized N2O / high-octane charge sweep
    const sweep = this.actx.createOscillator();
    const sg = this.actx.createGain();
    sweep.type = 'sawtooth';
    sweep.frequency.setValueAtTime(190, t);
    sweep.frequency.exponentialRampToValueAtTime(640, t + 0.34);
    const lp = this.actx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1350, t);
    sg.gain.setValueAtTime(0.12, t);
    sg.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
    sweep.connect(lp);
    lp.connect(sg);
    sg.connect(this.sfxGain);
    sweep.start(t);
    sweep.stop(t + 0.38);

    const confirmNotes = [587.33, 880, 1174.66];
    confirmNotes.forEach((freq, idx) => {
      if (!this.actx || !this.sfxGain) return;
      const delay = 0.18 + idx * 0.055;
      const o = this.actx.createOscillator();
      const g = this.actx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(freq, t + delay);
      g.gain.setValueAtTime(0.17, t + delay);
      g.gain.exponentialRampToValueAtTime(0.001, t + delay + 0.24);
      o.connect(g);
      g.connect(this.sfxGain);
      o.start(t + delay);
      o.stop(t + delay + 0.26);
    });
  }

  public playPneumaticWrench(): void {
    if (!this.actx || !this.sfxGain || !this.soundEnabled) return;
    const t = this.actx.currentTime;

    // Authentic twin pneumatic impact-wrench ratchets ("вжж-тк-тк")
    for (let burst = 0; burst < 2; burst++) {
      const bStart = t + burst * 0.16;
      const motor = this.actx.createOscillator();
      const mg = this.actx.createGain();
      motor.type = 'sawtooth';
      motor.frequency.setValueAtTime(240 + burst * 45, bStart);
      motor.frequency.linearRampToValueAtTime(360 + burst * 55, bStart + 0.11);
      mg.gain.setValueAtTime(0.09, bStart);
      mg.gain.exponentialRampToValueAtTime(0.001, bStart + 0.13);
      motor.connect(mg);
      mg.connect(this.sfxGain);
      motor.start(bStart);
      motor.stop(bStart + 0.14);

      if (this.pinkNoiseBuffer) {
        for (let tap = 0; tap < 3; tap++) {
          const tt = bStart + 0.02 + tap * 0.032;
          const ns = this.actx.createBufferSource();
          ns.buffer = this.pinkNoiseBuffer;
          const bp = this.actx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.frequency.setValueAtTime(2100 + tap * 260, tt);
          bp.Q.value = 3.2;
          const ng = this.actx.createGain();
          ng.gain.setValueAtTime(0.16, tt);
          ng.gain.exponentialRampToValueAtTime(0.001, tt + 0.026);
          ns.connect(bp);
          bp.connect(ng);
          ng.connect(this.sfxGain);
          ns.start(tt);
          ns.stop(tt + 0.03);
        }
      }
    }

    // Crisp torque-spec lock chime
    const lockOsc = this.actx.createOscillator();
    const lockGain = this.actx.createGain();
    lockOsc.type = 'triangle';
    lockOsc.frequency.setValueAtTime(987.77, t + 0.34);
    lockOsc.frequency.setValueAtTime(1318.51, t + 0.4);
    lockGain.gain.setValueAtTime(0.16, t + 0.34);
    lockGain.gain.exponentialRampToValueAtTime(0.001, t + 0.62);
    lockOsc.connect(lockGain);
    lockGain.connect(this.sfxGain);
    lockOsc.start(t + 0.34);
    lockOsc.stop(t + 0.64);
  }

  /**
   * Realistic 3-stage marshrutka/bus sliding door OPEN SFX:
   * 1. Pneumatic air-valve hiss ("пшшш")
   * 2. Mechanical latch release click + dull seal pop
   * 3. Sliding rail roller rumble & servo glide
   */
  public playTransitDoorOpen(): void {
    if (!this.actx || !this.sfxGain || !this.soundEnabled) return;
    const t = this.actx.currentTime;

    // Stage 1: Pressurized pneumatic release hiss ("пссшш")
    if (this.pinkNoiseBuffer) {
      const hiss = this.actx.createBufferSource();
      hiss.buffer = this.pinkNoiseBuffer;
      const bp = this.actx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2650, t);
      bp.frequency.exponentialRampToValueAtTime(1250, t + 0.22);
      bp.Q.value = 1.6;
      const hg = this.actx.createGain();
      hg.gain.setValueAtTime(0.001, t);
      hg.gain.linearRampToValueAtTime(0.24, t + 0.025);
      hg.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      hiss.connect(bp);
      bp.connect(hg);
      hg.connect(this.sfxGain);
      hiss.start(t);
      hiss.stop(t + 0.26);
    }

    // Stage 2: Mechanical lock unlatch metallic click + low rubber seal pop
    const unlatchOsc = this.actx.createOscillator();
    const unlatchGain = this.actx.createGain();
    unlatchOsc.type = 'triangle';
    unlatchOsc.frequency.setValueAtTime(165, t + 0.045);
    unlatchOsc.frequency.exponentialRampToValueAtTime(68, t + 0.11);
    unlatchGain.gain.setValueAtTime(0.22, t + 0.045);
    unlatchGain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    unlatchOsc.connect(unlatchGain);
    unlatchGain.connect(this.sfxGain);
    unlatchOsc.start(t + 0.045);
    unlatchOsc.stop(t + 0.13);

    if (this.pinkNoiseBuffer) {
      const clickSrc = this.actx.createBufferSource();
      clickSrc.buffer = this.pinkNoiseBuffer;
      const cBp = this.actx.createBiquadFilter();
      cBp.type = 'bandpass';
      cBp.frequency.setValueAtTime(3400, t + 0.042);
      cBp.Q.value = 4.2;
      const cg = this.actx.createGain();
      cg.gain.setValueAtTime(0.22, t + 0.042);
      cg.gain.exponentialRampToValueAtTime(0.001, t + 0.075);
      clickSrc.connect(cBp);
      cBp.connect(cg);
      cg.connect(this.sfxGain);
      clickSrc.start(t + 0.042);
      clickSrc.stop(t + 0.085);
    }

    // Stage 3: Sliding door rail roller rumble & drive motor hum
    if (this.pinkNoiseBuffer) {
      const roll = this.actx.createBufferSource();
      roll.buffer = this.pinkNoiseBuffer;
      const rBp = this.actx.createBiquadFilter();
      rBp.type = 'bandpass';
      rBp.frequency.setValueAtTime(420, t + 0.08);
      rBp.frequency.linearRampToValueAtTime(690, t + 0.44);
      rBp.Q.value = 2.1;
      const rg = this.actx.createGain();
      rg.gain.setValueAtTime(0.001, t + 0.08);
      rg.gain.linearRampToValueAtTime(0.14, t + 0.14);
      rg.gain.linearRampToValueAtTime(0.11, t + 0.42);
      rg.gain.exponentialRampToValueAtTime(0.001, t + 0.52);
      roll.connect(rBp);
      rBp.connect(rg);
      rg.connect(this.sfxGain);
      roll.start(t + 0.08);
      roll.stop(t + 0.54);
    }

    const drive = this.actx.createOscillator();
    const dg = this.actx.createGain();
    drive.type = 'sawtooth';
    drive.frequency.setValueAtTime(145, t + 0.09);
    drive.frequency.linearRampToValueAtTime(215, t + 0.36);
    drive.frequency.linearRampToValueAtTime(160, t + 0.49);
    const dLp = this.actx.createBiquadFilter();
    dLp.type = 'lowpass';
    dLp.frequency.setValueAtTime(620, t + 0.09);
    dg.gain.setValueAtTime(0.001, t + 0.09);
    dg.gain.linearRampToValueAtTime(0.055, t + 0.14);
    dg.gain.exponentialRampToValueAtTime(0.001, t + 0.51);
    drive.connect(dLp);
    dLp.connect(dg);
    dg.connect(this.sfxGain);
    drive.start(t + 0.09);
    drive.stop(t + 0.53);
  }

  /**
   * Realistic 3-stage marshrutka/bus sliding door CLOSE SFX:
   * 1. Sliding rail roller motion back into frame
   * 2. Solid body thud into rubber door seal
   * 3. Mechanical latch snap + short pneumatic lock exhaust
   */
  public playTransitDoorClose(): void {
    if (!this.actx || !this.sfxGain || !this.soundEnabled) return;
    const t = this.actx.currentTime;

    // Stage 1: Sliding roller track movement
    if (this.pinkNoiseBuffer) {
      const roll = this.actx.createBufferSource();
      roll.buffer = this.pinkNoiseBuffer;
      const rBp = this.actx.createBiquadFilter();
      rBp.type = 'bandpass';
      rBp.frequency.setValueAtTime(640, t);
      rBp.frequency.linearRampToValueAtTime(410, t + 0.38);
      rBp.Q.value = 2.0;
      const rg = this.actx.createGain();
      rg.gain.setValueAtTime(0.001, t);
      rg.gain.linearRampToValueAtTime(0.14, t + 0.06);
      rg.gain.linearRampToValueAtTime(0.11, t + 0.34);
      rg.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
      roll.connect(rBp);
      rBp.connect(rg);
      rg.connect(this.sfxGain);
      roll.start(t);
      roll.stop(t + 0.44);
    }

    const drive = this.actx.createOscillator();
    const dg = this.actx.createGain();
    drive.type = 'sawtooth';
    drive.frequency.setValueAtTime(195, t + 0.02);
    drive.frequency.linearRampToValueAtTime(138, t + 0.36);
    const dLp = this.actx.createBiquadFilter();
    dLp.type = 'lowpass';
    dLp.frequency.setValueAtTime(580, t);
    dg.gain.setValueAtTime(0.001, t + 0.02);
    dg.gain.linearRampToValueAtTime(0.055, t + 0.08);
    dg.gain.exponentialRampToValueAtTime(0.001, t + 0.39);
    drive.connect(dLp);
    dLp.connect(dg);
    dg.connect(this.sfxGain);
    drive.start(t + 0.02);
    drive.stop(t + 0.41);

    // Stage 2: Door leaf thud into rubber seal (at t + 0.38s)
    const thud = this.actx.createOscillator();
    const tg = this.actx.createGain();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(118, t + 0.37);
    thud.frequency.exponentialRampToValueAtTime(46, t + 0.48);
    tg.gain.setValueAtTime(0.28, t + 0.37);
    tg.gain.exponentialRampToValueAtTime(0.001, t + 0.50);
    thud.connect(tg);
    tg.connect(this.sfxGain);
    thud.start(t + 0.37);
    thud.stop(t + 0.52);

    // Stage 3: Metallic latch snap + pneumatic pressure lock exhaust ("щёлк-пш")
    if (this.pinkNoiseBuffer) {
      const latch = this.actx.createBufferSource();
      latch.buffer = this.pinkNoiseBuffer;
      const lBp = this.actx.createBiquadFilter();
      lBp.type = 'bandpass';
      lBp.frequency.setValueAtTime(3250, t + 0.41);
      lBp.Q.value = 4.6;
      const lg = this.actx.createGain();
      lg.gain.setValueAtTime(0.24, t + 0.41);
      lg.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
      latch.connect(lBp);
      lBp.connect(lg);
      lg.connect(this.sfxGain);
      latch.start(t + 0.41);
      latch.stop(t + 0.46);

      const exhaust = this.actx.createBufferSource();
      exhaust.buffer = this.pinkNoiseBuffer;
      const eBp = this.actx.createBiquadFilter();
      eBp.type = 'bandpass';
      eBp.frequency.setValueAtTime(2150, t + 0.43);
      eBp.frequency.exponentialRampToValueAtTime(1180, t + 0.58);
      eBp.Q.value = 1.8;
      const eg = this.actx.createGain();
      eg.gain.setValueAtTime(0.16, t + 0.43);
      eg.gain.exponentialRampToValueAtTime(0.001, t + 0.60);
      exhaust.connect(eBp);
      eBp.connect(eg);
      eg.connect(this.sfxGain);
      exhaust.start(t + 0.43);
      exhaust.stop(t + 0.62);
    }
  }

  public playSpeedBumpThump(intensity01 = 0.7): void {
    if (!this.actx || !this.sfxGain || !this.soundEnabled) return;
    const t = this.actx.currentTime;
    const clamped = Math.max(0.25, Math.min(1, intensity01));
    for (let axle = 0; axle < 2; axle++) {
      const dtAxle = axle * 0.14;
      const o = this.actx.createOscillator();
      const g = this.actx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(94 - axle * 10, t + dtAxle);
      o.frequency.exponentialRampToValueAtTime(36, t + dtAxle + 0.12);
      g.gain.setValueAtTime(0.24 * clamped, t + dtAxle);
      g.gain.exponentialRampToValueAtTime(0.001, t + dtAxle + 0.13);
      o.connect(g);
      g.connect(this.sfxGain);
      o.start(t + dtAxle);
      o.stop(t + dtAxle + 0.15);
    }
  }

  public playPoliceWhistle(): void {
    if (!this.actx || !this.sfxGain || !this.soundEnabled) return;
    const t = this.actx.currentTime;

    // Classic two-blast police officer pea-whistle ("фьють-фьююють!")
    const blasts: Array<[number, number]> = [
      [0.0, 0.17],
      [0.22, 0.42],
    ];

    for (const [offset, dur] of blasts) {
      const bStart = t + offset;
      const bEnd = bStart + dur;

      const oscA = this.actx.createOscillator();
      const oscB = this.actx.createOscillator();
      oscA.type = 'sine';
      oscB.type = 'triangle';
      oscA.frequency.setValueAtTime(2780, bStart);
      oscA.frequency.linearRampToValueAtTime(2920, bStart + 0.04);
      oscA.frequency.setValueAtTime(2890, bEnd - 0.04);
      oscB.frequency.setValueAtTime(3045, bStart);
      oscB.frequency.linearRampToValueAtTime(3185, bStart + 0.04);

      // 32 Hz cork-pea trill modulation
      const peaLfo = this.actx.createOscillator();
      const peaDepth = this.actx.createGain();
      peaLfo.type = 'sine';
      peaLfo.frequency.setValueAtTime(32, bStart);
      peaDepth.gain.setValueAtTime(95, bStart);
      peaLfo.connect(peaDepth);
      peaDepth.connect(oscA.frequency);
      peaDepth.connect(oscB.frequency);

      const env = this.actx.createGain();
      env.gain.setValueAtTime(0.0001, bStart);
      env.gain.linearRampToValueAtTime(0.18, bStart + 0.018);
      env.gain.setValueAtTime(0.16, bEnd - 0.035);
      env.gain.exponentialRampToValueAtTime(0.0008, bEnd);

      oscA.connect(env);
      oscB.connect(env);
      env.connect(this.sfxGain);

      peaLfo.start(bStart);
      oscA.start(bStart);
      oscB.start(bStart);
      peaLfo.stop(bEnd + 0.01);
      oscA.stop(bEnd + 0.01);
      oscB.stop(bEnd + 0.01);

      if (this.pinkNoiseBuffer) {
        const ns = this.actx.createBufferSource();
        ns.buffer = this.pinkNoiseBuffer;
        const bp = this.actx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(3100, bStart);
        bp.Q.value = 4.5;
        const ng = this.actx.createGain();
        ng.gain.setValueAtTime(0.06, bStart);
        ng.gain.exponentialRampToValueAtTime(0.0008, bEnd);
        ns.connect(bp);
        bp.connect(ng);
        ng.connect(this.sfxGain);
        ns.start(bStart);
        ns.stop(bEnd + 0.01);
      }
    }
  }

  public playDomofonChime(pan = 0): void {
    if (!this.actx || !this.sfxGain || !this.soundEnabled) return;
    const now = this.actx.currentTime;

    // Authentic Soviet/Russian 2-tone intercom chime (1450 Hz -> 1920 Hz)
    const osc = this.actx.createOscillator();
    const gain = this.actx.createGain();
    const panner = this.actx.createStereoPanner();
    panner.pan.setValueAtTime(Math.max(-1, Math.min(1, pan)), now);

    osc.type = 'sine';
    osc.frequency.setValueAtTime(1450, now);
    osc.frequency.setValueAtTime(1920, now + 0.11);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.22, now + 0.015);
    gain.gain.setValueAtTime(0.22, now + 0.09);
    gain.gain.linearRampToValueAtTime(0.25, now + 0.125);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);

    osc.connect(gain);
    gain.connect(panner);
    panner.connect(this.sfxGain);

    osc.start(now);
    osc.stop(now + 0.4);

    // Electronic latch buzz ("бзззз-щелк") on door unlock
    const buzz = this.actx.createOscillator();
    const buzzGain = this.actx.createGain();
    buzz.type = 'sawtooth';
    buzz.frequency.setValueAtTime(115, now + 0.4);
    buzzGain.gain.setValueAtTime(0.001, now + 0.4);
    buzzGain.gain.linearRampToValueAtTime(0.14, now + 0.42);
    buzzGain.gain.exponentialRampToValueAtTime(0.001, now + 0.62);

    buzz.connect(buzzGain);
    buzzGain.connect(panner);
    buzz.start(now + 0.4);
    buzz.stop(now + 0.64);
  }

  public playDoorCloser(pan = 0): void {
    if (!this.actx || !this.sfxGain || !this.soundEnabled) return;
    const now = this.actx.currentTime;
    const panner = this.actx.createStereoPanner();
    panner.pan.setValueAtTime(Math.max(-1, Math.min(1, pan)), now);
    panner.connect(this.sfxGain);

    // 1. Pneumatic closer air whoosh ("пшшш")
    const bufferSize = Math.floor(this.actx.sampleRate * 0.35);
    const noiseBuf = this.actx.createBuffer(1, bufferSize, this.actx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const noiseSrc = this.actx.createBufferSource();
    noiseSrc.buffer = noiseBuf;
    const noiseFilter = this.actx.createBiquadFilter();
    noiseFilter.type = 'bandpass';
    noiseFilter.frequency.setValueAtTime(1200, now);
    noiseFilter.frequency.exponentialRampToValueAtTime(450, now + 0.32);
    noiseFilter.Q.setValueAtTime(2.2, now);
    const noiseGain = this.actx.createGain();
    noiseGain.gain.setValueAtTime(0.001, now);
    noiseGain.gain.linearRampToValueAtTime(0.12, now + 0.04);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);

    noiseSrc.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(panner);
    noiseSrc.start(now);

    // 2. Heavy steel door thud & magnetic lock click ("клац-бах" at t + 0.32s)
    const thudTime = now + 0.32;
    const thudOsc = this.actx.createOscillator();
    const thudGain = this.actx.createGain();
    thudOsc.type = 'triangle';
    thudOsc.frequency.setValueAtTime(110, thudTime);
    thudOsc.frequency.exponentialRampToValueAtTime(38, thudTime + 0.18);
    thudGain.gain.setValueAtTime(0.001, thudTime);
    thudGain.gain.linearRampToValueAtTime(0.24, thudTime + 0.012);
    thudGain.gain.exponentialRampToValueAtTime(0.001, thudTime + 0.22);
    thudOsc.connect(thudGain);
    thudGain.connect(panner);
    thudOsc.start(thudTime);
    thudOsc.stop(thudTime + 0.24);

    // High metal latch click
    const clickOsc = this.actx.createOscillator();
    const clickGain = this.actx.createGain();
    clickOsc.type = 'sine';
    clickOsc.frequency.setValueAtTime(1650, thudTime);
    clickOsc.frequency.exponentialRampToValueAtTime(520, thudTime + 0.06);
    clickGain.gain.setValueAtTime(0.001, thudTime);
    clickGain.gain.linearRampToValueAtTime(0.18, thudTime + 0.006);
    clickGain.gain.exponentialRampToValueAtTime(0.001, thudTime + 0.07);
    clickOsc.connect(clickGain);
    clickGain.connect(panner);
    clickOsc.start(thudTime);
    clickOsc.stop(thudTime + 0.08);
  }

  public playPizzaHandoff(isDropoff = false): void {
    if (!this.actx || !this.sfxGain || !this.soundEnabled) return;
    const now = this.actx.currentTime;
    const gRoot = this.actx.createGain();
    gRoot.connect(this.sfxGain);

    // Warm rustle/cardboard tap + friendly 2-note acknowledgment chime
    const notes = isDropoff ? [587.3, 880.0, 1046.5] : [523.3, 659.3];
    for (let i = 0; i < notes.length; i++) {
      const t0 = now + i * 0.08;
      const osc = this.actx.createOscillator();
      const g = this.actx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(notes[i], t0);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.18, t0 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0008, t0 + 0.24);
      osc.connect(g);
      g.connect(gRoot);
      osc.start(t0);
      osc.stop(t0 + 0.26);
    }
  }

  private lastChurchBellTime = 0;
  public playChurchBells(pan = 0): void {
    if (!this.actx || !this.sfxGain || !this.soundEnabled) return;
    const now = this.actx.currentTime;
    if (now - this.lastChurchBellTime < 1.4) return;
    this.lastChurchBellTime = now;

    const panner = this.actx.createStereoPanner();
    panner.pan.setValueAtTime(Math.max(-1, Math.min(1, pan)), now);
    panner.connect(this.sfxGain);

    // Traditional Russian Orthodox Peal (Благовест + Перезвон колоколов)
    const bells = [
      { freq: 196.0, delay: 0.0, vol: 0.28, dur: 2.8 },
      { freq: 392.0, delay: 0.28, vol: 0.22, dur: 2.1 },
      { freq: 587.3, delay: 0.58, vol: 0.18, dur: 1.6 },
      { freq: 784.0, delay: 0.82, vol: 0.15, dur: 1.2 },
    ];

    for (const b of bells) {
      const strikeTime = now + b.delay;
      const osc1 = this.actx.createOscillator();
      const osc2 = this.actx.createOscillator();
      const g = this.actx.createGain();

      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(b.freq, strikeTime);
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(b.freq * 2.76, strikeTime);

      g.gain.setValueAtTime(0.0001, strikeTime);
      g.gain.linearRampToValueAtTime(b.vol, strikeTime + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, strikeTime + b.dur);

      osc1.connect(g);
      osc2.connect(g);
      g.connect(panner);

      osc1.start(strikeTime);
      osc2.start(strikeTime);
      osc1.stop(strikeTime + b.dur + 0.05);
      osc2.stop(strikeTime + b.dur + 0.05);
    }
  }

  private lastMusicianTuneTime = 0;
  public playStreetMusicianTune(pan = 0): void {
    if (!this.actx || !this.sfxGain || !this.soundEnabled) return;
    const now = this.actx.currentTime;
    if (now - this.lastMusicianTuneTime < 2.4) return;
    this.lastMusicianTuneTime = now;

    const panner = this.actx.createStereoPanner();
    panner.pan.setValueAtTime(Math.max(-1, Math.min(1, pan)), now);
    panner.connect(this.sfxGain);

    // Arbat Acoustic Street Guitar Pluck Arpeggio (Am9: A3, C4, E4, B4, C5)
    const notes = [
      { f: 220.0, t: 0.0, d: 0.65 },
      { f: 261.6, t: 0.18, d: 0.55 },
      { f: 329.6, t: 0.36, d: 0.60 },
      { f: 493.9, t: 0.54, d: 0.70 },
      { f: 523.3, t: 0.74, d: 0.85 },
    ];

    for (const n of notes) {
      const strikeTime = now + n.t;
      const osc = this.actx.createOscillator();
      const g = this.actx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(n.f, strikeTime);

      g.gain.setValueAtTime(0.0001, strikeTime);
      g.gain.linearRampToValueAtTime(0.24, strikeTime + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, strikeTime + n.d);

      osc.connect(g);
      g.connect(panner);

      osc.start(strikeTime);
      osc.stop(strikeTime + n.d + 0.05);
    }
  }

  private lastFootstepTime = 0;
  public playFootstep(isRunning: boolean): void {
    if (!this.actx || !this.sfxGain || !this.soundEnabled) return;
    const now = this.actx.currentTime;
    if (now - this.lastFootstepTime < 0.12) return;
    this.lastFootstepTime = now;

    // 1. Crisp rubber boot heel impact on night asphalt
    const thudOsc = this.actx.createOscillator();
    const thudGain = this.actx.createGain();
    thudOsc.type = 'triangle';
    const baseFreq = isRunning ? 98 + Math.random() * 14 : 78 + Math.random() * 10;
    thudOsc.frequency.setValueAtTime(baseFreq, now);
    thudOsc.frequency.exponentialRampToValueAtTime(36, now + (isRunning ? 0.075 : 0.09));
    const thudVol = isRunning ? 0.14 : 0.085;
    thudGain.gain.setValueAtTime(0.0001, now);
    thudGain.gain.linearRampToValueAtTime(thudVol, now + 0.006);
    thudGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);
    thudOsc.connect(thudGain);
    thudGain.connect(this.sfxGain);
    thudOsc.start(now);
    thudOsc.stop(now + 0.105);

    // 2. Filtered asphalt grit / boot sole scuff
    const dur = isRunning ? 0.07 : 0.085;
    const bufLen = Math.floor(this.actx.sampleRate * dur);
    const buf = this.actx.createBuffer(1, bufLen, this.actx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      ch[i] = (Math.random() * 2 - 1) * (1 - i / bufLen);
    }
    const src = this.actx.createBufferSource();
    src.buffer = buf;
    const bp = this.actx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(isRunning ? 1650 + Math.random() * 450 : 1080 + Math.random() * 240, now);
    bp.Q.setValueAtTime(1.4, now);
    const ng = this.actx.createGain();
    ng.gain.setValueAtTime(isRunning ? 0.085 : 0.048, now);
    ng.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(bp);
    bp.connect(ng);
    ng.connect(this.sfxGain);
    src.start(now);
  }

  public playVehicleDismount(isBus: boolean): void {
    if (!this.actx || !this.sfxGain || !this.soundEnabled) return;
    const now = this.actx.currentTime;
    if (isBus) {
      this.playDoorCloser(0.35);
    } else {
      // Metallic kickstand flick & boot plant
      const clickOsc = this.actx.createOscillator();
      const clickGain = this.actx.createGain();
      clickOsc.type = 'sine';
      clickOsc.frequency.setValueAtTime(1240, now);
      clickOsc.frequency.exponentialRampToValueAtTime(340, now + 0.065);
      clickGain.gain.setValueAtTime(0.0001, now);
      clickGain.gain.linearRampToValueAtTime(0.16, now + 0.005);
      clickGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
      clickOsc.connect(clickGain);
      clickGain.connect(this.sfxGain);
      clickOsc.start(now);
      clickOsc.stop(now + 0.09);
    }
    this.playFootstep(false);
  }

  public playVehicleMount(isBus: boolean): void {
    if (!this.actx || !this.sfxGain || !this.soundEnabled) return;
    const now = this.actx.currentTime;
    // Saddle / driver seat settle + ignition relay click
    const thud = this.actx.createOscillator();
    const tg = this.actx.createGain();
    thud.type = 'triangle';
    thud.frequency.setValueAtTime(isBus ? 115 : 145, now);
    thud.frequency.exponentialRampToValueAtTime(48, now + 0.11);
    tg.gain.setValueAtTime(0.0001, now);
    tg.gain.linearRampToValueAtTime(0.18, now + 0.01);
    tg.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
    thud.connect(tg);
    tg.connect(this.sfxGain);
    thud.start(now);
    thud.stop(now + 0.13);

    const relay = this.actx.createOscillator();
    const rg = this.actx.createGain();
    relay.type = 'sine';
    relay.frequency.setValueAtTime(980, now + 0.08);
    relay.frequency.exponentialRampToValueAtTime(1420, now + 0.15);
    rg.gain.setValueAtTime(0.0001, now + 0.08);
    rg.gain.linearRampToValueAtTime(0.12, now + 0.09);
    rg.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
    relay.connect(rg);
    rg.connect(this.sfxGain);
    relay.start(now + 0.08);
    relay.stop(now + 0.19);
  }

  public playJump(): void {
    if (!this.actx || !this.sfxGain || !this.soundEnabled) return;
    const now = this.actx.currentTime;
    const osc = this.actx.createOscillator();
    const g = this.actx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.11);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.14, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  public playLand(impact01 = 0.7): void {
    if (!this.actx || !this.sfxGain || !this.soundEnabled) return;
    const now = this.actx.currentTime;
    const vol = Math.max(0.08, Math.min(0.26, 0.1 + impact01 * 0.16));
    const thud = this.actx.createOscillator();
    const tg = this.actx.createGain();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(92, now);
    thud.frequency.exponentialRampToValueAtTime(32, now + 0.12);
    tg.gain.setValueAtTime(0.0001, now);
    tg.gain.linearRampToValueAtTime(vol, now + 0.008);
    tg.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    thud.connect(tg);
    tg.connect(this.sfxGain);
    thud.start(now);
    thud.stop(now + 0.15);
    this.playFootstep(true);
  }

  public playIntercomKey(digitIdx = 0): void {
    if (!this.actx || !this.sfxGain || !this.soundEnabled) return;
    const now = this.actx.currentTime;
    const osc = this.actx.createOscillator();
    const g = this.actx.createGain();
    osc.type = 'square';
    const freqs = [1209, 1336, 1477, 1633, 1280, 1390, 1520, 1150, 1440, 1580];
    osc.frequency.setValueAtTime(freqs[Math.abs(digitIdx) % freqs.length], now);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.08, now + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.085);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.095);
  }

  public playIntercomRfidBeep(success: boolean): void {
    if (!this.actx || !this.sfxGain || !this.soundEnabled) return;
    const now = this.actx.currentTime;
    const notes = success ? [2080, 2760] : [520, 390];
    notes.forEach((f, idx) => {
      if (!this.actx || !this.sfxGain) return;
      const t0 = now + idx * 0.09;
      const osc = this.actx.createOscillator();
      const g = this.actx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t0);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.14, t0 + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.075);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t0);
      osc.stop(t0 + 0.085);
    });
    if (success) {
      // Authentic electromagnetic door-lock buzz + heavy latch release
      const buzz = this.actx.createOscillator();
      const bg = this.actx.createGain();
      buzz.type = 'sawtooth';
      buzz.frequency.setValueAtTime(100, now + 0.22);
      const lp = this.actx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(420, now + 0.22);
      bg.gain.setValueAtTime(0.0001, now + 0.22);
      bg.gain.linearRampToValueAtTime(0.11, now + 0.24);
      bg.gain.setValueAtTime(0.11, now + 0.62);
      bg.gain.exponentialRampToValueAtTime(0.0001, now + 0.72);
      buzz.connect(lp);
      lp.connect(bg);
      bg.connect(this.sfxGain);
      buzz.start(now + 0.22);
      buzz.stop(now + 0.75);
    }
  }

  public playDoorOpenClose(isOpen: boolean): void {
    if (!this.actx || !this.sfxGain || !this.soundEnabled) return;
    const now = this.actx.currentTime;
    const osc = this.actx.createOscillator();
    const g = this.actx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(isOpen ? 240 : 120, now);
    osc.frequency.exponentialRampToValueAtTime(isOpen ? 90 : 45, now + 0.14);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.16, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  public playDoorbell(): void {
    if (!this.actx || !this.sfxGain || !this.soundEnabled) return;
    const now = this.actx.currentTime;
    [
      { f: 784, t: 0, d: 0.35 },
      { f: 659.25, t: 0.22, d: 0.55 },
    ].forEach((n) => {
      if (!this.actx || !this.sfxGain) return;
      const osc = this.actx.createOscillator();
      const g = this.actx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(n.f, now + n.t);
      g.gain.setValueAtTime(0.0001, now + n.t);
      g.gain.linearRampToValueAtTime(0.18, now + n.t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, now + n.t + n.d);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now + n.t);
      osc.stop(now + n.t + n.d + 0.03);
    });
  }

  public playElevatorChime(): void {
    if (!this.actx || !this.sfxGain || !this.soundEnabled) return;
    const now = this.actx.currentTime;
    [
      { f: 880, t: 0, d: 0.3 },
      { f: 1174.66, t: 0.14, d: 0.48 },
    ].forEach((n) => {
      if (!this.actx || !this.sfxGain) return;
      const osc = this.actx.createOscillator();
      const g = this.actx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(n.f, now + n.t);
      g.gain.setValueAtTime(0.0001, now + n.t);
      g.gain.linearRampToValueAtTime(0.16, now + n.t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, now + n.t + n.d);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now + n.t);
      osc.stop(now + n.t + n.d + 0.03);
    });
  }

  public playFridgeDoor(isOpen: boolean): void {
    if (!this.actx || !this.sfxGain || !this.soundEnabled) return;
    const now = this.actx.currentTime;
    const osc = this.actx.createOscillator();
    const g = this.actx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(isOpen ? 310 : 140, now);
    osc.frequency.exponentialRampToValueAtTime(isOpen ? 160 : 52, now + 0.13);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.14, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  public playWaterTap(active: boolean): void {
    if (!this.actx || !this.sfxGain || !this.soundEnabled) return;
    const now = this.actx.currentTime;
    const dur = active ? 0.55 : 0.12;
    const len = Math.floor(this.actx.sampleRate * dur);
    const buf = this.actx.createBuffer(1, len, this.actx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = (Math.random() * 2 - 1) * (active ? 0.7 : 1 - i / len);
    }
    const src = this.actx.createBufferSource();
    src.buffer = buf;
    const bp = this.actx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(active ? 2100 : 900, now);
    bp.Q.setValueAtTime(1.1, now);
    const g = this.actx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(active ? 0.12 : 0.07, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.sfxGain);
    src.start(now);
  }

  public playAlarmRing(): void {
    if (!this.actx || !this.sfxGain || !this.soundEnabled) return;
    const now = this.actx.currentTime;
    for (let i = 0; i < 4; i++) {
      const t = now + i * 0.16;
      const osc = this.actx.createOscillator();
      const g = this.actx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(2400, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.09, t + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.1);
    }
  }

  public playMicrowaveBeep(): void {
    if (!this.actx || !this.sfxGain || !this.soundEnabled) return;
    const now = this.actx.currentTime;
    // Soft microwave bell ding
    const osc = this.actx.createOscillator();
    const g = this.actx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1760, now);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.16, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.58);
  }

  public playPerfumeSpray(): void {
    if (!this.actx || !this.sfxGain || !this.soundEnabled) return;
    const now = this.actx.currentTime;
    const dur = 0.24;
    const len = Math.floor(this.actx.sampleRate * dur);
    const buf = this.actx.createBuffer(1, len, this.actx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 1.3);
    }
    const src = this.actx.createBufferSource();
    src.buffer = buf;
    const hp = this.actx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(3200, now);
    const g = this.actx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.16, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(hp);
    hp.connect(g);
    g.connect(this.sfxGain);
    src.start(now);
  }

  public playSmartHomeClick(): void {
    if (!this.actx || !this.sfxGain || !this.soundEnabled) return;
    const now = this.actx.currentTime;
    const osc = this.actx.createOscillator();
    const g = this.actx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1046.5, now);
    osc.frequency.exponentialRampToValueAtTime(1318.5, now + 0.07);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.12, now + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  public playBasketballBounce(pan = 0, intensity = 1): void {
    if (!this.actx || !this.sfxGain || !this.soundEnabled) return;
    const now = this.actx.currentTime;
    const gainLvl = Math.max(0.03, Math.min(0.24, 0.14 * intensity));
    const panner = this.actx.createStereoPanner();
    panner.pan.setValueAtTime(Math.max(-0.9, Math.min(0.9, pan)), now);
    panner.connect(this.sfxGain);

    // Hollow leather-rubber sphere thump (118 Hz -> 54 Hz)
    const osc = this.actx.createOscillator();
    const g = this.actx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(118, now);
    osc.frequency.exponentialRampToValueAtTime(54, now + 0.075);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(gainLvl, now + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
    osc.connect(g);
    g.connect(panner);
    osc.start(now);
    osc.stop(now + 0.12);

    // Crisp court slap transient
    const slap = this.actx.createOscillator();
    const sg = this.actx.createGain();
    slap.type = 'triangle';
    slap.frequency.setValueAtTime(340, now);
    slap.frequency.exponentialRampToValueAtTime(120, now + 0.032);
    sg.gain.setValueAtTime(0.0001, now);
    sg.gain.linearRampToValueAtTime(gainLvl * 0.45, now + 0.002);
    sg.gain.exponentialRampToValueAtTime(0.0001, now + 0.042);
    slap.connect(sg);
    sg.connect(panner);
    slap.start(now);
    slap.stop(now + 0.05);
  }

  public playBasketballRim(pan = 0): void {
    if (!this.actx || !this.sfxGain || !this.soundEnabled) return;
    const now = this.actx.currentTime;
    const panner = this.actx.createStereoPanner();
    panner.pan.setValueAtTime(Math.max(-0.9, Math.min(0.9, pan)), now);
    panner.connect(this.sfxGain);
    for (const freq of [640, 1085, 1620]) {
      const osc = this.actx.createOscillator();
      const g = this.actx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.88, now + 0.18);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.065, now + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
      osc.connect(g);
      g.connect(panner);
      osc.start(now);
      osc.stop(now + 0.24);
    }
  }

  public playSkateTrickSound(type: 'ollie' | 'land' | 'grind'): void {
    if (!this.actx || !this.sfxGain || !this.soundEnabled) return;
    const now = this.actx.currentTime;
    if (type === 'ollie') {
      // Wooden tail pop snap
      const osc = this.actx.createOscillator();
      const g = this.actx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(480, now);
      osc.frequency.exponentialRampToValueAtTime(160, now + 0.075);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.18, now + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.085);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.09);
    } else if (type === 'land') {
      const osc = this.actx.createOscillator();
      const g = this.actx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(145, now);
      osc.frequency.exponentialRampToValueAtTime(52, now + 0.09);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.2, now + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.12);
    } else if (type === 'grind' && this.pinkNoiseBuffer) {
      const src = this.actx.createBufferSource();
      src.buffer = this.pinkNoiseBuffer;
      const bp = this.actx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2400, now);
      bp.Q.value = 2.8;
      const g = this.actx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.12, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
      src.connect(bp);
      bp.connect(g);
      g.connect(this.sfxGain);
      src.start(now);
      src.stop(now + 0.26);
    }
  }

  public playDealCompleteChime(): void {
    if (!this.actx || !this.sfxGain || !this.soundEnabled) return;
    const now = this.actx.currentTime;
    const freqs = [587.33, 739.99, 880.0, 1174.66];
    freqs.forEach((f, idx) => {
      if (!this.actx || !this.sfxGain) return;
      const t0 = now + idx * 0.055;
      const osc = this.actx.createOscillator();
      const g = this.actx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t0);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.14, t0 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.34);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t0);
      osc.stop(t0 + 0.36);
    });
  }

  public playRaceCountdownTone(isGo = false): void {
    if (!this.actx || !this.sfxGain || !this.soundEnabled) return;
    const now = this.actx.currentTime;
    const osc = this.actx.createOscillator();
    const g = this.actx.createGain();
    osc.type = isGo ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(isGo ? 880 : 440, now);
    if (isGo) {
      osc.frequency.exponentialRampToValueAtTime(1174.66, now + 0.24);
    }
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(isGo ? 0.22 : 0.16, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + (isGo ? 0.48 : 0.22));
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + (isGo ? 0.5 : 0.24));
  }

  public playRaceCheckpointBeep(): void {
    if (!this.actx || !this.sfxGain || !this.soundEnabled) return;
    const now = this.actx.currentTime;
    [659.25, 987.77].forEach((freq, idx) => {
      if (!this.actx || !this.sfxGain) return;
      const t0 = now + idx * 0.05;
      const osc = this.actx.createOscillator();
      const g = this.actx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.14, t0 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.18);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t0);
      osc.stop(t0 + 0.2);
    });
  }

  public dispose(): void {
    if (this.musicTimer) clearInterval(this.musicTimer);
    if (this.visibilityHandler && typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.visibilityHandler);
      this.visibilityHandler = null;
    }
    try {
      this.engineOsc1?.stop();
      this.engineOsc2?.stop();
      this.engineOsc3?.stop();
      this.windSrc?.stop();
      this.nitroJetSrc?.stop();
      this.sirenOsc?.stop();
      this.avRotorOsc?.stop();
      this.rainSrc?.stop();
      this.screechOsc1?.stop();
      this.screechOsc2?.stop();
      this.screechNoiseSrc?.stop();
      this.waterFlowSrc?.stop();
      this.waterBubbleSrc?.stop();
      this.actx?.close();
    } catch {
      // ignore already closed
    }
  }
}
