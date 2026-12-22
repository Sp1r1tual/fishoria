import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  getAmbientGain,
  getOnset,
  getSeamlessLoop,
} from '@/common/media/audio-shaping';

const RATE = 8000;

/** Noise of the given level per part: [seconds, amplitude]. */
function makeBuffer(parts: [number, number][], channels = 2) {
  const length = parts.reduce((sum, [sec]) => sum + Math.round(sec * RATE), 0);
  let seed = 1;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed / 2147483647) * 2 - 1;
  };
  const data = Array.from({ length: channels }, () => {
    const samples = new Float32Array(length);
    let i = 0;
    for (const [sec, amplitude] of parts) {
      const end = i + Math.round(sec * RATE);
      for (; i < end; i++) samples[i] = random() * amplitude;
    }
    return samples;
  });
  return {
    length,
    sampleRate: RATE,
    numberOfChannels: channels,
    getChannelData: (channel: number) => data[channel],
  };
}

const rms = (samples: Float32Array, fromSec: number, toSec: number) => {
  const part = samples.subarray(
    Math.round(fromSec * RATE),
    Math.round(toSec * RATE),
  );
  return Math.sqrt(part.reduce((sum, s) => sum + s * s, 0) / part.length);
};

describe('getOnset', () => {
  it('skips the silence before a sound', () => {
    const buffer = makeBuffer([
      [0.12, 0.001],
      [0.5, 0.8],
    ]);
    expect(getOnset(buffer)).toBeGreaterThan(0.11);
    expect(getOnset(buffer)).toBeLessThanOrEqual(0.12);
  });

  it('starts at zero when there is no silence, or only silence', () => {
    expect(getOnset(makeBuffer([[0.3, 0.5]]))).toBe(0);
    expect(getOnset(makeBuffer([[0.3, 0]]))).toBe(0);
  });

  it('takes the channel that sounds first', () => {
    const buffer = makeBuffer([[0.5, 0.5]]);
    buffer.getChannelData(0).fill(0, 0, 0.2 * RATE);
    buffer.getChannelData(1).fill(0, 0, 0.1 * RATE);
    expect(getOnset(buffer)).toBeCloseTo(0.097, 2);
  });
});

describe('getSeamlessLoop', () => {
  it('cuts the quiet edges of a recording', () => {
    const buffer = makeBuffer([
      [0.3, 0.005],
      [2, 0.3],
      [0.2, 0.005],
    ]);
    const { start, end } = getSeamlessLoop(buffer);
    expect(start).toBeCloseTo(0.3, 5);
    // The tail (a tenth) is mixed into the head, so the loop ends earlier.
    expect(end).toBeCloseTo(2.1, 1);
  });

  it('is not fooled by a click in the silence', () => {
    const buffer = makeBuffer([
      [0.1, 0.005],
      [0.05, 0.3],
      [0.15, 0.005],
      [2, 0.3],
    ]);
    expect(getSeamlessLoop(buffer).start).toBeCloseTo(0.3, 5);
  });

  it('continues from the last sample of the loop into its first one', () => {
    const buffer = makeBuffer([[2, 0.3]], 1);
    const original = Float32Array.from(buffer.getChannelData(0));
    const { start, end } = getSeamlessLoop(buffer);
    // What follows the end of the loop is what the loop starts with.
    expect(buffer.getChannelData(0)[Math.round(start * RATE)]).toBeCloseTo(
      original[Math.round(end * RATE)],
      5,
    );
  });

  it('keeps the level through the seam', () => {
    const buffer = makeBuffer([[4, 0.3]], 1);
    const { start, end } = getSeamlessLoop(buffer);
    const samples = buffer.getChannelData(0);
    const usual = rms(samples, 1, 3);
    for (let sec = start; sec < start + 0.4; sec += 0.05) {
      const ratio = rms(samples, sec, sec + 0.05) / usual;
      expect(ratio).toBeGreaterThan(0.8);
      expect(ratio).toBeLessThan(1.25);
    }
    expect(end).toBeCloseTo(3.6, 5);
  });

  it('changes the samples only once', () => {
    const buffer = makeBuffer([[2, 0.3]]);
    const first = getSeamlessLoop(buffer);
    const samples = Float32Array.from(buffer.getChannelData(0));
    expect(getSeamlessLoop(buffer)).toBe(first);
    expect(buffer.getChannelData(0)).toEqual(samples);
  });

  it('leaves silence and very short sounds alone', () => {
    expect(getSeamlessLoop(makeBuffer([[1, 0]]))).toEqual({ start: 0, end: 1 });
    const { start, end } = getSeamlessLoop(makeBuffer([[0.02, 0.3]]));
    expect(start).toBe(0);
    expect(end).toBeCloseTo(0.02, 5);
  });
});

describe('getAmbientGain', () => {
  it('raises a quiet recording, but not without limit', () => {
    const quiet = getAmbientGain(makeBuffer([[2, 0.01]]));
    expect(quiet).toBeGreaterThan(1.8);
    expect(quiet).toBeLessThan(2.6);
    expect(getAmbientGain(makeBuffer([[2, 0.0001]]))).toBe(4);
  });

  it('leaves a loud one and silence as they are', () => {
    expect(getAmbientGain(makeBuffer([[2, 0.3]]))).toBe(1);
    expect(getAmbientGain(makeBuffer([[2, 0]]))).toBe(1);
  });
});

const engine = vi.hoisted(() => ({
  loadAudioBuffer: vi.fn(),
  releaseAudioBuffer: vi.fn(),
  rampParam: vi.fn(),
  sources: [] as {
    onended: (() => void) | null;
    start: ReturnType<typeof vi.fn>;
    stop: ReturnType<typeof vi.fn>;
    loopStart: number;
    loopEnd: number;
  }[],
}));

vi.mock('@/common/media/audio-engine', () => ({
  loadAudioBuffer: engine.loadAudioBuffer,
  releaseAudioBuffer: engine.releaseAudioBuffer,
  rampParam: engine.rampParam,
  getAudioBus: () => ({}),
  getAudioContext: () => ({
    state: 'running',
    currentTime: 0,
    createGain: () => ({
      gain: { value: 1 },
      connect: vi.fn(),
      disconnect: vi.fn(),
    }),
    createBufferSource: () => {
      const source = {
        buffer: null,
        loop: false,
        loopStart: 0,
        loopEnd: 0,
        onended: null,
        connect: vi.fn(),
        disconnect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
      };
      engine.sources.push(source);
      return source;
    },
  }),
}));

const { TrackPlayer } = await import('@/common/media/audio-track-player');

describe('TrackPlayer', () => {
  const options = {
    bus: 'ambient' as const,
    loop: true,
    fadeInSec: 1,
    fadeOutSec: 1,
  };
  const flush = () => vi.advanceTimersByTimeAsync(0);

  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    engine.sources.length = 0;
    engine.loadAudioBuffer.mockReset();
    engine.releaseAudioBuffer.mockReset();
    engine.loadAudioBuffer.mockImplementation(async () =>
      makeBuffer([
        [0.5, 0.001],
        [3, 0.3],
      ]),
    );
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('loops without the silence of the recording', async () => {
    const player = new TrackPlayer(options);
    player.play('lake');
    await flush();
    expect(engine.sources).toHaveLength(1);
    expect(engine.sources[0].loopStart).toBeCloseTo(0.5, 5);
    expect(engine.sources[0].start).toHaveBeenCalledWith(0, 0.5);
  });

  it('tries a track again after the network failed', async () => {
    engine.loadAudioBuffer.mockRejectedValueOnce(new Error('offline'));
    const player = new TrackPlayer(options);
    player.play('lake');
    await flush();
    expect(engine.sources).toHaveLength(0);

    await vi.advanceTimersByTimeAsync(2_000);
    expect(engine.sources).toHaveLength(1);
  });

  it('does not try again after it was stopped', async () => {
    engine.loadAudioBuffer.mockRejectedValueOnce(new Error('offline'));
    const player = new TrackPlayer(options);
    player.play('lake');
    await flush();
    player.stop();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(engine.loadAudioBuffer).toHaveBeenCalledTimes(1);
  });

  it('lets the playlist go on when a song does not load', async () => {
    engine.loadAudioBuffer.mockImplementation(async (url: string) => {
      if (url === 'song-1') throw new Error('HTTP 404');
      return makeBuffer([[1, 0.3]]);
    });
    const player = new TrackPlayer({
      ...options,
      loop: false,
      onFailed: () => player.play('song-2'),
    });
    player.play('song-1');
    await vi.advanceTimersByTimeAsync(2_000);
    expect(engine.sources).toHaveLength(1);
  });

  it('drops a track that was replaced while it was loading', async () => {
    let finish: (buffer: unknown) => void = () => {};
    engine.loadAudioBuffer.mockImplementationOnce(
      () => new Promise((resolve) => (finish = resolve)),
    );
    const player = new TrackPlayer(options);
    player.play('lake');
    player.play('rain');
    await flush();
    finish(makeBuffer([[1, 0.3]]));
    await flush();
    expect(engine.sources).toHaveLength(1);
    expect(engine.releaseAudioBuffer).toHaveBeenCalledWith('lake');
    expect(engine.releaseAudioBuffer).not.toHaveBeenCalledWith('rain');
  });

  it('keeps a track that was chosen again while it was loading', async () => {
    const player = new TrackPlayer(options);
    player.play('lake');
    player.stop();
    player.play('lake');
    await flush();
    expect(engine.sources).toHaveLength(1);
    expect(engine.releaseAudioBuffer).not.toHaveBeenCalled();
  });
});
