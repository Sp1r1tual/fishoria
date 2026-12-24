import type { GamePhaseType, ITensionState } from '@/common/types';

interface IRodVisualInput {
  phase: GamePhaseType;
  isCast: boolean;
  hookX: number;
  hookY: number;
  castX: number;
  castY: number;
  /** Where the line is tied to the float; null for other tackle. */
  floatKnot: { x: number; y: number } | null;
  canvasWidth: number;
  canvasHeight: number;
  /** Left screen inset (notch in landscape): the rod butt stays clear of it. */
  safeLeft: number;
  renderScale: number;
  tension: ITensionState;
  isSpinning: boolean;
  playerReeling: boolean;
  groundDepthM: number;
  currentLureDepthM: number;
  rigType: string | undefined;
  maxInterest: number;
  time: number;
  timeSinceCast: number;
  /** 0–1: how hard the hooked fish runs. */
  runPower: number;
  /** 0–1: how fast it swims to the angler, the line hangs. */
  slackPower: number;
  /** 0–1: strength of the hooked fish, by its weight. */
  fishStrength: number;
}

interface IRodVisualOutput {
  baseX: number;
  baseY: number;
  aimX: number;
  aimY: number;
  lineTargetX: number;
  lineTargetY: number;
  rodTension: number;
  lineSlack: number;
}

export function computeRodVisuals(input: IRodVisualInput): IRodVisualOutput {
  const {
    phase,
    isCast,
    hookX,
    hookY,
    castX,
    castY,
    floatKnot,
    canvasHeight: H,
    safeLeft,
    renderScale,
    tension,
    isSpinning,
    playerReeling,
    groundDepthM,
    currentLureDepthM,
    rigType,
    maxInterest,
    time,
    timeSinceCast,
    runPower,
    slackPower,
    fishStrength,
  } = input;

  const isCombat = phase === 'reeling';
  const minBaseX = safeLeft + 70 * renderScale;
  const baseX = isCast
    ? isCombat
      ? Math.max(minBaseX, castX - 150 * renderScale + (hookX - castX) * 0.15)
      : Math.max(minBaseX, hookX - 150 * renderScale)
    : minBaseX;
  const baseY = H;

  const aimX = isCast ? (phase === 'reeling' ? hookX : castX) : baseX;
  const aimY = isCast
    ? phase === 'reeling'
      ? hookY
      : castY
    : baseY - 100 * renderScale;

  const lineTargetX = isCast ? (floatKnot?.x ?? hookX) : baseX;
  const lineTargetY = isCast ? (floatKnot?.y ?? hookY) : baseY;

  let rodTension = 0;
  let lineSlack = 0;

  if (phase === 'reeling') {
    // The rod nods under the runs and trembles at its limit.
    const nod = (Math.sin(time * 19) + Math.sin(time * 31)) * 0.035 * runPower;
    const tremble = Math.sin(time * 70) * 0.03 * tension.strain;
    // The line sags when the fish turns back or is about to shake the hook off.
    const sag = Math.max(slackPower, tension.escapeProgress / 60);
    lineSlack = 0.6 * Math.min(1, sag);
    // On a free line the rod still holds the fish and sways as it swims.
    const sway = Math.sin(time * 2.1) + Math.sin(time * 3.4);
    const hold =
      0.06 + fishStrength * (0.12 + 0.015 * sway) * (1 - Math.min(1, sag));
    rodTension = Math.max(hold, tension.value + nod + tremble);
  } else if (phase === 'bite') {
    if (rigType === 'feeder') {
      const biteWave = Math.sin(time * 12) * 0.03;
      rodTension = 0.12 + biteWave;
      lineSlack = 0.01;
    } else {
      rodTension = tension.value;
      lineSlack = 0;
    }
  } else if (isCast && isSpinning && phase === 'waiting') {
    if (playerReeling) {
      lineSlack = 0;
      rodTension = 0.08;
    } else {
      const isOnBottom = currentLureDepthM >= groundDepthM - 0.05;
      const depthFactor = Math.min(1.0, 0.3 + (groundDepthM / 4.0) * 0.7);

      if (isOnBottom) {
        lineSlack = 0.85 * depthFactor;
      } else {
        const subtleWave = Math.sin(time * 0.9) * 0.01;
        lineSlack = 0.05 + subtleWave;
      }
      rodTension = 0;
    }
  } else if (isCast && phase === 'waiting') {
    const depthFactor = Math.min(1.0, 0.3 + (groundDepthM / 4.0) * 0.7);
    const baseSlack = rigType === 'feeder' ? 0.04 : 0.85 * depthFactor;

    const currentWave = Math.sin(time * 0.6) * 0.008;
    const nibbleJitter =
      maxInterest > 0.4 ? Math.sin(time * 900) * (maxInterest - 0.4) * 0.04 : 0;

    lineSlack = Math.max(
      0.01,
      baseSlack + currentWave - (rigType === 'feeder' ? 0 : nibbleJitter),
    );

    if (rigType === 'feeder') {
      let shakeAmount = 0;
      if (maxInterest > 0.1) {
        const freq1 = 4.0 + maxInterest * 5.0;
        const freq2 = freq1 * 0.73;

        const wave1 = Math.sin(time * freq1);
        const wave2 = Math.cos(time * freq2);

        const combinedWave = 1 + (wave1 + wave2) * 0.5;

        shakeAmount = (maxInterest - 0.1) * 0.08 * combinedWave;
      }
      rodTension = shakeAmount;
      lineSlack = Math.max(0, lineSlack - shakeAmount * 0.3);
    }
  } else if (isCast && phase === 'escaped') {
    rodTension = 0;
    lineSlack = 1.0;
  }

  if (isCast && phase === 'waiting' && timeSinceCast < 1.0) {
    const rodWhip =
      Math.exp(-timeSinceCast * 6) * Math.cos(timeSinceCast * 25) * 0.35;
    rodTension += rodWhip;
  }

  return {
    baseX,
    baseY,
    aimX,
    aimY,
    lineTargetX,
    lineTargetY,
    rodTension,
    lineSlack,
  };
}
