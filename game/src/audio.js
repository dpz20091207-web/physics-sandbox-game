// audio.js — all sound is synthesized with WebAudio: no audio files, no network.
// A thud on hard impacts, a clank for metal, a boom for bombs, clicks for UI.
export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;
  let lastThud = 0;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
    } catch {
      return false;
    }
    return true;
  }

  function unlock() {
    if (ensure() && ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!ensure() || muted) return;
    const t0 = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g).connect(master);
    o.start(t0);
    o.stop(t0 + dur + 0.02);
  }

  function noise(dur, vol, lowpass) {
    if (!ensure() || muted) return;
    const t0 = ctx.currentTime;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filt = ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.value = lowpass;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filt).connect(g).connect(master);
    src.start(t0);
  }

  // closing speed in px/s; throttled so a pile settling does not machine-gun.
  function thud(speed, metal) {
    const now = performance.now();
    if (now - lastThud < 70) return;
    lastThud = now;
    const v = Math.min(1, speed / 700);
    if (metal) tone(620 + Math.random() * 240, 0.07, 'square', 0.10 * v + 0.02, 320);
    tone(95, 0.12, 'sine', 0.35 * v + 0.03, 45);
    noise(0.06, 0.12 * v, 900);
  }

  function boom() {
    tone(70, 0.7, 'sine', 0.6, 28);
    noise(0.55, 0.5, 420);
  }

  function pop() {
    tone(880, 0.09, 'sine', 0.22, 1400);
  }

  function click() {
    tone(1200, 0.04, 'square', 0.06, 900);
  }

  function chime() {
    tone(523, 0.16, 'sine', 0.2);
    setTimeout(() => tone(784, 0.22, 'sine', 0.2), 110);
    setTimeout(() => tone(1046, 0.3, 'sine', 0.18), 220);
  }

  function toggleMute() {
    muted = !muted;
    return muted;
  }

  return { unlock, thud, boom, pop, click, chime, toggleMute, get muted() { return muted; } };
}
