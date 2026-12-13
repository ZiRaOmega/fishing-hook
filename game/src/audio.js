// Procedural WebAudio sound effects, instantiated lazily on the first real user gesture so
// headless runs and autoplay policies never emit a console warning.
export function createAudio() {
  let ctx = null;

  const ensure = () => {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return ctx;
    }
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    try {
      ctx = new Ctor();
    } catch {
      ctx = null;
    }
    return ctx;
  };

  const tone = (freq, dur, type = 'sine', gain = 0.08, endFreq = freq) => {
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + dur);
    g.gain.setValueAtTime(gain, now);
    g.gain.exponentialRampToValueAtTime(0.0008, now + dur);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur);
  };

  return {
    unlock() {
      ensure();
    },
    play(event) {
      if (!ctx || ctx.state !== 'running') return;
      if (event === 'cast') tone(260, 0.14, 'triangle', 0.05, 540);
      else if (event === 'plop') tone(320, 0.12, 'sine', 0.08, 120);
      else if (event === 'nib') tone(520, 0.06, 'sine', 0.05, 620);
      else if (event === 'bite') tone(740, 0.18, 'triangle', 0.11, 980);
      else if (event === 'hook') tone(420, 0.16, 'sawtooth', 0.06, 680);
      else if (event === 'splash') tone(190, 0.22, 'triangle', 0.07, 90);
      else if (event === 'land') {
        tone(523, 0.14, 'triangle', 0.09, 523);
        tone(659, 0.22, 'triangle', 0.09, 784);
      } else if (event === 'snap' || event === 'miss') tone(220, 0.22, 'sawtooth', 0.07, 110);
      else if (event === 'coin') tone(880, 0.16, 'sine', 0.09, 1320);
    },
  };
}
