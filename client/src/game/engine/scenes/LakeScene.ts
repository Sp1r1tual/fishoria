import { Application, Container, Assets, Graphics, BlurFilter } from 'pixi.js';

import type {
  IScene,
  TimeOfDayType,
  ILakeConfig,
  BaitTypeType,
  IRodConfig,
  IHookConfig,
  ILineConfig,
  IReelConfig,
  IGroundbaitConfig,
  IThrownGroundbait,
  ITensionState,
  GamePhaseType,
  ILakeSceneCallbacks,
  IUpdateContext,
  WeatherType,
  RetrieveSpeedType,
  SceneHintType,
} from '@/common/types';

import { SectorSystem } from '../systems/SectorSystem';
import { DepthSystem } from '../systems/DepthSystem';
import { RodEntity } from '../entities/RodEntity';
import { FloatEntity } from '../entities/FloatEntity';
import { HookEntity } from '../entities/HookEntity';
import { FishShadow } from '../entities/FishShadow';
import { DebugLayer } from '../debug/DebugLayer';
import { BackgroundRenderer } from '../rendering/BackgroundRenderer';
import {
  releaseBackgrounds,
  retainBackgrounds,
} from '../rendering/background-textures';
import { GroundbaitEffect } from '../effects/GroundbaitEffect';
import { BubbleEffect } from '../effects/BubbleEffect';
import { PredatorEffect } from '../effects/PredatorEffect';
import { SplashEffect } from '../effects/SplashEffect';
import { BirdsEffect } from '../effects/BirdsEffect';
import { DragonflyEffect } from '../effects/DragonflyEffect';
import { InputHandler } from '../input/InputHandler';
import { validateCast } from '@/game/domain/mechanics/CastingSystem';
import { detectSectorBite } from '@/game/domain/mechanics/SectorBiteDetection';
import { LureFollower } from '@/game/domain/mechanics/LureFollower';
import { updateSpinningLure } from '@/game/domain/mechanics/SpinningLureSystem';
import { updateReelingPhase } from '@/game/domain/mechanics/ReelingSession';
import { createTension } from '@/game/domain/mechanics/TensionSystem';
import { computeRodVisuals } from '../rendering/RodVisualState';
import { Fish } from '@/game/domain/fish/Fish';
import {
  getHeading,
  getRunPower,
  getSlackPower,
  getStrength,
  isTakingLine,
} from '@/game/domain/fish/FishFight';
import { FISH_STATES } from '@/game/domain/fish/FishState';
import { TimeManager } from '@/game/managers/TimeManager';
import { WeatherLayer } from '../effects/WeatherLayer';
import { GameEvents } from '../GameEvents';
import { SnagMechanic } from '@/game/domain/mechanics/SnagMechanic';
import {
  getRenderScale,
  getBubbleScale,
  isTablet,
} from '@/game/utils/ScreenUtils';

import {
  FISH_SPECIES,
  GROUNDBAITS,
  EARLY_HOOK,
  SCENE_TIMING,
  BITE_DETECTION,
} from '@/common/configs/game';

/** Speed of the rod's move to a new cast: most of the way in 0.2 s. */
const ROD_GLIDE_PER_SEC = 12;

/**
 * After the splash of a cast the water closes over the hole and sends a second
 * wave: seconds and shares of the first one.
 */
const CAST_WAVES = [
  [0, 1],
  [0.42, 0.5],
];

/** Seconds between the rings a running fish leaves on the water. */
const RUN_RIPPLE_SEC = 0.16;

interface ISyncStateData {
  lakeId?: string | null;
  rodConfig?: IRodConfig | null;
  reelConfig?: IReelConfig | null;
  lineConfig?: ILineConfig | null;
  hookConfig?: IHookConfig | null;
  activeBait?: BaitTypeType;
  baitName?: string;
  hasBait?: boolean;
  baseDepth?: number;
  equippedRodUid?: string | null;
  equippedReelUid?: string | null;
  equippedLineUid?: string | null;
  equippedHookUid?: string | null;
}

export class LakeScene implements IScene {
  private stage!: Container;
  private app!: Application;
  private fishLayer!: Container;
  private uiLayer!: Container;

  private bgRenderer!: BackgroundRenderer;
  private sectorSystem!: SectorSystem;
  private depthSystem!: DepthSystem;
  private rod!: RodEntity;
  private hook!: HookEntity;
  private float!: FloatEntity;
  private debugLayer!: DebugLayer;
  private inputHandler!: InputHandler;

  private phase: GamePhaseType = 'idle';
  private hookedFish: Fish | null = null;
  private potentialBiter: Fish | null = null;
  private tension: ITensionState = createTension();
  private playerReeling = false;
  private playerRelaxing = false;

  private hookX = 0;
  private hookY = 0;
  private hookDepthM = 1.0;
  private timeSinceCast = 0;
  private timeOfDay: TimeOfDayType = 'day';
  private activeBait: BaitTypeType = 'worm';
  private activeBaitName = 'Worm';
  private totalTime = 0;
  private castX = 0;
  private castY = 0;
  private groundDepthM = 1.0;
  private currentLureDepthM = 0.0;
  private baitAvailable = true;
  private smoothedTension = 0;
  private smoothedSlack = 0.8;
  /** Null: the rod takes its place at once (first frame, resize). */
  private rodBaseX: number | null = null;
  private smoothedInterest = 0;
  private snagMechanic = new SnagMechanic();
  private lastW = 0;
  private lastH = 0;
  private weatherLayer!: WeatherLayer;
  private weather: WeatherType = 'clear';
  private groundbaitEffect!: GroundbaitEffect;
  private bubbleEffect!: BubbleEffect;
  private splashEffect!: SplashEffect;
  private predatorEffect!: PredatorEffect;
  private fishShadow!: FishShadow;
  private birdsEffect!: BirdsEffect;
  private dragonflyEffect!: DragonflyEffect;
  private strikeHintGfx!: Graphics;
  private allowedAreaBounds = { minY: 0, maxY: 1 };

  private config: ILakeConfig;
  private callbacks: ILakeSceneCallbacks;
  private timeMode: 'real' | 'game';

  private rodConfig: IRodConfig | null = null;
  private reelConfig: IReelConfig | null = null;
  private lineConfig: ILineConfig | null = null;
  private hookConfig: IHookConfig | null = null;

  private thrownGroundbait: IThrownGroundbait | null = null;

  private accumRodWear = 0;
  private accumReelWear = 0;
  private debugActive = false;
  private echoSounderActive = false;
  private isGearReady = false;
  private uiUpdateTimer = 0;
  private lastEmittedDepth = -1;
  private lastEmittedInterest = -1;

  private currentRetrieveSpeed: RetrieveSpeedType = 'normal';
  private activeFollower: LureFollower | null = null;
  private targetInterest = 0;
  /** Seconds the bait has been lying where nobody takes it. */
  private silentSec = 0;
  private wasRunning = false;
  private runRippleTimer = 0;

  private castDistanceM = 0;
  private availableLineM = 100;
  private safeLeft = 0;

  private resetDelayTimer: ReturnType<typeof setTimeout> | null = null;
  private biteUpdateTimer = 0;
  private lastBiteTimestamp = 0;
  private strikePulsePhase = 0;

  private updateCtx: Partial<IUpdateContext> = {};
  private backgroundUrls: string[] = [];

  constructor(
    config: ILakeConfig,
    callbacks: ILakeSceneCallbacks,
    timeMode: 'real' | 'game',
  ) {
    this.config = config;
    this.callbacks = callbacks;
    this.timeMode = timeMode;
  }

  // ─── Init ──────────────────────────────────────────────────────────────────
  async init(stage: Container, app: Application): Promise<void> {
    this.stage = stage;
    this.app = app;

    this.updateTimeOfDay();

    const bgUrls = [
      ...new Set(
        Object.values(this.config.timeOfDayConfig).map((t) => t.bgImageUrl),
      ),
    ];
    const bgUrl = this.config.timeOfDayConfig[this.timeOfDay].bgImageUrl;

    retainBackgrounds(bgUrls);
    try {
      await Assets.load(bgUrl);
    } catch (error) {
      releaseBackgrounds(bgUrls);
      throw error;
    }
    this.backgroundUrls = bgUrls;

    // The other picture is needed only when the day ends. If it does not
    // load now, BackgroundRenderer tries again then.
    Assets.load(bgUrls.filter((url) => url !== bgUrl)).catch(() => {});

    // The catch popup shows the fish: its picture should be there by then.
    // Only the browser's cache is filled, the scene itself draws no fish.
    for (const { speciesId } of this.config.fishSpawns.species || []) {
      const imageUrl = FISH_SPECIES[speciesId]?.imageUrl;
      if (imageUrl) new Image().src = imageUrl;
    }

    const bgLayer = new Container();
    this.fishLayer = new Container();
    this.uiLayer = new Container();
    this.strikeHintGfx = new Graphics();
    this.uiLayer.addChild(this.strikeHintGfx);

    stage.addChild(bgLayer);
    stage.addChild(this.fishLayer);
    stage.addChild(this.uiLayer);

    this.bgRenderer = new BackgroundRenderer(bgLayer, this.config);
    this.bgRenderer.setBackgroundTexture(bgUrl);

    this.fishShadow = new FishShadow(this.bgRenderer.underwater);
    this.splashEffect = new SplashEffect(this.fishLayer, (x, y, strength) =>
      this.bgRenderer.addWave(x, y, strength),
    );
    this.predatorEffect = new PredatorEffect(
      this.fishLayer,
      (x, y, power, scale) => {
        this.bgRenderer.addWave(x, y, 0.12 + power * 0.7);
        this.splashEffect.spawn(x, y, power, scale);
      },
    );

    const W = app.screen.width;
    const H = app.screen.height;

    this.drawStrikeHint(W, H);

    this.depthSystem = new DepthSystem(this.config.depthMap);
    this.sectorSystem = new SectorSystem(
      this.config.fishSpawns,
      this.config.allowedCastArea,
      (nx, ny) => {
        let minY = this.config.environment.waterBoundaryY;
        let maxY = 1.0;
        if (
          this.config.allowedCastArea.type === 'polygon' &&
          this.config.allowedCastArea.points
        ) {
          const ys = this.config.allowedCastArea.points.map((p) => p.y);
          minY = Math.min(...ys);
          maxY = Math.max(...ys);
        }
        const localNy = (ny - minY) / (maxY - minY);
        return this.depthSystem.getDepthAt(
          nx,
          Math.max(0, Math.min(1, localNy)),
        );
      },
      W,
      H,
      50,
    );

    this.updateAllowedAreaBounds();

    this.debugLayer = new DebugLayer(
      this.uiLayer,
      this.app,
      this.depthSystem,
      this.sectorSystem,
      this.config,
    );

    this.rod = new RodEntity(this.uiLayer);
    if (this.rodConfig) this.rod.setModel(this.rodConfig.id);

    this.bubbleEffect = new BubbleEffect(this.fishLayer, (x, y, size) => {
      // Under the rain nobody would see one more ring.
      if (this.weather === 'rain') return;
      this.bgRenderer.addWave(x, y, 0.04 + size * 0.08);
    });
    this.hook = new HookEntity(this.fishLayer);
    this.float = new FloatEntity(
      this.fishLayer,
      this.bgRenderer.reflections,
      (x, y, strength) => this.bgRenderer.addWave(x, y, strength),
    );

    this.weatherLayer = new WeatherLayer(this.stage, app);
    this.groundbaitEffect = new GroundbaitEffect(this.stage);
    this.birdsEffect = new BirdsEffect(
      bgLayer,
      this.bgRenderer.reflections,
      this.config.environment.birds ?? [],
      (x, y, scale) => {
        this.bgRenderer.addWave(x, y, 0.3);
        this.splashEffect.spawn(x, y, 0.05, scale);
      },
    );
    this.dragonflyEffect = new DragonflyEffect(this.uiLayer, (x, y) =>
      this.bgRenderer.addWave(x, y, 0.3),
    );

    this.hookX = W / 2;
    this.hookY = H / 2;
    this.lastW = W;
    this.lastH = H;

    this.bgRenderer.drawBackground(W, H, this.timeOfDay, this.weather);
    this.bgRenderer.drawObstacles(W, H);

    this.inputHandler = new InputHandler(
      app.canvas as HTMLCanvasElement,
      app,
      (pixel) => this.cast(pixel),
      () => {
        this.hookFishExternal();
      },
      () => {
        this.setPlayerReeling(true);
      },
      () => {
        this.setPlayerReeling(false);
      },
      () => {
        this.playerRelaxing = true;
      },
      () => {
        this.playerRelaxing = false;
      },
      () => this.resetCast(),
      () => this.toggleDebug(),
      (speedIdx) => {
        const levels: RetrieveSpeedType[] = ['slow', 'normal', 'fast'];
        this.currentRetrieveSpeed = levels[speedIdx - 1];
        GameEvents.emit('retrieveSpeed', this.currentRetrieveSpeed);
        if (this.debugActive) {
          console.log(
            `[DEBUG] RETRIEVE SPEED: ${this.currentRetrieveSpeed.toUpperCase()}`,
          );
        }
      },
      () => this.phase,
      () => this.hookConfig?.rigType === 'spinning',
    );

    this.callbacks.onTimeOfDayChange?.(this.timeOfDay);
  }

  // ─── Gear ──────────────────────────────────────────────────────────────────
  setGear(
    rod: IRodConfig | null,
    reel: IReelConfig | null,
    line: ILineConfig | null,
    hook: IHookConfig | null,
  ): void {
    this.rodConfig = rod;
    this.reelConfig = reel;
    this.lineConfig = line;
    this.hookConfig = hook;

    let isVisible = !!(
      rod &&
      reel &&
      line &&
      hook &&
      !rod.isBroken &&
      !reel.isBroken
    );

    if (rod && hook) {
      if (rod.rodCategory === 'spinning' && hook.rigType !== 'spinning')
        isVisible = false;
      if (rod.rodCategory !== 'spinning' && hook.rigType === 'spinning')
        isVisible = false;
    }

    this.isGearReady = isVisible;
    if (this.rod) {
      this.rod.setVisible(isVisible);
      if (rod) this.rod.setModel(rod.id);
    }

    if (this.hookConfig?.rigType === 'float') {
      this.callbacks.onDepthChange(this.hookDepthM);
    }
  }

  // ─── Time of Day ───────────────────────────────────────────────────────────
  private updateTimeOfDay(): boolean {
    const newTimeOfDay = TimeManager.getTimeOfDay(this.timeMode);

    if (this.timeOfDay !== newTimeOfDay) {
      this.timeOfDay = newTimeOfDay;
      this.callbacks.onTimeOfDayChange?.(this.timeOfDay);
      return true;
    }
    return false;
  }

  // ─── Debug ─────────────────────────────────────────────────────────────────
  toggleDebug(): void {
    this.debugActive = !this.debugActive;
    this.updateLayerVisibility();
    this.callbacks.onDebugToggle?.(this.debugActive);
    GameEvents.emit('debug', this.debugActive);
  }

  isDebugVisible(): boolean {
    return this.debugActive;
  }

  getPhase(): GamePhaseType {
    return this.phase;
  }

  // ─── Echo Sounder ─────────────────────────────────────────────────────────
  toggleEchoSounder(): void {
    this.echoSounderActive = !this.echoSounderActive;
    this.updateLayerVisibility();
    this.callbacks.onEchoSounderToggle?.(this.echoSounderActive);
    GameEvents.emit('echoSounder', this.echoSounderActive);
  }

  isEchoSounderVisible(): boolean {
    return this.echoSounderActive;
  }

  private updateLayerVisibility(): void {
    const isVisible = this.debugActive || this.echoSounderActive;
    this.debugLayer.setVisible(isVisible, this.debugActive);
    this.debugLayer.setLabelsVisible(this.debugActive);
    this.bgRenderer.setDebugVisible(this.debugActive);
  }

  /** Left screen inset in CSS px (the notch in landscape). */
  setSafeAreaLeft(px: number): void {
    this.safeLeft = px;
  }

  setAvailableLineLength(meters: number): void {
    this.availableLineM = meters;
  }

  private cast(pixel: { x: number; y: number }): void {
    const isSpinning = this.hookConfig?.rigType === 'spinning';

    if (!this.isGearReady) {
      this.callbacks.onCastError?.('error.gear_incomplete');
      return;
    }

    if (!isSpinning && !this.baitAvailable) {
      this.callbacks.onCastError?.('error.no_bait');
      return;
    }

    if (this.availableLineM < 100) {
      this.callbacks.onCastError?.('error.low_line');
    }

    if (this.phase !== 'idle') {
      this.flushGearWear();
      const shouldAbort = this.callbacks.onResetCast?.(this.phase);
      const isSnagged = this.resetCast(true);
      if (shouldAbort || isSnagged) return;
    } else {
      this.resetCast(true);
    }

    const W = this.app.screen.width;
    const H = this.app.screen.height;

    const target = validateCast(
      pixel,
      W,
      H,
      this.config.allowedCastArea,
      this.config.environment.waterBoundaryY,
    );
    if (!target) {
      this.callbacks.onPhaseChange('idle');
      return;
    }

    const waterY = H * this.config.environment.waterBoundaryY;
    const waterHeight = Math.max(1, H - waterY);

    const shoreY = H;
    const rawDistanceFraction = Math.max(
      0,
      Math.min(1, (shoreY - target.pixelY) / waterHeight),
    );
    let castDistanceM = rawDistanceFraction * 100;

    if (castDistanceM > this.availableLineM) {
      castDistanceM = this.availableLineM;
      const clampedFraction = castDistanceM / 100;
      target.pixelY = shoreY - clampedFraction * waterHeight;
    }
    this.castDistanceM = castDistanceM;

    this.castX = target.pixelX;
    this.castY = target.pixelY;
    this.hookX = this.castX;
    this.hookY = this.castY;

    this.groundDepthM = this.getGroundDepthAt(this.hookX, this.hookY);

    if (this.hookConfig?.rigType === 'feeder') {
      this.hookDepthM = this.groundDepthM;
      this.callbacks.onDepthChange(this.hookDepthM);
    }

    this.phase = 'waiting';
    this.timeSinceCast = 0;
    this.silentSec = 0;
    this.biteUpdateTimer = 0;
    this.targetInterest = 0;
    this.currentLureDepthM = 0.0;

    // A float lands softer than a feeder or a lure.
    const power = this.hookConfig?.rigType === 'float' ? 0.7 : 1;
    for (const [delay, share] of CAST_WAVES) {
      this.bgRenderer.addWave(this.hookX, this.hookY, power * share, delay);
    }
    this.splashEffect.spawn(
      this.hookX,
      this.hookY,
      power * 0.35,
      getRenderScale(W),
    );

    this.callbacks.onCast?.();
    this.callbacks.onPhaseChange(this.phase);
  }

  private hookFish(): void {
    if (!this.hookedFish) return;

    const hookChance = this.hookConfig?.quality ?? 0.5;

    if (Math.random() > hookChance) {
      this.phase = 'escaped';
      this.callbacks.onPhaseChange(this.phase, false);
      this.scheduleReset(SCENE_TIMING.escapedResetDelay);
      return;
    }

    this.hookedFish.setState(FISH_STATES.Hooked);
    this.phase = 'reeling';

    this.tension = createTension();
    this.wasRunning = false;
    this.callbacks.onHookFish?.();
    this.callbacks.onPhaseChange(this.phase);
  }

  setActiveBait(
    bait: BaitTypeType,
    baitName: string,
    isAvailable: boolean,
  ): void {
    if (this.phase !== 'idle' && this.activeBait !== bait) this.resetCast();
    this.activeBait = bait;
    this.activeBaitName = baitName;
    this.baitAvailable = isAvailable;

    this.setGear(
      this.rodConfig,
      this.reelConfig,
      this.lineConfig,
      this.hookConfig,
    );
  }

  /** The mix in the water; one left on another lake does nothing here. */
  setThrownGroundbait(thrown: IThrownGroundbait | null): void {
    this.thrownGroundbait = thrown?.lakeId === this.config.id ? thrown : null;
  }

  /** Only the splash: what it does is set by setThrownGroundbait. */
  public playGroundbaitThrow(): void {
    const W = this.app.screen.width;
    const H = this.app.screen.height;
    this.groundbaitEffect.spawn(W, H);
    this.bubbleEffect.spawn(W / 2, H * 0.85, 12, 1.5);
    this.bgRenderer.addWave(W / 2, H * 0.85, 0.8);
  }

  setBaseDepth(depth: number): void {
    this.hookDepthM = depth / 100;
    if (this.hookConfig?.rigType === 'float') {
      this.callbacks.onDepthChange(this.hookDepthM);
    }
  }

  syncWithState(data: ISyncStateData): void {
    if (data.rodConfig !== undefined) this.rodConfig = data.rodConfig;
    if (data.reelConfig !== undefined) this.reelConfig = data.reelConfig;
    if (data.lineConfig !== undefined) this.lineConfig = data.lineConfig;
    if (data.hookConfig !== undefined) this.hookConfig = data.hookConfig;

    if (data.activeBait) {
      if (this.phase !== 'idle' && this.activeBait !== data.activeBait) {
        console.warn(
          `Bait changed mid-phase from ${this.activeBait} to ${data.activeBait}. Resetting cast.`,
        );
        this.resetCast();
      }
      this.activeBait = data.activeBait;
      this.activeBaitName = data.baitName || data.activeBait;
      this.baitAvailable = data.hasBait ?? true;
    }

    if (data.baseDepth !== undefined) {
      this.hookDepthM = data.baseDepth / 100;
    }

    this.setGear(
      this.rodConfig,
      this.reelConfig,
      this.lineConfig,
      this.hookConfig,
    );
  }

  setWeather(type: WeatherType): void {
    this.weather = type;
    if (this.weatherLayer) {
      this.weatherLayer.setWeather(type);
    }
    if (this.bgRenderer && this.app) {
      const W = this.app.screen.width;
      const H = this.app.screen.height;
      this.bgRenderer.drawBackground(W, H, this.timeOfDay, type);
    }
  }

  /** Only the player holds the reel and lets it go, never the game. */
  setPlayerReeling(v: boolean): void {
    this.playerReeling = v;
    this.callbacks.onPlayerReeling?.(v);
  }

  setRetrieveSpeed(speed: RetrieveSpeedType): void {
    this.currentRetrieveSpeed = speed;
  }

  hookFishExternal(): void {
    if (this.phase === 'bite') {
      this.hookFish();
    } else if (this.phase === 'waiting') {
      this.tryEarlyHook();
    }
  }

  private tryEarlyHook(): void {
    let bestFish: Fish | null = null;
    let maxInterest = 0;

    if (
      this.activeFollower &&
      this.activeFollower.interest > EARLY_HOOK.minInterest
    ) {
      maxInterest = this.activeFollower.interest;

      const config = FISH_SPECIES[this.activeFollower.speciesId];
      if (config) {
        // Early strikes land a 1–2 kg fish, but never outside what the
        // species can weigh (the server rejects heavier catches).
        const { min, max } = config.weightRange;
        const clamp = (w: number) => Math.min(max, Math.max(min, w));
        bestFish = new Fish(config, this.hookX, this.hookY, {
          min: clamp(1),
          max: clamp(2),
        });
        bestFish.interestLevel = maxInterest;
        bestFish.setState(FISH_STATES.Interested);
      }
    }

    if (bestFish) {
      const earlyStrikeChance = Math.max(
        0,
        (maxInterest - EARLY_HOOK.minInterest) * EARLY_HOOK.chanceMultiplier,
      );

      if (Math.random() < earlyStrikeChance) {
        bestFish.generateWeight();
        this.hookedFish = bestFish;
        this.hookFish();
      } else {
        bestFish.setState(FISH_STATES.Escaping);
        bestFish.interestLevel = 0;
        bestFish.hasLostInterest = true;

        this.phase = 'escaped';
        this.callbacks.onPhaseChange(this.phase, false, true);
        this.scheduleReset(SCENE_TIMING.escapedResetDelay);
      }
    } else {
      this.resetCast();
    }
  }

  /** Hands wear accumulated below the flush threshold to the callbacks. */
  private flushGearWear(): void {
    if (this.accumRodWear > 0 || this.accumReelWear > 0) {
      this.callbacks.onGearDamaged?.(this.accumRodWear, this.accumReelWear);
      this.accumRodWear = 0;
      this.accumReelWear = 0;
    }
  }

  resetCast(suppressPhaseEvent = false): boolean {
    if (!suppressPhaseEvent) {
      // Flush first, so onResetCast sees all the wear of this cast.
      this.flushGearWear();
      this.callbacks.onResetCast?.(this.phase);
    }
    this.clearResetTimer();

    if (
      (this.phase === 'waiting' || this.phase === 'bite') &&
      this.isBaitOnBottom()
    ) {
      if (this.snagMechanic.checkStaticSnag(this.hookConfig?.rigType, true)) {
        this.phase = 'snagged';
        this.callbacks.onPhaseChange(this.phase);
        this.callbacks.onSnagStart?.();
        return true;
      }
    }

    this.phase = 'idle';

    const W = this.app.renderer.width;
    const H = this.app.renderer.height;
    this.hookX = W / 2;
    this.hookY = H / 2;
    this.castX = this.hookX;
    this.castY = this.hookY;
    this.currentLureDepthM = 0;

    this.activeFollower = null;
    this.hookedFish = null;
    this.potentialBiter = null;
    this.playerRelaxing = false;
    this.tension = createTension();
    this.callbacks.onTensionChange(0, false, false, 0, false, 0);
    if (!suppressPhaseEvent) {
      this.callbacks.onPhaseChange(this.phase);
    }
    this.smoothedInterest = 0;
    this.targetInterest = 0;
    this.callbacks.onBiteProgress(0);
    this.callbacks.onLureDepthChange?.(0, 0);
    GameEvents.emit('lureDepth', {
      depth: 0,
      groundDepth: 0,
      x: W / 2,
      canvasWidth: W,
    });
    this.biteUpdateTimer = 0;
    this.snagMechanic.reset();

    this.flushGearWear();
    return false;
  }

  isBaitOnBottom(): boolean {
    const depth =
      this.hookConfig?.rigType === 'spinning'
        ? this.currentLureDepthM
        : this.hookDepthM;
    return depth >= this.groundDepthM - SCENE_TIMING.bottomDetectionTolerance;
  }

  completeSnag(success: boolean): void {
    if (success) {
      this.resetCast();
    } else {
      this.phase = 'broken';
      this.callbacks.onPhaseChange(this.phase);
      this.scheduleReset(SCENE_TIMING.brokenResetDelay);
    }
    // onSnagEnd(false) also takes the lost tackle: do not call onLineBroke.
    this.callbacks.onSnagEnd?.(success);
  }

  private clearResetTimer(): void {
    if (this.resetDelayTimer !== null) {
      clearTimeout(this.resetDelayTimer);
      this.resetDelayTimer = null;
    }
  }

  private scheduleReset(delayMs: number): void {
    this.clearResetTimer();
    this.resetDelayTimer = setTimeout(() => {
      this.resetDelayTimer = null;
      this.resetCast();
    }, delayMs);
  }

  // ─── Update ────────────────────────────────────────────────────────────────
  update(deltaTime: number): void {
    const isCast = this.phase !== 'idle';
    const W = this.app.screen.width;
    const H = this.app.screen.height;

    this.expireGroundbait();

    this.updateCtx.deltaTime = deltaTime;

    this.timeSinceCast += deltaTime;

    if (this.updateTimeOfDay()) {
      const bgUrl = this.config.timeOfDayConfig[this.timeOfDay].bgImageUrl;
      this.bgRenderer.setBackgroundTexture(bgUrl);
      this.bgRenderer.drawBackground(W, H, this.timeOfDay, this.weather);
    }

    const isFishHookedOrBiting =
      this.phase === 'bite' || this.phase === 'reeling';

    if (this.debugLayer.isVisible()) {
      this.debugLayer.setEnv(
        this.timeOfDay,
        this.weather,
        this.getWorkingGroundbait(),
        this.hookConfig?.rigType,
        this.activeBait,
      );
      this.debugLayer.update(deltaTime);
    }
    this.debugLayer.updateSnag(
      isFishHookedOrBiting ? 0 : this.snagMechanic.getSnagProgress(),
      this.hookX,
      this.hookY,
      isCast,
    );

    this.updateStrikeHint();
    this.weatherLayer.update(deltaTime, this.timeOfDay);
    const now = TimeManager.getTime(this.timeMode);
    this.bgRenderer.update(
      deltaTime,
      now.getUTCHours() + now.getUTCMinutes() / 60,
    );
    this.splashEffect.update(deltaTime);

    let maxInterest = 0;

    const isSpinning = this.hookConfig?.rigType === 'spinning';
    if (
      isCast &&
      this.phase === 'waiting' &&
      (isSpinning || this.timeSinceCast > 1.2)
    ) {
      maxInterest = this.updateWaitingPhase(W, H, deltaTime);
    } else if (this.phase === 'bite' && this.hookedFish) {
      this.updateBitePhase();
    } else if (this.phase === 'reeling' && this.hookedFish) {
      this.updateReelingPhaseVisuals(W, H, deltaTime);
    }

    this.totalTime += deltaTime;

    if (this.totalTime > 6283.185) this.totalTime -= 6283.185;

    this.groundbaitEffect.update(deltaTime);
    const bubbleScale = getBubbleScale(W);
    this.bubbleEffect.update(deltaTime, bubbleScale, this.bgRenderer.sceneTint);
    this.updateWildlife(deltaTime, W, H, maxInterest);

    const waterY = H * this.config.environment.waterBoundaryY;
    const waterHeight = Math.max(1, H - waterY);

    if (isCast) {
      let bubbleChance = 0;

      const bottomFeeders = [
        'carp',
        'crucian',
        'bream',
        'tench',
        'catfish',
        'american_catfish',
        'weatherfish',
        'crayfish',
        'gudgeon',
        'silver_carp',
      ];
      if (
        this.potentialBiter &&
        bottomFeeders.includes(this.potentialBiter.config.id)
      ) {
        bubbleChance += deltaTime * 1.5;
      }

      if (bubbleChance > 0 && Math.random() < bubbleChance) {
        const perspectiveScale =
          0.55 +
          0.3 * Math.max(0, Math.min(1, (this.hookY - waterY) / waterHeight));
        this.bubbleEffect.spawn(this.hookX, this.hookY, 1, perspectiveScale);
      }
    }

    // The rings of the rain are in the shader, here are only its bubbles.
    const isRaining = this.weather === 'rain';
    const ambientRate = isRaining ? 12.0 : 0.7;

    if (Math.random() < deltaTime * ambientRate) {
      const pos = this.sectorSystem.getRandomAllowedPosition();
      if (pos) {
        const spawnX = pos.x * W;
        const spawnY = pos.y * H;

        const perspectiveScale =
          0.25 +
          0.5 * Math.max(0, Math.min(1, (spawnY - waterY) / waterHeight));

        this.bubbleEffect.spawn(
          spawnX,
          spawnY,
          isRaining ? 1 : 1 + Math.floor(Math.random() * 3),
          perspectiveScale,
        );
      }
    }

    const renderScale = getRenderScale(W);
    const perspectiveScale =
      0.55 +
      0.3 * Math.max(0, Math.min(1, (this.hookY - waterY) / waterHeight));

    this.hook.update({
      x: this.hookX,
      y: this.hookY,
      baitName: this.activeBaitName,
      isCast,
      phase: this.phase,
      groundDepthM: this.groundDepthM,
      scale: perspectiveScale * renderScale,
      rigType: this.hookConfig?.rigType,
      currentDepthM:
        this.hookConfig?.rigType === 'spinning'
          ? this.currentLureDepthM
          : Math.min(this.hookDepthM, this.groundDepthM),
      debugActive: this.debugActive,
      escapeProgress: this.tension.escapeProgress,
      isSmall: isTablet(W),
    });

    const isFloatOut =
      this.hookConfig?.rigType === 'float' &&
      isCast &&
      !['reeling', 'caught', 'broken'].includes(this.phase);
    this.float.update(
      isFloatOut
        ? {
            x: this.hookX,
            y: this.hookY,
            scale: perspectiveScale * renderScale,
            isBite: this.phase === 'bite',
            interest: this.phase === 'waiting' ? maxInterest : 0,
            isLoose: this.hookDepthM > this.groundDepthM,
            timeSinceCast: this.timeSinceCast,
            time: this.totalTime,
          }
        : null,
      deltaTime,
      this.bgRenderer.sceneTint,
    );

    const fish = this.phase === 'reeling' ? this.hookedFish : null;
    const fight = fish?.fight;
    this.fishShadow.update(
      fish && !fish.isTrash
        ? {
            x: this.hookX,
            y: this.hookY,
            weight: fish.weight,
            shoreDistance: Math.max(
              0,
              Math.min(1, (H - this.hookY) / waterHeight),
            ),
            runPower: fish.fight.drive,
            heading: getHeading(fish.fight),
            scale: perspectiveScale * renderScale,
          }
        : null,
      this.phase === 'escaped' || this.phase === 'broken',
      deltaTime,
      this.bgRenderer.sceneTint,
    );

    const rodVisuals = computeRodVisuals({
      phase: this.phase,
      isCast,
      hookX: this.hookX,
      hookY: this.hookY,
      castX: this.castX,
      castY: this.castY,
      floatKnot: isFloatOut ? this.float.knot : null,
      canvasWidth: W,
      canvasHeight: H,
      safeLeft: this.safeLeft,
      renderScale,
      tension: this.tension,
      isSpinning: this.hookConfig?.rigType === 'spinning',
      playerReeling: this.playerReeling,
      groundDepthM: this.groundDepthM,
      currentLureDepthM: this.currentLureDepthM,
      rigType: this.hookConfig?.rigType,
      maxInterest,
      time: this.totalTime,
      timeSinceCast: this.timeSinceCast,
      runPower: fight ? getRunPower(fight) : 0,
      slackPower: fight ? getSlackPower(fight) * (1 - fight.reelPower) : 0,
      fishStrength: fish && !fish.isTrash ? getStrength(fish.weight) : 0,
    });

    const lerpT = 1 - Math.pow(0.001, deltaTime);
    this.smoothedTension +=
      (rodVisuals.rodTension - this.smoothedTension) * Math.min(1, lerpT * 4.0);
    // It sinks slowly after a cast, and at once when a hooked fish turns back.
    const sinkSpeed = fish ? 1.2 : 0.2;
    const slackSpeed =
      rodVisuals.lineSlack > this.smoothedSlack ? sinkSpeed : 2.5;
    this.smoothedSlack +=
      (rodVisuals.lineSlack - this.smoothedSlack) *
      Math.min(1, lerpT * slackSpeed);

    // On a cast and after it the rod glides to its new place.
    const rodShift = rodVisuals.baseX - (this.rodBaseX ?? rodVisuals.baseX);
    this.rodBaseX =
      Math.abs(rodShift) < 0.5
        ? rodVisuals.baseX
        : rodVisuals.baseX -
          rodShift * Math.exp(-deltaTime * ROD_GLIDE_PER_SEC);

    this.rod.setTint(this.bgRenderer.rodTint);
    this.rod.update(
      this.rodBaseX,
      rodVisuals.baseY,
      // An idle rod stands straight: it aims at its own base.
      isCast ? rodVisuals.aimX : this.rodBaseX,
      rodVisuals.aimY,
      rodVisuals.lineTargetX,
      rodVisuals.lineTargetY,
      this.smoothedTension,
      this.smoothedSlack,
      isCast,
      renderScale,
    );
  }

  /** Birds and the dragonfly: they live their life next to the angler. */
  private updateWildlife(
    deltaTime: number,
    W: number,
    H: number,
    maxInterest: number,
  ): void {
    const { shoreY, sceneTint, rodTint } = this.bgRenderer;
    const canFly = this.weather !== 'rain' && this.timeOfDay !== 'night';
    const isRodCalm =
      this.phase === 'idle' ||
      (this.phase === 'waiting' && maxInterest < 0.2 && !this.playerReeling);

    this.birdsEffect.update(
      deltaTime,
      { width: W, height: H, shoreY },
      canFly,
      sceneTint,
    );
    this.dragonflyEffect.update(
      deltaTime,
      {
        width: W,
        height: H,
        shoreY,
        tipX: this.rod.tipX || this.hookX + 20,
        tipY: this.rod.tipY || this.hookY - 100,
        scale: getRenderScale(W),
        canFly,
        // A spinning rod never stays still.
        isCalm: isRodCalm && this.hookConfig?.rigType !== 'spinning',
      },
      rodTint,
    );
    this.predatorEffect.update(
      deltaTime,
      {
        width: W,
        height: H,
        shoreY,
        scale: getRenderScale(W),
        isTwilight:
          this.timeOfDay === 'morning' || this.timeOfDay === 'evening',
        isQuiet: this.phase === 'idle' || this.phase === 'waiting',
        rig: this.phase === 'idle' ? null : { x: this.hookX, y: this.hookY },
        findPlace: () => {
          const place = this.sectorSystem.getRandomAllowedPosition();
          return place && { x: place.x * W, y: place.y * H };
        },
      },
      sceneTint,
    );
  }

  // ─── Resize ────────────────────────────────────────────────────────────────
  resize(newW: number, newH: number): void {
    const oldW = this.lastW || newW;
    const oldH = this.lastH || newH;
    if (oldW === newW && oldH === newH) return;

    this.drawStrikeHint(newW, newH);

    const oldWaterY = oldH * this.config.environment.waterBoundaryY;
    const oldWaterHeight = Math.max(1, oldH - oldWaterY);
    const newWaterY = newH * this.config.environment.waterBoundaryY;
    const newWaterHeight = Math.max(1, newH - newWaterY);

    const normX = this.hookX / oldW;
    const normY = (this.hookY - oldWaterY) / oldWaterHeight;
    this.hookX = normX * newW;
    this.hookY = newWaterY + normY * newWaterHeight;

    const castNormX = this.castX / oldW;
    const castNormY = (this.castY - oldWaterY) / oldWaterHeight;
    this.castX = castNormX * newW;
    this.castY = newWaterY + castNormY * newWaterHeight;

    if (this.hookedFish) {
      const fishNormX = this.hookedFish.position.x / oldW;
      const fishNormY =
        (this.hookedFish.position.y - oldWaterY) / oldWaterHeight;
      this.hookedFish.position.x = fishNormX * newW;
      this.hookedFish.position.y = newWaterY + fishNormY * newWaterHeight;
    }

    this.depthSystem = new DepthSystem(this.config.depthMap);
    this.sectorSystem = new SectorSystem(
      this.config.fishSpawns,
      this.config.allowedCastArea,
      (nx, ny) => {
        const { minY, maxY } = this.allowedAreaBounds;
        const localNy = (ny - minY) / (maxY - minY || 0.001);
        return this.depthSystem.getDepthAt(
          nx,
          Math.max(0, Math.min(1, localNy)),
        );
      },
      newW,
      newH,
      50,
    );
    this.updateAllowedAreaBounds();
    this.debugLayer.setSystems(this.depthSystem, this.sectorSystem);
    this.debugLayer.resize();
    this.weatherLayer.resize();
    this.birdsEffect.clear();

    this.bgRenderer.drawBackground(newW, newH, this.timeOfDay, this.weather);
    this.bgRenderer.drawObstacles(newW, newH);

    this.lastW = newW;
    this.lastH = newH;
    this.rodBaseX = null;
  }

  // ─── Destroy ───────────────────────────────────────────────────────────────
  destroy(): void {
    this.clearResetTimer();
    this.inputHandler.destroy();
    this.rod.destroy();
    this.hook.destroy();
    this.float.destroy();
    this.debugLayer.destroy();
    this.weatherLayer.destroy();
    this.groundbaitEffect.destroy();
    this.bubbleEffect.destroy();
    this.splashEffect.destroy();
    this.predatorEffect.destroy();
    this.fishShadow.destroy();
    this.birdsEffect.destroy();
    this.dragonflyEffect.destroy();
    this.strikeHintGfx.destroy({ children: true });
    this.bgRenderer.destroy();
    releaseBackgrounds(this.backgroundUrls);
  }

  setDebugVisible(visible: boolean): void {
    this.debugActive = visible;
    this.updateLayerVisibility();
    GameEvents.emit('debug', visible);
  }
  private updateWaitingPhase(W: number, H: number, deltaTime: number): number {
    if (this.hookConfig?.rigType === 'spinning') {
      const lureState = updateSpinningLure({
        hookX: this.hookX,
        hookY: this.hookY,
        castX: this.castX,
        castY: this.castY,
        currentLureDepthM: this.currentLureDepthM,
        canvasWidth: W,
        canvasHeight: H,
        playerReeling: this.playerReeling,
        deltaTime,
        hookConfig: this.hookConfig,
        retrieveSpeed: this.currentRetrieveSpeed,
        lakeMaxDepthM: this.config.depthMap.maxDepth,
        getDepthAt: (x, y) => this.getGroundDepthAt(x, y),
        isPositionAllowed: (x, y) =>
          !!this.sectorSystem.getSectorAt(x / W, y / H),
      });

      this.hookY = lureState.hookY;
      this.castX = lureState.castX;
      this.castY = lureState.castY;
      this.currentLureDepthM = lureState.currentLureDepthM;
      this.groundDepthM = lureState.groundDepthM;

      this.callbacks.onLureDepthChange?.(
        this.currentLureDepthM,
        this.groundDepthM,
      );
      GameEvents.emit('lureDepth', {
        depth: this.currentLureDepthM,
        groundDepth: this.groundDepthM,
        x: this.hookX,
        canvasWidth: W,
      });

      if (lureState.reachedShore) {
        this.resetCast();
      }
    }

    this.biteUpdateTimer += deltaTime;
    const isSpinning = this.hookConfig?.rigType === 'spinning';
    const updateInterval = isSpinning ? 0 : this.potentialBiter ? 1.2 : 1.0;

    let biter: Fish | null = null;

    if (this.biteUpdateTimer >= updateInterval) {
      const elapsedSec = this.biteUpdateTimer;
      this.biteUpdateTimer = 0;
      const biteResult = detectSectorBite({
        sectorSystem: this.sectorSystem,
        follower: this.activeFollower,
        baitType: this.activeBait,
        hookPixelX: this.hookX,
        hookPixelY: this.hookY,
        canvasWidth: W,
        canvasHeight: H,
        timeOfDay: this.timeOfDay,
        weather: this.weather,
        deltaTime: elapsedSec,
        hookDepthM: isSpinning
          ? this.currentLureDepthM
          : Math.min(this.hookDepthM, this.groundDepthM),
        rigType: this.hookConfig?.rigType,
        isMoving: this.playerReeling && isSpinning,
        isOnBottom: this.isBaitOnBottom(),
        activeGroundbait: this.getWorkingGroundbait(),
        getPreferredDepthRange: (speciesId: string) =>
          this.getPreferredDepthRange(speciesId),
        waitingSec: this.timeSinceCast,
        potentialBiterSpeciesId: this.potentialBiter?.config.id,
      });

      if (biteResult.isSilent) this.hintAtSilence(elapsedSec);
      if (
        biteResult.newFollower &&
        !this.activeFollower &&
        !biteResult.biteSpeciesId
      ) {
        this.callbacks.onInterest?.(isSpinning);
      }
      this.activeFollower = biteResult.newFollower;

      if (biteResult.biteSpeciesId) {
        const config = FISH_SPECIES[biteResult.biteSpeciesId];
        biter = new Fish(config, this.hookX, this.hookY);
        if (Math.random() < this.config.trashChance) {
          biter.isTrash = true;
        }
        this.potentialBiter = null;
      } else if (biteResult.progressSpeciesId && !isSpinning) {
        const activeSpeciesId = biteResult.progressSpeciesId;
        const config = FISH_SPECIES[activeSpeciesId];

        if (
          !this.potentialBiter ||
          this.potentialBiter.config.id !== activeSpeciesId
        ) {
          this.potentialBiter = new Fish(config, this.hookX, this.hookY);
          if (Math.random() < this.config.trashChance) {
            this.potentialBiter.isTrash = true;
          }
        }

        this.potentialBiter.nibblesDone++;

        if (this.isBaitOnBottom() && Math.random() < 0.4) {
          this.bubbleEffect.spawn(
            this.hookX,
            this.hookY,
            1 + Math.floor(Math.random() * 2),
          );
          if (this.hookConfig?.rigType !== 'feeder') {
            this.bgRenderer.addWave(this.hookX, this.hookY, 0.25);
          }
        }

        if (Math.random() < BITE_DETECTION.scareChance) {
          this.potentialBiter = null;
        } else {
          const forceBite =
            this.potentialBiter.nibblesDone > 3 && Math.random() < 0.5;

          if (
            forceBite ||
            this.potentialBiter.nibblesDone >= this.potentialBiter.targetNibbles
          ) {
            biter = this.potentialBiter;
            this.potentialBiter = null;
          } else {
            this.targetInterest = 0.5;
          }
        }
      } else if (this.potentialBiter && !isSpinning) {
        if (Math.random() < BITE_DETECTION.loseInterestChance) {
          this.potentialBiter = null;
        }
      }

      if (biteResult.progress > 0 && !biteResult.biteSpeciesId) {
        this.targetInterest = Math.max(
          this.targetInterest,
          biteResult.progress,
        );
      }
    }

    if (this.activeFollower && isSpinning) {
      this.targetInterest = this.activeFollower.interest;
    } else if (isSpinning) {
      this.targetInterest = 0;
    }

    const lerpT = 1 - Math.pow(0.0001, deltaTime);
    this.smoothedInterest +=
      (this.targetInterest - this.smoothedInterest) * Math.min(1, lerpT * 1.0);

    if (this.targetInterest > 0 && !isSpinning) {
      const decayRate = this.potentialBiter ? 0.08 : 0.5;
      this.targetInterest = Math.max(
        0,
        this.targetInterest - decayRate * deltaTime,
      );
    }
    if (this.targetInterest === 0 && this.smoothedInterest < 0.01) {
      this.smoothedInterest = 0;
    }

    if (
      Math.abs(this.smoothedInterest - this.lastEmittedInterest) > 0.005 ||
      this.uiUpdateTimer >= 0.033
    ) {
      this.callbacks.onBiteProgress(this.smoothedInterest);
      this.lastEmittedInterest = this.smoothedInterest;
    }

    if (this.uiUpdateTimer >= 0.033) {
      this.uiUpdateTimer = 0;
    }
    this.uiUpdateTimer += deltaTime;

    if (
      this.playerReeling &&
      this.currentLureDepthM >=
        this.groundDepthM - SCENE_TIMING.bottomDetectionTolerance
    ) {
      if (
        this.snagMechanic.updateSpinningSnag({
          rigType: this.hookConfig?.rigType,
          isOnBottom: true,
          isMoving: true,
          deltaTime,
        })
      ) {
        this.phase = 'snagged';
        this.callbacks.onPhaseChange(this.phase);
        this.callbacks.onSnagStart?.();
        return this.smoothedInterest;
      }
    }

    if (biter) {
      biter.generateWeight();
      this.hookedFish = biter;

      const isSpinningBite =
        this.playerReeling && this.hookConfig?.rigType === 'spinning';

      if (isSpinningBite) {
        this.lastBiteTimestamp = Date.now();
        this.hookFish();

        if (this.phase === 'reeling') {
          this.callbacks.onBite();
          this.splashEffect.spawn(
            this.hookX,
            this.hookY,
            0.6,
            getRenderScale(W),
          );
        }

        this.bgRenderer.addWave(this.hookX, this.hookY, 0.8);
      } else {
        this.lastBiteTimestamp = Date.now();
        this.phase = 'bite';
        this.callbacks.onBite();
        if (this.hookConfig?.rigType !== 'feeder') {
          this.bgRenderer.addWave(this.hookX, this.hookY, 0.7);
          this.bubbleEffect.spawn(
            this.hookX,
            this.hookY,
            4 + Math.floor(Math.random() * 4),
            1.2,
          );
        }
        this.callbacks.onPhaseChange(this.phase);
      }
    }

    return this.smoothedInterest;
  }

  private syncEnvironmentDepth(): void {
    const W = this.app.screen.width;
    this.groundDepthM = this.getGroundDepthAt(this.hookX, this.hookY);

    if (this.hookedFish) {
      this.currentLureDepthM = this.hookedFish.depth;
    }

    const depthDiff = Math.abs(this.currentLureDepthM - this.lastEmittedDepth);

    if (depthDiff > 0.01 || this.uiUpdateTimer >= 0.033) {
      this.callbacks.onLureDepthChange?.(
        this.currentLureDepthM,
        this.groundDepthM,
      );
      GameEvents.emit('lureDepth', {
        depth: this.currentLureDepthM,
        groundDepth: this.groundDepthM,
        x: this.hookX,
        canvasWidth: W,
      });
      this.lastEmittedDepth = this.currentLureDepthM;
    }
  }

  private updateBitePhase(): void {
    if (!this.hookedFish) return;

    const dtSec = this.updateCtx.deltaTime ?? 0.016;
    const fish = this.hookedFish;
    fish.stateTimer += dtSec;

    fish.biteDriftTimer -= dtSec;

    if (fish.biteDriftTimer <= 0) {
      const isPulling = Math.random() < 0.75;
      if (isPulling) {
        const speed = 15 + Math.random() * 20;
        const angle = Math.random() * Math.PI * 2;
        fish.biteDriftX = Math.cos(angle) * speed;
        fish.biteDriftY = Math.sin(angle) * (speed * 0.3);
      } else {
        fish.biteDriftX = 0;
        fish.biteDriftY = 0;
      }
      fish.biteDriftTimer = 0.8 + Math.random() * 1.2;
    }

    fish.position.x += fish.biteDriftX * dtSec;
    fish.position.y += fish.biteDriftY * dtSec;

    this.hookX = fish.position.x;
    this.hookY = fish.position.y;

    this.syncEnvironmentDepth();

    if (this.hookedFish.stateTimer > this.hookedFish.biteTimeout) {
      this.hookedFish.setState(FISH_STATES.Idle);
      this.hookedFish.interestLevel = 0;
      this.hookedFish.hasLostInterest = true;
      this.hookedFish = null;
      this.phase = 'escaped';
      this.callbacks.onPhaseChange(this.phase, false);
      this.scheduleReset(SCENE_TIMING.escapedResetDelay);
    }
  }

  private updateReelingPhaseVisuals(
    W: number,
    H: number,
    deltaTime: number,
  ): void {
    if (!this.hookedFish) return;

    const reelingResult = updateReelingPhase(
      {
        hookedFish: this.hookedFish,
        tension: this.tension,
        playerReeling: this.playerReeling,
        playerRelaxing: this.playerRelaxing,
        deltaTime,
        canvasWidth: W,
        canvasHeight: H,
        rodConfig: this.rodConfig,
        reelConfig: this.reelConfig,
        lineConfig: this.lineConfig,
        hookConfig: this.hookConfig,
        accumRodWear: this.accumRodWear,
        accumReelWear: this.accumReelWear,
        castDistanceM: this.castDistanceM,
        activeBaitId: this.activeBait,
        lakeId: this.config.id,
        lakeName: this.config.name,
        trashChance: this.config.trashChance,
        waterBoundaryY: this.config.environment.waterBoundaryY,
        getDepthAt: (x, y) => this.getGroundDepthAt(x, y),
        isPositionAllowed: (x, y) =>
          !!this.sectorSystem.getSectorAt(x / W, y / H),
      },
      this.callbacks,
    );

    this.tension = reelingResult.tension;
    this.accumRodWear = reelingResult.accumRodWear;
    this.accumReelWear = reelingResult.accumReelWear;
    this.hookX = reelingResult.hookX;
    this.hookY = reelingResult.hookY;

    this.syncEnvironmentDepth();
    this.showRun(this.hookedFish, W, deltaTime);

    if (reelingResult.newPhase) {
      this.phase = reelingResult.newPhase;

      if (this.accumRodWear > 0 || this.accumReelWear > 0) {
        this.callbacks.onGearDamaged?.(this.accumRodWear, this.accumReelWear);
        this.accumRodWear = 0;
        this.accumReelWear = 0;
      }

      this.callbacks.onPhaseChange(
        this.phase,
        this.phase === 'escaped',
        false,
        this.tension.escapeReason,
      );
      if (this.phase === 'caught' || this.phase === 'escaped') {
        const power = Math.min(1, 0.3 + this.hookedFish.weight / 15);
        this.splashEffect.spawn(
          this.hookX,
          this.hookY,
          power,
          getRenderScale(W),
        );
      }

      if (reelingResult.catchResult) {
        this.callbacks.onCatch(reelingResult.catchResult);
      }
      if (reelingResult.newPhase === 'broken') {
        // updateReelingPhase has already reported what broke. A second report
        // here would take the hook, the bait and the line twice.
        this.scheduleReset(SCENE_TIMING.brokenResetDelay);
      } else if (reelingResult.newPhase === 'escaped') {
        this.scheduleReset(SCENE_TIMING.escapedResetDelay);
      }
    }
  }

  /** Rings and splashes over the dashing fish: the heavier, the bigger. */
  private showRun(fish: Fish, W: number, deltaTime: number): void {
    const { drive } = fish.fight;
    const strength = getStrength(fish.weight);

    const isRunning = isTakingLine(fish.fight);
    if (isRunning && !this.wasRunning) {
      this.splashEffect.spawn(
        this.hookX,
        this.hookY,
        0.2 + strength * 0.4,
        getRenderScale(W),
      );
      this.callbacks.onHint?.('run');
    }
    this.wasRunning = isRunning;

    this.runRippleTimer -= deltaTime;
    if (drive > 0.2 && this.runRippleTimer <= 0) {
      this.runRippleTimer = RUN_RIPPLE_SEC;
      this.bgRenderer.addWave(
        this.hookX,
        this.hookY,
        0.15 + drive * (0.25 + strength * 0.3),
      );
    }
  }

  /** Nobody can bite here: after a while says what to change. */
  private hintAtSilence(elapsedSec: number): void {
    const wasSilentSec = this.silentSec;
    this.silentSec += elapsedSec;
    const { silentHintSec } = BITE_DETECTION;
    if (wasSilentSec >= silentHintSec || this.silentSec < silentHintSec) return;

    const takesBait = (speciesId: string) =>
      FISH_SPECIES[speciesId]?.preferredBaits.includes(this.activeBait);
    const sector = this.sectorSystem.getSectorAt(
      this.hookX / this.app.screen.width,
      this.hookY / this.app.screen.height,
    );

    let hint: SceneHintType = 'place';
    if (!this.config.fishSpawns.species?.some((s) => takesBait(s.speciesId))) {
      hint = 'bait';
    } else if (
      this.hookConfig?.rigType === 'float' &&
      sector?.availabilityList.some(([speciesId]) => takesBait(speciesId))
    ) {
      hint = 'depth';
    }
    this.callbacks.onHint?.(hint);
  }

  /** Depth of the water at a point of the canvas. */
  private getGroundDepthAt(x: number, y: number): number {
    const { minY, maxY } = this.allowedAreaBounds;
    const normX = x / this.app.screen.width;
    const normY = (y / this.app.screen.height - minY) / (maxY - minY || 0.001);
    return this.depthSystem.getDepthAt(
      Math.max(0, Math.min(1, normX)),
      Math.max(0, Math.min(1, normY)),
    );
  }

  private expireGroundbait(): void {
    if (
      this.thrownGroundbait &&
      TimeManager.getGameTimeHours() >= this.thrownGroundbait.expiresAt
    ) {
      this.thrownGroundbait = null;
      this.callbacks.onGroundbaitExpired?.();
    }
  }

  private getWorkingGroundbait(): IGroundbaitConfig | null {
    return this.thrownGroundbait
      ? (GROUNDBAITS[this.thrownGroundbait.id] ?? null)
      : null;
  }

  private getPreferredDepthRange(speciesId: string): {
    min: number;
    max: number;
  } {
    for (const s of this.config.fishSpawns.species || []) {
      if (s.speciesId === speciesId) return s.preferredDepthRange;
    }

    return { min: 0, max: 100 };
  }

  private drawStrikeHint(W: number, H: number): void {
    const scale = getRenderScale(W);

    const baseWidth = isTablet(W) ? 120 : 180;
    const strokeWidth = baseWidth * scale;

    this.strikeHintGfx.clear();
    this.strikeHintGfx.rect(0, 0, W, H);
    this.strikeHintGfx.stroke({
      color: 0xfbbf24,
      width: strokeWidth,
      alignment: 0,
    });

    this.strikeHintGfx.filters = [
      new BlurFilter({ strength: (strokeWidth / 1.8) * scale }),
    ];
    this.strikeHintGfx.visible = false;
    this.strikeHintGfx.alpha = 0;
  }

  private updateStrikeHint(): void {
    const isSpinning = this.hookConfig?.rigType === 'spinning';

    // At full tension the frame turns red, brighter as the hook gives way.
    const strain = this.phase === 'reeling' ? this.tension.strain : 0;
    this.strikeHintGfx.tint = strain > 0 ? 0xff3b30 : 0xffffff;

    let isBite = this.phase === 'bite';
    if (
      isSpinning &&
      this.phase === 'waiting' &&
      this.smoothedInterest > 0.01
    ) {
      isBite = true;
    }

    let dimMultiplier = 1.0;
    if (this.timeOfDay === 'night') dimMultiplier = 0.5;
    if (this.weather === 'rain') dimMultiplier *= 0.75;
    else if (this.weather === 'cloudy') dimMultiplier *= 0.85;

    const timeSinceBite = Date.now() - this.lastBiteTimestamp;
    const biteFlash = Math.max(0, Math.exp(-timeSinceBite / 200) * 0.6);

    // Synchronize with ActionControl pulse speed
    const dt = this.updateCtx.deltaTime ?? 0.016;
    const pulseSpeed = 2.0 - this.smoothedInterest * 1.65;
    const freq = (2 * Math.PI) / pulseSpeed;
    this.strikePulsePhase += freq * dt;

    // Smooth sine wave
    let syncPulse = (Math.sin(this.strikePulsePhase) + 1) / 2;
    // Apply smoothstep for better easing (matches ease-in-out better)
    syncPulse = syncPulse * syncPulse * (3 - 2 * syncPulse);

    const targetAlpha =
      (isBite ? (0.2 + syncPulse * 0.4) * dimMultiplier : 0) +
      biteFlash * dimMultiplier +
      (strain > 0 ? 0.25 + strain * 0.6 : 0);

    if (targetAlpha < 0.01 && this.strikeHintGfx.alpha < 0.01) {
      this.strikeHintGfx.visible = false;
      return;
    }

    this.strikeHintGfx.visible = true;
    this.strikeHintGfx.alpha +=
      (targetAlpha - this.strikeHintGfx.alpha) * (1 - Math.pow(0.95, dt * 60));
  }

  private updateAllowedAreaBounds(): void {
    if (
      this.config.allowedCastArea.type === 'polygon' &&
      this.config.allowedCastArea.points
    ) {
      const ys = this.config.allowedCastArea.points.map((p) => p.y);
      this.allowedAreaBounds.minY = Math.min(...ys);
      this.allowedAreaBounds.maxY = Math.max(...ys);
    } else {
      this.allowedAreaBounds.minY = this.config.environment.waterBoundaryY;
      this.allowedAreaBounds.maxY = 1.0;
    }
  }
}
