// A cozy 8-bar chiptune loop (original), played with WebAudio oscillators. The song data and step
// timing are pure; makeMusic() schedules notes a little ahead of the audio clock.

// MIDI notes, one per eighth note (8 per bar), 0 = rest. Chords: C | Am | F | G | C | Am | F-G | C.
export const LEAD = [
  76, 0, 79, 0, 84, 79, 76, 0,
  81, 0, 79, 76, 72, 0, 74, 0,
  77, 0, 81, 0, 79, 77, 76, 0,
  74, 0, 79, 0, 74, 71, 74, 0,
  72, 76, 79, 84, 83, 0, 79, 0,
  81, 0, 84, 81, 79, 76, 72, 0,
  77, 81, 84, 0, 79, 83, 86, 0,
  84, 0, 79, 0, 72, 0, 0, 0
];
const ROOTS = [48, 45, 41, 43, 48, 45, 41, 48];
const BASS_SHAPE = [0, 0, 12, 0, 0, 0, 7, 0];
export const BASS = ROOTS.flatMap((root, bar) => BASS_SHAPE.map((offset, k) => {
  if (offset === 0 && k % 4 !== 0) return 0;
  const r = bar === 6 && k >= 4 ? 43 : root; // bar 7: F then G
  return r + offset;
}));
export const STEPS = LEAD.length;
export const TEMPO = 104; // quarter notes per minute

export function noteFreq(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// Seconds per eighth note; Rent Day plays the loop faster.
export function stepTime(fast = false) {
  return 60 / TEMPO / 2 / (fast ? 1.3 : 1);
}

export function makeMusic(audio, destination) {
  const master = audio.createGain();
  master.gain.value = 0;
  master.connect(destination);
  let noise = null;
  try {
    noise = audio.createBuffer(1, Math.floor(audio.sampleRate * 0.05), audio.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  } catch (error) { noise = null; }
  let step = 0;
  let nextTime = 0;
  let playing = false;
  let fast = false;

  function tone(type, freq, time, dur, vol) {
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, time);
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(vol, time + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    osc.connect(gain).connect(master);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  function hat(time, vol) {
    if (!noise) return;
    const src = audio.createBufferSource();
    const gain = audio.createGain();
    const filter = audio.createBiquadFilter();
    src.buffer = noise;
    filter.type = "highpass";
    filter.frequency.value = 6000;
    gain.gain.setValueAtTime(vol, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.04);
    src.connect(filter).connect(gain).connect(master);
    src.start(time);
  }

  function kick(time) {
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(130, time);
    osc.frequency.exponentialRampToValueAtTime(45, time + 0.12);
    gain.gain.setValueAtTime(0.09, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.14);
    osc.connect(gain).connect(master);
    osc.start(time);
    osc.stop(time + 0.16);
  }

  function schedule(time) {
    const dur = stepTime(fast);
    const lead = LEAD[step];
    const bass = BASS[step];
    if (lead) tone("square", noteFreq(lead), time, dur * 1.6, 0.03);
    if (bass) tone("triangle", noteFreq(bass), time, dur * 1.8, 0.07);
    if (step % 4 === 0) kick(time);
    if (step % 2 === 1) hat(time, 0.025);
    step = (step + 1) % STEPS;
  }

  return {
    // Call every frame: keeps ~0.25 s of notes scheduled while playing.
    tick() {
      if (!playing || audio.state !== "running") return;
      const now = audio.currentTime;
      if (nextTime < now) nextTime = now + 0.05;
      while (nextTime < now + 0.25) {
        schedule(nextTime);
        nextTime += stepTime(fast);
      }
    },
    play(on) {
      if (on === playing) return;
      playing = on;
      const now = audio.currentTime;
      master.gain.cancelScheduledValues(now);
      master.gain.setValueAtTime(master.gain.value, now);
      master.gain.linearRampToValueAtTime(on ? 0.6 : 0, now + 0.4);
      if (on) nextTime = now + 0.1;
    },
    setFast(on) { fast = !!on; },
    get playing() { return playing; },
    get step() { return step; }
  };
}
