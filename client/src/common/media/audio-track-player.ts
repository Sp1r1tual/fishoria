import {
  getAudioBus,
  getAudioContext,
  loadAudioBuffer,
  rampParam,
  releaseAudioBuffer,
  type AudioBusType,
} from './audio-engine';
import { getAmbientGain, getSeamlessLoop } from './audio-shaping';

/** Waits before a failed track is tried again; the last one repeats. */
const RETRY_DELAYS_MS = [2_000, 5_000, 15_000, 30_000];

interface ITrackPlayerOptions {
  bus: AudioBusType;
  loop: boolean;
  fadeInSec: number;
  fadeOutSec: number;
  /** The track played to its end (never for a looping one). */
  onEnded?: () => void;
  /**
   * The track did not load. Called after a pause that grows with every
   * failure in a row; without it the same track is tried again.
   */
  onFailed?: () => void;
}

interface IPlayingTrack {
  url: string;
  source: AudioBufferSourceNode;
  gain: GainNode;
}

/**
 * One long track at a time on a bus (music, ambience), from an AudioBuffer,
 * with a crossfade when the track changes. A looping track has no audible
 * seam. A decoded track takes tens of megabytes: it is dropped as soon as it
 * is no longer played.
 */
export class TrackPlayer {
  private readonly options: ITrackPlayerOptions;
  private current: IPlayingTrack | null = null;
  private targetUrl: string | null = null;
  /** Bumped on every change, so a slow load does not start a stale track. */
  private generation = 0;
  private failures = 0;
  private retryTimer: ReturnType<typeof setTimeout> | undefined;

  constructor(options: ITrackPlayerOptions) {
    this.options = options;
  }

  /** Plays this track (null: stops). The same track keeps playing. */
  play(url: string | null, fadeInSec = this.options.fadeInSec) {
    if (url === this.targetUrl) return;
    this.targetUrl = url;
    this.generation++;
    clearTimeout(this.retryTimer);

    this.fadeOutCurrent();
    if (url) this.load(url, fadeInSec);
  }

  stop() {
    this.failures = 0;
    this.play(null);
  }

  private load(url: string, fadeInSec: number) {
    const generation = this.generation;

    loadAudioBuffer(url)
      .then((buffer) => {
        if (generation !== this.generation) {
          // Another track was chosen while this one was loading.
          this.release(url);
          return;
        }
        this.failures = 0;
        this.start(url, buffer, fadeInSec);
      })
      .catch((error) => {
        console.warn(`Failed to load track: ${url}`, error);
        if (generation !== this.generation) return;

        const last = RETRY_DELAYS_MS.length - 1;
        const delay = RETRY_DELAYS_MS[Math.min(this.failures, last)];
        this.failures++;
        this.retryTimer = setTimeout(() => {
          if (!this.options.onFailed) {
            this.load(url, fadeInSec);
            return;
          }
          this.targetUrl = null;
          this.options.onFailed();
        }, delay);
      });
  }

  private release(url: string) {
    if (url !== this.targetUrl) releaseAudioBuffer(url);
  }

  private start(url: string, buffer: AudioBuffer, fadeInSec: number) {
    const context = getAudioContext();

    const gain = context.createGain();
    gain.gain.value = 0;
    gain.connect(getAudioBus(this.options.bus));

    const source = context.createBufferSource();
    let level = 1;
    let startAt = 0;
    if (this.options.loop) {
      level = getAmbientGain(buffer);
      const loop = getSeamlessLoop(buffer);
      source.loop = true;
      source.loopStart = loop.start;
      source.loopEnd = loop.end;
      startAt = loop.start;
    }
    source.buffer = buffer;
    source.connect(gain);

    const track: IPlayingTrack = { url, source, gain };
    source.onended = () => {
      source.disconnect();
      gain.disconnect();
      if (this.current !== track) return;
      this.current = null;
      this.targetUrl = null;
      this.options.onEnded?.();
      this.release(url);
    };

    source.start(0, startAt);
    rampParam(gain.gain, level, fadeInSec);
    this.current = track;
  }

  private fadeOutCurrent() {
    const track = this.current;
    if (!track) return;
    this.current = null;

    const context = getAudioContext();
    if (context.state === 'running') {
      rampParam(track.gain.gain, 0, this.options.fadeOutSec);
      track.source.stop(context.currentTime + this.options.fadeOutSec);
    } else {
      track.source.stop();
    }

    this.release(track.url);
  }
}
