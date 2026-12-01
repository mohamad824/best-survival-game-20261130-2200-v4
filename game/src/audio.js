// Original WebAudio synth: no audio files, everything is oscillators and
// filtered noise generated at runtime. Starts on the first user gesture.
export function buildAudio() {
  let ctx = null, master = null, muted = false, ambienceNodes = null;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    return true;
  }
  function tone(freq, dur, type, vol, slideTo, delay) {
    if (!ensure()) return;
    const t0 = ctx.currentTime + (delay || 0);
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol || 0.2, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(master);
    osc.start(t0); osc.stop(t0 + dur + 0.05);
  }
  function noise(dur, vol, freq, delay) {
    if (!ensure()) return;
    const t0 = ctx.currentTime + (delay || 0);
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource(); src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass'; filter.frequency.value = freq || 800; filter.Q.value = 0.8;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol || 0.15, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter); filter.connect(g); g.connect(master);
    src.start(t0); src.stop(t0 + dur + 0.05);
  }
  function setAmbience(night) {
    if (!ensure()) return;
    if (ambienceNodes) {
      ambienceNodes.gain.gain.linearRampToValueAtTime(night ? 0.05 : 0.015, ctx.currentTime + 1.5);
      return;
    }
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { last = last * 0.96 + (Math.random() * 2 - 1) * 0.08; data[i] = last; }
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 420;
    const g = ctx.createGain(); g.gain.value = night ? 0.05 : 0.015;
    src.connect(filter); filter.connect(g); g.connect(master);
    src.start();
    ambienceNodes = { src, gain: g };
  }

  return {
    unlock() { ensure(); },
    get muted() { return muted; },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    pickup() { tone(660, 0.12, 'triangle', 0.18); tone(990, 0.16, 'triangle', 0.14, null, 0.06); },
    craft() { tone(440, 0.1, 'square', 0.08); tone(660, 0.12, 'square', 0.08, null, 0.08); tone(880, 0.2, 'triangle', 0.16, null, 0.16); },
    throwStone() { noise(0.22, 0.12, 1400); tone(300, 0.18, 'sine', 0.06, 520); },
    hit(brow) {
      if (brow) { tone(1180, 0.25, 'triangle', 0.22); tone(1760, 0.3, 'sine', 0.14, null, 0.05); }
      else noise(0.12, 0.16, 500);
    },
    hurt() { tone(180, 0.22, 'sawtooth', 0.14, 90); },
    eat() { tone(392, 0.12, 'triangle', 0.14); tone(523, 0.16, 'triangle', 0.14, null, 0.1); },
    roar() {
      tone(82, 1.1, 'sawtooth', 0.3, 55);
      tone(110, 1.0, 'square', 0.12, 70, 0.05);
      noise(1.0, 0.2, 240);
    },
    stomp() { tone(60, 0.4, 'sine', 0.4, 34); noise(0.3, 0.2, 160); },
    wolf() { tone(740, 0.3, 'sawtooth', 0.05, 980); },
    dawnChord() {
      [261.6, 329.6, 392, 523.3].forEach((f, i) => tone(f, 1.6, 'triangle', 0.16, null, i * 0.14));
    },
    setAmbience,
  };
}
