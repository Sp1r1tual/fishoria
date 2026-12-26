interface ISampleBuffer {
  readonly length: number;
  readonly sampleRate: number;
  readonly numberOfChannels: number;
  getChannelData(channel: number): Float32Array;
}

export interface ILoopPoints {
  start: number;
  end: number;
}

const ONSET_RATIO = 0.02;
const ONSET_PREROLL_SEC = 0.003;

const WINDOW_SEC = 0.05;
const LEVEL_STRIDE = 4;
const EDGE_RATIO = 0.5;
const MAX_TRIM_SHARE = 0.2;
const MAX_TRIM_SEC = 6;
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

  let head = 0;
  while (head < maxTrim && (isQuiet(head) || isQuiet(head + 1))) head++;
  let tail = 0;
  const last = levels.length - 1;
  while (tail < maxTrim && (isQuiet(last - tail) || isQuiet(last - tail - 1))) {
    tail++;
  }

  const start = head * size;
  const end = tail === 0 ? length : (levels.length - tail) * size;

  const fade = Math.floor(
    Math.min(MAX_CROSSFADE_SEC * sampleRate, (end - start) * CROSSFADE_SHARE),
  );
  const loopEnd = end - fade;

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

const AMBIENT_LEVEL = 0.0126;
const MAX_AMBIENT_GAIN = 4;

export function getAmbientGain(buffer: ISampleBuffer): number {
  const size = Math.max(1, Math.round(WINDOW_SEC * buffer.sampleRate));
  const usual = getMedian(getWindowLevels(getChannels(buffer), size));
  if (usual === 0) return 1;
  return Math.min(MAX_AMBIENT_GAIN, Math.max(1, AMBIENT_LEVEL / usual));
}
