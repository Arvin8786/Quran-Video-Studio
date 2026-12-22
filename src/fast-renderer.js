// Fast export: builds the MP4 frame by frame with WebCodecs instead of recording the live preview.
// Nothing here waits for real time, so a one-hour video does not take an hour, and the preview is never touched.
import { ALL_FORMATS, AudioBufferSource, BlobSource, BufferSource, BufferTarget, EncodedAudioPacketSource, EncodedPacket, EncodedPacketSink, EncodedVideoPacketSource,
  Input, Mp4OutputFormat, Output, StreamTarget, VideoSampleSink, canEncodeAudio, getFirstEncodableAudioCodec } from 'mediabunny';
import { pickVideoEncoder } from './browser-renderer.js';
import { birdCalls, playBirdNote, streamLevel } from './nature-sounds.js';

export const FPS = 30;
const SAMPLE_RATE = 48000, AUDIO_BITRATE = 192000;
// Ambient sound is made in short pieces. Each piece starts a little early so its filters settle,
// and every sound is a function of absolute time, so the pieces join without a click.
const CHUNK = 10, PREROLL = 0.5, NOISE_SECONDS = 8;
const abortError = () => new DOMException('Export cancelled.', 'AbortError');

/** Wraps a WebCodecs VideoEncoder so callers can await room in its queue and collect finished packets. */
class PacketEncoder {
  constructor(config) {
    this.queue = [];
    this.failed = new Promise((_, reject) => { this.fail = reject; });
    this.failed.catch(() => {});
    this.encoder = new VideoEncoder({
      output: (chunk, meta) => this.queue.push([EncodedPacket.fromEncodedChunk(chunk), meta]),
      error: error => { this.error = error; this.fail(new Error(`The video encoder stopped: ${error.message}`)); },
    });
    this.encoder.configure(config);
  }
  async encode(frame, keyFrame) {
    try {
      while (this.encoder.encodeQueueSize > 4 && !this.error) {
        await Promise.race([new Promise(resolve => this.encoder.addEventListener('dequeue', resolve, { once: true })), this.failed]);
      }
      if (this.error) throw this.error;
      this.encoder.encode(frame, { keyFrame });
    } finally { frame.close(); }
  }
  take() { const items = this.queue; this.queue = []; return items; }
  async flush() { await Promise.race([this.encoder.flush(), this.failed]); }
  close() { try { if (this.encoder.state !== 'closed') this.encoder.close(); } catch { /* already closed */ } }
}

/** Opens a background video and returns an endless, looping stream of decoded frames plus a cover-crop drawer.
 * Frames are decoded a few ahead while the previous one encodes, and drawn straight into the export frame
 * (no intermediate copy), which roughly doubles export speed over moving scenery. */
// Downloaded scenes are kept for the next export (a second size, or the other shape), newest two only.
const sceneCache = new Map();
/** Starts downloading a background scene for export, or returns the download already under way.
 * The studio calls this as soon as someone opens the export step, so the download overlaps their reading. */
export function prefetchBackground(url) {
  if (!url || url === 'gradient') return null;
  if (sceneCache.has(url)) { const entry = sceneCache.get(url); sceneCache.delete(url); sceneCache.set(url, entry); return entry; }
  const entry = fetch(url).then(response => { if (!response.ok) throw new Error(String(response.status)); return response.blob(); });
  entry.catch(() => sceneCache.delete(url));
  sceneCache.set(url, entry);
  while (sceneCache.size > 2) sceneCache.delete(sceneCache.keys().next().value);
  return entry;
}
const raceAbort = (promise, signal) => signal ? Promise.race([promise, new Promise((_, reject) => {
  if (signal.aborted) reject(abortError()); else signal.addEventListener('abort', () => reject(abortError()), { once: true });
})]) : promise;

async function openBackground(url, width, height, signal) {
  let blob;
  try {
    blob = await raceAbort(prefetchBackground(url), signal);
  } catch (error) {
    if (signal?.aborted) throw abortError();
    throw Object.assign(new Error('The background video could not be downloaded for export. Choose another scene or upload your own.'), { background: true });
  }
  const input = new Input({ formats: ALL_FORMATS, source: new BlobSource(blob) });
  try {
    const track = await input.getPrimaryVideoTrack();
    if (!track || !(await track.canDecode())) throw new Error('unsupported');
    const first = await track.getFirstTimestamp(), end = await track.computeDuration();
    const loopFrames = Math.max(1, Math.floor((end - first) * FPS));
    const sink = new VideoSampleSink(track), tailSink = new VideoSampleSink(track);
    let last = null;
    async function* decoded() {
      for (;;) {
        const times = function* () { for (let index = 0; index < loopFrames; index++) yield first + index / FPS; };
        let any = false;
        for await (const sample of sink.samplesAtTimestamps(times())) {
          if (sample) { any = true; yield sample; } else yield null;
        }
        if (!any && !last) throw new Error('The background video has no readable frames.');
      }
    }
    // Keep up to LOOKAHEAD decoded frames ready so decoding overlaps encoding.
    const source = decoded(), ahead = [];
    const LOOKAHEAD = 4;
    const fill = () => { while (ahead.length < LOOKAHEAD) ahead.push(source.next()); };
    async function* frames() {
      for (;;) {
        fill();
        const { value } = await ahead.shift();
        if (value && value !== last) {
          // Close each decoded frame once the next one replaces it (the last frame repeats if a moment has none).
          if (last) try { last.close(); } catch {}
          last = value;
        }
        if (!last) continue;
        yield last;
      }
    }
    // Cover crop: fill the export frame, trimming the edges of the source like CSS object-fit: cover.
    const drawCover = (context, sample) => {
      const sourceWidth = sample.displayWidth, sourceHeight = sample.displayHeight;
      const scale = Math.max(width / sourceWidth, height / sourceHeight), cropWidth = width / scale, cropHeight = height / scale;
      sample.draw(context, (sourceWidth - cropWidth) / 2, (sourceHeight - cropHeight) / 2, cropWidth, cropHeight, 0, 0, width, height);
    };
    // Frames near the end of the clip, read on their own, for the cross-fade that hides the loop's join.
    const frameAt = index => tailSink.getSample(first + index / FPS);
    return { loopFrames, frames: frames(), drawCover, frameAt,
      dispose: async () => { try { last?.close(); } catch {} for (const pending of ahead) pending.then(({ value }) => { try { value?.close(); } catch {} }, () => {}); input.dispose(); } };
  } catch (error) {
    input.dispose();
    throw Object.assign(new Error(error.message === 'unsupported' || !error.message
      ? 'This background video format cannot be read by your browser. Choose another scene or upload an MP4.' : error.message), { background: true });
  }
}

// Deterministic noise, so every piece of a long soundtrack uses the same "tape".
const noiseCache = new Map();
function noiseBuffer(color) {
  if (noiseCache.has(color)) return noiseCache.get(color);
  const length = SAMPLE_RATE * NOISE_SECONDS, buffer = new AudioBuffer({ numberOfChannels: 2, length, sampleRate: SAMPLE_RATE });
  for (let channel = 0; channel < 2; channel++) {
    let seed = 0x9e3779b9 ^ (channel + 1) * 7919 ^ (color === 'brown' ? 17 : 31);
    const random = () => { seed |= 0; seed = seed + 0x6d2b79f5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    const data = buffer.getChannelData(channel); let last = 0, b0 = 0, b1 = 0, b2 = 0;
    for (let index = 0; index < length; index++) {
      const white = random() * 2 - 1;
      if (color === 'brown') { last = (last + 0.02 * white) / 1.02; data[index] = last * 3.5; }
      else { b0 = 0.99765 * b0 + white * 0.099046; b1 = 0.963 * b1 + white * 0.2965164; b2 = 0.57 * b2 + white * 1.0526913; data[index] = (b0 + b1 + b2 + white * 0.1848) * 0.11; }
    }
  }
  noiseCache.set(color, buffer);
  return buffer;
}

/** Renders `length` seconds of a nature soundtrack starting at `from`, matching the live preview's sound. */
export async function ambientChunk(sound, from, length, total, level = 1) {
  const frames = Math.max(1, Math.round(length * SAMPLE_RATE)), output = new AudioBuffer({ numberOfChannels: 2, length: frames, sampleRate: SAMPLE_RATE });
  if (sound === 'silent') return output;
  const preroll = Math.round(PREROLL * SAMPLE_RATE), context = new OfflineAudioContext(2, frames + preroll, SAMPLE_RATE), origin = from - PREROLL;
  const span = (frames + preroll) / SAMPLE_RATE;
  const curve = shape => { const count = Math.max(2, Math.ceil(span * 50) + 1), values = new Float32Array(count); for (let index = 0; index < count; index++) values[index] = shape(origin + index / 50); return [values, (count - 1) / 50]; };
  const automate = (param, shape) => { const [values, duration] = curve(shape); param.setValueCurveAtTime(values, 0, duration); };
  const noise = (color, filters) => {
    const source = context.createBufferSource(); source.buffer = noiseBuffer(color); source.loop = true;
    let node = source; const made = [];
    for (const [type, frequency, q] of filters) { const filter = context.createBiquadFilter(); filter.type = type; filter.frequency.value = frequency; if (q) filter.Q.value = q; node.connect(filter); node = filter; made.push(filter); }
    const gain = context.createGain(); node.connect(gain); gain.connect(context.destination);
    source.start(0, ((origin % NOISE_SECONDS) + NOISE_SECONDS) % NOISE_SECONDS);
    return { gain, filters: made };
  };
  const wave = (frequency, seconds) => Math.sin(2 * Math.PI * frequency * seconds);
  if (sound === 'ocean') { const { gain } = noise('brown', [['lowpass', 600]]); automate(gain.gain, t => 0.45 + 0.3 * wave(1 / 11, t)); }
  else if (sound === 'stream') {
    const { gain } = noise('pink', [['bandpass', 1100, 0.5], ['lowpass', 3600]]); automate(gain.gain, streamLevel);
    const rumble = noise('brown', [['lowpass', 300]]); rumble.gain.gain.value = 0.22;
  }
  else if (sound === 'birds') {
    const bed = noise('brown', [['bandpass', 500, 0.7]]); bed.gain.gain.value = 0.16;
    for (const call of birdCalls(origin, origin + span)) playBirdNote(context, context.destination, call, call.time - origin);
  }
  else if (sound === 'rain') { const { gain } = noise('pink', [['highpass', 800], ['lowpass', 7000]]); gain.gain.value = 0.4; }
  else if (sound === 'wind') { const { gain, filters } = noise('brown', [['bandpass', 450, 0.7]]); automate(gain.gain, t => 0.5 + 0.25 * wave(1 / 14, t)); automate(filters[0].frequency, t => 450 + 180 * wave(1 / 23, t)); }
  else {
    // Piece boundaries fall on whole cycles of both tones, so the drone never jumps.
    for (const [frequency, type, level] of [[216, 'sine', 0.08], [324, 'triangle', 0.04]]) {
      const oscillator = context.createOscillator(), gain = context.createGain(); oscillator.type = type; oscillator.frequency.value = frequency; gain.gain.value = level;
      oscillator.connect(gain); gain.connect(context.destination); oscillator.start(0);
    }
  }
  const rendered = await context.startRendering(), fade = Math.min(2, total / 4);
  for (let channel = 0; channel < 2; channel++) {
    const source = rendered.getChannelData(channel), target = output.getChannelData(channel);
    for (let index = 0; index < frames; index++) {
      const time = from + index / SAMPLE_RATE, envelope = Math.max(0, Math.min(1, time / fade, (total - time) / fade));
      target[index] = source[index + preroll] * envelope * level;
    }
  }
  return output;
}

/** Converts one recitation clip to the export's sample rate and speed. Speed changes pitch, as in the preview. */
async function verseAudio(buffer, speed) {
  const frames = Math.max(1, Math.ceil(buffer.duration / speed * SAMPLE_RATE)), context = new OfflineAudioContext(2, frames, SAMPLE_RATE);
  const source = context.createBufferSource(); source.buffer = buffer; source.playbackRate.value = speed; source.connect(context.destination); source.start(0);
  return context.startRendering();
}

/** Long exports stream to the browser's private disk so they never fill memory. Short ones stay in memory. */
async function createTarget(longVideo) {
  if (longVideo && navigator.storage?.getDirectory) {
    try {
      const folder = await navigator.storage.getDirectory(), names = [];
      for await (const name of folder.keys()) if (name.startsWith('studio-export-')) names.push(name);
      // Keep only the newest earlier export, which may still be on screen for download.
      for (const name of names.sort().slice(0, -1)) await folder.removeEntry(name).catch(() => {});
      const name = `studio-export-${Date.now()}.mp4`, handle = await folder.getFileHandle(name, { create: true }), writable = await handle.createWritable();
      return { target: new StreamTarget(writable, { chunked: true, chunkSize: 16 * 2 ** 20 }), fastStart: false, onDisk: true,
        finish: () => handle.getFile(), discard: () => folder.removeEntry(name).catch(() => {}) };
    } catch { /* Private browsing and some browsers have no private disk; fall back to memory. */ }
  }
  const target = new BufferTarget();
  return { target, fastStart: 'in-memory', finish: async () => new Blob([target.buffer], { type: 'video/mp4' }), discard: () => {} };
}

/**
 * Builds the complete MP4.
 * - background: { kind: 'video', url } or { kind: 'still' } (drawn by drawStill).
 * - drawOverlay(index, canvas): draws the transparent text layer for a verse onto a canvas of the export size.
 * - drawStill(index, canvas): draws a complete frame when there is no background video.
 */
let aacRegistered = false;
/** Adds a bundled AAC encoder only when the browser cannot encode audio at all (iPhone Safari), so the fast
 * export works there too. Browsers with their own encoder keep it: it is several times faster. */
async function ensureAudioEncoder() {
  if (aacRegistered) return;
  if (globalThis.AudioEncoder) {
    for (const codec of ['aac', 'opus']) if (await canEncodeAudio(codec, { numberOfChannels: 2, sampleRate: SAMPLE_RATE, bitrate: AUDIO_BITRATE }).catch(() => false)) return;
  }
  const { registerAacEncoder } = await import('@mediabunny/aac-encoder');
  registerAacEncoder(); aacRegistered = true;
}


// ---- Long nature soundtracks: one loop, encoded once and repeated ----
// 2250 AAC frames of 1024 samples (and 2400 Opus frames of 960) at 48 kHz: exactly 48 seconds.
export const AUDIO_LOOP_SECONDS = 2250 * 1024 / SAMPLE_RATE;
const LOOP_OVERLAP = 4, FADE = 2;
/** A 48-second piece of the soundtrack that repeats with no gap or click: its last four seconds are faded into its first four. */
export async function seamlessAmbient(sound, level = 1) {
  const loop = Math.round(AUDIO_LOOP_SECONDS * SAMPLE_RATE), overlap = LOOP_OVERLAP * SAMPLE_RATE;
  // Rendered from 10 s in, so the soundtrack's own opening fade is not part of the loop.
  const raw = await ambientChunk(sound, 10, AUDIO_LOOP_SECONDS + LOOP_OVERLAP, Infinity, level);
  const output = new AudioBuffer({ numberOfChannels: 2, length: loop, sampleRate: SAMPLE_RATE });
  for (let channel = 0; channel < 2; channel++) {
    const source = raw.getChannelData(channel), target = output.getChannelData(channel);
    target.set(source.subarray(0, loop));
    // Equal-power fade: the head fades in while the sound that would have followed the loop's end fades out.
    for (let index = 0; index < overlap; index++) { const angle = index / overlap * Math.PI / 2; target[index] = source[index] * Math.sin(angle) + source[loop + index] * Math.cos(angle); }
  }
  return output;
}
const piece = (loop, length, shape) => {
  const buffer = new AudioBuffer({ numberOfChannels: 2, length, sampleRate: SAMPLE_RATE });
  for (let channel = 0; channel < 2; channel++) {
    const source = loop.getChannelData(channel), target = buffer.getChannelData(channel);
    for (let index = 0; index < length; index++) target[index] = source[index % loop.length] * shape(index / SAMPLE_RATE);
  }
  return buffer;
};
/**
 * The whole soundtrack as encoded packets, made by encoding only three pieces:
 * A (the loop with a fade-in), B (the loop) and C (the rest, with a fade-out), one after another.
 * The output is A, then B repeated, then C. Every repeated B is preceded by the same sound it was encoded after
 * (the end of the loop), so the encoder's overlap between packets still matches and the joins are seamless.
 * Returns null when the video is too short for this to help.
 */
export async function loopedSoundtrack(sound, total, level, codec, signal) {
  const L = AUDIO_LOOP_SECONDS;
  let repeats = Math.floor(total / L), rest = total - repeats * L;
  if (rest < FADE + 0.5) { repeats -= 1; rest += L; }
  if (repeats < 2) return null;
  const loop = await seamlessAmbient(sound, level);
  if (signal?.aborted) throw abortError();
  const restSamples = Math.round(rest * SAMPLE_RATE);
  const A = piece(loop, loop.length, time => Math.min(1, time / FADE)), B = loop, C = piece(loop, restSamples, time => Math.min(1, (rest - time) / FADE));
  const target = new BufferTarget(), encodeOutput = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target });
  const source = new AudioBufferSource({ codec, bitrate: AUDIO_BITRATE });
  encodeOutput.addAudioTrack(source);
  await encodeOutput.start(); await source.add(A); await source.add(B); await source.add(C); await encodeOutput.finalize();
  const input = new Input({ formats: ALL_FORMATS, source: new BufferSource(target.buffer) });
  try {
    const track = await input.getPrimaryAudioTrack(), decoderConfig = await track.getDecoderConfig();
    const groups = [[], [], []], edge = 1e-4;
    for await (const packet of new EncodedPacketSink(track).packets()) groups[packet.timestamp < L - edge ? 0 : packet.timestamp < 2 * L - edge ? 1 : 2].push(packet);
    const shift = Math.max(0, -(groups[0][0]?.timestamp ?? 0));
    return { codec, decoderConfig, groups, repeats, shift, duration: total };
  } finally { input.dispose(); }
}
/** Hands out the looped soundtrack's packets in order, with their place in the full video. */
function* soundtrackPackets({ groups, repeats, shift }) {
  const L = AUDIO_LOOP_SECONDS; let sequence = 0;
  const out = (packet, offset) => packet.clone({ timestamp: packet.timestamp + offset + shift, sequenceNumber: sequence++ });
  for (const packet of groups[0]) yield out(packet, 0);
  for (let index = 0; index < repeats - 1; index++) for (const packet of groups[1]) yield out(packet, index * L);
  for (const packet of groups[2]) yield out(packet, (repeats - 2) * L);
}

export async function renderFastVideo({ width, height, bitrate, verses = [], getBuffer, speed = 1, duration = 15, sound = 'drone', background,
  drawOverlay, drawStill, signal, software = false, level = 1, ambientUnder = null, estimatedBytes = 0, onVerse = () => {}, onProgress = () => {}, onStats = () => {} }) {
  const check = () => { if (signal?.aborted) throw abortError(); };
  const began = performance.now(), stats = { encoder: software ? 'software' : 'hardware', downloadSeconds: 0, buildSeconds: 0, phases: [] };
  const mark = name => stats.phases.push([name, Math.round(performance.now() - began)]);
  // Everything the video needs starts downloading at once: the scene and every verse, six at a time.
  // Before, the scene finished first and each verse waited for the one before it, which is slow on a phone connection.
  const sceneDownload = background.kind === 'video' ? prefetchBackground(background.url) : null;
  sceneDownload?.catch(() => {});
  if (verses.length) {
    let next = 0;
    const worker = async () => { while (next < verses.length && !signal?.aborted) await getBuffer(verses[next++].audioUrl).catch(() => null); };
    for (let index = 0; index < Math.min(6, verses.length); index++) worker();
  }
  const encoderChoice = await pickVideoEncoder(width, height, bitrate, globalThis.VideoEncoder, { software });
  await ensureAudioEncoder();
  if (!encoderChoice) throw Object.assign(new Error(`This browser cannot create ${height > width ? width : height}p video. Choose 1080p.`), { unsupported: true });
  const audioCodec = await getFirstEncodableAudioCodec(['aac', 'opus'], { numberOfChannels: 2, sampleRate: SAMPLE_RATE, bitrate: AUDIO_BITRATE });
  if (!audioCodec) throw Object.assign(new Error('This browser cannot encode audio for video export.'), { unsupported: true });
  check();
  mark('encoders chosen');
  if (!/prefer-hardware/.test(encoderChoice.config.hardwareAcceleration || '')) stats.encoder = 'software';
  stats.codec = encoderChoice.name;
  let scenery = null;
  if (background.kind === 'video') { onProgress(0, 'Downloading the scene'); scenery = await openBackground(background.url, width, height, signal); }
  if (verses.length) { onProgress(0, 'Downloading the recitation'); await raceAbort(getBuffer(verses[0].audioUrl).catch(() => null), signal); }
  stats.downloadSeconds = (performance.now() - began) / 1000; mark('downloads ready');
  const expectedSeconds = verses.length ? verses.length * 12 / speed : duration;
  // Long nature soundtracks: encode a 48-second loop once and repeat its packets, instead of an hour of sound.
  let soundtrack = null;
  if (!verses.length && duration >= AUDIO_LOOP_SECONDS * 2 + FADE) {
    onProgress(0, 'Preparing the soundtrack loop');
    try { soundtrack = await loopedSoundtrack(sound, duration, level, audioCodec, signal); }
    catch (error) { if (signal?.aborted) throw abortError(); console.warn('Looped soundtrack failed; making the full soundtrack instead.', error); soundtrack = null; }
  }
  stats.audioLoop = !!soundtrack;
  // Big files go to the browser's private disk in pieces, where it has one, so they never fill memory.
  const sink = await createTarget(expectedSeconds > 600 || estimatedBytes > 150 * 2 ** 20);
  stats.disk = !!sink.onDisk;
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: sink.fastStart }), target: sink.target });
  const videoSource = new EncodedVideoPacketSource(encoderChoice.name);
  const audioSource = soundtrack ? new EncodedAudioPacketSource(soundtrack.codec) : new AudioBufferSource({ codec: audioCodec, bitrate: AUDIO_BITRATE });
  output.addVideoTrack(videoSource, { frameRate: FPS });
  output.addAudioTrack(audioSource);
  const encoder = new PacketEncoder(encoderChoice.config);
  const composite = document.createElement('canvas'); composite.width = width; composite.height = height;
  const compositeContext = composite.getContext('2d', { alpha: false });
  const overlay = document.createElement('canvas'); overlay.width = width; overlay.height = height;
  let overlayIndex = -1;
  const showVerse = index => {
    if (index === overlayIndex) return; overlayIndex = index;
    if (scenery) drawOverlay(index, overlay); else drawStill(index, composite);
  };
  // A scene under unchanging text (nature, reflection) is encoded once and its packets repeated. The last second of
  // the clip is faded into its first second, so the repeat has no visible jump, and the loop is that second shorter.
  const blend = scenery ? Math.min(FPS, Math.floor(scenery.loopFrames / 4)) : 0, loopLength = scenery ? scenery.loopFrames - blend : 0;
  const reuse = { on: !!scenery && !verses.length && blend >= 4 && duration > loopLength / FPS * 1.2, ready: false, cache: [] };
  let frameIndex = 0, stillTime = 0, lastKey = -Infinity, sequence = 0, started = false;
  const write = async () => {
    for (const [packet, meta] of encoder.take()) {
      if (reuse.on && !reuse.ready) reuse.cache.push(packet);
      await videoSource.add(packet, meta);
      sequence = Math.max(sequence, packet.sequenceNumber + 1);
    }
  };
  const encodeFrame = async (timestamp, frameDuration, keyFrame) => {
    await encoder.encode(new VideoFrame(composite, { timestamp: Math.round(timestamp * 1e6), duration: Math.round(frameDuration * 1e6) }), keyFrame);
    await write();
  };
  const videoUntil = async end => {
    if (!scenery) {
      // A still background only needs a new frame when the words change, plus one every second.
      while (stillTime < end - 1e-6) {
        check();
        const length = Math.min(1, end - stillTime), keyFrame = stillTime - lastKey >= 2 - 1e-6;
        if (keyFrame) lastKey = stillTime;
        await encodeFrame(stillTime, length, keyFrame); stillTime += length;
      }
      return;
    }
    while (frameIndex / FPS < end - 1e-6) {
      check();
      if (reuse.ready) {
        const packet = reuse.cache[frameIndex % loopLength];
        await videoSource.add(packet.clone({ timestamp: frameIndex / FPS, sequenceNumber: sequence++ }));
        frameIndex++; continue;
      }
      const { value: frame } = await scenery.frames.next();
      scenery.drawCover(compositeContext, frame);
      if (reuse.on && frameIndex < blend) {
        // The clip's own continuation after the loop point, fading out over the first second.
        const tail = await scenery.frameAt(loopLength + frameIndex);
        if (tail) { compositeContext.globalAlpha = 1 - (frameIndex + 1) / (blend + 1); scenery.drawCover(compositeContext, tail); compositeContext.globalAlpha = 1; tail.close(); }
      }
      compositeContext.drawImage(overlay, 0, 0);
      await encodeFrame(frameIndex / FPS, 1 / FPS, frameIndex % (FPS * 2) === 0);
      frameIndex++;
      if (reuse.on && frameIndex === loopLength) {
        await encoder.flush(); await write();
        if (reuse.cache.length === loopLength) reuse.ready = true; else reuse.on = false;
      }
    }
  };
  try {
    await output.start(); started = true;
    if (verses.length) {
      let time = 0;
      for (let index = 0; index < verses.length; index++) {
        check();
        const buffer = await raceAbort(getBuffer(verses[index].audioUrl), signal);
        check();
        if (!buffer) throw new Error(`Recitation verse ${index + 1} could not be loaded. No incomplete video was saved.`);
        const pcm = await verseAudio(buffer, speed); mark(`verse ${index + 1} sound`);
        // Optional nature sound under the recitation, only when the person turned it on.
        if (ambientUnder) {
          const bed = await ambientChunk(ambientUnder.sound, time, pcm.duration, expectedSeconds * 4 + 60, ambientUnder.level);
          for (let channel = 0; channel < 2; channel++) { const voice = pcm.getChannelData(Math.min(channel, pcm.numberOfChannels - 1)), under = bed.getChannelData(channel); for (let sample = 0; sample < voice.length; sample++) voice[sample] += under[sample] || 0; }
        }
        onVerse(index); showVerse(index); mark(`verse ${index + 1} text drawn`);
        await audioSource.add(pcm);
        time += pcm.duration;
        await videoUntil(time); mark(`verse ${index + 1} picture`);
        onProgress((index + 1) / verses.length, `Created ${index + 1} of ${verses.length} verses`);
      }
    } else {
      showVerse(0);
      const packets = soundtrack ? soundtrackPackets(soundtrack) : null;
      let pendingPacket = null, firstPacket = true;
      for (let from = 0; from < duration - 1e-6; from += CHUNK) {
        check();
        const length = Math.min(CHUNK, duration - from);
        if (packets) {
          // Sound and picture are added side by side, ten seconds at a time, so the file is written as it goes.
          for (;;) {
            pendingPacket ??= packets.next().value;
            if (!pendingPacket || (pendingPacket.timestamp >= from + length && from + length < duration - 1e-6)) break;
            await audioSource.add(pendingPacket, firstPacket ? { decoderConfig: soundtrack.decoderConfig } : undefined);
            firstPacket = false; pendingPacket = null;
          }
        } else await audioSource.add(await ambientChunk(sound, from, length, duration, level));
        await videoUntil(from + length);
        onProgress((from + length) / duration, 'Creating your video');
      }
    }
    await encoder.flush(); await write(); encoder.close();
    check();
    mark('encoded'); onProgress(1, 'Saving the video file');
    await output.finalize();
    const file = await sink.finish();
    stats.buildSeconds = (performance.now() - began) / 1000 - stats.downloadSeconds;
    onStats(stats);
    return file;
  } catch (error) {
    encoder.close();
    if (started) await output.cancel().catch(() => {});
    await sink.discard();
    throw error;
  } finally {
    scenery?.dispose();
  }
}
