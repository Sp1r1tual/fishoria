import type { Container } from 'pixi.js';

import type {
  GamePhaseType,
  ILakeConfig,
  IScreenPoint,
  TimeOfDayType,
  WeatherType,
} from '@/common/types';

import { getRenderScale } from '@/game/utils/ScreenUtils';

import type { BackgroundRenderer } from '../rendering/BackgroundRenderer';
import { BirdsEffect } from './BirdsEffect';
import { DragonflyEffect } from './DragonflyEffect';
import { PredatorEffect } from './PredatorEffect';
import type { SplashEffect } from './SplashEffect';

interface IWildlifeLayers {
  far: Container;
  water: Container;
  near: Container;
}

interface IWildlifeView {
  width: number;
  height: number;
  phase: GamePhaseType;
  timeOfDay: TimeOfDayType;
  weather: WeatherType;
  rig: IScreenPoint | null;
  rodTip: IScreenPoint;
  /** Whether a dragonfly may sit on the rod. */
  isRodCalm: boolean;
  findPlace: () => IScreenPoint | null;
}

/** Birds, a dragonfly and hunting fish: all that is alive but not caught. */
export class LakeWildlife {
  private readonly background: BackgroundRenderer;
  private readonly predators: PredatorEffect;
  private readonly birds: BirdsEffect;
  private readonly dragonfly: DragonflyEffect | null;

  constructor(
    { far, water, near }: IWildlifeLayers,
    background: BackgroundRenderer,
    splashes: SplashEffect,
    { environment }: ILakeConfig,
  ) {
    this.background = background;
    this.predators = new PredatorEffect(water, (x, y, power, scale) => {
      background.addWave(x, y, 0.12 + power * 0.7);
      splashes.spawn(x, y, power, scale);
    });
    this.birds = new BirdsEffect(
      far,
      background.reflections,
      environment.birds ?? [],
      (x, y, scale) => {
        background.addWave(x, y, 0.3);
        splashes.spawn(x, y, 0.05, scale);
      },
      (x, y) => background.getBrightness(x, y),
    );
    this.dragonfly = environment.isSea
      ? null
      : new DragonflyEffect(near, (x, y) => background.addWave(x, y, 0.3));
  }

  update(deltaTime: number, view: IWildlifeView): void {
    const { width, height, phase, timeOfDay, rig, rodTip } = view;
    const { shoreY, rodTint } = this.background;
    const canFly = view.weather !== 'rain' && timeOfDay !== 'night';
    const scale = getRenderScale(width);

    this.birds.update(deltaTime, { width, height, shoreY }, canFly, rodTint);
    this.dragonfly?.update(
      deltaTime,
      {
        width,
        height,
        shoreY,
        tipX: rodTip.x,
        tipY: rodTip.y,
        scale,
        canFly,
        isCalm: view.isRodCalm,
        rigX: rig && rig.x,
      },
      rodTint,
    );
    this.predators.update(
      deltaTime,
      {
        width,
        height,
        shoreY,
        scale,
        isTwilight: timeOfDay === 'morning' || timeOfDay === 'evening',
        isQuiet: phase === 'idle' || phase === 'waiting',
        rig,
        findPlace: view.findPlace,
      },
      rodTint,
    );
  }

  clear(): void {
    this.birds.clear();
  }

  destroy(): void {
    this.predators.destroy();
    this.birds.destroy();
    this.dragonfly?.destroy();
  }
}
