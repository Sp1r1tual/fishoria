/**
 * The game's whole sound: one AudioContext, one GainNode per settings
 * channel, and AudioBuffers only (no <audio> elements).
 *
 * Why not <audio> elements: iOS ignores their `volume`, and routing them
 * through createMediaElementSource for a GainNode breaks on WebKit after
 * the page has been in the background (a burst of buffered audio, `loop`
 * stopping). Decoded buffers have none of that.
 *
 * Why one-shots are gated: a source started while the context is not
 * running waits for it, and every one started meanwhile then plays at
 * once. On iOS the context stops in the background, on the lock screen,
 * on a call or Siri, and comes back some time after the page is visible
 * again. A one-shot that cannot play now is dropped: playing it late is
 * wrong anyway.
 *
 * A hidden page is silent on every platform: its buses are muted and no
 * one-shot starts (a bite in the background is a browser notification
 * instead, see bite-notification.ts). The page does not suspend the
 * context itself: on iOS that kept WebKit from restarting its output when
 * the app came back. iOS interrupts the context in the background and
 * resumes it on return; a context that says 'running' but renders nothing
 * afterwards (currentTime stands still) is restarted (verifyRendering).
 */

import { getOnset, getSeamlessLoop } from './audio-shaping';

export type AudioBusType = 'music' | 'ambient' | 'sfx';

const BUS_TYPES: AudioBusType[] = ['music', 'ambient', 'sfx'];

const SHOW_FADE_SEC = 0.6;
const BUS_SHOW_FADE_SEC: Record<AudioBusType, number> = {
  music: SHOW_FADE_SEC,
  ambient: SHOW_FADE_SEC,
  sfx: 0.05,
};
const VOLUME_FADE_SEC = 0.1;

let ctx: AudioContext | null = null;
let buses: Record<AudioBusType, GainNode> | null = null;
const busLevels: Record<AudioBusType, number> = {
  music: 0,
  ambient: 0,
  sfx: 0,
};

let isStalled = false;
let awaitingRender = false;
let restartAttempts = 0;
let renderCheckTimer: ReturnType<typeof setTimeout> | undefined;
let hasRun = false;
let inGesture = false;

const noop = () => {};

const clamp01 = (value: number) => Math.max(0, Math.min(1, value));

/**
 * Safari 16.4+: the kind of sound this is. 'playback' keeps the game audible
 * with the iPhone silent switch on (as the <audio> elements were) and pauses
 * other apps' audio; 'ambient' would follow the switch and mix with them.
 */
function setAudioSessionType() {
  const session = (navigator as Navigator & { audioSession?: { type: string } })
    .audioSession;
  if (!session) return;
  try {
    session.type = 'playback';
  } catch {
    // Read-only or unknown type in this browser.
  }
}

function effectiveLevel(bus: AudioBusType): number {
  return document.hidden ? 0 : busLevels[bus];
}

function getAudioGraph(): {
  context: AudioContext;
  buses: Record<AudioBusType, GainNode>;
} {
  if (ctx && buses) return { context: ctx, buses };

  setAudioSessionType();
  const context = new AudioContext({ latencyHint: 'interactive' });

  const created = {} as Record<AudioBusType, GainNode>;
  for (const bus of BUS_TYPES) {
    const gain = context.createGain();
    gain.gain.value = effectiveLevel(bus);
    gain.connect(context.destination);
    created[bus] = gain;
  }

  context.addEventListener('statechange', handleStateChange);
  document.addEventListener('visibilitychange', handlePageVisibility);
  window.addEventListener('pageshow', handlePageVisibility);

  ctx = context;
  buses = created;
  return { context, buses: created };
}

export function getAudioContext(): AudioContext {
  return getAudioGraph().context;
}

export function getAudioBus(bus: AudioBusType): GainNode {
  return getAudioGraph().buses[bus];
}

export function rampParam(param: AudioParam, value: number, seconds: number) {
  const context = getAudioContext();
  const now = context.currentTime;
  param.cancelScheduledValues(now);
  param.setValueAtTime(param.value, now);
  param.linearRampToValueAtTime(value, now + Math.max(0.01, seconds));
}

function applyBusLevel(bus: AudioBusType, seconds: number) {
  if (!ctx || !buses) return;
  rampParam(buses[bus].gain, effectiveLevel(bus), seconds);
}

export function setBusVolume(bus: AudioBusType, level: number) {
  busLevels[bus] = clamp01(level);
  applyBusLevel(bus, VOLUME_FADE_SEC);
}

function resumeContext() {
  if (!ctx || ctx.state === 'closed') return;
  ctx.resume().catch(noop);
}

/**
 * Starts the context from a user gesture. Old iOS also needs a sound
 * started inside the gesture, hence the one silent sample. A stalled
 * context is suspended first: resume() alone does nothing to one that
 * already says 'running'.
 */
function resumeInGesture(context: AudioContext) {
  if (isStalled && context.state === 'running') context.suspend().catch(noop);
  context.resume().catch(noop);
  const source = context.createBufferSource();
  source.buffer = context.createBuffer(1, 1, 22050);
  source.connect(context.destination);
  source.start();
}

const RENDER_CHECK_MS = 300;
const MAX_RESTART_ATTEMPTS = 2;

/**
 * WebKit can leave the context 'running' after the app comes back from the
 * background while its output never restarted: the clock stands still and
 * every sound waits. Seen that way, the context is restarted (suspend, then
 * resume); after two tries without luck the next tap does it.
 */
function verifyRendering() {
  clearTimeout(renderCheckTimer);
  if (!ctx || document.hidden || ctx.state !== 'running') return;

  const context = ctx;
  const before = context.currentTime;
  renderCheckTimer = setTimeout(() => {
    if (document.hidden || context.state !== 'running') return;
    if (context.currentTime !== before) {
      isStalled = false;
      awaitingRender = false;
      restartAttempts = 0;
      return;
    }
    isStalled = true;
    if (restartAttempts >= MAX_RESTART_ATTEMPTS) return;
    restartAttempts++;
    context
      .suspend()
      .then(() => context.resume())
      .catch(noop);
  }, RENDER_CHECK_MS);
}

function handleStateChange() {
  if (!ctx) return;
  if (ctx.state === 'running') {
    hasRun = true;
    verifyRendering();
    return;
  }
  // resume() waits for the interruption to end; if iOS wants a gesture, the
  // next tap does it.
  if (hasRun && !document.hidden) resumeContext();
}

function handlePageVisibility() {
  if (!ctx || !buses) return;

  if (document.hidden) {
    clearTimeout(renderCheckTimer);
    const now = ctx.currentTime;
    for (const bus of BUS_TYPES) {
      buses[bus].gain.cancelScheduledValues(now);
      buses[bus].gain.setValueAtTime(0, now);
    }
    return;
  }

  for (const bus of BUS_TYPES) applyBusLevel(bus, BUS_SHOW_FADE_SEC[bus]);
  if (!hasRun) return;
  awaitingRender = true;
  if (ctx.state === 'running') {
    verifyRendering();
  } else {
    resumeContext();
  }
}

/**
 * Every user gesture may start a context that is not running or renders
 * nothing: the first one, and again after iOS refused to resume it without
 * a gesture. Capture phase on window, so it runs before the app's own
 * handlers.
 */
function handleGesture() {
  if (!inGesture) {
    inGesture = true;
    setTimeout(() => {
      inGesture = false;
    }, 0);
  }
  if (!ctx || document.hidden) return;
  if (ctx.state !== 'running' || isStalled) {
    resumeInGesture(ctx);
    // One restart per tap (a tap is several events); the statechange to
    // 'running' checks the clock again.
    isStalled = false;
    restartAttempts = 0;
  }
}

if (typeof window !== 'undefined') {
  for (const type of [
    'pointerdown',
    'pointerup',
    'touchend',
    'click',
    'keydown',
  ]) {
    window.addEventListener(type, handleGesture, {
      capture: true,
      passive: true,
    });
  }
}

export function unlockAudioContext() {
  const context = getAudioContext();
  if (context.state !== 'running') resumeInGesture(context);
}

/**
 * Whether a one-shot started now plays now. In a gesture the context may
 * still be starting (resume() is async): that sound is the one the player
 * just asked for, so it may wait the few milliseconds. A hidden page, a
 * stalled context and one not yet seen rendering after the background play
 * none: they would all come at once later.
 */
function canPlayOneShot(context: AudioContext): boolean {
  if (document.hidden || isStalled || awaitingRender) return false;
  return context.state === 'running' || inGesture;
}

const pendingBuffers = new Map<string, Promise<AudioBuffer>>();
const loadedBuffers = new Map<string, AudioBuffer>();

export function loadAudioBuffer(url: string): Promise<AudioBuffer> {
  const loaded = loadedBuffers.get(url);
  if (loaded) return Promise.resolve(loaded);

  let pending = pendingBuffers.get(url);
  if (!pending) {
    pending = fetch(url)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.arrayBuffer();
      })
      .then((data) => getAudioContext().decodeAudioData(data))
      .then((buffer) => {
        if (pendingBuffers.get(url) === pending) loadedBuffers.set(url, buffer);
        return buffer;
      })
      .finally(() => {
        if (pendingBuffers.get(url) === pending) pendingBuffers.delete(url);
      });
    pendingBuffers.set(url, pending);
  }
  return pending;
}

export function preloadAudioBuffers(urls: readonly string[]) {
  for (const url of urls) {
    loadAudioBuffer(url).catch((error) =>
      console.warn(`Failed to load sound: ${url}`, error),
    );
  }
}

export function releaseAudioBuffer(url: string) {
  loadedBuffers.delete(url);
  pendingBuffers.delete(url);
}

export function playOneShot(url: string, level = 1, bus: AudioBusType = 'sfx') {
  if (busLevels[bus] <= 0) return;

  const buffer = loadedBuffers.get(url);
  if (!buffer) {
    preloadAudioBuffers([url]);
    return;
  }

  const context = getAudioContext();
  if (!canPlayOneShot(context)) return;

  const source = context.createBufferSource();
  source.buffer = buffer;
  const gain = context.createGain();
  gain.gain.value = level;
  source.connect(gain);
  gain.connect(getAudioBus(bus));
  source.onended = () => {
    source.disconnect();
    gain.disconnect();
  };
  source.start(0, getOnset(buffer));
}

export interface IAudioLoop {
  stop(): void;
  setRate(rate: number): void;
  setLevel(level: number): void;
}

export function startAudioLoop(
  url: string,
  level = 1,
  bus: AudioBusType = 'sfx',
): IAudioLoop | null {
  const buffer = loadedBuffers.get(url);
  if (!buffer) {
    preloadAudioBuffers([url]);
    return null;
  }

  const context = getAudioContext();
  const gain = context.createGain();
  gain.gain.value = level;
  gain.connect(getAudioBus(bus));

  const loop = getSeamlessLoop(buffer);
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  source.loopStart = loop.start;
  source.loopEnd = loop.end;
  source.connect(gain);
  source.onended = () => {
    source.disconnect();
    gain.disconnect();
  };
  source.start(0, loop.start);

  let stopped = false;
  let lastRate = 1;
  let lastLevel = level;
  return {
    setRate(rate) {
      if (stopped || Math.abs(rate - lastRate) < 0.02) return;
      lastRate = rate;
      source.playbackRate.setTargetAtTime(rate, context.currentTime, 0.08);
    },
    setLevel(next) {
      if (stopped || Math.abs(next - lastLevel) < 0.02) return;
      lastLevel = next;
      gain.gain.setTargetAtTime(next, context.currentTime, 0.06);
    },
    stop() {
      if (stopped) return;
      stopped = true;
      if (context.state !== 'running') {
        source.stop();
        return;
      }
      rampParam(gain.gain, 0, 0.03);
      source.stop(context.currentTime + 0.04);
    },
  };
}
