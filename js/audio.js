/* ==========================================================================
   FEAR TAKES SHAPE — audio.js
   Generated organic ambience (Web Audio API). No samples.
   Drone + breathing noise bed + whisper band, and one-shot organic events.
   ========================================================================== */
(function () {
  'use strict';
  const FTS = window.FTS;

  const A = {
    ctx: null, master: null, ready: false,
    muted: (() => { try { return localStorage.getItem('fts.muted') === '1'; } catch (_) { return false; } })(),
    // the one discreet sound control (v12)
    setMuted(m) {
      this.muted = !!m;
      try { localStorage.setItem('fts.muted', this.muted ? '1' : '0'); } catch (_) { /* private mode */ }
      if (this.master && this.ctx) this.master.gain.setTargetAtTime(this.muted ? 0 : 0.85, this.ctx.currentTime, 0.25);
    },
    nodes: {},

    init() {
      if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const ctx = (this.ctx = new AC());
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -18; comp.ratio.value = 4;
      this.master = ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.85;
      this.master.connect(comp); comp.connect(ctx.destination);

      // noise buffers
      const len = ctx.sampleRate * 3;
      const brown = ctx.createBuffer(1, len, ctx.sampleRate), white = ctx.createBuffer(1, len, ctx.sampleRate);
      const bd = brown.getChannelData(0), wd = white.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        wd[i] = w;
        last = (last + 0.02 * w) / 1.02; bd[i] = last * 3.5;
      }
      this.brown = brown; this.white = white;
      const loop = (buf) => { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.start(0, Math.random() * 2); return s; };
      const N = this.nodes;

      // drone
      N.droneGain = ctx.createGain(); N.droneGain.gain.value = 0;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 160; lp.Q.value = 2;
      [[41.2, 'sine', 0.5], [61.9, 'sine', 0.35], [82.7, 'triangle', 0.12], [55.1, 'sine', 0.2]].forEach(([f, t, g]) => {
        const o = ctx.createOscillator(); o.type = t; o.frequency.value = f; o.detune.value = Math.random() * 12 - 6;
        const og = ctx.createGain(); og.gain.value = g; o.connect(og); og.connect(lp); o.start();
      });
      lp.connect(N.droneGain); N.droneGain.connect(this.master);
      const lfo = ctx.createOscillator(); lfo.frequency.value = 0.06;
      const lfoG = ctx.createGain(); lfoG.gain.value = 60; lfo.connect(lfoG); lfoG.connect(lp.frequency); lfo.start();
      N.droneFilter = lp;

      // breathing bed
      N.bedGain = ctx.createGain(); N.bedGain.gain.value = 0;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 300; bp.Q.value = 0.8;
      loop(brown).connect(bp); bp.connect(N.bedGain); N.bedGain.connect(this.master);
      const lfo2 = ctx.createOscillator(); lfo2.frequency.value = 0.045;
      const lfo2G = ctx.createGain(); lfo2G.gain.value = 110; lfo2.connect(lfo2G); lfo2G.connect(bp.frequency); lfo2.start();

      // whisper band (follows the light / cursor)
      N.whisperGain = ctx.createGain(); N.whisperGain.gain.value = 0;
      N.whisperBP = ctx.createBiquadFilter(); N.whisperBP.type = 'bandpass'; N.whisperBP.frequency.value = 2200; N.whisperBP.Q.value = 7;
      loop(white).connect(N.whisperBP); N.whisperBP.connect(N.whisperGain); N.whisperGain.connect(this.master);

      // creak (tension during manipulation)
      N.creakGain = ctx.createGain(); N.creakGain.gain.value = 0;
      N.creakBP = ctx.createBiquadFilter(); N.creakBP.type = 'bandpass'; N.creakBP.frequency.value = 500; N.creakBP.Q.value = 18;
      const am = ctx.createGain(); am.gain.value = 0.5;
      const amO = ctx.createOscillator(); amO.type = 'square'; amO.frequency.value = 23;
      const amG = ctx.createGain(); amG.gain.value = 0.5; amO.connect(amG); amG.connect(am.gain); amO.start();
      N.creakOsc = amO;
      loop(brown).connect(N.creakBP); N.creakBP.connect(am); am.connect(N.creakGain); N.creakGain.connect(this.master);

      // glass resonance (containment): two inharmonic partials with slow tremolo
      N.glassGain = ctx.createGain(); N.glassGain.gain.value = 0;
      const trem = ctx.createGain(); trem.gain.value = 0.6;
      [[1046.5, 0.5], [1571.3, 0.3], [2093.9, 0.12]].forEach(([f, g]) => {
        const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f; o.detune.value = Math.random() * 6 - 3;
        const og = ctx.createGain(); og.gain.value = g; o.connect(og); og.connect(trem); o.start();
      });
      const tl = ctx.createOscillator(); tl.frequency.value = 0.18;
      const tlg = ctx.createGain(); tlg.gain.value = 0.4; tl.connect(tlg); tlg.connect(trem.gain); tl.start();
      trem.connect(N.glassGain); N.glassGain.connect(this.master);

      // low rumble for the living presence
      N.rumbleGain = ctx.createGain(); N.rumbleGain.gain.value = 0;
      const rl = ctx.createBiquadFilter(); rl.type = 'lowpass'; rl.frequency.value = 85; rl.Q.value = 0.9;
      loop(brown).connect(rl); rl.connect(N.rumbleGain); N.rumbleGain.connect(this.master);

      this.ready = true;
      if (this._mood) this.setMood(this._mood);
    },

    set(param, v, tc = 0.6) { if (!this.ctx) return; param.setTargetAtTime(v, this.ctx.currentTime, tc); },

    setMood(m) {
      this._mood = m;
      if (!this.ready) return;
      const N = this.nodes;
      const lv = {
        intro: [0.05, 0.025, 0, 0, 0, 130],
        construct: [0.09, 0.035, 0.003, 0, 0, 170],          // abstract, airy
        silence: [0.004, 0.002, 0, 0, 0, 100],
        presence: [0.15, 0.05, 0, 0, 0.12, 105],             // organic, low, close
        naming: [0.08, 0.035, 0, 0, 0.04, 140],
        reveal: [0.07, 0.03, 0.002, 0, 0.025, 150],
        sealed: [0.1, 0.04, 0, 0.0055, 0.02, 150],
        legends: [0.06, 0.03, 0.0025, 0, 0.012, 125],        // v12: listening, a little air
        universe: [0.075, 0.04, 0.0015, 0, 0.03, 110],       // v12: vast, low, no heartbeat
      }[m] || [0.08, 0.03, 0, 0, 0, 160];
      const tc = m === 'silence' ? 0.6 : m === 'presence' ? 2.2 : 1.4;
      this.set(N.droneGain.gain, lv[0], tc);
      this.set(N.bedGain.gain, lv[1], tc);
      this.set(N.whisperGain.gain, lv[2], tc);
      this.set(N.glassGain.gain, lv[3], tc);
      this.set(N.rumbleGain.gain, lv[4], tc);
      this.set(N.droneFilter.frequency, lv[5], 2);
      this.schedule(m === 'presence' ? 1 : m === 'naming' ? 0.45 : m === 'reveal' ? 0.25 : 0);
    },
    // irregular organic events: heartbeat, scratching, low vocalisations — never a loop
    schedule(level) {
      this._level = level;
      clearTimeout(this._beatT); clearTimeout(this._scrT); clearTimeout(this._vocT);
      if (!level) return;
      const beat = () => {
        if (!this._level) return;
        const g = 0.16 * this._level;
        this._tone(0.22, 58, 40, g); setTimeout(() => this.ready && this._tone(0.25, 52, 36, g * 0.7), 230 + Math.random() * 40);
        this._beatT = setTimeout(beat, (1150 + Math.random() * 650) / (0.7 + this._level * 0.5));
      };
      const scrape = () => {
        if (!this._level) return;
        if (this._level > 0.4) this.scrape(0.6 * this._level);
        this._scrT = setTimeout(scrape, 3000 + Math.random() * 6000);
      };
      const voice = () => {
        if (!this._level) return;
        if (this._level > 0.6) this.growl(0.5);
        this._vocT = setTimeout(voice, 9000 + Math.random() * 11000);
      };
      this._beatT = setTimeout(beat, 600);
      this._scrT = setTimeout(scrape, 2500);
      this._vocT = setTimeout(voice, 7000);
    },
    intensify() { if (this.ready) { this.set(this.nodes.rumbleGain.gain, 0.16, 2); this.set(this.nodes.droneGain.gain, 0.18, 2); this._level = 1.2; } },
    scrape(k = 0.6) {        // dry organic friction: a short rasp of tiny clicks
      if (!this.ready) return;
      const n = 6 + Math.floor(Math.random() * 8);
      for (let i = 0; i < n; i++) setTimeout(() => this.ready && this._noiseShot(0.03 + Math.random() * 0.03, 'bandpass', 2200 + Math.random() * 2400, 1400, 6, 0.05 * k, 0.003), i * (25 + Math.random() * 35));
    },
    growl(k = 0.6) {         // a low, distant vocalisation — quiet, never sudden
      if (!this.ready) return;
      const ctx = this.ctx, t = ctx.currentTime, d = 1.1 + Math.random() * 0.8;
      const o = ctx.createOscillator(); o.type = 'sawtooth';
      const f0 = 62 + Math.random() * 18;
      o.frequency.setValueAtTime(f0, t); o.frequency.linearRampToValueAtTime(f0 * 0.82, t + d);
      const vib = ctx.createOscillator(); vib.frequency.value = 6 + Math.random() * 4;
      const vg = ctx.createGain(); vg.gain.value = 3; vib.connect(vg); vg.connect(o.frequency);
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 380; bp.Q.value = 3;
      const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.05 * k, t + d * 0.35); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(bp); bp.connect(g); g.connect(this.master);
      o.start(t); vib.start(t); o.stop(t + d + 0.1); vib.stop(t + d + 0.1);
    },
    creak() { if (this.ready) this._noiseShot(0.5, 'bandpass', 420, 260, 9, 0.04, 0.1, this.brown); },
    statement() { if (this.ready) { this._tone(3.2, 98, 92, 0.06); this._tone(3.6, 147, 140, 0.03); } },


    /* continuous controls */
    tension(v) { // 0..1
      if (!this.ready) return;
      this.set(this.nodes.creakGain.gain, Math.min(v, 1) * 0.22, 0.08);
      this.set(this.nodes.creakBP.frequency, 300 + v * 900, 0.1);
      this.set(this.nodes.creakOsc.frequency, 14 + v * 30, 0.1);
    },

    /* one-shots */
    _noiseShot(dur, type, f0, f1, q, peak, attack = 0.01, buf) {
      const ctx = this.ctx, t = ctx.currentTime;
      const s = ctx.createBufferSource(); s.buffer = buf || this.white;
      const f = ctx.createBiquadFilter(); f.type = type; f.Q.value = q;
      f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(f1, 20), t + dur);
      const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(peak, t + attack);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      s.connect(f); f.connect(g); g.connect(this.master);
      s.start(t, Math.random() * 2); s.stop(t + dur + 0.05);
    },
    _tone(dur, f0, f1, peak, type = 'sine') {
      const ctx = this.ctx, t = ctx.currentTime;
      const o = ctx.createOscillator(); o.type = type;
      o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(f1, 20), t + dur);
      const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(peak, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + 0.05);
    },
    click(intensity = 1) {
      if (!this.ready) return;
      const f = 1200 + Math.random() * 2600;
      this._noiseShot(0.03 + Math.random() * 0.04, 'bandpass', f, f * 0.7, 9, 0.12 * intensity, 0.002);
    },
    capture() {
      if (!this.ready) return;
      this._tone(1.2, 78, 34, 0.5);
      this._noiseShot(0.6, 'lowpass', 400, 60, 1, 0.35, 0.005, this.brown);
    },
    spawn(kind) {
      if (!this.ready) return;
      if (kind === 'eye') {
        this.click(1.2); setTimeout(() => this.click(0.8), 70);
        this._tone(0.35, 190, 85, 0.12);
      } else if (kind === 'tendril') {
        this._noiseShot(0.7, 'bandpass', 260, 1300, 4, 0.16, 0.12, this.brown);
        this._tone(0.6, 70, 120, 0.06, 'triangle');
      } else if (kind === 'texture') {
        for (let i = 0; i < 10; i++) setTimeout(() => this.click(0.6), i * 35 + Math.random() * 40);
      } else {
        this._noiseShot(0.25, 'bandpass', 700, 300, 3, 0.1, 0.02, this.brown);
      }
    },
    breath(strength = 1, rate = 1) {
      if (!this.ready) return;
      const d = 1.3 / rate;
      this._noiseShot(d, 'bandpass', 420, 950, 1.3, 0.07 * strength, d * 0.55, this.brown);
      setTimeout(() => { if (this.ready) this._noiseShot(d * 1.2, 'bandpass', 900, 380, 1.1, 0.05 * strength, d * 0.2, this.brown); }, d * 1000);
    },
    named() {   // soft, low chime when the creature is named
      if (!this.ready) return;
      [[392, 0.05, 2.6], [587.3, 0.03, 2.2], [784, 0.018, 1.8]].forEach(([f, g, d], i) => {
        setTimeout(() => this.ready && this._tone(d, f, f * 0.995, g), i * 90);
      });
      this.breath(0.5, 0.8);
    },
    glassTap(x = 0.5) {
      if (!this.ready) return;
      const k = 0.9 + x * 0.2;
      [[2210 * k, 0.045, 0.9], [3390 * k, 0.025, 0.6], [5160 * k, 0.012, 0.35]].forEach(([f, g, d]) => this._tone(d, f, f * 0.998, g));
      this._tone(0.35, 150, 95, 0.07);
      this.click(0.5);
    },
    lidTurn() {     // the lid threads down: a slow ratchet of small clicks
      if (!this.ready) return;
      for (let i = 0; i < 9; i++) setTimeout(() => this.ready && this._noiseShot(0.05, 'bandpass', 900 + i * 40, 600, 7, 0.05 + i * 0.004, 0.004, this.brown), 120 + i * 150);
    },
    seal() {        // closed: a muted thunk and a held glass ring
      if (!this.ready) return;
      this._tone(0.9, 92, 48, 0.32);
      this._noiseShot(0.35, 'lowpass', 500, 90, 1, 0.18, 0.004, this.brown);
      [[1318.5, 0.03, 3.2], [1975.5, 0.016, 2.6], [2637, 0.008, 2]].forEach(([f, g, d]) => this._tone(d, f, f * 0.999, g));
    },
    jaw() { if (this.ready) this._noiseShot(0.4, 'bandpass', 260, 180, 2, 0.035, 0.08, this.brown); },
    glassSlide() {
      if (!this.ready) return;
      this._noiseShot(2.8, 'bandpass', 2400, 500, 6, 0.035, 0.8);
      this._tone(3, 82, 62, 0.05);
    },
    transition() { if (this.ready) this._noiseShot(1.6, 'lowpass', 900, 80, 0.7, 0.12, 0.4, this.brown); },
  };

  FTS.audio = A;
})();
