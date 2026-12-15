// Procedural Studio-Inspired Web Audio Engine for Aethelgard
// Features: Cathedral/Valley Convolution Reverb, Adaptive Exploration/Combat Score,
// Surface-Aware Footsteps, Layered Steel & Magic Foley, Dragon Shout, and Distant Wyrm Roars.

export class FantasyAudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.reverbNode = null;
    this.noiseBuffer = null;

    this.initialized = false;
    this.masterVol = 0.75;
    this.musicVol = 0.6;
    this.combatIntensity = 0; // 0 = exploration, 1 = active battle

    this.stepTimer = 0;
    this.beatIndex = 0;
    this.musicAcc = 0;
    this.windGain = null;
    this.windFilter = null;
    this.dungeonDroneGain = null;
  }

  init() {
    if (this.initialized) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AudioCtx();

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.masterVol;
    this.masterGain.connect(this.ctx.destination);

    // Master limiter/compressor so Dragon Shouts & explosions punch without clipping
    this.comp = this.ctx.createDynamicsCompressor();
    this.comp.threshold.value = -10;
    this.comp.ratio.value = 6;
    this.comp.connect(this.masterGain);

    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = this.musicVol * 0.45;
    this.musicGain.connect(this.comp);

    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.value = 0.85;
    this.sfxGain.connect(this.comp);

    // Procedural Stereo Mountain-Valley Reverb Impulse Response (2.6s tail)
    this.reverbNode = this.ctx.createConvolver();
    this.reverbNode.buffer = this._createReverbIR(2.6, 2.4);
    this.reverbGain = this.ctx.createGain();
    this.reverbGain.gain.value = 0.42;
    this.reverbNode.connect(this.reverbGain);
    this.reverbGain.connect(this.comp);

    // Pre-generate white noise buffer for wind, blades, fire, footsteps
    this.noiseBuffer = this._createNoiseBuffer(2.0);

    // Start ambient mountain wind + lake wave bed
    this._startAlpineWind();
    this._startLakeAmbience();
    this._startDungeonAmbience();

    // Start deep warm Dorian string pad drone
    this._startOrchestralPad();

    this.fireCrackleAcc = 0;
    this.initialized = true;
  }

  _startLakeAmbience() {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const filt = this.ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.value = 620;
    filt.Q.value = 1.2;

    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 0.24;
    const lfoG = this.ctx.createGain();
    lfoG.gain.value = 260;
    lfo.connect(lfoG);
    lfoG.connect(filt.frequency);
    lfo.start();

    this.lakeGain = this.ctx.createGain();
    this.lakeGain.gain.value = 0.0;
    src.connect(filt);
    filt.connect(this.lakeGain);
    this.lakeGain.connect(this.sfxGain);
    src.start();
  }

  _playFireCrackle(prox) {
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.setValueAtTime(1900 + Math.random() * 2400, now);
    hp.Q.value = 3.5;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.16 * prox, now);
    g.gain.exponentialRampToValueAtTime(0.0008, now + 0.035);
    src.connect(hp);
    hp.connect(g);
    g.connect(this.sfxGain);
    src.start(now, Math.random() * 1.2, 0.045);
  }

  setMasterVolume(v) {
    this.masterVol = v;
    if (this.masterGain) this.masterGain.gain.setTargetAtTime(v, this.ctx.currentTime, 0.05);
  }

  setMusicVolume(v) {
    this.musicVol = v;
    if (this.musicGain) this.musicGain.gain.setTargetAtTime(v * 0.45, this.ctx.currentTime, 0.08);
  }

  _createNoiseBuffer(seconds) {
    const length = Math.floor(this.ctx.sampleRate * seconds);
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  _createReverbIR(duration, decay) {
    const rate = this.ctx.sampleRate;
    const len = Math.floor(rate * duration);
    const ir = this.ctx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = ir.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        const t = i / len;
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, decay);
      }
    }
    return ir;
  }

  _startAlpineWind() {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 340;
    filter.Q.value = 2.8;
    this.windFilter = filter;

    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 0.12;
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.value = 180;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start();

    this.windGain = this.ctx.createGain();
    this.windGain.gain.value = 0.085;

    src.connect(filter);
    filter.connect(this.windGain);
    this.windGain.connect(this.sfxGain);
    this.windGain.connect(this.reverbNode);
    src.start();
  }

  _startDungeonAmbience() {
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.value = 48;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 118;
    const gain = this.ctx.createGain();
    gain.gain.value = 0;
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    gain.connect(this.reverbNode);
    osc.start();
    this.dungeonDroneGain = gain;
  }

  _startOrchestralPad() {
    // Rich warm D Dorian string ensemble drone (D2, A2, F3)
    const freqs = [73.42, 110.0, 146.83, 174.61];
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;

    const padOut = this.ctx.createGain();
    padOut.gain.value = 0.22;
    filter.connect(padOut);
    padOut.connect(this.musicGain);
    padOut.connect(this.reverbNode);

    this.padFilter = filter;
    freqs.forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      osc.type = idx < 2 ? 'sawtooth' : 'triangle';
      osc.frequency.value = f * (1 + (idx % 2 === 0 ? 0.0025 : -0.0025));
      const g = this.ctx.createGain();
      g.gain.value = idx === 0 ? 0.35 : 0.22;
      osc.connect(g);
      g.connect(filter);
      osc.start();
    });
  }

  // Called every frame to drive adaptive Elven Harp, War Drums & Spatial Campfire/Lake Ambience
  update(dt, inCombat, fireProx = 0, lakeProx = 0, weather = 'clear', inDungeon = false) {
    if (!this.initialized) return;
    const target = inCombat ? 1 : 0;
    this.combatIntensity += (target - this.combatIntensity) * Math.min(1, dt * 1.4);

    if (this.lakeGain) {
      this.lakeGain.gain.setTargetAtTime(lakeProx * (weather === 'storm' ? 0.16 : 0.12), this.ctx.currentTime, 0.45);
    }
    if (this.windGain) {
      const windLevel = weather === 'storm' ? 0.15 : weather === 'mist' ? 0.095 : 0.055;
      this.windGain.gain.setTargetAtTime(windLevel, this.ctx.currentTime, 0.8);
      this.windFilter.frequency.setTargetAtTime(weather === 'storm' ? 230 : weather === 'mist' ? 300 : 360, this.ctx.currentTime, 0.9);
    }
    if (this.dungeonDroneGain) {
      this.dungeonDroneGain.gain.setTargetAtTime(inDungeon ? 0.12 : 0, this.ctx.currentTime, inDungeon ? 1.6 : 0.7);
    }
    if (fireProx > 0.05) {
      this.fireCrackleAcc += dt;
      if (this.fireCrackleAcc > 0.12 + Math.random() * 0.25) {
        this.fireCrackleAcc = 0;
        this._playFireCrackle(fireProx);
      }
    }

    if (this.padFilter) {
      this.padFilter.frequency.setTargetAtTime(360 + this.combatIntensity * 380, this.ctx.currentTime, 0.2);
    }

    const stepDur = this.combatIntensity > 0.45 ? 0.34 : 0.72;
    this.musicAcc += dt;
    if (this.musicAcc >= stepDur) {
      this.musicAcc -= stepDur;
      this._playMusicStep();
    }
  }

  _playMusicStep() {
    const now = this.ctx.currentTime;
    // D Dorian scale (Tolkien / Skyrim noble melancholy & heroism)
    const harpScale = [293.66, 329.63, 349.23, 440.0, 523.25, 587.33, 659.25, 698.46];
    const pattern = [0, 3, 5, 4, 2, 3, 6, 5, 1, 3, 4, 2, 0, 5, 7, 3];
    const note = harpScale[pattern[this.beatIndex % pattern.length]];

    if (this.combatIntensity < 0.65) {
      // Shimmering Elven Harp pluck
      if (this.beatIndex % 2 === 0 || Math.random() > 0.35) {
        const osc = this.ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(note, now);
        const g = this.ctx.createGain();
        const peak = 0.16 * (1 - this.combatIntensity * 0.55);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.exponentialRampToValueAtTime(Math.max(0.001, peak), now + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 1.85);
        osc.connect(g);
        g.connect(this.musicGain);
        g.connect(this.reverbNode);
        osc.start(now);
        osc.stop(now + 1.9);
      }
    }

    if (this.combatIntensity > 0.25) {
      // Nordic War-Drum & Brass Horn accents during combat!
      const b = this.beatIndex % 8;
      if (b === 0 || b === 3 || b === 6) {
        const drum = this.ctx.createOscillator();
        drum.type = 'sine';
        drum.frequency.setValueAtTime(b === 0 ? 96 : 78, now);
        drum.frequency.exponentialRampToValueAtTime(34, now + 0.24);
        const dg = this.ctx.createGain();
        dg.gain.setValueAtTime(0.42 * this.combatIntensity, now);
        dg.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
        drum.connect(dg);
        dg.connect(this.musicGain);
        dg.connect(this.reverbNode);
        drum.start(now);
        drum.stop(now + 0.3);
      }
      if (b === 0) {
        // Low epic French Horn note
        const hornNotes = [146.83, 130.81, 116.54, 130.81];
        const hf = hornNotes[Math.floor(this.beatIndex / 8) % hornNotes.length];
        const horn = this.ctx.createOscillator();
        horn.type = 'sawtooth';
        horn.frequency.setValueAtTime(hf, now);
        const hfFilt = this.ctx.createBiquadFilter();
        hfFilt.type = 'lowpass';
        hfFilt.frequency.setValueAtTime(520, now);
        const hg = this.ctx.createGain();
        hg.gain.setValueAtTime(0.001, now);
        hg.gain.linearRampToValueAtTime(0.18 * this.combatIntensity, now + 0.18);
        hg.gain.exponentialRampToValueAtTime(0.001, now + 1.4);
        horn.connect(hfFilt);
        hfFilt.connect(hg);
        hg.connect(this.musicGain);
        hg.connect(this.reverbNode);
        horn.start(now);
        horn.stop(now + 1.45);
      }
    }

    this.beatIndex++;
  }

  playFootstep(surface = 'grass', sprinting = false) {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    const vol = sprinting ? 0.22 : 0.13;

    if (surface === 'water') {
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(950 + Math.random() * 300, now);
      filter.Q.value = 1.4;
      gain.gain.setValueAtTime(vol * 1.25, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    } else if (surface === 'stone') {
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(650 + Math.random() * 200, now);
      gain.gain.setValueAtTime(vol * 0.9, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    } else if (surface === 'snow') {
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1600, now);
      filter.Q.value = 0.8;
      gain.gain.setValueAtTime(vol * 1.1, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    } else {
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(520 + Math.random() * 140, now);
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    }

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(now, Math.random() * 0.8, 0.2);
  }

  playSwordSwing(heavy = false) {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 2.4;
    filter.frequency.setValueAtTime(heavy ? 480 : 880, now);
    filter.frequency.exponentialRampToValueAtTime(heavy ? 140 : 280, now + (heavy ? 0.34 : 0.2));

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(heavy ? 0.45 : 0.28, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.35 : 0.22));

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(now, 0, 0.4);
  }

  playSwordHit(isCrit = false) {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;

    // Punchy low impact thud
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(isCrit ? 190 : 140, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.16);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(isCrit ? 0.65 : 0.42, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.2);

    // Steel bite shimmer
    const ring = this.ctx.createOscillator();
    ring.type = 'sine';
    ring.frequency.setValueAtTime(isCrit ? 2250 : 1480, now);
    ring.frequency.exponentialRampToValueAtTime(700, now + 0.14);
    const rg = this.ctx.createGain();
    rg.gain.setValueAtTime(isCrit ? 0.24 : 0.12, now);
    rg.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    ring.connect(rg);
    rg.connect(this.sfxGain);
    rg.connect(this.reverbNode);
    ring.start(now);
    ring.stop(now + 0.18);
  }

  playParryClang(perfect = false) {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    const freqs = perfect ? [1180, 2420, 3810] : [820, 1520];
    freqs.forEach((f, i) => {
      const osc = this.ctx.createOscillator();
      osc.type = i === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f, now);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(perfect ? 0.28 / (i + 1) : 0.18 / (i + 1), now);
      g.gain.exponentialRampToValueAtTime(0.0005, now + (perfect ? 0.85 : 0.32));
      osc.connect(g);
      g.connect(this.sfxGain);
      g.connect(this.reverbNode);
      osc.start(now);
      osc.stop(now + 0.9);
    });
  }

  playSpellCast(kind) {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    if (kind === 'fire') {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filt = this.ctx.createBiquadFilter();
      filt.type = 'bandpass';
      filt.frequency.setValueAtTime(220, now);
      filt.frequency.exponentialRampToValueAtTime(1100, now + 0.12);
      filt.frequency.exponentialRampToValueAtTime(180, now + 0.38);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.45, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
      src.connect(filt);
      filt.connect(g);
      g.connect(this.sfxGain);
      g.connect(this.reverbNode);
      src.start(now, 0, 0.45);
    } else if (kind === 'frost') {
      [1480, 2217, 2960].forEach((f, idx) => {
        const osc = this.ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, now + idx * 0.025);
        osc.frequency.exponentialRampToValueAtTime(f * 0.65, now + 0.35);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.14, now + idx * 0.025);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
        osc.connect(g);
        g.connect(this.sfxGain);
        g.connect(this.reverbNode);
        osc.start(now + idx * 0.025);
        osc.stop(now + 0.4);
      });
    } else if (kind === 'arcane') {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(140, now + 0.26);
      const filt = this.ctx.createBiquadFilter();
      filt.type = 'bandpass';
      filt.frequency.setValueAtTime(900, now);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.28, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.connect(filt);
      filt.connect(g);
      g.connect(this.sfxGain);
      g.connect(this.reverbNode);
      osc.start(now);
      osc.stop(now + 0.3);
    } else if (kind === 'lightning') {
      // Electric snap + rolling alpine thunder crack
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2400, now);
      bp.frequency.exponentialRampToValueAtTime(260, now + 0.36);
      bp.Q.value = 1.8;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.62, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
      src.connect(bp);
      bp.connect(ng);
      ng.connect(this.sfxGain);
      ng.connect(this.reverbNode);
      src.start(now, 0, 0.45);

      const zap = this.ctx.createOscillator();
      zap.type = 'sawtooth';
      zap.frequency.setValueAtTime(980, now);
      zap.frequency.exponentialRampToValueAtTime(110, now + 0.22);
      const zg = this.ctx.createGain();
      zg.gain.setValueAtTime(0.24, now);
      zg.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      zap.connect(zg);
      zg.connect(this.sfxGain);
      zap.start(now);
      zap.stop(now + 0.25);
    } else if (kind === 'heal') {
      // Radiant Valar restoration chord
      [587.33, 739.99, 880.0, 1174.66].forEach((f, idx) => {
        const osc = this.ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, now + idx * 0.05);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.001, now + idx * 0.05);
        g.gain.linearRampToValueAtTime(0.14, now + idx * 0.05 + 0.12);
        g.gain.exponentialRampToValueAtTime(0.001, now + 1.25);
        osc.connect(g);
        g.connect(this.sfxGain);
        g.connect(this.reverbNode);
        osc.start(now + idx * 0.05);
        osc.stop(now + 1.3);
      });
    }
  }

  playSpellImpact(kind, pos, listenerPos) {
    if (!this.initialized) return;
    const dist = pos ? pos.distanceTo(listenerPos) : 5;
    const atten = Math.max(0.08, Math.min(1, 1 - dist / 65));
    const now = this.ctx.currentTime;

    if (kind === 'fire') {
      const boom = this.ctx.createOscillator();
      boom.type = 'sine';
      boom.frequency.setValueAtTime(120, now);
      boom.frequency.exponentialRampToValueAtTime(28, now + 0.45);
      const bg = this.ctx.createGain();
      bg.gain.setValueAtTime(0.65 * atten, now);
      bg.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
      boom.connect(bg);
      bg.connect(this.sfxGain);
      bg.connect(this.reverbNode);
      boom.start(now);
      boom.stop(now + 0.52);
    } else {
      const snap = this.ctx.createOscillator();
      snap.type = 'triangle';
      snap.frequency.setValueAtTime(kind === 'frost' ? 1850 : 620, now);
      snap.frequency.exponentialRampToValueAtTime(180, now + 0.2);
      const sg = this.ctx.createGain();
      sg.gain.setValueAtTime(0.32 * atten, now);
      sg.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      snap.connect(sg);
      sg.connect(this.sfxGain);
      sg.connect(this.reverbNode);
      snap.start(now);
      snap.stop(now + 0.24);
    }
  }

  // Iconic Skyrim-style booming Dragon Shout "FUS · VALAR"
  playDragonShout() {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;

    // Layer 1: Sub-bass thunder wave
    const sub = this.ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(155, now);
    sub.frequency.exponentialRampToValueAtTime(32, now + 1.15);
    const subG = this.ctx.createGain();
    subG.gain.setValueAtTime(0.85, now);
    subG.gain.exponentialRampToValueAtTime(0.001, now + 1.25);
    sub.connect(subG);
    subG.connect(this.sfxGain);
    subG.connect(this.reverbNode);
    sub.start(now);
    sub.stop(now + 1.3);

    // Layer 2: Resonant vocal-horn Fifth power chord
    [110, 164.81, 220].forEach(f => {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.linearRampToValueAtTime(f * 0.92, now + 0.9);
      const filt = this.ctx.createBiquadFilter();
      filt.type = 'bandpass';
      filt.frequency.setValueAtTime(680, now);
      filt.Q.value = 1.6;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.24, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.1);
      osc.connect(filt);
      filt.connect(g);
      g.connect(this.sfxGain);
      g.connect(this.reverbNode);
      osc.start(now);
      osc.stop(now + 1.15);
    });

    // Layer 3: Shockwave wind blast
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(1800, now);
    filt.frequency.exponentialRampToValueAtTime(160, now + 0.95);
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.6, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 1.0);
    src.connect(filt);
    filt.connect(ng);
    ng.connect(this.sfxGain);
    ng.connect(this.reverbNode);
    src.start(now, 0, 1.05);
  }

  playDragonRoar(pos, listenerPos) {
    if (!this.initialized) return;
    const dist = pos.distanceTo(listenerPos);
    const atten = Math.max(0.12, Math.min(0.85, 1 - dist / 140));
    const now = this.ctx.currentTime;

    const carrier = this.ctx.createOscillator();
    carrier.type = 'sawtooth';
    carrier.frequency.setValueAtTime(135, now);
    carrier.frequency.exponentialRampToValueAtTime(58, now + 1.9);

    const mod = this.ctx.createOscillator();
    mod.frequency.value = 26;
    const modG = this.ctx.createGain();
    modG.gain.value = 42;
    mod.connect(modG);
    modG.connect(carrier.frequency);

    const filt = this.ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(420, now);
    filt.Q.value = 1.8;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.42 * atten, now + 0.22);
    g.gain.exponentialRampToValueAtTime(0.001, now + 2.0);

    carrier.connect(filt);
    filt.connect(g);
    g.connect(this.sfxGain);
    g.connect(this.reverbNode);
    mod.start(now);
    carrier.start(now);
    mod.stop(now + 2.1);
    carrier.stop(now + 2.1);
  }

  playDodgeWhoosh() {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(640, now);
    filt.frequency.exponentialRampToValueAtTime(190, now + 0.22);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.32, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    src.connect(filt);
    filt.connect(g);
    g.connect(this.sfxGain);
    src.start(now, 0, 0.26);
  }

  playThunderRumble() {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(220, now);
    lp.frequency.exponentialRampToValueAtTime(55, now + 2.4);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.01, now);
    g.gain.linearRampToValueAtTime(0.45, now + 0.14);
    g.gain.exponentialRampToValueAtTime(0.001, now + 2.5);
    src.connect(lp);
    lp.connect(g);
    g.connect(this.sfxGain);
    g.connect(this.reverbNode);
    src.start(now, 0, 2.6);
  }

  playHoofbeat(surface = 'grass', gallop = false) {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    // Double-tap equine hoof cadence ("clip-clop!")
    [0, gallop ? 0.095 : 0.13].forEach((offset, idx) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      const baseF = surface === 'stone' ? 320 : 165;
      osc.frequency.setValueAtTime(baseF + idx * 35 + Math.random() * 25, now + offset);
      osc.frequency.exponentialRampToValueAtTime(52, now + offset + 0.065);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(gallop ? 0.28 : 0.18, now + offset);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.075);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now + offset);
      osc.stop(now + offset + 0.08);
    });
  }

  playWardChime() {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + i * 0.04);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.16, now + i * 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.04 + 0.9);
      osc.connect(g);
      g.connect(this.sfxGain);
      g.connect(this.reverbNode);
      osc.start(now + i * 0.04);
      osc.stop(now + i * 0.04 + 0.95);
    });
  }

  playMeteorImpact() {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    const sub = this.ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(140, now);
    sub.frequency.exponentialRampToValueAtTime(22, now + 1.1);
    const sg = this.ctx.createGain();
    sg.gain.setValueAtTime(0.9, now);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 1.15);
    sub.connect(sg);
    sg.connect(this.sfxGain);
    sg.connect(this.reverbNode);
    sub.start(now);
    sub.stop(now + 1.2);

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1200, now);
    lp.frequency.exponentialRampToValueAtTime(90, now + 1.1);
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.68, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 1.15);
    src.connect(lp);
    lp.connect(ng);
    ng.connect(this.sfxGain);
    ng.connect(this.reverbNode);
    src.start(now, 0, 1.2);
  }

  playFanfare(major = false) {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    const notes = major
      ? [293.66, 369.99, 440.0, 587.33, 739.99]
      : [293.66, 349.23, 440.0, 587.33];
    notes.forEach((f, i) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + i * 0.11);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now + i * 0.11);
      g.gain.linearRampToValueAtTime(0.2, now + i * 0.11 + 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.11 + 1.5);
      osc.connect(g);
      g.connect(this.sfxGain);
      g.connect(this.reverbNode);
      osc.start(now + i * 0.11);
      osc.stop(now + i * 0.11 + 1.55);
    });
  }
}
