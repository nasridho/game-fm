// Efek suara sintetis (WebAudio), tanpa file eksternal.
(function () {
  const TJ = (window.TJ = window.TJ || {});
  let ctx = null;
  let master = null;
  const S = { enabled: true };

  function ensure() {
    if (!S.enabled) return null;
    try {
      if (!ctx) {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        master = ctx.createGain();
        master.gain.value = 0.5;
        master.connect(ctx.destination);
      }
      if (ctx.state === 'suspended') ctx.resume();
      return ctx;
    } catch (e) { return null; }
  }

  function noiseBuffer(sec) {
    const b = ctx.createBuffer(1, Math.floor(ctx.sampleRate * sec), ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }

  function tone(freq, dur, type, vol, slideTo) {
    const c = ensure(); if (!c) return;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, c.currentTime);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, c.currentTime + dur);
    g.gain.setValueAtTime(vol || 0.3, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    o.connect(g); g.connect(master);
    o.start(); o.stop(c.currentTime + dur + 0.02);
  }

  function noise(dur, freq, q, vol, attack) {
    const c = ensure(); if (!c) return;
    const src = c.createBufferSource();
    src.buffer = noiseBuffer(dur);
    const f = c.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    const g = c.createGain();
    const t = c.currentTime;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + (attack || 0.005));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(); src.stop(t + dur);
  }

  TJ.Sound = {
    setEnabled(v) { S.enabled = v; if (!v && ctx) ctx.suspend(); else ensure(); },
    get enabled() { return S.enabled; },
    unlock() { ensure(); },
    kick(power) { tone(140, 0.12, 'sine', 0.5 * (0.5 + power), 60); noise(0.06, 1800, 1, 0.25); },
    strike() { tone(90, 0.35, 'sawtooth', 0.35, 40); noise(0.35, 600, 0.7, 0.5); },
    bounce() { tone(220, 0.06, 'triangle', 0.15, 160); },
    post() { tone(900, 0.4, 'triangle', 0.25, 860); tone(1350, 0.3, 'sine', 0.12); },
    whistle(long) {
      const c = ensure(); if (!c) return;
      const n = long ? 3 : 1;
      for (let i = 0; i < n; i++) {
        const o = c.createOscillator(), g = c.createGain(), lfo = c.createOscillator(), lg = c.createGain();
        const t = c.currentTime + i * 0.38;
        const d = long && i === n - 1 ? 0.8 : 0.28;
        o.frequency.value = 2900; lfo.frequency.value = 28; lg.gain.value = 120;
        lfo.connect(lg); lg.connect(o.frequency);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.18, t + 0.02);
        g.gain.setValueAtTime(0.18, t + d - 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
        o.connect(g); g.connect(master);
        o.start(t); lfo.start(t); o.stop(t + d + 0.02); lfo.stop(t + d + 0.02);
      }
    },
    goal() { noise(2.6, 900, 0.4, 0.55, 0.25); tone(523, 0.18, 'square', 0.12); setTimeout(() => tone(659, 0.18, 'square', 0.12), 150); setTimeout(() => tone(784, 0.4, 'square', 0.12), 300); },
    save() { noise(0.9, 700, 0.5, 0.25, 0.1); },
    click() { tone(660, 0.05, 'square', 0.08); },
    tap() { tone(880, 0.045, 'triangle', 0.12, 1200); },
    tab() { tone(520, 0.06, 'triangle', 0.12, 780); },
    swap() { noise(0.18, 2400, 0.8, 0.18, 0.02); tone(420, 0.12, 'sine', 0.15, 840); },
    coin() { tone(988, 0.08, 'square', 0.1); setTimeout(() => tone(1319, 0.22, 'square', 0.1), 80); },
    whoosh() { noise(0.35, 1200, 0.6, 0.22, 0.08); },
    deny() { tone(200, 0.15, 'square', 0.1, 150); },
    fanfare() {
      [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, i === 3 ? 0.6 : 0.16, 'square', 0.12), i * 130));
      setTimeout(() => noise(2.2, 900, 0.4, 0.4, 0.3), 300);
    },
    groan() { noise(1.2, 400, 0.6, 0.3, 0.1); },
    // ---------- Gangguan lapangan ----------
    // Mesin kendaraan lewat: mendekat, melintas, menjauh
    vehicle(kind, dur) {
      const c = ensure(); if (!c) return;
      const car = kind === 'mobil';
      const t = c.currentTime;
      const o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain();
      o.type = 'sawtooth';
      const base = car ? 55 : 95;
      o.frequency.setValueAtTime(base, t);
      o.frequency.linearRampToValueAtTime(base * 1.25, t + dur * 0.5);
      o.frequency.linearRampToValueAtTime(base * 0.8, t + dur);
      f.type = 'lowpass'; f.frequency.value = car ? 380 : 900;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(car ? 0.16 : 0.1, t + dur * 0.5);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(f); f.connect(g); g.connect(master);
      o.start(t); o.stop(t + dur + 0.05);
      // klakson "tin tin"
      const honk = (d) => setTimeout(() => { tone(car ? 392 : 660, 0.16, 'square', 0.08); tone(car ? 494 : 830, 0.16, 'square', 0.06); }, d);
      honk(250); honk(480);
    },
    pop() { noise(0.12, 2500, 0.5, 0.7, 0.002); tone(180, 0.1, 'square', 0.2, 60); setTimeout(() => noise(0.9, 5000, 1.5, 0.08, 0.02), 90); },
    hiss() { noise(1.4, 5200, 1.2, 0.12, 0.05); tone(300, 0.6, 'sine', 0.08, 120); },
    splash() { noise(0.28, 900, 0.7, 0.3, 0.01); noise(0.18, 2600, 1, 0.12, 0.01); },
    // Hujan: desis bising yang terus berulang selama hujan turun
    rain(on) {
      if (on && !S.rain) {
        const c = ensure(); if (!c) return;
        const src = c.createBufferSource();
        src.buffer = noiseBuffer(2); src.loop = true;
        const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 1400;
        const g = c.createGain();
        g.gain.setValueAtTime(0.0001, c.currentTime);
        g.gain.exponentialRampToValueAtTime(0.06, c.currentTime + 1.5);
        src.connect(f); f.connect(g); g.connect(master);
        src.start();
        S.rain = { src, g };
      } else if (!on && S.rain) {
        const { src, g } = S.rain;
        S.rain = null;
        g.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.25);
        src.stop(ctx.currentTime + 1.2);
      }
    },
  };
})();
