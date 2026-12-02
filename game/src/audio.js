// Sound, all synthesised: an engine hum whose pitch follows the
// player's speed, countdown beeps, a skid hiss while drifting and a
// scrape clatter off the barrier. Everything is guarded so a browser
// without WebAudio (or one that has not seen a gesture yet) simply
// plays in silence.

export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let skidGain = null;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      engineOsc.connect(engineGain).connect(ctx.destination);
      engineOsc.start();
      const noise = ctx.createBufferSource();
      const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
      noise.buffer = buffer;
      noise.loop = true;
      skidGain = ctx.createGain();
      skidGain.gain.value = 0;
      noise.connect(skidGain).connect(ctx.destination);
      noise.start();
      return true;
    } catch {
      return false;
    }
  }

  function beep(freq, seconds, gainValue) {
    if (!ensure()) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(gainValue, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + seconds);
      osc.connect(gain).connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + seconds);
    } catch {
      // Silence is fine.
    }
  }

  return {
    /** Call on the first key press or click so the context may start. */
    unlock() { if (ensure() && ctx.state === 'suspended') ctx.resume(); },
    /** Engine pitch and skid volume for this frame. */
    frame(speed01, drift01, racing) {
      if (!ctx) return;
      try {
        const t = ctx.currentTime;
        engineOsc.frequency.setTargetAtTime(55 + speed01 * 165, t, 0.06);
        engineGain.gain.setTargetAtTime(racing ? 0.035 + speed01 * 0.03 : 0, t, 0.08);
        skidGain.gain.setTargetAtTime(drift01 * 0.05, t, 0.05);
      } catch {
        // Silence is fine.
      }
    },
    light() { beep(440, 0.12, 0.06); },
    go() { beep(880, 0.35, 0.08); },
    lap() { beep(660, 0.15, 0.05); },
    finish() { beep(523, 0.2, 0.07); setTimeout(() => beep(784, 0.3, 0.07), 160); },
  };
}
