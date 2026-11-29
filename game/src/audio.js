// Tiny synthesized sound: every effect is an oscillator or filtered noise
// shaped by an envelope, so the game needs no audio files at all. Audio
// starts on the first user gesture (browsers block it before that).

export function createAudio() {
  let context = null;
  let enabled = true;

  function ensure() {
    if (context) return context;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      context = new AC();
    } catch {
      return null;
    }
    return context;
  }

  function tone(freq, duration, type, volume, slideTo) {
    if (!enabled) return;
    const ac = ensure();
    if (!ac || ac.state === 'suspended') return;
    try {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ac.currentTime);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), ac.currentTime + duration);
      gain.gain.setValueAtTime(volume, ac.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + duration);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start();
      osc.stop(ac.currentTime + duration + 0.02);
    } catch {
      // Sound is garnish: a failure here must never break the game.
    }
  }

  function noise(duration, volume, cutoff) {
    if (!enabled) return;
    const ac = ensure();
    if (!ac || ac.state === 'suspended') return;
    try {
      const length = Math.max(1, Math.floor(ac.sampleRate * duration));
      const buffer = ac.createBuffer(1, length, ac.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
      const source = ac.createBufferSource();
      source.buffer = buffer;
      const filter = ac.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = cutoff;
      const gain = ac.createGain();
      gain.gain.setValueAtTime(volume, ac.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + duration);
      source.connect(filter);
      filter.connect(gain);
      gain.connect(ac.destination);
      source.start();
    } catch {
      // Sound is garnish: a failure here must never break the game.
    }
  }

  return {
    /** Call from any user gesture so the browser unlocks audio. */
    unlock() {
      const ac = ensure();
      if (ac && ac.state === 'suspended') ac.resume().catch(() => {});
    },
    thud() { tone(90, 0.14, 'sine', 0.25, 45); noise(0.08, 0.12, 400); },
    snap() { noise(0.12, 0.3, 1800); tone(320, 0.08, 'square', 0.08, 140); },
    pop() { tone(520, 0.12, 'sine', 0.2, 900); },
    boom() { noise(0.5, 0.5, 300); tone(60, 0.45, 'sine', 0.4, 28); },
    chime() { tone(660, 0.18, 'sine', 0.18); tone(880, 0.3, 'sine', 0.16); tone(1320, 0.4, 'sine', 0.12); },
    click() { tone(700, 0.05, 'square', 0.06); },
    toggle() { enabled = !enabled; return enabled; },
    get enabled() { return enabled; },
  };
}
