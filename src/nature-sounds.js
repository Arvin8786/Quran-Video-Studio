// Nature sounds are made by code from noise and tones: there are no recordings, so there is no third-party
// licence to track. docs/SOUNDS.md lists each sound and how it is made.

/** A repeatable random number in [0, 1) for a whole number, so the same moment always sounds the same. */
export function chance(value) {
  let n = (value | 0) ^ 0x9e3779b9;
  n = Math.imul(n ^ (n >>> 16), 0x85ebca6b); n = Math.imul(n ^ (n >>> 13), 0xc2b2ae35); n ^= n >>> 16;
  return (n >>> 0) / 4294967296;
}

/** Bird calls that start between two moments of the video, in seconds. The same moments always give the same calls,
 * so a soundtrack made in pieces (or looped) joins without a gap. Each call is a short run of rising or falling notes. */
export function birdCalls(from, to) {
  const calls = [], slot = 0.4;
  for (let index = Math.floor(from / slot) - 1; index * slot < to; index++) {
    const seed = index * 11;
    if (chance(seed + 1) > 0.17) continue;
    const start = index * slot + chance(seed + 2) * slot, notes = 2 + Math.floor(chance(seed + 3) * 4);
    const base = 2500 + chance(seed + 4) * 2600, gap = 0.06 + chance(seed + 5) * 0.08, pan = chance(seed + 6) * 1.6 - 0.8, level = 0.05 + chance(seed + 7) * 0.06;
    for (let note = 0; note < notes; note++) {
      const time = start + note * gap * 1.7;
      if (time < from || time >= to) continue;
      calls.push({ time, duration: gap, from: base * (0.9 + 0.25 * chance(seed * 31 + note)), to: base * (0.7 + 0.6 * chance(seed * 37 + note)), pan, level });
    }
  }
  return calls;
}

/** Plays one bird note into a Web Audio graph at context time `at`. */
export function playBirdNote(context, destination, call, at, level = 1) {
  const oscillator = context.createOscillator(), gain = context.createGain(), panner = context.createStereoPanner ? context.createStereoPanner() : null;
  oscillator.type = 'sine';
  oscillator.frequency.setValueAtTime(call.from, at);
  oscillator.frequency.exponentialRampToValueAtTime(Math.max(200, call.to), at + call.duration);
  gain.gain.setValueAtTime(0, at);
  gain.gain.linearRampToValueAtTime(call.level * level, at + Math.min(0.012, call.duration / 4));
  gain.gain.exponentialRampToValueAtTime(0.0001, at + call.duration);
  oscillator.connect(gain);
  if (panner) { panner.pan.value = call.pan; gain.connect(panner); panner.connect(destination); } else gain.connect(destination);
  oscillator.start(at); oscillator.stop(at + call.duration + 0.02);
  oscillator.onended = () => { try { oscillator.disconnect(); gain.disconnect(); panner?.disconnect(); } catch { /* already gone */ } };
  return oscillator;
}

/** The gentle wobble of running water, as a function of time in seconds. */
export const streamLevel = time => 0.34 + 0.08 * Math.sin(2 * Math.PI * 0.9 * time) + 0.06 * Math.sin(2 * Math.PI * 1.7 * time + 1) + 0.04 * Math.sin(2 * Math.PI * 3.1 * time + 2);
