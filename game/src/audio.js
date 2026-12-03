// Synthesised sound, no audio files: an engine hum that follows speed, a skid
// hiss, and short beeps for the countdown, checkpoints and the finish. Everything
// starts on the first user gesture; M mutes.
export function createAudio() {
  let ctx = null;
  let engine = null;
  let engineGain = null;
  let skidGain = null;
  let muted = false;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      const osc1 = ctx.createOscillator();
      osc1.type = 'sawtooth';
      const osc2 = ctx.createOscillator();
      osc2.type = 'square';
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 900;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(engineGain);
      engineGain.connect(ctx.destination);
      osc1.start();
      osc2.start();
      engine = { osc1, osc2, filter };
      // Skid: looped noise through a bandpass.
      const len = ctx.sampleRate * 0.5;
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = 1400;
      skidGain = ctx.createGain();
      skidGain.gain.value = 0;
      noise.connect(band);
      band.connect(skidGain);
      skidGain.connect(ctx.destination);
      noise.start();
    } catch {
      ctx = null;
      return false;
    }
    return true;
  }

  function beep(freq, dur, when = 0, type = 'sine', vol = 0.16) {
    if (!ctx || muted) return;
    const t = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(vol, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  return {
    unlock() { ensure(); },
    get muted() { return muted; },
    toggleMute() {
      muted = !muted;
      if (engineGain) engineGain.gain.value = 0;
      if (skidGain) skidGain.gain.value = 0;
      return muted;
    },
    /** Called every frame while racing: speed 0..1, throttle 0..1, slip 0..1. */
    update(speedRatio, throttle, slip) {
      if (!ctx || muted) return;
      const t = ctx.currentTime;
      const freq = 55 + speedRatio * 175;
      engine.osc1.frequency.setTargetAtTime(freq, t, 0.06);
      engine.osc2.frequency.setTargetAtTime(freq * 1.5 + 3, t, 0.06);
      engine.filter.frequency.setTargetAtTime(500 + speedRatio * 2200, t, 0.1);
      engineGain.gain.setTargetAtTime(throttle > 0 ? 0.045 + speedRatio * 0.05 : 0.02, t, 0.1);
      skidGain.gain.setTargetAtTime(Math.min(0.09, slip * 0.12), t, 0.08);
    },
    idle() {
      if (!ctx) return;
      const t = ctx.currentTime;
      if (engineGain) engineGain.gain.setTargetAtTime(0, t, 0.1);
      if (skidGain) skidGain.gain.setTargetAtTime(0, t, 0.1);
    },
    count(final) { beep(final ? 880 : 440, final ? 0.5 : 0.22, 0, 'square', 0.12); },
    checkpoint() { beep(660, 0.14, 0, 'sine', 0.14); beep(990, 0.2, 0.09, 'sine', 0.12); },
    lap() { beep(523, 0.14, 0, 'sine', 0.14); beep(784, 0.22, 0.1, 'sine', 0.14); },
    finish() {
      [523, 659, 784, 1047].forEach((f, i) => beep(f, 0.34, i * 0.13, 'triangle', 0.16));
    },
  };
}
