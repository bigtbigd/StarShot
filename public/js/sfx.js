/* STARSHOT — synthesized sound effects + lobby music (Web Audio, no files). */
(() => {
  'use strict';
  const SS = (window.SS = window.SS || {});
  let ctx = null;
  let master = null;
  let muted = localStorage.getItem('starshot.muted') === '1';
  const VOL = 0.55;

  function ac() {
    if (!ctx) {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      ctx = new C();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : VOL;
      const comp = ctx.createDynamicsCompressor();
      master.connect(comp);
      comp.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, dur, o = {}) {
    const c = ac();
    if (!c || muted) return;
    const t = c.currentTime + (o.at || 0);
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (o.slide) osc.frequency.exponentialRampToValueAtTime(o.slide, t + dur);
    if (o.detune) osc.detune.value = o.detune;
    const vol = o.vol == null ? 0.25 : o.vol;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + (o.attack || 0.006));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(o.dest || master);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  let noiseBuf = null;
  function noise(dur, o = {}) {
    const c = ac();
    if (!c || muted) return;
    if (!noiseBuf) {
      noiseBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const t = c.currentTime + (o.at || 0);
    const src = c.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    const f = c.createBiquadFilter();
    f.type = o.type || 'lowpass';
    f.Q.value = o.q || 0.8;
    f.frequency.setValueAtTime(o.from || 800, t);
    f.frequency.exponentialRampToValueAtTime(o.to || 200, t + dur);
    const g = c.createGain();
    const vol = o.vol == null ? 0.3 : o.vol;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + (o.attack || 0.08));
    g.gain.setValueAtTime(vol, t + Math.max(0.09, dur * (o.hold || 0.4)));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f);
    f.connect(g);
    g.connect(master);
    src.start(t);
    src.stop(t + dur + 0.05);
  }

  const N = (semi) => 261.63 * Math.pow(2, semi / 12); // semitones from middle C

  /* ---------------- lobby music: a gentle space arpeggio loop ---------------- */
  const music = {
    timer: null, step: 0, nextAt: 0,
    start() {
      const c = ac();
      if (!c || this.timer || (SS.prefs && SS.prefs.get().music === false)) return;
      this.step = 0;
      this.nextAt = c.currentTime + 0.1;
      const chords = [[0, 4, 7, 11], [-3, 0, 4, 7], [-7, -3, 0, 5], [-5, -1, 2, 7]];
      const beat = 0.21;
      this.timer = setInterval(() => {
        if (muted) return;
        while (this.nextAt < c.currentTime + 0.3) {
          const s = this.step;
          const ch = chords[Math.floor(s / 16) % chords.length];
          const pattern = [0, 1, 2, 3, 2, 1, 2, 3];
          const note = ch[pattern[s % 8]] + (s % 16 >= 8 ? 12 : 0);
          const at = this.nextAt - c.currentTime;
          tone(N(note + 12), 0.35, { type: 'triangle', vol: 0.05, at });
          if (s % 8 === 0) tone(N(ch[0] - 12), beat * 7, { type: 'sine', vol: 0.07, at, attack: 0.05 });
          if (s % 4 === 2) noise(0.05, { vol: 0.025, from: 9000, to: 6000, type: 'highpass', at, attack: 0.002 });
          this.step++;
          this.nextAt += beat;
        }
      }, 60);
    },
    stop() { clearInterval(this.timer); this.timer = null; },
  };

  SS.sfx = {
    unlock() { ac(); },
    get muted() { return muted; },
    toggle() {
      muted = !muted;
      localStorage.setItem('starshot.muted', muted ? '1' : '0');
      if (master) master.gain.value = muted ? 0 : VOL;
      return muted;
    },
    music,
    click() { tone(720, 0.06, { type: 'triangle', vol: 0.12 }); },
    join() {
      tone(N(12), 0.12, { type: 'triangle', vol: 0.18 });
      tone(N(19), 0.18, { type: 'triangle', vol: 0.18, at: 0.07 });
      tone(N(24), 0.22, { type: 'sine', vol: 0.12, at: 0.14 });
    },
    tick(n) { tone(n <= 3 ? 1046 : 880, 0.06, { type: 'square', vol: 0.05 }); },
    count(n) { tone(N(7 + (3 - n) * 5), 0.18, { type: 'triangle', vol: 0.2 }); },
    go() {
      tone(N(19), 0.3, { type: 'triangle', vol: 0.2 });
      tone(N(24), 0.35, { type: 'sine', vol: 0.15, at: 0.05 });
      noise(0.4, { vol: 0.12, from: 600, to: 4000, type: 'bandpass', q: 1.5 });
    },
    blip() { tone(640, 0.09, { type: 'sine', vol: 0.15, slide: 980 }); },
    error() { tone(220, 0.16, { type: 'square', vol: 0.07, slide: 160 }); },
    lock() {
      tone(N(7), 0.09, { type: 'triangle', vol: 0.18 });
      tone(N(14), 0.11, { type: 'triangle', vol: 0.18, at: 0.07 });
      tone(N(19), 0.2, { type: 'triangle', vol: 0.18, at: 0.14 });
    },
    ignite() {
      noise(0.35, { vol: 0.3, from: 300, to: 1400, hold: 0.5, attack: 0.01 });
      tone(110, 0.25, { type: 'square', vol: 0.06, slide: 220 });
    },
    launch(dur) {
      noise(dur, { vol: 0.32, from: 1100, to: 160, hold: 0.35 });
      tone(62, dur, { type: 'sawtooth', vol: 0.05, slide: 38 });
      // altimeter: little square-wave beeps that climb in pitch the higher it goes
      const n = Math.max(3, Math.floor(dur / 0.26));
      for (let i = 0; i < n; i++) tone(520 * Math.pow(2, (i / n) * 1.6), 0.045, { type: 'square', vol: 0.028, at: 0.15 + i * 0.26 });
    },
    pass(i) {
      // chiptune "ding" arpeggio, higher for each line crossed
      [0, 4, 7].forEach((s, k) => tone(N(12 + i * 3 + s), 0.12, { type: 'square', vol: 0.06, at: k * 0.045 }));
      tone(N(24 + i * 3), 0.3, { type: 'triangle', vol: 0.12, at: 0.1 });
    },
    key() { tone(1800 + Math.random() * 500, 0.018, { type: 'square', vol: 0.018 }); },
    nope() {
      tone(196, 0.11, { type: 'square', vol: 0.08 });
      tone(147, 0.2, { type: 'square', vol: 0.08, at: 0.12 });
    },
    suspense(sec) {
      // soft rising shimmer + heartbeat thumps while the result is held back
      tone(N(-12), sec, { type: 'sine', vol: 0.05, slide: N(-5), attack: 0.2 });
      noise(sec, { vol: 0.04, from: 2000, to: 7000, type: 'bandpass', q: 4, attack: 0.3, hold: 0.8 });
      for (let i = 0; i < Math.floor(sec / 0.5); i++) tone(70, 0.12, { type: 'sine', vol: 0.18, at: i * 0.5, slide: 45 });
    },
    reveal(tier) {
      if (tier <= 0) { tone(180, 0.35, { type: 'square', vol: 0.06, slide: 90 }); return; }
      const top = [0, 5, 7, 12, 16, 19, 24][tier];
      [0, 4, 7, 12].forEach((s, k) => tone(N(s + top), 0.14, { type: 'square', vol: 0.05, at: k * 0.06 }));
      tone(N(top + 12), 0.8, { type: 'triangle', vol: 0.12, at: 0.24 });
      if (tier >= 5) noise(0.9, { vol: 0.05, from: 5000, to: 12000, type: 'highpass', at: 0.2 });
    },
    land(tier) {
      const sets = [[0], [0, 4], [0, 2, 4], [0, 4, 7], [0, 4, 7, 12], [0, 4, 7, 11, 14], [0, 4, 7, 12, 16, 19, 24]];
      const notes = sets[tier] || [0];
      notes.forEach((s, i) => tone(N(s + 12), 0.5, { type: 'triangle', vol: 0.16, at: i * 0.07 }));
      if (tier >= 5) notes.forEach((s, i) => tone(N(s + 24), 0.6, { type: 'sine', vol: 0.06, at: 0.05 + i * 0.07 }));
      if (tier === 6) noise(1.2, { vol: 0.08, from: 4000, to: 12000, type: 'highpass', at: 0.2 });
    },
    misfire() {
      tone(330, 0.55, { type: 'sawtooth', vol: 0.09, slide: 70 });
      noise(0.5, { vol: 0.28, from: 1400, to: 90, at: 0.55, hold: 0.1 });
    },
    whoosh() { noise(0.45, { vol: 0.15, from: 300, to: 3200, type: 'bandpass', q: 2 }); },
    // deep-cut flights: a low double heartbeat while the screen closes in
    heartbeat() {
      tone(64, 0.16, { type: 'sine', vol: 0.32, slide: 40, attack: 0.004 });
      tone(58, 0.18, { type: 'sine', vol: 0.24, slide: 38, attack: 0.004, at: 0.2 });
      noise(0.08, { vol: 0.05, from: 300, to: 120, attack: 0.003, hold: 0.1 });
    },
    // deep-cut landing: sub drop + air rushing out
    deepHit() {
      tone(90, 1.1, { type: 'sine', vol: 0.3, slide: 32, attack: 0.005 });
      noise(1.2, { vol: 0.12, from: 6000, to: 300, attack: 0.01, hold: 0.15 });
    },
    // the ASCEND transition: pixel dissolve sweep + a rising chirp
    ascend() {
      noise(0.75, { vol: 0.13, from: 400, to: 5200, type: 'bandpass', q: 3, attack: 0.03, hold: 0.3 });
      [0, 3, 7, 10, 14].forEach((s, k) => tone(N(s + 12), 0.08, { type: 'square', vol: 0.035, at: 0.05 + k * 0.05 }));
    },
    // "the clock starts in…" ticks during the transition
    pip(n) { tone(n > 0 ? 660 : 990, n > 0 ? 0.05 : 0.12, { type: 'square', vol: 0.045 }); },
    // answer bar slides in
    slideIn() { noise(0.22, { vol: 0.08, from: 2400, to: 700, type: 'bandpass', q: 1.2, attack: 0.01 }); },
    drum() {
      for (let i = 0; i < 14; i++) noise(0.07, { vol: 0.05 + i * 0.008, from: 2600, to: 800, type: 'bandpass', q: 1, at: i * 0.075, attack: 0.003, hold: 0.1 });
    },
    fanfare() {
      [[0, 0], [4, 0.14], [7, 0.28], [12, 0.42]].forEach(([s, at]) => tone(N(s + 12), 0.4, { type: 'triangle', vol: 0.18, at }));
      [0, 4, 7, 12, 16].forEach((s) => tone(N(s + 12), 1.3, { type: 'triangle', vol: 0.1, at: 0.62 }));
      noise(1.4, { vol: 0.06, from: 5000, to: 12000, type: 'highpass', at: 0.6 });
    },
  };
})();
