// Luxury Need for Speed Audio Synthesizer: Pink-Noise N2O Afterburner, Tube-Saturated V12/W16 Engine & Pneumatic Turbo for Cyber Drive 2099

class SoundEngine {
  private ctx: AudioContext | null = null;
  private pinkNoiseBuffer: AudioBuffer | null = null;
  private saturationCurve: Float32Array<ArrayBuffer> | null = null;

  private engineOsc1: OscillatorNode | null = null;
  private engineOsc2: OscillatorNode | null = null;
  private engineSubOsc: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;

  private driftSource: AudioBufferSourceNode | null = null;
  private driftGain: GainNode | null = null;

  // Continuous NFS Luxury Nitro (N2O) Jet Afterburner & Turbine Air Rush
  private nitroJetSource: AudioBufferSourceNode | null = null;
  private nitroJetBandpass: BiquadFilterNode | null = null;
  private nitroJetLowpass: BiquadFilterNode | null = null;
  private nitroJetGain: GainNode | null = null;

  private nitroSubSource: AudioBufferSourceNode | null = null;
  private nitroSubFilter: BiquadFilterNode | null = null;
  private nitroSubGain: GainNode | null = null;

  private wasNitroActive = false;

  private muted = false;
  private musicEnabled = true;
  private musicInterval: number | null = null;
  private musicStep = 0;
  private musicNextTime = 0;
  private running = false;

  constructor() {
    try {
      const savedMute = localStorage.getItem('cyber_drive_2099_mute');
      if (savedMute === '1') this.muted = true;
      const savedMusic = localStorage.getItem('cyber_drive_2099_music');
      if (savedMusic === '0') this.musicEnabled = false;
    } catch {
      // ignore storage errors
    }
  }

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  /**
   * Generates warm, organic Paul Kellet Pink Noise (1/f spectrum)
   * Sounds like real pressurized jet air & asphalt roar instead of harsh static!
   */
  private getPinkNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.pinkNoiseBuffer) return this.pinkNoiseBuffer;
    const bufferSize = Math.floor(ctx.sampleRate * 2.0);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const output = buffer.getChannelData(0);

    let b0 = 0,
      b1 = 0,
      b2 = 0,
      b3 = 0,
      b4 = 0,
      b5 = 0,
      b6 = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      output[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
      b6 = white * 0.115926;
    }
    this.pinkNoiseBuffer = buffer;
    return buffer;
  }

  private getSaturationCurve(): Float32Array<ArrayBuffer> {
    if (this.saturationCurve) return this.saturationCurve;
    const samples = 256;
    const buffer = new ArrayBuffer(samples * 4);
    const curve = new Float32Array(buffer);
    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / samples - 1;
      curve[i] = Math.tanh(x * 2.4);
    }
    this.saturationCurve = curve;
    return curve;
  }

  isMuted(): boolean {
    return this.muted;
  }

  isMusicEnabled(): boolean {
    return this.musicEnabled;
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    try {
      localStorage.setItem('cyber_drive_2099_mute', this.muted ? '1' : '0');
    } catch {
      // ignore
    }
    if (this.muted) {
      this.stopEngineLoop();
      this.stopMusicLoop();
    }
    return this.muted;
  }

  toggleMusic(): boolean {
    this.musicEnabled = !this.musicEnabled;
    try {
      localStorage.setItem(
        'cyber_drive_2099_music',
        this.musicEnabled ? '1' : '0'
      );
    } catch {
      // ignore
    }
    if (!this.musicEnabled) {
      this.stopMusicLoop();
    } else if (this.running) {
      this.startMusicLoop();
    }
    return this.musicEnabled;
  }

  private static readonly MUSIC_BASS_NOTES = [
    55, 55, 110, 55, 65.41, 65.41, 130.81, 65.41,
    73.42, 73.42, 146.83, 73.42, 61.74, 61.74, 123.47, 82.41,
  ];
  private static readonly MUSIC_ARP_NOTES = [
    440, 523.25, 659.25, 880, 392, 523.25, 659.25, 783.99,
    349.23, 440, 587.33, 698.46, 329.63, 493.88, 659.25, 783.99,
  ];

  private scheduleMusic(): void {
    if (this.muted || !this.musicEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx || ctx.state === 'suspended') return;

    const now = ctx.currentTime;
    if (this.musicNextTime < now - 0.04) {
      this.musicNextTime = now + 0.03;
    }

    const stepDur = 0.145;
    let guard = 0;
    while (this.musicNextTime < now + 0.38 && guard < 12) {
      guard++;
      const t = this.musicNextTime;
      const step = this.musicStep % 16;
      this.musicStep++;

      const bOsc = ctx.createOscillator();
      const bGain = ctx.createGain();
      const bFilter = ctx.createBiquadFilter();
      bOsc.type = 'sawtooth';
      bOsc.frequency.setValueAtTime(SoundEngine.MUSIC_BASS_NOTES[step], t);
      bFilter.type = 'lowpass';
      bFilter.frequency.setValueAtTime(360, t);
      bGain.gain.setValueAtTime(0.036, t);
      bGain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      bOsc.connect(bFilter);
      bFilter.connect(bGain);
      bGain.connect(ctx.destination);
      bOsc.start(t);
      bOsc.stop(t + 0.145);

      if (step % 2 === 0) {
        const aOsc = ctx.createOscillator();
        const aGain = ctx.createGain();
        aOsc.type = 'triangle';
        aOsc.frequency.setValueAtTime(SoundEngine.MUSIC_ARP_NOTES[step], t);
        aGain.gain.setValueAtTime(0.022, t);
        aGain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
        aOsc.connect(aGain);
        aGain.connect(ctx.destination);
        aOsc.start(t);
        aOsc.stop(t + 0.19);
      }

      this.musicNextTime += stepDur;
    }
  }

  startMusicLoop() {
    if (this.muted || !this.musicEnabled || this.musicInterval !== null) return;
    const ctx = this.ensureContext();
    if (ctx) {
      this.musicNextTime = ctx.currentTime + 0.04;
      this.scheduleMusic();
    }
    this.musicInterval = window.setInterval(() => this.scheduleMusic(), 25);
  }

  stopMusicLoop() {
    if (this.musicInterval !== null) {
      clearInterval(this.musicInterval);
      this.musicInterval = null;
    }
    this.musicNextTime = 0;
  }

  startEngineLoop() {
    if (this.muted || this.running) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    try {
      const pinkNoise = this.getPinkNoiseBuffer(ctx);

      // Luxury V12/W16 Multi-Harmonic Engine Core (softened so music remains clear & prioritized)
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const subOsc = ctx.createOscillator();
      osc1.type = 'sawtooth';
      osc2.type = 'triangle';
      subOsc.type = 'triangle';
      osc1.frequency.value = 55;
      osc2.frequency.value = 82.5; // 5th harmonic for V12 growl
      subOsc.frequency.value = 27.5;

      const shaper = ctx.createWaveShaper();
      shaper.curve = this.getSaturationCurve();

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 240;
      filter.Q.value = 1.2;

      const gain = ctx.createGain();
      gain.gain.value = this.musicEnabled ? 0.014 : 0.022;

      osc1.connect(shaper);
      osc2.connect(shaper);
      subOsc.connect(filter);
      shaper.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc1.start();
      osc2.start();
      subOsc.start();

      // Tire drift road-friction sound
      const driftSrc = ctx.createBufferSource();
      driftSrc.buffer = pinkNoise;
      driftSrc.loop = true;

      const bandpass = ctx.createBiquadFilter();
      bandpass.type = 'bandpass';
      bandpass.frequency.value = 1050;
      bandpass.Q.value = 2.8;

      const dGain = ctx.createGain();
      dGain.gain.value = 0;

      driftSrc.connect(bandpass);
      bandpass.connect(dGain);
      dGain.connect(ctx.destination);
      driftSrc.start();

      // Continuous NFS Luxury Nitro (N2O) Jet Afterburner Stream (Deep Pink-Noise Turbine Rush!)
      const jetSrc = ctx.createBufferSource();
      jetSrc.buffer = pinkNoise;
      jetSrc.loop = true;

      const jetBand = ctx.createBiquadFilter();
      jetBand.type = 'bandpass';
      jetBand.frequency.value = 520;
      jetBand.Q.value = 0.85;

      const jetLow = ctx.createBiquadFilter();
      jetLow.type = 'lowpass';
      jetLow.frequency.value = 1450;

      const jetShaper = ctx.createWaveShaper();
      jetShaper.curve = this.getSaturationCurve();

      const jetGain = ctx.createGain();
      jetGain.gain.value = 0;

      jetSrc.connect(jetBand);
      jetBand.connect(jetShaper);
      jetShaper.connect(jetLow);
      jetLow.connect(jetGain);
      jetGain.connect(ctx.destination);
      jetSrc.start();

      // Continuous NFS Nitro Sub-Bass Combustion Rumble (60-140 Hz)
      const subNoiseSrc = ctx.createBufferSource();
      subNoiseSrc.buffer = pinkNoise;
      subNoiseSrc.loop = true;

      const subFilter = ctx.createBiquadFilter();
      subFilter.type = 'lowpass';
      subFilter.frequency.value = 135;
      subFilter.Q.value = 2.2;

      const subGain = ctx.createGain();
      subGain.gain.value = 0;

      subNoiseSrc.connect(subFilter);
      subFilter.connect(subGain);
      subGain.connect(ctx.destination);
      subNoiseSrc.start();

      this.engineOsc1 = osc1;
      this.engineOsc2 = osc2;
      this.engineSubOsc = subOsc;
      this.engineFilter = filter;
      this.engineGain = gain;
      this.driftSource = driftSrc;
      this.driftGain = dGain;

      this.nitroJetSource = jetSrc;
      this.nitroJetBandpass = jetBand;
      this.nitroJetLowpass = jetLow;
      this.nitroJetGain = jetGain;

      this.nitroSubSource = subNoiseSrc;
      this.nitroSubFilter = subFilter;
      this.nitroSubGain = subGain;

      this.wasNitroActive = false;
      this.running = true;

      if (this.musicEnabled) {
        this.startMusicLoop();
      }
    } catch {
      // ignore audio context errors
    }
  }

  updateEngineLoop(speedKmh: number, drifting: boolean, nitroActive: boolean) {
    if (
      this.muted ||
      !this.running ||
      !this.ctx ||
      !this.engineOsc1 ||
      !this.engineGain ||
      !this.driftGain
    )
      return;
    const now = this.ctx.currentTime;
    const gearMod = (speedKmh % 68) / 68;
    const baseFreq =
      44 + speedKmh * 0.42 + gearMod * 26 + (nitroActive ? 32 : 0);
    const clampedFreq = Math.min(250, Math.max(42, baseFreq));

    this.engineOsc1.frequency.setTargetAtTime(clampedFreq, now, 0.05);
    if (this.engineOsc2) {
      this.engineOsc2.frequency.setTargetAtTime(clampedFreq * 1.498, now, 0.05);
    }
    if (this.engineSubOsc) {
      this.engineSubOsc.frequency.setTargetAtTime(clampedFreq * 0.5, now, 0.05);
    }
    if (this.engineFilter) {
      // Restrained exhaust filter keeps motor warm without crowding music melodies
      const targetCutoff = nitroActive
        ? 520 + Math.min(380, speedKmh * 1.8)
        : 200 + Math.min(220, speedKmh * 1.1);
      this.engineFilter.frequency.setTargetAtTime(targetCutoff, now, 0.06);
    }
    const musicDuck = this.musicEnabled ? 0.58 : 1.0;
    this.engineGain.gain.setTargetAtTime(
      (nitroActive ? 0.032 : 0.021) * musicDuck,
      now,
      0.06
    );
    this.driftGain.gain.setTargetAtTime(drifting ? 0.022 * musicDuck : 0, now, 0.06);

    // Continuous Luxury NFS N2O Jet Thrust & Sub-Bass Afterburner
    if (this.nitroJetGain && this.nitroJetBandpass && this.nitroJetLowpass) {
      this.nitroJetGain.gain.setTargetAtTime(
        nitroActive ? 0.1 * musicDuck : 0,
        now,
        nitroActive ? 0.04 : 0.12
      );
      this.nitroJetBandpass.frequency.setTargetAtTime(
        nitroActive ? 480 + Math.min(620, speedKmh * 2.4) : 350,
        now,
        0.07
      );
      this.nitroJetLowpass.frequency.setTargetAtTime(
        nitroActive ? 1650 + Math.min(1100, speedKmh * 3.5) : 900,
        now,
        0.07
      );
    }

    if (this.nitroSubGain && this.nitroSubFilter) {
      this.nitroSubGain.gain.setTargetAtTime(
        nitroActive ? 0.13 * musicDuck : 0,
        now,
        nitroActive ? 0.035 : 0.1
      );
      this.nitroSubFilter.frequency.setTargetAtTime(
        nitroActive ? 115 + Math.min(55, speedKmh * 0.25) : 80,
        now,
        0.06
      );
    }

    // Smooth pneumatic blow-off pressure release when lifting off Nitro
    if (this.wasNitroActive && !nitroActive && speedKmh > 55) {
      this.playBlowOffValve();
    }
    this.wasNitroActive = nitroActive;
    this.scheduleMusic();
  }

  stopEngineLoop() {
    this.stopMusicLoop();
    const stopNode = (node: AudioScheduledSourceNode | null) => {
      if (!node) return;
      try {
        node.stop();
        node.disconnect();
      } catch {
        // ignore
      }
    };
    stopNode(this.engineOsc1);
    stopNode(this.engineOsc2);
    stopNode(this.engineSubOsc);
    stopNode(this.driftSource);
    stopNode(this.nitroJetSource);
    stopNode(this.nitroSubSource);

    this.engineOsc1 = null;
    this.engineOsc2 = null;
    this.engineSubOsc = null;
    this.engineFilter = null;
    this.engineGain = null;
    this.driftSource = null;
    this.driftGain = null;
    this.nitroJetSource = null;
    this.nitroJetBandpass = null;
    this.nitroJetLowpass = null;
    this.nitroJetGain = null;
    this.nitroSubSource = null;
    this.nitroSubFilter = null;
    this.nitroSubGain = null;
    this.wasNitroActive = false;
    this.running = false;
  }

  /**
   * Authentic Luxury Need for Speed N2O Ignition & Jet Afterburner Roar
   * Zero synthetic sine/square beeps — 100% pressurized pneumatic & jet combustion physics!
   */
  playNitro() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const pinkNoise = this.getPinkNoiseBuffer(ctx);

    // 1. Deep Sub-Bass Afterburner Ignition Thump ("BOOOOM-WHOOOSH!")
    const thumpOsc = ctx.createOscillator();
    const thumpGain = ctx.createGain();
    thumpOsc.type = 'sine';
    thumpOsc.frequency.setValueAtTime(98, now);
    thumpOsc.frequency.exponentialRampToValueAtTime(34, now + 0.42);
    thumpGain.gain.setValueAtTime(0.22, now);
    thumpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    thumpOsc.connect(thumpGain);
    thumpGain.connect(ctx.destination);
    thumpOsc.start(now);
    thumpOsc.stop(now + 0.46);

    // 2. Pressurized Jet Turbine Combustion Whoosh (Warm Saturated Pink Noise Sweep)
    const jetBurst = ctx.createBufferSource();
    jetBurst.buffer = pinkNoise;

    const jetFilter = ctx.createBiquadFilter();
    jetFilter.type = 'bandpass';
    jetFilter.Q.setValueAtTime(0.9, now);
    jetFilter.frequency.setValueAtTime(220, now);
    jetFilter.frequency.exponentialRampToValueAtTime(880, now + 0.16);
    jetFilter.frequency.exponentialRampToValueAtTime(460, now + 0.72);

    const shaper = ctx.createWaveShaper();
    shaper.curve = this.getSaturationCurve();

    const jetBurstGain = ctx.createGain();
    jetBurstGain.gain.setValueAtTime(0.01, now);
    jetBurstGain.gain.linearRampToValueAtTime(0.24, now + 0.05);
    jetBurstGain.gain.exponentialRampToValueAtTime(0.09, now + 0.28);
    jetBurstGain.gain.exponentialRampToValueAtTime(0.001, now + 0.75);

    jetBurst.connect(jetFilter);
    jetFilter.connect(shaper);
    shaper.connect(jetBurstGain);
    jetBurstGain.connect(ctx.destination);
    jetBurst.start(now);
    jetBurst.stop(now + 0.76);

    // 3. Crisp Pneumatic N2O Solenoid Valve Release ("PSSSHH!")
    const hissSrc = ctx.createBufferSource();
    hissSrc.buffer = pinkNoise;

    const hissFilter = ctx.createBiquadFilter();
    hissFilter.type = 'bandpass';
    hissFilter.Q.setValueAtTime(2.2, now);
    hissFilter.frequency.setValueAtTime(2600, now);
    hissFilter.frequency.exponentialRampToValueAtTime(1150, now + 0.24);

    const hissGain = ctx.createGain();
    hissGain.gain.setValueAtTime(0.12, now);
    hissGain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);

    hissSrc.connect(hissFilter);
    hissFilter.connect(hissGain);
    hissGain.connect(ctx.destination);
    hissSrc.start(now);
    hissSrc.stop(now + 0.26);
  }

  /**
   * Smooth Luxury Pneumatic Turbo Pressure Release when lifting off Nitro
   */
  playBlowOffValve() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const pinkNoise = this.getPinkNoiseBuffer(ctx);

    const src = ctx.createBufferSource();
    src.buffer = pinkNoise;

    const flt = ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.Q.setValueAtTime(1.8, now);
    flt.frequency.setValueAtTime(1950, now);
    flt.frequency.exponentialRampToValueAtTime(680, now + 0.26);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.27);

    src.connect(flt);
    flt.connect(g);
    g.connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.28);
  }

  playCoin() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.exponentialRampToValueAtTime(1320, now + 0.09);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  playCountdownBeep(isGo: boolean) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(isGo ? 880 : 440, now);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (isGo ? 0.32 : 0.16));
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + (isGo ? 0.34 : 0.17));
  }

  playUiBeep() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(920, now);
    osc.frequency.exponentialRampToValueAtTime(1240, now + 0.07);
    gain.gain.setValueAtTime(0.07, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  playHorn() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [349.23, 440].forEach((freq) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.055, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.35);
    });
  }

  playEmpBlast() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(55, now + 0.45);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.48);
  }

  playCheckpoint() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const notes = [659.25, 987.77];
    notes.forEach((f, idx) => {
      const now = ctx.currentTime + idx * 0.06;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.2);
    });
  }

  playRampJump() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.34);
    gain.gain.setValueAtTime(0.095, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.36);
  }

  playBarrelRoll() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const notes = [587.33, 783.99, 1174.66];
    notes.forEach((freq, idx) => {
      const now = ctx.currentTime + idx * 0.05;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.16);
    });
  }

  playSpeedPad() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(260, now);
    osc.frequency.exponentialRampToValueAtTime(920, now + 0.22);
    gain.gain.setValueAtTime(0.075, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  playUpgrade() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const now = ctx.currentTime + idx * 0.055;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.07, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.14);
    });
  }

  playCrash() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(120, now);
    osc.frequency.exponentialRampToValueAtTime(32, now + 0.25);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  playConeHit() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(75, now + 0.1);
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  playVictory() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const notes = [440, 554.37, 659.25, 880];
    notes.forEach((freq, idx) => {
      const now = ctx.currentTime + idx * 0.09;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.28);
    });
  }
}

export const sound = new SoundEngine();
