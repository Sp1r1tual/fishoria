import type { Container } from 'pixi.js';

import type { ILakeConfig, WeatherType } from '@/common/types';

import { getRenderScale } from '@/game/utils/ScreenUtils';

import type { BackgroundRenderer } from '../rendering/BackgroundRenderer';
import { toLight } from '../rendering/effect-mesh';
import { createWaterTopReader } from '../rendering/lake-geometry';
import { DriftEffect } from './DriftEffect';
import { FirefliesEffect } from './FirefliesEffect';
import { MidgesEffect } from './MidgesEffect';
import { NightSky } from './NightSky';
import { QuietPlace } from './quiet-place';
import { RainEffect } from './RainEffect';
import { ShoreLights } from './ShoreLights';
import { StridersEffect } from './StridersEffect';
import { VapourEffect } from './VapourEffect';

interface INatureLayers {
  far: Container;
  near: Container;
}

const LEAF_WAVE = 0.16;

export class LakeNature {
  private readonly background: BackgroundRenderer;
  private readonly quiet = new QuietPlace();
  private readonly nightSky: NightSky;
  private readonly vapours: VapourEffect;
  private readonly lights: ShoreLights;
  private readonly rain: RainEffect;
  private readonly fireflies: FirefliesEffect | null = null;
  private readonly midges: MidgesEffect | null = null;
  private readonly drift: DriftEffect | null = null;
  private readonly striders: StridersEffect | null = null;
  private width: number;
  private height = 1;

  constructor(
    { far, near }: INatureLayers,
    background: BackgroundRenderer,
    config: ILakeConfig,
    width: number,
    rainScale = 1,
  ) {
    const { sky, shore = {}, fireflies, drift } = config.environment;
    this.background = background;
    this.width = width;
    const { reflections } = background;
    const quiet = this.quiet.uniforms;
    this.nightSky = new NightSky(far, reflections, sky);
    this.vapours = new VapourEffect(far, shore);
    this.lights = new ShoreLights(
      far,
      reflections,
      shore,
      createWaterTopReader(config),
    );
    this.rain = new RainEffect(
      far,
      width,
      rainScale,
      background.nearBank,
      quiet,
    );
    if (drift) {
      // Leaves lie only on still water, and only there striders live.
      this.striders = new StridersEffect(near, width, quiet);
      this.drift = new DriftEffect(near, drift, width, (x, y) => {
        if (drift === 'leaves') background.addWave(x, y, LEAF_WAVE);
      });
    }
    if (fireflies) {
      this.fireflies = new FirefliesEffect(
        near,
        reflections,
        fireflies,
        width,
        quiet,
      );
      this.midges = new MidgesEffect(near, width, quiet);
    }
  }

  resize(width: number, height: number): void {
    if (width === this.width && height === this.height) return;
    const { shoreY } = this.background;
    this.width = width;
    this.height = height;
    this.nightSky.resize(width, height, shoreY);
    this.vapours.resize(width, height);
    this.lights.resize(width, height);
    this.rain.resize(width, height, shoreY);
    this.fireflies?.resize(width, height, shoreY);
    this.midges?.resize(width, height, shoreY);
    this.striders?.resize(width, height, shoreY);
    this.drift?.clear();
  }

  /** `rig` is what nothing must cover or disturb. */
  update(
    dt: number,
    hour: number,
    weather: WeatherType,
    rig: { x: number; y: number } | null = null,
  ): void {
    const { nightShare, rodTint, shoreY } = this.background;
    const isRaining = weather === 'rain';
    this.quiet.update(dt, rig, getRenderScale(this.width));
    this.nightSky.update(dt, nightShare, weather === 'clear');
    this.vapours.update(dt, hour, weather, toLight(rodTint), nightShare);
    this.lights.update(dt, hour, weather);
    this.rain.update(dt, isRaining, rodTint);
    this.fireflies?.update(dt, hour, weather);
    this.midges?.update(dt, hour, weather);
    this.striders?.update(dt, hour, weather, toLight(rodTint));
    this.drift?.update(
      dt,
      { width: this.width, height: this.height, shoreY, rig },
      !isRaining,
      rodTint,
    );
  }

  destroy(): void {
    this.nightSky.destroy();
    this.vapours.destroy();
    this.lights.destroy();
    this.rain.destroy();
    this.fireflies?.destroy();
    this.midges?.destroy();
    this.striders?.destroy();
    this.drift?.destroy();
  }
}
