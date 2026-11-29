// All sound is synthesized with the Web Audio API — no audio files, no network. Short
// oscillator bursts and filtered noise make the hits, blocks, jumps and the KO boom, and a
// quiet two-note drone hums under the fight. Audio only starts after a user gesture (the
// browser demands it), so the first click or keypress unlocks it.

/** Create the sound board. Call `unlock()` from a user gesture before any sound plays. */
export function createAudio() {
  let context = null;
  let master = null;
  let unlocked = false;
  let droneNodes = null;

  function ensure() {
    if (context) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.5;
      master.connect(context.destination);
      return true;
    } catch {
      return false;
    }
  }

  /** Start the audio context from a keypress or click. Safe to call repeatedly. */
  function unlock() {
    if (!ensure()) return;
    if (context.state === 'suspended') void context.resume();
    unlocked = true;
    startDrone();
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!unlocked || !context) return;
    const now = context.currentTime;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), now + dur);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  function noise(dur, vol, filterFreq) {
    if (!unlocked || !context) return;
    const now = context.currentTime;
    const length = Math.max(1, Math.floor(context.sampleRate * dur));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = context.createGain();
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(now);
  }

  function startDrone() {
    if (droneNodes || !context) return;
    const gain = context.createGain();
    gain.gain.value = 0.035;
    gain.connect(master);
    const oscA = context.createOscillator();
    oscA.type = 'triangle';
    oscA.frequency.value = 110;
    const oscB = context.createOscillator();
    oscB.type = 'sine';
    oscB.frequency.value = 165;
    oscA.connect(gain);
    oscB.connect(gain);
    oscA.start();
    oscB.start();
    droneNodes = { oscA, oscB, gain };
  }

  return {
    unlock,
    swing() { tone(420, 0.08, 'square', 0.10, 180); },
    hitLight() { tone(190, 0.10, 'square', 0.22, 70); noise(0.08, 0.18, 2400); },
    hitHeavy() { tone(120, 0.18, 'sawtooth', 0.30, 45); noise(0.16, 0.28, 1400); },
    block() { tone(520, 0.07, 'triangle', 0.16, 380); noise(0.05, 0.10, 5200); },
    jump() { tone(280, 0.12, 'sine', 0.12, 560); },
    special() { tone(90, 0.28, 'sawtooth', 0.26, 720); noise(0.22, 0.20, 3200); },
    ko() { tone(70, 0.7, 'sawtooth', 0.38, 28); noise(0.6, 0.36, 900); },
    round() { tone(660, 0.10, 'square', 0.16); setTimeout(() => tone(880, 0.16, 'square', 0.16), 110); },
    win() {
      [523, 659, 784, 1047].forEach((freq, i) => setTimeout(() => tone(freq, 0.22, 'triangle', 0.18), i * 130));
    },
  };
}
