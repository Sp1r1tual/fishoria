/**
 * Corrections computed from the decoded samples, so that a recording needs
 * no manual editing before it is added to the game:
 *
 * - a one-shot starts at its first audible sample: recordings open with
 *   50-200 ms of silence, and the bite bell would sound that much late;
 * - a loop has no hole and no click at its seam: the quiet lead-in and
 *   fade-out of the recording are cut, and its tail is mixed into its head.
 */

/** The part of AudioBuffer this module needs (tests pass plain objects). */
interface ISampleBuffer {
  readonly length: number;
  readonly sampleRate: number;
  readonly numberOfChannels: number;
  getChannelData(channel: number): Float32Array;
}

/** Where a loop runs, in seconds: the arguments of an AudioBufferSourceNode. */
export interface ILoopPoints {
  start: number;
  end: number;
}

/** A sample this far under the peak is still silence. */
const ONSET_RATIO = 0.02;
/** Started this much before the first audible sample, so nothing is cut. */
const ONSET_PREROLL_SEC = 0.003;

/** The recording is compared window by window. */
const WINDOW_SEC = 0.05;
/** Only every n-th sample is read: enough for a level, and fast. */
const LEVEL_STRIDE = 4;
/** An edge this much quieter than the usual level is a fade: -6 dB. */
const EDGE_RATIO = 0.5;
/** Never cut more than this share of the recording from one end. */
const MAX_TRIM_SHARE = 0.2;
/** Nor more than this many seconds (long ambience). */
const MAX_TRIM_SEC = 6;
/** Tail mixed into the head: long for ambience, short for a reel. */
const MAX_CROSSFADE_SEC = 2;
const CROSSFADE_SHARE = 0.1;

const getChannels = (buffer: ISampleBuffer) =>
  Array.from({ length: buffer.numberOfChannels }, (_, i) =>
    buffer.getChannelData(i),
  );

const computeOnset = (buffer: ISampleBuffer): number => {
  const channels = getChannels(buffer);

  let peak = 0;
  for (const samples of channels) {
    for (let i = 0; i < samples.length; i++) {
      peak = Math.max(peak, Math.abs(samples[i]));
    }
  }
  if (peak === 0) return 0;

  const threshold = peak * ONSET_RATIO;
  let first = buffer.length;
  for (const samples of channels) {
    for (let i = 0; i < first; i++) {
      if (Math.abs(samples[i]) >= threshold) {
        first = i;
        break;
      }
    }
  }
  return Math.max(0, first / buffer.sampleRate - ONSET_PREROLL_SEC);
};

/** RMS of each window of the recording, all channels together. */
const getWindowLevels = (channels: Float32Array[], size: number): number[] => {
  const count = Math.floor((channels[0]?.length ?? 0) / size);
  const levels: number[] = [];
  for (let w = 0; w < count; w++) {
    let sum = 0;
    let read = 0;
    for (const samples of channels) {
      for (let i = w * size; i < (w + 1) * size; i += LEVEL_STRIDE) {
        sum += samples[i] * samples[i];
        read++;
      }
    }
    levels.push(Math.sqrt(sum / read));
  }
  return levels;
};

const getMedian = (values: number[]): number => {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
};

/** Cuts the quiet edges and mixes the tail into the head, in place. */
const shapeLoop = (buffer: ISampleBuffer): ILoopPoints => {
  const { length, sampleRate } = buffer;
  const whole: ILoopPoints = { start: 0, end: length / sampleRate };

  const channels = getChannels(buffer);
  const size = Math.max(1, Math.round(WINDOW_SEC * sampleRate));
  const levels = getWindowLevels(channels, size);
  const usual = getMedian(levels);
  if (usual === 0) return whole;

  const maxTrim = Math.floor(
    Math.min(levels.length * MAX_TRIM_SHARE, MAX_TRIM_SEC / WINDOW_SEC),
  );
  const isQuiet = (window: number) => levels[window] < usual * EDGE_RATIO;

  // A single louder window between quiet ones is a click, not the sound.
  let head = 0;
  while (head < maxTrim && (isQuiet(head) || isQuiet(head + 1))) head++;
  let tail = 0;
  const last = levels.length - 1;
  while (tail < maxTrim && (isQuiet(last - tail) || isQuiet(last - tail - 1))) {
    tail++;
  }

  const start = head * size;
  // Without a cut the odd samples after the last window stay in the loop.
  const end = tail === 0 ? length : (levels.length - tail) * size;

  const fade = Math.floor(
    Math.min(MAX_CROSSFADE_SEC * sampleRate, (end - start) * CROSSFADE_SHARE),
  );
  const loopEnd = end - fade;

  // Equal power: the two ends are unrelated noise, a linear mix would dip.
  for (const samples of channels) {
    for (let i = 0; i < fade; i++) {
      const angle = ((i / fade) * Math.PI) / 2;
      samples[start + i] =
        samples[start + i] * Math.sin(angle) +
        samples[loopEnd + i] * Math.cos(angle);
    }
  }

  return { start: start / sampleRate, end: loopEnd / sampleRate };
};

const onsets = new WeakMap<ISampleBuffer, number>();
const loops = new WeakMap<ISampleBuffer, ILoopPoints>();

/** Seconds of silence to skip at the start of a one-shot. */
export function getOnset(buffer: ISampleBuffer): number {
  let onset = onsets.get(buffer);
  if (onset === undefined) {
    onset = computeOnset(buffer);
    onsets.set(buffer, onset);
  }
  return onset;
}

/**
 * Makes the buffer loop without a hole or a click and says where. The
 * samples are changed once, on the first call: call it before the buffer
 * is given to a source node.
 */
export function getSeamlessLoop(buffer: ISampleBuffer): ILoopPoints {
  let points = loops.get(buffer);
  if (!points) {
    points = shapeLoop(buffer);
    loops.set(buffer, points);
  }
  return points;
}

/** Ambience quieter than this is raised to it: about -38 dB. */
const AMBIENT_LEVEL = 0.0126;
/** But not by more than 12 dB: that would raise the noise of a recording. */
const MAX_AMBIENT_GAIN = 4;

/**
 * Gain for an ambient track. The recordings differ by almost 20 dB, so on
 * one lake the birds were loud and on another nothing was heard at the
 * same setting. Quiet ones are raised; loud ones are left as they are.
 */
export function getAmbientGain(buffer: ISampleBuffer): number {
  const size = Math.max(1, Math.round(WINDOW_SEC * buffer.sampleRate));
  const usual = getMedian(getWindowLevels(getChannels(buffer), size));
  if (usual === 0) return 1;
  return Math.min(MAX_AMBIENT_GAIN, Math.max(1, AMBIENT_LEVEL / usual));
}
