/* Gustmail · audio.js
 * Every sound is generated live with the Web Audio API. There are no audio files.
 *   paper rustles   band-passed noise with a crackly envelope
 *   wind whoosh     a looping noise bed whose filter and volume follow your drawing speed
 *   bicycle bell    two strikes of inharmonic metal partials ("ding-ding") on delivery
 *   ambient loop    a soft sea wash plus slow glockenspiel notes on a pentatonic scale
 * Browsers only allow sound after the player has clicked or tapped, so the audio
 * context is created on the first gesture (see unlock()).
 */
(function () {
  'use strict';
  const A = {};
  let ac = null, master = null, sfx = null, music = null, noiseBuf = null;
  let windSrc = null, windGain = null, windFilter = null;
  let seaSrc = null, seaGain = null, musicTimer = null;
  const state = { sound: true, music: true, volume: 0.8 };

  A.unlock = function () {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    try { ac = new Ctx(); } catch (e) { ac = null; return; }
    master = ac.createGain(); master.connect(ac.destination);
    // a gentle compressor keeps chimes and rustles from ever being harsh
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -18; comp.ratio.value = 3;
    comp.connect(master);
    sfx = ac.createGain(); sfx.connect(comp);
    music = ac.createGain(); music.connect(comp);
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    startWindBed();
    apply();
    if (state.music) startMusic();
  };

  function apply() {
    if (!ac) return;
    master.gain.setTargetAtTime(state.sound ? state.volume : 0, ac.currentTime, 0.05);
    music.gain.setTargetAtTime(state.music ? 0.5 : 0, ac.currentTime, 0.3);
  }

  A.set = function (opts) {
    Object.assign(state, opts);
    apply();
    if (ac) { if (state.music) startMusic(); else stopMusic(); }
  };
  A.state = state;

  function noise(dur, when) {
    const src = ac.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = dur > 1.9;
    src.start(when || ac.currentTime, Math.random() * 1.5, src.loop ? undefined : dur);
    return src;
  }

  function env(g, t, a, peak, d) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }

  function tone(type, f0, f1, dur, vol, when, dest) {
    const t = when || ac.currentTime;
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t);
    if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    env(g, t, 0.008, vol, dur);
    o.connect(g); g.connect(dest || sfx);
    o.start(t); o.stop(t + dur + 0.05);
  }

  /** A short paper rustle. */
  function rustle(vol, when, len) {
    const t = when || ac.currentTime;
    len = len || 0.12 + Math.random() * 0.1;
    const src = noise(len + 0.05, t);
    const bp = ac.createBiquadFilter(); bp.type = 'bandpass';
    bp.frequency.value = 2200 + Math.random() * 2600; bp.Q.value = 0.9;
    const g = ac.createGain();
    // crackly: a few tiny spikes inside the envelope
    g.gain.setValueAtTime(0.0001, t);
    const n = 5 + Math.floor(Math.random() * 4);
    for (let i = 0; i < n; i++) {
      const tt = t + (i / n) * len;
      g.gain.setValueAtTime((vol || 0.25) * (0.3 + Math.random() * 0.7), tt);
      g.gain.setTargetAtTime(0.02, tt + 0.004, 0.012);
    }
    g.gain.setTargetAtTime(0.0001, t + len, 0.02);
    src.connect(bp); bp.connect(g); g.connect(sfx);
  }

  /** Bicycle bell: two strikes of a small, bright, inharmonic bell. */
  function bell(when) {
    const t0 = when || ac.currentTime;
    const partials = [[1, 1], [2.08, 0.5], [3.21, 0.32], [4.53, 0.2], [5.9, 0.12]];
    const f = 1560;
    [0, 0.17].forEach((off, k) => {
      const t = t0 + off;
      for (const [ratio, amp] of partials) {
        const o = ac.createOscillator(), g = ac.createGain();
        o.type = 'sine'; o.frequency.value = f * ratio * (k ? 1.002 : 1);
        env(g, t, 0.003, 0.16 * amp, 1.1 / ratio + 0.25);
        // a little wobble, like a real bell dome
        const lfo = ac.createOscillator(), lg = ac.createGain();
        lfo.frequency.value = 6 + ratio; lg.gain.value = 2.5 * ratio;
        lfo.connect(lg); lg.connect(o.frequency);
        o.connect(g); g.connect(sfx);
        o.start(t); o.stop(t + 1.6); lfo.start(t); lfo.stop(t + 1.6);
      }
    });
  }

  // ---- The wind bed: always running, silent until you draw --------------------------------
  function startWindBed() {
    windSrc = noise(2.1);
    windFilter = ac.createBiquadFilter(); windFilter.type = 'bandpass'; windFilter.frequency.value = 500; windFilter.Q.value = 0.7;
    windGain = ac.createGain(); windGain.gain.value = 0;
    windSrc.connect(windFilter); windFilter.connect(windGain); windGain.connect(sfx);
  }
  /** speed: 0 (still) to ~1 (fast stroke). */
  A.wind = function (speed) {
    if (!ac || !windGain) return;
    const s = Math.max(0, Math.min(1, speed));
    windGain.gain.setTargetAtTime(s * 0.22, ac.currentTime, 0.08);
    windFilter.frequency.setTargetAtTime(380 + s * 1300, ac.currentTime, 0.1);
  };

  // ---- Ambient loop ---------------------------------------------------------------------------
  const SCALE = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66]; // C major pentatonic-ish
  function glock(f, when, vol) {
    const t = when || ac.currentTime;
    tone('sine', f, null, 1.6, vol, t, music);
    tone('sine', f * 3, null, 0.4, vol * 0.18, t, music);
  }
  function startMusic() {
    if (!ac || seaSrc) return;
    seaSrc = noise(2.1);
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 520;
    seaGain = ac.createGain(); seaGain.gain.value = 0.06;
    const lfo = ac.createOscillator(), lfoG = ac.createGain();
    lfo.frequency.value = 0.12; lfoG.gain.value = 0.05;
    lfo.connect(lfoG); lfoG.connect(seaGain.gain); lfo.start();
    seaSrc.connect(lp); lp.connect(seaGain); seaGain.connect(music);
    seaSrc._lfo = lfo;
    let step = 0;
    const play = () => {
      if (!seaSrc) return;
      const t = ac.currentTime + 0.05;
      const phrase = [0, 2, 4, 3, 1, 4, 5, 2];
      const n = SCALE[phrase[step % phrase.length] + (Math.random() < 0.2 ? 1 : 0)];
      glock(n, t, 0.06);
      if (step % 4 === 0) glock(n / 2, t + 0.01, 0.035);
      step++;
      musicTimer = setTimeout(play, 1400 + Math.random() * 1600);
    };
    musicTimer = setTimeout(play, 600);
  }
  function stopMusic() {
    if (!seaSrc) return;
    try { seaSrc.stop(); seaSrc._lfo.stop(); } catch (e) { /* already stopped */ }
    seaSrc = null; clearTimeout(musicTimer);
  }

  // ---- Named effects --------------------------------------------------------------------------
  const FX = {
    tap: () => rustle(0.12, null, 0.06),
    paper: () => rustle(0.22),
    launch: () => { rustle(0.25); tone('sine', 300, 600, 0.25, 0.05); },
    deliver: () => { bell(); rustle(0.18, ac.currentTime + 0.05); },
    wrongbox: () => tone('triangle', 330, 300, 0.25, 0.08),
    kite: () => tone('sine', 280, 720, 0.22, 0.14),
    gull: () => { const t = ac.currentTime; tone('triangle', 1300, 900, 0.16, 0.05, t); tone('triangle', 1250, 820, 0.2, 0.04, t + 0.18); },
    snag: () => { tone('square', 900, 700, 0.03, 0.05); rustle(0.15, null, 0.08); },
    unsnag: () => rustle(0.12, null, 0.08),
    slide: () => { const t = ac.currentTime; const s = noise(0.5, t); const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.setValueAtTime(600, t); bp.frequency.exponentialRampToValueAtTime(2600, t + 0.45); const g = ac.createGain(); env(g, t, 0.05, 0.18, 0.45); s.connect(bp); bp.connect(g); g.connect(sfx); },
    slideoff: () => tone('sine', 500, 900, 0.15, 0.06),
    crash: () => { const t = ac.currentTime; for (let i = 0; i < 5; i++) rustle(0.3, t + i * 0.06, 0.08); },
    splash: () => { const t = ac.currentTime; const s = noise(0.6, t); const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(2400, t); lp.frequency.exponentialRampToValueAtTime(300, t + 0.5); const g = ac.createGain(); env(g, t, 0.01, 0.3, 0.5); s.connect(lp); lp.connect(g); g.connect(sfx); },
    drip: () => tone('sine', 1500, 700, 0.09, 0.07),
    warm: () => tone('sine', 180, 260, 0.6, 0.05),
    mill: () => { tone('square', 220, 160, 0.05, 0.05); rustle(0.1, null, 0.05); },
    window: () => { const t = ac.currentTime; const s = noise(0.4, t); const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 500; const g = ac.createGain(); env(g, t, 0.05, 0.25, 0.35); s.connect(lp); lp.connect(g); g.connect(sfx); },
    smoke: () => rustle(0.08, null, 0.2),
    postcard: () => { const t = ac.currentTime; [0, 2, 4, 6].forEach((k, i) => glock(SCALE[k], t + i * 0.08, 0.09)); },
    stamp: () => { rustle(0.2, null, 0.07); tone('sine', 160, 110, 0.12, 0.12); },
    complete: () => { const t = ac.currentTime + 0.5; [0, 2, 4, 5].forEach((k, i) => glock(SCALE[k], t + i * 0.12, 0.08)); },
    failed: () => { const t = ac.currentTime; [4, 2, 0].forEach((k, i) => glock(SCALE[k] / 2, t + i * 0.18, 0.08)); },
    breathless: () => tone('sine', 420, 260, 0.2, 0.05),
    bounce: () => tone('sine', 400, 520, 0.08, 0.05),
    pop: () => tone('sine', 300, 800, 0.12, 0.08),
  };
  A.play = function (name) {
    if (!ac || !state.sound || !FX[name]) return;
    try { FX[name](); } catch (e) { /* never let a sound break the game */ }
  };

  GM.Audio = A;
})();
