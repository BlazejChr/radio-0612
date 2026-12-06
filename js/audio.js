/*
  RadioAudio — wszystkie dźwięki generowane na żywo przez Web Audio API.
  Żadnych plików audio, żadnej muzyki objętej prawami autorskimi.
  Pozytywka gra kolędy z domeny publicznej: „Jingle Bells”, „We Wish You
  a Merry Christmas” i „Cichą noc”.
*/
(function () {
  const AC = window.AudioContext || window.webkitAudioContext;

  class RadioAudio {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.ready = false;
      this.boxTimer = null;
      this.musicLevel = 1;
    }

    /* Wywoływać wyłącznie w odpowiedzi na gest użytkownika. */
    init() {
      if (this.ready || !AC) return;
      const ctx = (this.ctx = new AC());

      this.master = ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.9;
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -18;
      comp.ratio.value = 3;
      this.master.connect(comp).connect(ctx.destination);

      // pogłos (krótki, generowany)
      this.reverb = ctx.createConvolver();
      this.reverb.buffer = this._impulse(2.2, 2.6);
      this.reverbGain = ctx.createGain();
      this.reverbGain.gain.value = 0.35;
      this.reverb.connect(this.reverbGain).connect(this.master);

      // szum radiowy
      const noise = ctx.createBufferSource();
      noise.buffer = this._noiseBuffer(2.5);
      noise.loop = true;
      const hp = ctx.createBiquadFilter();
      hp.type = "highpass"; hp.frequency.value = 500;
      this.noiseLp = ctx.createBiquadFilter();
      this.noiseLp.type = "lowpass"; this.noiseLp.frequency.value = 4200;
      this.noiseGain = ctx.createGain();
      this.noiseGain.gain.value = 0;
      noise.connect(hp).connect(this.noiseLp).connect(this.noiseGain).connect(this.master);
      noise.start();

      // „nośna” stacji — miękki akord, którego głośność zależy od odległości
      this.padGain = ctx.createGain();
      this.padGain.gain.value = 0;
      this.padFilter = ctx.createBiquadFilter();
      this.padFilter.type = "lowpass"; this.padFilter.frequency.value = 900;
      this.padGain.connect(this.padFilter).connect(this.master);
      this.padFilter.connect(this.reverb);
      this.padOsc = [0, 0, 0].map(() => {
        const o = ctx.createOscillator();
        o.type = "triangle";
        const g = ctx.createGain();
        g.gain.value = 0.22;
        o.connect(g).connect(this.padGain);
        o.start();
        return o;
      });
      this.setChord(0);

      // dudnienie niepokoju (etap nieznanego sygnału)
      this.droneGain = ctx.createGain();
      this.droneGain.gain.value = 0;
      this.droneGain.connect(this.master);
      [110, 112.6].forEach((f) => {
        const o = ctx.createOscillator();
        o.type = "sine"; o.frequency.value = f;
        o.connect(this.droneGain); o.start();
      });

      this.ready = true;
    }

    resume() { if (this.ctx && this.ctx.state === "suspended") this.ctx.resume().catch(() => {}); }

    setMuted(m) {
      this.muted = m;
      if (!this.ready) return;
      const t = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(t);
      this.master.gain.setTargetAtTime(m ? 0 : 0.9, t, 0.08);
    }

    _ramp(param, value, tc = 0.12) {
      if (!this.ready) return;
      const t = this.ctx.currentTime;
      param.cancelScheduledValues(t);
      param.setTargetAtTime(value, t, tc);
    }

    /* signal: 0 (szum) … 1 (czysta stacja) */
    setTuning(signal, active = true) {
      if (!this.ready) return;
      const s = Math.max(0, Math.min(1, signal));
      this._ramp(this.noiseGain.gain, active ? 0.12 * (1 - s) + 0.012 : 0, 0.06);
      this._ramp(this.noiseLp.frequency, 2600 + 2600 * (1 - s), 0.1);
      this._ramp(this.padGain.gain, active ? 0.11 * Math.pow(s, 1.6) : 0, 0.1);
    }

    quiet(tc = 0.4) {
      if (!this.ready) return;
      this._ramp(this.noiseGain.gain, 0, tc);
      this._ramp(this.padGain.gain, 0, tc);
      this._ramp(this.droneGain.gain, 0, tc);
    }

    /* Spokojne tło podczas czytania stacji. */
    station() {
      if (!this.ready) return;
      this._ramp(this.noiseGain.gain, 0.008, 0.3);
      this._ramp(this.padGain.gain, 0.05, 0.4);
    }

    setChord(i) {
      if (!this.ready) return;
      const chords = [
        [174.61, 220.0, 261.63], // F
        [220.0, 261.63, 329.63], // Am
        [196.0, 246.94, 293.66], // G
        [130.81, 164.81, 196.0], // C
      ];
      const c = chords[i % chords.length];
      this.padOsc.forEach((o, k) => o.frequency.setTargetAtTime(c[k], this.ctx.currentTime, 0.05));
    }

    /* Jeden dźwięk pozytywki */
    bell(freq, when = 0, vol = 0.16, dur = 1.6, dest = null) {
      if (!this.ready) return;
      const ctx = this.ctx;
      const t = ctx.currentTime + when;
      const out = ctx.createGain();
      out.gain.setValueAtTime(0, t);
      out.gain.linearRampToValueAtTime(vol, t + 0.004);
      out.gain.exponentialRampToValueAtTime(0.0005, t + dur);
      out.connect(dest || this.master);
      if (!dest) out.connect(this.reverb);
      [[1, 1], [2, 0.28], [3.98, 0.08]].forEach(([m, a]) => {
        const o = ctx.createOscillator();
        o.type = "sine";
        o.frequency.value = freq * m;
        const g = ctx.createGain();
        g.gain.value = a;
        o.connect(g).connect(out);
        o.start(t);
        o.stop(t + dur + 0.05);
      });
    }

    chime() {
      // krótki motyw „złapanej stacji”
      [[783.99, 0], [987.77, 0.12], [1174.66, 0.24], [1567.98, 0.4]].forEach(([f, w]) => this.bell(f, w, 0.12, 1.8));
    }

    click() {
      if (!this.ready) return;
      const ctx = this.ctx, t = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = this._noiseBuffer(0.03);
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass"; bp.frequency.value = 2200; bp.Q.value = 2;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.25, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.03);
      src.connect(bp).connect(g).connect(this.master);
      src.start(t);
    }

    /* Miau: piłokształtny ton przez dwa formanty, wysokość w górę i w dół */
    meow() {
      if (!this.ready) return;
      const ctx = this.ctx, t = ctx.currentTime, d = 0.62;
      const o = ctx.createOscillator();
      o.type = "sawtooth";
      o.frequency.setValueAtTime(520, t);
      o.frequency.linearRampToValueAtTime(760, t + 0.18);
      o.frequency.linearRampToValueAtTime(690, t + 0.36);
      o.frequency.exponentialRampToValueAtTime(430, t + d);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.09, t + 0.06);
      g.gain.setValueAtTime(0.09, t + 0.38);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      const out = ctx.createGain(); out.gain.value = 1;
      [[900, 1700, 6], [1500, 2500, 8]].forEach(([f0, f1, q]) => {
        const bp = ctx.createBiquadFilter();
        bp.type = "bandpass"; bp.Q.value = q;
        bp.frequency.setValueAtTime(f0, t);
        bp.frequency.linearRampToValueAtTime(f1, t + 0.2);
        bp.frequency.linearRampToValueAtTime(f0 * 0.9, t + d);
        g.connect(bp).connect(out);
      });
      o.connect(g);
      out.connect(this.master);
      out.connect(this.reverb);
      o.start(t); o.stop(t + d + 0.05);
    }

    /* Mruczenie: niski szum pulsujący ~24 razy na sekundę */
    purr() {
      if (!this.ready) return;
      const ctx = this.ctx, t = ctx.currentTime, d = 1.8;
      const src = ctx.createBufferSource();
      src.buffer = this._noiseBuffer(d);
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass"; lp.frequency.value = 320;
      const am = ctx.createGain(); am.gain.value = 0;
      const lfo = ctx.createOscillator(); lfo.frequency.value = 24;
      const lfoGain = ctx.createGain(); lfoGain.gain.value = 0.5;
      lfo.connect(lfoGain).connect(am.gain);
      const bias = ctx.createConstantSource(); bias.offset.value = 0.5; bias.connect(am.gain);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.5, t + 0.25);
      g.gain.setValueAtTime(0.5, t + d - 0.5);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      src.connect(lp).connect(am).connect(g).connect(this.master);
      [src, lfo, bias].forEach((n) => { n.start(t); n.stop(t + d + 0.05); });
    }

    /* Szelest kartki wysuwanej z albumu */
    rustle() {
      if (!this.ready) return;
      const ctx = this.ctx, t = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = this._noiseBuffer(0.7);
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass"; bp.Q.value = 0.7;
      bp.frequency.setValueAtTime(900, t);
      bp.frequency.exponentialRampToValueAtTime(3200, t + 0.55);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.05, t + 0.12);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.65);
      src.connect(bp).connect(g).connect(this.master);
      src.start(t);
    }

    /* Nieznany sygnał: rosnący szum + dudnienie + trzaski */
    unknown(on) {
      if (!this.ready) return;
      if (on) {
        this.setMusicLevel(0, 0.6);
        this._ramp(this.padGain.gain, 0, 0.3);
        this._ramp(this.noiseGain.gain, 0.09, 1.2);
        this._ramp(this.noiseLp.frequency, 1800, 1);
        this._ramp(this.droneGain.gain, 0.07, 1.5);
      } else {
        this._ramp(this.noiseGain.gain, 0, 0.25);
        this._ramp(this.droneGain.gain, 0, 0.6);
      }
    }

    burst() {
      if (!this.ready) return;
      const ctx = this.ctx, t = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = this._noiseBuffer(0.5);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.22, t + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass"; bp.frequency.value = 1400; bp.Q.value = 0.8;
      src.connect(bp).connect(g).connect(this.master);
      src.start(t);
    }

    /* Pozytywka. Wszystkie melodie są w domenie publicznej:
       „Cicha noc” (F. X. Gruber, 1818), „Jingle Bells” (J. Pierpont, 1857),
       „We Wish You a Merry Christmas” (trad. angielska). Długości w ósemkach. */
    _tunes() {
      return {
        silent: {
          eighth: 0.36,
          notes: [
            ["G5", 3], ["A5", 1], ["G5", 2], ["E5", 6],
            ["G5", 3], ["A5", 1], ["G5", 2], ["E5", 6],
            ["D6", 4], ["D6", 2], ["B5", 6],
            ["C6", 4], ["C6", 2], ["G5", 6],
            ["A5", 4], ["A5", 2], ["C6", 3], ["B5", 1], ["A5", 2],
            ["G5", 3], ["A5", 1], ["G5", 2], ["E5", 6],
            ["A5", 4], ["A5", 2], ["C6", 3], ["B5", 1], ["A5", 2],
            ["G5", 3], ["A5", 1], ["G5", 2], ["E5", 6],
            ["D6", 4], ["D6", 2], ["F6", 3], ["D6", 1], ["B5", 2],
            ["C6", 6], ["E6", 6],
            ["C6", 3], ["G5", 1], ["E5", 2], ["G5", 3], ["F5", 1], ["D5", 2],
            ["C5", 12],
          ],
          bass: { 0: "C4", 24: "G3", 36: "C4", 48: "F3", 60: "C4", 72: "F3", 84: "C4", 96: "G3", 108: "C4", 120: "G3", 126: "C4" },
        },
        jingle: {
          eighth: 0.21,
          notes: [
            ["E5", 2], ["E5", 2], ["E5", 4], ["E5", 2], ["E5", 2], ["E5", 4],
            ["E5", 2], ["G5", 2], ["C5", 3], ["D5", 1], ["E5", 8],
            ["F5", 2], ["F5", 2], ["F5", 3], ["F5", 1], ["F5", 2], ["E5", 2], ["E5", 2], ["E5", 1], ["E5", 1],
            ["E5", 2], ["D5", 2], ["D5", 2], ["E5", 2], ["D5", 4], ["G5", 4],
            ["E5", 2], ["E5", 2], ["E5", 4], ["E5", 2], ["E5", 2], ["E5", 4],
            ["E5", 2], ["G5", 2], ["C5", 3], ["D5", 1], ["E5", 8],
            ["F5", 2], ["F5", 2], ["F5", 3], ["F5", 1], ["F5", 2], ["E5", 2], ["E5", 2], ["E5", 1], ["E5", 1],
            ["G5", 2], ["G5", 2], ["F5", 2], ["D5", 2], ["C5", 8],
          ],
          bass: { 0: "C4", 16: "C4", 32: "F3", 40: "C4", 48: "G3", 56: "G3", 64: "C4", 80: "C4", 96: "F3", 104: "C4", 112: "G3", 120: "C4" },
        },
        wish: {
          eighth: 0.25,
          notes: [
            ["G4", 2],
            ["C5", 2], ["C5", 1], ["D5", 1], ["C5", 1], ["B4", 1],
            ["A4", 2], ["A4", 2], ["A4", 2],
            ["D5", 2], ["D5", 1], ["E5", 1], ["D5", 1], ["C5", 1],
            ["B4", 2], ["G4", 2], ["G4", 2],
            ["E5", 2], ["E5", 1], ["F5", 1], ["E5", 1], ["D5", 1],
            ["C5", 2], ["A4", 2], ["G4", 1], ["G4", 1],
            ["A4", 2], ["D5", 2], ["B4", 2],
            ["C5", 6],
          ],
          bass: { 2: "C4", 8: "F3", 14: "D4", 20: "G3", 26: "C4", 32: "F3", 38: "G3", 44: "C4" },
        },
      };
    }

    /* Gra listę melodii w pętli. list: np. ["jingle", "wish", "silent"] */
    music(list = ["silent"]) {
      if (!this.ready) return;
      this.stopMusicBox();
      this.boxGain = this.ctx.createGain();
      this.boxGain.gain.value = this.musicLevel;
      this.boxGain.connect(this.master);
      this.boxGain.connect(this.reverb);
      this.playlist = list;
      this.track = 0;
      this._playTrack(this.boxGain);
    }

    _playTrack(box) {
      if (box !== this.boxGain) return;
      const N = { G3: 196, F3: 174.61, C4: 261.63, D4: 293.66, G4: 392, A4: 440, B4: 493.88, C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880, B5: 987.77, C6: 1046.5, D6: 1174.66, E6: 1318.51, F6: 1396.91 };
      const t = this._tunes()[this.playlist[this.track % this.playlist.length]];
      let pos = 0;
      const start = 0.4;
      t.notes.forEach(([n, d]) => {
        this.bell(N[n], start + pos * t.eighth, 0.085, 2.2, box);
        pos += d;
      });
      Object.entries(t.bass).forEach(([p, n]) => this.bell(N[n], start + Number(p) * t.eighth, 0.04, 3, box));
      const total = (start + pos * t.eighth + 2.5) * 1000;
      this.track++;
      this.boxTimer = setTimeout(() => this._playTrack(box), total);
    }

    /* Głośność muzyki względem reszty: 0 (cisza) … 1 */
    setMusicLevel(v, tc = 0.5) {
      this.musicLevel = v;
      if (this.boxGain) this._ramp(this.boxGain.gain, v, tc);
    }

    get musicPlaying() { return !!this.boxGain; }

    /* Zgodność wstecz: sama „Cicha noc” (list i niespodzianka) */
    musicBox() { this.setMusicLevel(1, 0.3); this.music(["silent"]); }

    stopMusicBox() {
      clearTimeout(this.boxTimer);
      this.boxTimer = null;
      if (this.boxGain) {
        const g = this.boxGain;
        g.gain.cancelScheduledValues(this.ctx.currentTime);
        g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.3);
        setTimeout(() => g.disconnect(), 2000);
        this.boxGain = null;
      }
    }

    _noiseBuffer(sec) {
      const ctx = this.ctx;
      const len = Math.max(1, Math.floor(ctx.sampleRate * sec));
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      return buf;
    }

    _impulse(sec, decay) {
      const ctx = this.ctx;
      const len = Math.floor(ctx.sampleRate * sec);
      const buf = ctx.createBuffer(2, len, ctx.sampleRate);
      for (let c = 0; c < 2; c++) {
        const d = buf.getChannelData(c);
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
      }
      return buf;
    }
  }

  window.RadioAudio = RadioAudio;
})();
