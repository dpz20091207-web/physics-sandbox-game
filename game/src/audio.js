// TUMBLEWORKS sound: tiny synthesized pops and booms, no audio files.
// WebAudio only, created on the first user gesture.

export function createAudio() {
  let ctx = null;
  let muted = false;
  function ensure() {
    if (!ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        ctx = new AC();
      } catch {
        ctx = null;
      }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function blip(freq, dur, type, gain) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ac.currentTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq * 0.4), ac.currentTime + dur);
    g.gain.setValueAtTime(gain, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    osc.connect(g);
    g.connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + dur);
  }
  return {
    unlock() { ensure(); },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() { return muted; },
    pop(strength) {
      blip(220 + strength * 0.35, 0.09, 'sine', 0.12);
    },
    thud(strength) {
      blip(90 + strength * 0.1, 0.14, 'triangle', 0.16);
    },
    boom() {
      blip(70, 0.5, 'sawtooth', 0.25);
      blip(45, 0.7, 'sine', 0.3);
    },
    win() {
      blip(523, 0.12, 'sine', 0.15);
      setTimeout(() => blip(659, 0.12, 'sine', 0.15), 110);
      setTimeout(() => blip(784, 0.22, 'sine', 0.18), 220);
    },
  };
}
