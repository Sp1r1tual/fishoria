import {
  getAudioBus,
  getAudioContext,
  loadAudioBuffer,
  rampParam,
  releaseAudioBuffer,
  type AudioBusType,
} from './audio-engine';

interface ITrackPlayerOptions {
  bus: AudioBusType;
  loop: boolean;
  fadeInSec: number;
  fadeOutSec: number;
  /** Drop the decoded buffer when the track stops (long ambience). */
  releaseOnStop?: boolean;
  /** The track played to its end (never for a looping one). */
  onEnded?: (url: string) => void;
}

interface IPlayingTrack {
  url: string;
  source: AudioBufferSourceNode;
  gain: GainNode;
}

/**
 * One long track at a time on a bus (music, ambience), from an AudioBuffer,
 * with a crossfade when the track changes. Looping is sample-exact.
 */
export class TrackPlayer {
  private readonly options: ITrackPlayerOptions;
  private current: IPlayingTrack | null = null;
  private targetUrl: string | null = null;
  /** Bumped on every change, so a slow load does not start a stale track. */
  private generation = 0;

  constructor(options: ITrackPlayerOptions) {
    this.options = options;
  }

  /** Plays this track (null: stops). The same track keeps playing. */
  play(url: string | null, fadeInSec = this.options.fadeInSec) {
    if (url === this.targetUrl) return;
    this.targetUrl = url;
    const generation = ++this.generation;

    this.fadeOutCurrent();
    if (!url) return;

    loadAudioBuffer(url)
      .then((buffer) => {
        if (generation !== this.generation) return;
        this.start(url, buffer, fadeInSec);
      })
      .catch((error) => {
        if (generation === this.generation) this.targetUrl = null;
        console.warn(`Failed to load track: ${url}`, error);
      });
  }

  stop() {
    this.play(null);
  }

  private start(url: string, buffer: AudioBuffer, fadeInSec: number) {
    const context = getAudioContext();

    const gain = context.createGain();
    gain.gain.value = 0;
    gain.connect(getAudioBus(this.options.bus));

    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = this.options.loop;
    source.connect(gain);

    const track: IPlayingTrack = { url, source, gain };
    source.onended = () => {
      source.disconnect();
      gain.disconnect();
      if (this.current !== track) return;
      this.current = null;
      this.targetUrl = null;
      this.options.onEnded?.(url);
    };

    source.start();
    rampParam(gain.gain, 1, fadeInSec);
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

    if (this.options.releaseOnStop && track.url !== this.targetUrl) {
      releaseAudioBuffer(track.url);
    }
  }
}
