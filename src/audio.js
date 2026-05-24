// Procedural ambient audio using only the Web Audio API. No external files —
// nothing to load, nothing to ship. Created lazily after the first user
// gesture so browsers' autoplay policies are happy.

export function createAudio() {
  let ctx = null;
  let master = null;
  let footstepTimer = 0;
  let enabled = false;

  function ensure() {
    if (ctx) return;
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return;
    ctx = new Ctor();
    master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);

    // ---- Wind: pink noise -> low-pass with slow LFO -> gain ---------
    const windBuf = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
    const data = windBuf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < data.length; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + w * 0.0555179;
      b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.96900 * b2 + w * 0.1538520;
      b3 = 0.86650 * b3 + w * 0.3104856;
      b4 = 0.55000 * b4 + w * 0.5329522;
      b5 = -0.7616  * b5 - w * 0.0168980;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.07;
      b6 = w * 0.115926;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = windBuf;
    noise.loop = true;

    const windLP = ctx.createBiquadFilter();
    windLP.type = 'lowpass';
    windLP.frequency.value = 700;

    const windGain = ctx.createGain();
    windGain.gain.value = 0.7;

    noise.connect(windLP).connect(windGain).connect(master);
    noise.start();

    // LFO sweeping the wind filter for that "breathy" feel
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.08;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 280;
    lfo.connect(lfoGain).connect(windLP.frequency);
    lfo.start();

    // ---- Pad: gentle minor triad with subtle detune ----------------
    const padOut = ctx.createGain();
    padOut.gain.value = 0.06;
    const padLP = ctx.createBiquadFilter();
    padLP.type = 'lowpass';
    padLP.frequency.value = 1400;
    padOut.connect(padLP).connect(master);

    [146.83, 174.61, 220.00].forEach((f) => {
      for (const detune of [0, 5]) {
        const o = ctx.createOscillator();
        o.frequency.value = f;
        o.detune.value = detune;
        o.type = 'sine';
        const g = ctx.createGain();
        g.gain.value = 0.5;
        o.connect(g).connect(padOut);
        o.start();
      }
    });
  }

  function setEnabled(v) {
    enabled = v;
    ensure();
    if (!ctx) return;
    if (ctx.state === 'suspended') ctx.resume();
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.linearRampToValueAtTime(v ? 0.5 : 0, ctx.currentTime + 0.6);
  }

  function step() {
    if (!enabled || !ctx) return;
    const now = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * 0.08);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const env = Math.exp(-i / len * 9);
      d[i] = (Math.random() * 2 - 1) * env;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 550 + Math.random() * 250;
    const g = ctx.createGain();
    g.gain.value = 0.18;
    src.connect(filter).connect(g).connect(master);
    src.start(now);
  }

  return {
    isEnabled: () => enabled,
    setEnabled,
    toggle: () => setEnabled(!enabled),
    update(dt, isMoving, isSprinting) {
      footstepTimer -= dt;
      if (enabled && isMoving && footstepTimer <= 0) {
        step();
        footstepTimer = isSprinting ? 0.28 : 0.46;
      }
    },
  };
}
