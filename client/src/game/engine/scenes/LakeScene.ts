import { Application, Container, NineSliceSprite } from 'pixi.js';

import type {
  IScene,
  TimeOfDayType,
  ILakeConfig,
  BaitTypeType,
  IRodConfig,
  IHookConfig,
  ILineConfig,
  IReelConfig,
  GroundbaitTypeType,
  IGroundbaitConfig,
  IThrownGroundbait,
  ITensionState,
  GamePhaseType,
  ILakeSceneCallbacks,
  IUpdateContext,
  WeatherType,
  RetrieveSpeedType,
  SceneHintType,
  IDebugPlace,
  IDebugReadings,
  ITacklePlace,
} from '@/common/types';
import { roundTo } from '@/common/utils/round.util';

import { SectorSystem } from '../systems/SectorSystem';
import { DepthSystem } from '../systems/DepthSystem';
import { RodEntity } from '../entities/RodEntity';
import { FloatEntity } from '../entities/FloatEntity';
import { HookEntity } from '../entities/HookEntity';
import { FishShadow } from '../entities/FishShadow';
import { DebugLayer } from '../debug/DebugLayer';
import { BackgroundRenderer } from '../rendering/BackgroundRenderer';
import { createFrameTexture, FRAME_CORNER } from '../rendering/frame-texture';
import {
  loadBackground,
  releaseBackgrounds,
  retainBackgrounds,
} from '../rendering/background-textures';
import { GroundbaitEffect } from '../effects/GroundbaitEffect';
import { BubbleEffect } from '../effects/BubbleEffect';
import { PredatorEffect } from '../effects/PredatorEffect';
import { SplashEffect } from '../effects/SplashEffect';
import { BirdsEffect } from '../effects/BirdsEffect';
import { DragonflyEffect } from '../effects/DragonflyEffect';
import { CastAim } from '../input/CastAim';
import { InputHandler } from '../input/InputHandler';
import { validateCast } from '@/game/domain/mechanics/CastingSystem';
import { detectSectorBite } from '@/game/domain/mechanics/SectorBiteDetection';
import { getLureMultiplier } from '@/game/domain/mechanics/bite-factors';
import { ReelRhythm } from '@/game/domain/mechanics/ReelRhythm';
import { LureFollower } from '@/game/domain/mechanics/LureFollower';
import { updateSpinningLure } from '@/game/domain/mechanics/SpinningLureSystem';
import {
  getRig,
  updateReelingPhase,
} from '@/game/domain/mechanics/ReelingSession';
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
import { LakeNature } from '../effects/LakeNature';
import { LensDrops } from '../effects/LensDrops';
import { GameEvents } from '../GameEvents';
import { SnagMechanic } from '@/game/domain/mechanics/SnagMechanic';
import {
  getRenderScale,
  getBubbleScale,
  isTablet,
} from '@/game/utils/ScreenUtils';
import {
  getDepthInArea,
  getWaterArea,
  type IWaterArea,
} from '@/game/utils/water-area';

import {
  FISH_SPECIES,
  GROUNDBAITS,
  LURE_STRIKE,
  RIG_FEEL,
  SCENE_TIMING,
  SNAG,
  TENSION,
  BITE_DETECTION,
} from '@/common/configs/game';

const ROD_GLIDE_PER_SEC = 12;
const BUBBLES_OFF_RIG = 130;

const CAST_WAVES = [
  [0, 1],
  [0.42, 0.5],
];

/** The other picture is unpacked when nobody looks at how the lake opens. */
const OTHER_PICTURES_AFTER_SEC = 6;

const WAKE = { sec: 0.16, retrieve: 0.12 };

const STRIKE_COLOR = [251, 191, 36] as const;
const STRIKE_DEPTH = { tablet: 210, desktop: 315 };

interface ISyncStateData {
  lakeId?: string | null;
  rodConfig?: IRodConfig | null;
  reelConfig?: IReelConfig | null;
  lineConfig?: ILineConfig | null;
  hookConfig?: IHookConfig | null;
  activeBait?: BaitTypeType;
  hasBait?: boolean;
  baseDepth?: number;
  equippedRodUid?: string | null;
  equippedReelUid?: string | null;
  equippedLineUid?: string | null;
  equippedHookUid?: string | null;
}

const SECTOR_PX = 50;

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
  private castAim!: CastAim;

  private phase: GamePhaseType = 'idle';
  private hookedFish: Fish | null = null;
  private potentialBiter: Fish | null = null;
  private tension: ITensionState = createTension();
  private isOverpulled = false;
  private playerReeling = false;
  private playerRelaxing = false;

  private hookX = 0;
  private hookY = 0;
  private hookDepthM = 1.0;
  private timeSinceCast = 0;
  private timeOfDay: TimeOfDayType = 'day';
  private activeBait: BaitTypeType = 'worm';
  private totalTime = 0;
  private castX = 0;
  private castY = 0;
  private groundDepthM = 1.0;
  private currentLureDepthM = 0.0;
  private baitAvailable = true;
  private smoothedTension = 0;
  private smoothedSlack = 0.8;
  private rodBaseX: number | null = null;
  private smoothedInterest = 0;
  private snagMechanic = new SnagMechanic();
  private reelRhythm = new ReelRhythm();
  /** When the press came that may set the hook, seconds after the strike. */
  private strikePressSec: number | null = null;
  private wasPressTooShort = false;
  private lastW = 0;
  private lastH = 0;
  private nature!: LakeNature;
  private lensDrops!: LensDrops;
  private weather: WeatherType = 'clear';
  private groundbaitEffect!: GroundbaitEffect;
  private bubbleEffect!: BubbleEffect;
  private splashEffect!: SplashEffect;
  private predatorEffect!: PredatorEffect;
  private fishShadow!: FishShadow;
  private birdsEffect!: BirdsEffect;
  private dragonflyEffect: DragonflyEffect | null = null;
  private strikeHint!: NineSliceSprite;
  private readonly waterArea: IWaterArea;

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
  private interest = 0;
  private echoSounderActive = false;
  private isGearReady = false;
  private uiUpdateTimer = 0;
  private lastEmittedDepth = -1;

  private currentRetrieveSpeed: RetrieveSpeedType = 'normal';
  private activeFollower: LureFollower | null = null;
  private targetInterest = 0;
  private silentSec = 0;
  private wasRunning = false;
  private wakeTimer = 0;

  private castDistanceM = 0;
  private availableLineM = 100;
  private safeLeft = 0;

  private resetDelayTimer: ReturnType<typeof setTimeout> | null = null;
  private biteUpdateTimer = 0;
  private lastBiteTimestamp = 0;
  private strikePulsePhase = 0;

  private updateCtx: Partial<IUpdateContext> = {};
  private backgroundUrls: string[] = [];
  private areAllPicturesAsked = false;

  constructor(
    config: ILakeConfig,
    callbacks: ILakeSceneCallbacks,
    timeMode: 'real' | 'game',
  ) {
    this.config = config;
    this.waterArea = getWaterArea(config);
    this.callbacks = callbacks;
    this.timeMode = timeMode;
  }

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
      await loadBackground(bgUrl);
    } catch (error) {
      releaseBackgrounds(bgUrls);
      throw error;
    }
    this.backgroundUrls = bgUrls;

    for (const { speciesId } of this.config.fishSpawns.species || []) {
      const imageUrl = FISH_SPECIES[speciesId]?.imageUrl;
      if (imageUrl) new Image().src = imageUrl;
    }

    const bgLayer = new Container();
    this.fishLayer = new Container();
    this.uiLayer = new Container();
    this.strikeHint = new NineSliceSprite({
      texture: createFrameTexture(STRIKE_COLOR),
      leftWidth: FRAME_CORNER,
      topHeight: FRAME_CORNER,
      rightWidth: FRAME_CORNER,
      bottomHeight: FRAME_CORNER,
    });
    this.uiLayer.addChild(this.strikeHint);
    this.castAim = new CastAim(this.uiLayer, this.config);

    stage.addChild(bgLayer);
    stage.addChild(this.fishLayer);
    stage.addChild(this.uiLayer);

    this.bgRenderer = new BackgroundRenderer(bgLayer, this.config);
    this.bgRenderer.setPicture(this.timeOfDay);

    this.fishShadow = new FishShadow(this.bgRenderer.underwater);
    this.splashEffect = new SplashEffect(
      this.fishLayer,
      this.bgRenderer.reflections,
      (x, y, strength) => this.bgRenderer.addWave(x, y, strength),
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
    this.sectorSystem = this.createSectorSystem(W, H);

    this.debugLayer = new DebugLayer(
      this.uiLayer,
      this.app,
      this.depthSystem,
      this.sectorSystem,
      this.config,
    );

    this.rod = new RodEntity(this.uiLayer, {
      getBrightness: (x, y) => this.bgRenderer.getBrightness(x, y),
      onDrip: (x, y, fall) =>
        this.splashEffect.drip(
          x,
          y,
          fall,
          getRenderScale(this.app.screen.width),
        ),
    });
    if (this.rodConfig) this.rod.setModel(this.rodConfig.id);

    this.bubbleEffect = new BubbleEffect(this.fishLayer, (x, y, size) => {
      if (this.weather === 'rain') return;
      this.bgRenderer.addWave(x, y, 0.04 + size * 0.08);
    });
    this.hook = new HookEntity(this.fishLayer);
    this.float = new FloatEntity(
      this.fishLayer,
      this.bgRenderer.reflections,
      (x, y, strength) => this.bgRenderer.addWave(x, y, strength),
    );

    this.nature = new LakeNature(
      { far: bgLayer, near: this.fishLayer },
      this.bgRenderer,
      this.config,
      W,
    );
    this.lensDrops = new LensDrops(this.stage);
    this.groundbaitEffect = new GroundbaitEffect(
      this.stage,
      this.bgRenderer,
      (x, y, power, scale) => {
        this.splashEffect.spawn(x, y, 0.35 + 0.3 * power, scale, 'plop');
        this.bubbleEffect.spawn(x, y, 3, scale);
        this.bgRenderer.addWave(x, y, 0.35 + 0.35 * power);
      },
    );
    this.birdsEffect = new BirdsEffect(
      bgLayer,
      this.bgRenderer.reflections,
      this.config.environment.birds ?? [],
      (x, y, scale) => {
        this.bgRenderer.addWave(x, y, 0.3);
        this.splashEffect.spawn(x, y, 0.05, scale);
      },
      (x, y) => this.bgRenderer.getBrightness(x, y),
    );
    if (!this.config.environment.isSea) {
      this.dragonflyEffect = new DragonflyEffect(this.uiLayer, (x, y) =>
        this.bgRenderer.addWave(x, y, 0.3),
      );
    }

    this.hookX = W / 2;
    this.hookY = H / 2;
    this.lastW = W;
    this.lastH = H;

    this.bgRenderer.drawBackground(W, H, this.timeOfDay, this.weather);
    this.bgRenderer.drawObstacles(W, H);
    this.nature.resize(W, H);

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
      () => this.toggleDebug(),
      (speedIdx) => {
        const levels: RetrieveSpeedType[] = ['slow', 'normal', 'fast'];
        this.currentRetrieveSpeed = levels[speedIdx - 1];
        GameEvents.emit('retrieveSpeed', this.currentRetrieveSpeed);
      },
      () => this.phase,
      () => this.hookConfig?.rigType === 'spinning',
      this.castAim,
      () => this.cast(this.castAim.take(app.screen.width, app.screen.height)),
    );

    this.callbacks.onTimeOfDayChange?.(this.timeOfDay);
  }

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

  private updateTimeOfDay(): boolean {
    const newTimeOfDay = TimeManager.getTimeOfDay(this.timeMode);

    if (this.timeOfDay !== newTimeOfDay) {
      this.timeOfDay = newTimeOfDay;
      this.callbacks.onTimeOfDayChange?.(this.timeOfDay);
      return true;
    }
    return false;
  }

  toggleDebug(): void {
    if (!this.debugActive && !this.callbacks.canDebug?.()) return;

    this.debugActive = !this.debugActive;
    this.updateLayerVisibility();
    this.callbacks.onDebugToggle?.(this.debugActive);
    GameEvents.emit('debug', this.debugActive);
  }

  isDebugVisible(): boolean {
    return this.debugActive;
  }

  getFps(): number {
    return Math.round(this.app.ticker.FPS);
  }

  getDebugReadings(): IDebugReadings {
    const { value, escapeProgress } = this.tension;
    const isWaiting = this.phase === 'waiting';
    const toPercent = (share: number) => Math.round(share * 100);

    return {
      phase: this.phase,
      bite: toPercent(this.phase === 'bite' ? 1 : this.interest),
      tension: toPercent(value),
      escape:
        this.phase === 'reeling'
          ? toPercent(escapeProgress / TENSION.escapeThreshold)
          : 0,
      snag: isWaiting
        ? toPercent(
            this.snagMechanic.getSnagProgress() / SNAG.spinningMaxRestSec,
          )
        : 0,
      bait:
        this.phase === 'idle'
          ? null
          : {
              depthM: roundTo(this.getBaitDepth(), 1),
              groundDepthM: roundTo(this.groundDepthM, 1),
            },
    };
  }

  getDebugPlace(): IDebugPlace | null {
    const rigType = this.hookConfig?.rigType;

    return this.debugLayer.readPlace({
      baitType: this.activeBait,
      timeOfDay: this.timeOfDay,
      weather: this.weather,
      rigType,
      activeGroundbait: this.getWorkingGroundbait(),
      getBaitDepth: (groundM) => {
        if (rigType === 'feeder') return groundM;
        if (rigType !== 'spinning') return Math.min(this.hookDepthM, groundM);
        return this.phase === 'idle'
          ? groundM / 2
          : Math.min(this.currentLureDepthM, groundM);
      },
    });
  }

  getPhase(): GamePhaseType {
    return this.phase;
  }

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
    this.bgRenderer.setDebugVisible(this.debugActive);
  }

  setSafeAreaLeft(px: number): void {
    this.safeLeft = px;
  }

  setAvailableLineLength(meters: number): void {
    this.availableLineM = meters;
  }

  private cast(pixel: { x: number; y: number }): void {
    const isSpinning = this.hookConfig?.rigType === 'spinning';

    if (!this.isGearReady) {
      this.callbacks.onCastError?.(this.getGearError());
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
      if (isSnagged) return;
      if (shouldAbort) {
        // The bait is gone and the rod is out of the water: the HUD must know,
        // or it would not let another bait be picked.
        this.callbacks.onPhaseChange(this.phase);
        return;
      }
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
    if (!isSpinning) this.silentSec = 0;
    this.biteUpdateTimer = 0;
    this.targetInterest = 0;
    this.currentLureDepthM = 0.0;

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

  private getGearError(): string {
    if (!this.rodConfig || this.hookConfig) return 'error.gear_incomplete';
    return this.rodConfig.rodCategory === 'spinning'
      ? 'error.no_lure'
      : 'error.no_hook';
  }

  private getHookChance({ isTrash, stateTimer, biteTimeout }: Fish): number {
    const quality = this.hookConfig?.quality ?? 0.5;
    if (this.hookConfig?.rigType !== 'spinning') return quality;
    if (isTrash) return 1;

    const { sureShare, lateChance } = LURE_STRIKE;
    const delay = Math.min(
      1,
      (this.strikePressSec ?? stateTimer) / biteTimeout,
    );
    const lateness = Math.max(0, (delay - sureShare) / (1 - sureShare));
    return quality * (1 - (1 - lateChance) * lateness);
  }

  private hookFish(): void {
    if (!this.hookedFish) return;

    if (Math.random() > this.getHookChance(this.hookedFish)) {
      if (this.hookConfig?.rigType === 'spinning') {
        this.missStrike(this.hookedFish, 'strikeWeak');
        return;
      }
      this.phase = 'escaped';
      this.callbacks.onPhaseChange(this.phase, false, 'weak');
      this.scheduleReset(SCENE_TIMING.escapedResetDelay);
      return;
    }

    this.startFight(this.hookedFish);
  }

  private startFight(fish: Fish): void {
    fish.setState(FISH_STATES.Hooked);
    this.phase = 'reeling';

    const { strike } = RIG_FEEL[getRig(this.hookConfig, this.rodConfig)];
    const { isTrash, weight } = fish;
    this.tension = createTension(
      isTrash ? 0 : strike * (0.3 + 0.7 * getStrength(weight)),
    );
    this.wasRunning = false;
    this.callbacks.onHookFish?.(weight);
    this.callbacks.onPhaseChange(this.phase);
  }

  setActiveBait(bait: BaitTypeType, isAvailable: boolean): void {
    if (this.phase !== 'idle' && this.activeBait !== bait) this.resetCast();
    this.activeBait = bait;
    this.baitAvailable = isAvailable;

    this.setGear(
      this.rodConfig,
      this.reelConfig,
      this.lineConfig,
      this.hookConfig,
    );
  }

  setThrownGroundbait(thrown: IThrownGroundbait | null): void {
    this.thrownGroundbait = thrown?.lakeId === this.config.id ? thrown : null;
  }

  playGroundbaitThrow(kind: GroundbaitTypeType): void {
    const W = this.app.screen.width;
    const H = this.app.screen.height;
    this.groundbaitEffect.spawn(W, H, kind);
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
    if (this.bgRenderer && this.app) {
      const W = this.app.screen.width;
      const H = this.app.screen.height;
      this.bgRenderer.drawBackground(W, H, this.timeOfDay, type);
    }
  }

  setPlayerReeling(v: boolean): void {
    this.reelRhythm.turn(v);
    this.playerReeling = v;
    this.callbacks.onPlayerReeling?.(v);
  }

  setRetrieveSpeed(speed: RetrieveSpeedType): void {
    this.currentRetrieveSpeed = speed;
  }

  hookFishExternal(): void {
    if (this.phase === 'bite') {
      if (this.hookConfig?.rigType === 'spinning') this.pressToStrike();
      else this.hookFish();
    } else if (
      this.phase === 'waiting' &&
      this.hookConfig?.rigType !== 'spinning'
    ) {
      this.resetCast();
    }
  }

  /** A press that only keeps the rhythm of the retrieve is not a strike. */
  private pressToStrike(): void {
    const pressSec = this.hookedFish?.stateTimer ?? 0;
    if (pressSec < LURE_STRIKE.reactionSec) return;

    this.strikePressSec = pressSec;
    if (!this.reelRhythm.isTwitching) this.hookFish();
  }

  /** Whether the press is still to prove itself, see `holdSec`. */
  private holdToStrike(fish: Fish): boolean {
    if (this.strikePressSec === null) return false;
    if (!this.playerReeling) {
      this.strikePressSec = null;
      this.wasPressTooShort = true;
      return false;
    }
    if (fish.stateTimer - this.strikePressSec >= LURE_STRIKE.holdSec) {
      this.hookFish();
    }
    return true;
  }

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
    this.reelRhythm = new ReelRhythm();
    this.reelRhythm.turn(this.playerReeling);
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

  private getBaitDepth(): number {
    return this.hookConfig?.rigType === 'spinning'
      ? this.currentLureDepthM
      : Math.min(this.hookDepthM, this.groundDepthM);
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

  private askOtherPictures(): void {
    if (
      this.areAllPicturesAsked ||
      this.totalTime < OTHER_PICTURES_AFTER_SEC ||
      this.phase === 'bite' ||
      this.phase === 'reeling'
    ) {
      return;
    }
    this.areAllPicturesAsked = true;
    for (const url of this.backgroundUrls) loadBackground(url).catch(() => {});
  }

  private createSectorSystem(W: number, H: number): SectorSystem {
    return new SectorSystem(
      this.config.fishSpawns,
      this.config.allowedCastArea,
      (nx, ny) => getDepthInArea(this.depthSystem, this.waterArea, nx, ny),
      W,
      H,
      SECTOR_PX,
    );
  }

  update(deltaTime: number): void {
    const isCast = this.phase !== 'idle';
    const W = this.app.screen.width;
    const H = this.app.screen.height;

    this.expireGroundbait();
    this.askOtherPictures();

    this.updateCtx.deltaTime = deltaTime;

    this.timeSinceCast += deltaTime;

    if (this.updateTimeOfDay()) {
      this.bgRenderer.setPicture(this.timeOfDay);
      this.bgRenderer.drawBackground(W, H, this.timeOfDay, this.weather);
    }

    this.debugLayer.update(deltaTime);

    this.updateStrikeHint();
    this.castAim.update(deltaTime, W, H, !isCast);
    const now = TimeManager.getTime(this.timeMode);
    const hour = now.getUTCHours() + now.getUTCMinutes() / 60;
    this.bgRenderer.update(deltaTime, hour);
    const rig = this.phase === 'idle' ? null : { x: this.hookX, y: this.hookY };
    this.nature.update(deltaTime, hour, this.weather, rig);
    this.lensDrops.update(
      deltaTime,
      { width: W, height: H },
      this.weather === 'rain',
      this.bgRenderer.shownPicture,
      this.bgRenderer.sceneTint,
      rig,
    );
    this.splashEffect.update(
      deltaTime,
      this.bgRenderer.rodTint,
      this.bgRenderer.seaGlow,
    );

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

    this.interest = maxInterest;

    this.totalTime += deltaTime;

    if (this.totalTime > 6283.185) this.totalTime -= 6283.185;

    this.groundbaitEffect.update(deltaTime, this.bgRenderer.rodTint);
    const bubbleScale = getBubbleScale(W);
    this.bubbleEffect.update(deltaTime, bubbleScale, this.bgRenderer.rodTint);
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

    const isRaining = this.weather === 'rain';
    const ambientRate = isRaining ? 5 : 0.3;

    if (Math.random() < deltaTime * ambientRate) {
      const pos = this.sectorSystem.getRandomAllowedPosition();
      const isByRig =
        pos &&
        isCast &&
        Math.hypot(pos.x * W - this.hookX, pos.y * H - this.hookY) <
          BUBBLES_OFF_RIG * getRenderScale(W);
      if (pos && !isByRig) {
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

    const isFloatOut =
      this.hookConfig?.rigType === 'float' &&
      isCast &&
      !['reeling', 'caught', 'broken'].includes(this.phase);
    const isLineInWater =
      isCast && !isFloatOut && !['caught', 'broken'].includes(this.phase);
    this.hook.update(
      isLineInWater
        ? {
            x: this.hookX,
            y: this.hookY,
            scale: perspectiveScale * renderScale,
          }
        : null,
      this.bgRenderer.rodTint,
    );
    this.float.update(
      isFloatOut
        ? {
            x: this.hookX,
            y: this.hookY,
            scale: perspectiveScale * Math.sqrt(renderScale),
            isBite: this.phase === 'bite',
            interest: this.phase === 'waiting' ? maxInterest : 0,
            isLoose: this.hookDepthM > this.groundDepthM,
            timeSinceCast: this.timeSinceCast,
            time: this.totalTime,
          }
        : null,
      deltaTime,
      this.bgRenderer.rodTint,
      this.bgRenderer.nightShare,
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
      feel: RIG_FEEL[getRig(this.hookConfig, this.rodConfig)],
      maxInterest,
      biteSec: this.hookedFish?.stateTimer ?? 0,
      time: this.totalTime,
      timeSinceCast: this.timeSinceCast,
      runPower: fight ? getRunPower(fight) : 0,
      slackPower: fight ? getSlackPower(fight) * (1 - fight.reelPower) : 0,
      fishStrength: fish && !fish.isTrash ? getStrength(fish.weight) : 0,
    });

    const lerpT = 1 - Math.pow(0.001, deltaTime);
    this.smoothedTension +=
      (rodVisuals.rodTension - this.smoothedTension) * Math.min(1, lerpT * 4.0);
    const sinkSpeed = fish ? 1.2 : 0.2;
    const slackSpeed =
      rodVisuals.lineSlack > this.smoothedSlack ? sinkSpeed : 2.5;
    this.smoothedSlack +=
      (rodVisuals.lineSlack - this.smoothedSlack) *
      Math.min(1, lerpT * slackSpeed);

    const rodShift = rodVisuals.baseX - (this.rodBaseX ?? rodVisuals.baseX);
    this.rodBaseX =
      Math.abs(rodShift) < 0.5
        ? rodVisuals.baseX
        : rodVisuals.baseX -
          rodShift * Math.exp(-deltaTime * ROD_GLIDE_PER_SEC);

    this.rod.setTint(this.bgRenderer.rodTint);
    this.rod.update(
      deltaTime,
      this.rodBaseX,
      rodVisuals.baseY,
      isCast ? rodVisuals.aimX : this.rodBaseX,
      rodVisuals.lineTargetX,
      rodVisuals.lineTargetY,
      this.smoothedTension,
      this.smoothedSlack,
      isCast,
      renderScale,
    );
  }

  beforeRender(): void {
    this.bgRenderer.beforeRender(this.app.renderer);
  }

  getTacklePlace(): ITacklePlace {
    return {
      base: { x: this.rodBaseX ?? 0, y: this.app.screen.height },
      tip: { x: this.rod.tipX, y: this.rod.tipY },
      rig: this.phase === 'idle' ? null : { x: this.hookX, y: this.hookY },
    };
  }

  private updateWildlife(
    deltaTime: number,
    W: number,
    H: number,
    maxInterest: number,
  ): void {
    const { shoreY, rodTint } = this.bgRenderer;
    const canFly = this.weather !== 'rain' && this.timeOfDay !== 'night';
    const isRodCalm =
      this.phase === 'idle' ||
      (this.phase === 'waiting' && maxInterest < 0.2 && !this.playerReeling);

    this.birdsEffect.update(
      deltaTime,
      { width: W, height: H, shoreY },
      canFly,
      rodTint,
    );
    this.dragonflyEffect?.update(
      deltaTime,
      {
        width: W,
        height: H,
        shoreY,
        tipX: this.rod.tipX || this.hookX + 20,
        tipY: this.rod.tipY || this.hookY - 100,
        scale: getRenderScale(W),
        canFly,
        isCalm: isRodCalm && this.hookConfig?.rigType !== 'spinning',
        rigX: this.phase === 'idle' ? null : this.hookX,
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
      rodTint,
    );
  }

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
    this.sectorSystem = this.createSectorSystem(newW, newH);
    this.debugLayer.setSystems(this.depthSystem, this.sectorSystem);
    this.debugLayer.resize();
    this.lensDrops.clear();
    this.birdsEffect.clear();

    this.bgRenderer.drawBackground(newW, newH, this.timeOfDay, this.weather);
    this.bgRenderer.drawObstacles(newW, newH);
    this.nature.resize(newW, newH);

    this.lastW = newW;
    this.lastH = newH;
    this.rodBaseX = null;
  }

  destroy(): void {
    this.clearResetTimer();
    this.inputHandler.destroy();
    this.rod.destroy();
    this.hook.destroy();
    this.float.destroy();
    this.debugLayer.destroy();
    this.nature.destroy();
    this.lensDrops.destroy();
    this.groundbaitEffect.destroy();
    this.bubbleEffect.destroy();
    this.splashEffect.destroy();
    this.predatorEffect.destroy();
    this.fishShadow.destroy();
    this.birdsEffect.destroy();
    this.dragonflyEffect?.destroy();
    this.strikeHint.destroy({ texture: true, textureSource: true });
    this.castAim.destroy();
    this.bgRenderer.destroy();
    releaseBackgrounds(this.backgroundUrls);
  }
  private updateWaitingPhase(W: number, H: number, deltaTime: number): number {
    let isLureDrifting = false;
    if (this.hookConfig?.rigType === 'spinning') {
      this.reelRhythm.pass(deltaTime);
      const lureState = updateSpinningLure({
        hookX: this.hookX,
        hookY: this.hookY,
        castX: this.castX,
        castY: this.castY,
        currentLureDepthM: this.currentLureDepthM,
        canvasWidth: W,
        canvasHeight: H,
        playerReeling: this.playerReeling,
        pullSec: this.reelRhythm.stretchSec,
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
      isLureDrifting =
        !this.playerReeling &&
        lureState.currentLureDepthM !== this.currentLureDepthM;
      this.currentLureDepthM = lureState.currentLureDepthM;
      this.groundDepthM = lureState.groundDepthM;

      this.reportLureDepth();
      if (this.playerReeling) this.drawWake(WAKE.retrieve, deltaTime);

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
        hookDepthM: this.getBaitDepth(),
        groundDepthM: this.groundDepthM,
        rigType: this.hookConfig?.rigType,
        isMoving: this.playerReeling && isSpinning,
        isDrifting: isLureDrifting,
        isTwitching: this.reelRhythm.isTwitching,
        retrieveSpeed: this.currentRetrieveSpeed,
        isOnBottom: this.isBaitOnBottom(),
        activeGroundbait: this.getWorkingGroundbait(),
        getPreferredDepthRange: (speciesId: string) =>
          this.getPreferredDepthRange(speciesId),
        waitingSec: this.timeSinceCast,
        potentialBiterSpeciesId: this.potentialBiter?.config.id,
      });

      if (biteResult.isSilent) this.hintAtSilence(elapsedSec);
      else if (isSpinning) this.silentSec = 0;
      if (biteResult.lostReason) this.callbacks.onHint?.(biteResult.lostReason);
      const wasFollowed = this.activeFollower !== null;
      this.activeFollower = biteResult.newFollower;

      if (biteResult.biteSpeciesId) {
        const config = FISH_SPECIES[biteResult.biteSpeciesId];
        biter = new Fish(config, this.hookX, this.hookY);
        const canBeTrash = !isSpinning || (this.playerReeling && !wasFollowed);
        if (canBeTrash && Math.random() < this.config.trashChance) {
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

    if (this.uiUpdateTimer >= 0.033) {
      this.uiUpdateTimer = 0;
    }
    this.uiUpdateTimer += deltaTime;

    if (
      this.snagMechanic.updateSpinningSnag({
        rigType: this.hookConfig?.rigType,
        isOnBottom: this.isBaitOnBottom(),
        isMoving: this.playerReeling,
        deltaTime,
      })
    ) {
      this.phase = 'snagged';
      this.callbacks.onPhaseChange(this.phase);
      this.callbacks.onSnagStart?.();
      return this.smoothedInterest;
    }

    if (biter) {
      const spawn = this.sectorSystem.getConfigForSpecies(biter.config.id);
      biter.generateWeight(spawn?.maxWeight);
      this.hookedFish = biter;

      if (isSpinning) {
        this.strikeLure(biter, W);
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

  private strikeLure(fish: Fish, W: number): void {
    const { min, range } = LURE_STRIKE.windowSec;
    fish.biteTimeout = min + Math.random() * range;
    fish.depth = this.currentLureDepthM;
    this.strikePressSec = null;
    this.wasPressTooShort = false;
    this.lastBiteTimestamp = Date.now();
    this.callbacks.onBite();
    this.splashEffect.spawn(this.hookX, this.hookY, 0.6, getRenderScale(W));
    this.bgRenderer.addWave(this.hookX, this.hookY, 0.8);

    if (fish.isTrash) {
      this.hookFish();
      return;
    }
    this.phase = 'bite';
    this.callbacks.onPhaseChange(this.phase);
  }

  private missStrike({ config }: Fish, hint: SceneHintType): void {
    const { returnChance, returnInterest } = LURE_STRIKE;
    this.hookedFish = null;
    this.activeFollower =
      Math.random() < returnChance
        ? new LureFollower(config.id, returnInterest)
        : null;
    this.castX = this.hookX;
    this.castY = this.hookY;
    this.biteUpdateTimer = 0;
    this.phase = 'waiting';
    this.callbacks.onPhaseChange(this.phase);
    this.callbacks.onPlayerReeling?.(this.playerReeling);
    this.callbacks.onHint?.(hint);
  }

  private reportLureDepth(): void {
    this.callbacks.onLureDepthChange?.(
      this.currentLureDepthM,
      this.groundDepthM,
    );
    GameEvents.emit('lureDepth', {
      depth: this.currentLureDepthM,
      groundDepth: this.groundDepthM,
      x: this.hookX,
      canvasWidth: this.app.screen.width,
    });
  }

  private syncEnvironmentDepth(): void {
    this.groundDepthM = this.getGroundDepthAt(this.hookX, this.hookY);

    if (this.hookedFish) {
      this.currentLureDepthM = this.hookedFish.depth;
    }

    const depthDiff = Math.abs(this.currentLureDepthM - this.lastEmittedDepth);

    if (depthDiff > 0.01 || this.uiUpdateTimer >= 0.033) {
      this.reportLureDepth();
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

    const x = fish.position.x + fish.biteDriftX * dtSec;
    const y = fish.position.y + fish.biteDriftY * dtSec;
    const { width, height } = this.app.screen;
    if (this.sectorSystem.getSectorAt(x / width, y / height)) {
      fish.position = { x, y };
    }

    this.hookX = fish.position.x;
    this.hookY = fish.position.y;

    this.syncEnvironmentDepth();

    if (this.hookConfig?.rigType === 'spinning') {
      this.reelRhythm.pass(dtSec);
      if (this.holdToStrike(fish)) return;
    }

    if (this.hookedFish.stateTimer > this.hookedFish.biteTimeout) {
      if (this.hookConfig?.rigType === 'spinning') {
        if (this.playerReeling && Math.random() < LURE_STRIKE.selfHookChance) {
          this.startFight(this.hookedFish);
          this.callbacks.onPlayerReeling?.(true);
        } else {
          this.missStrike(
            this.hookedFish,
            this.wasPressTooShort ? 'strikeShort' : 'strikeLate',
          );
        }
        return;
      }
      this.hookedFish.setState(FISH_STATES.Idle);
      this.hookedFish.interestLevel = 0;
      this.hookedFish.hasLostInterest = true;
      this.hookedFish = null;
      this.phase = 'escaped';
      this.callbacks.onPhaseChange(this.phase, false, 'late');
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

    this.isOverpulled = reelingResult.tension.strain > this.tension.strain;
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

    if (drive > 0.2) {
      this.drawWake(0.15 + drive * (0.25 + strength * 0.3), deltaTime);
    } else if (this.playerReeling) {
      this.drawWake(WAKE.retrieve, deltaTime);
    }
  }

  private drawWake(strength: number, deltaTime: number): void {
    this.wakeTimer -= deltaTime;
    if (this.wakeTimer > 0) return;
    this.wakeTimer = WAKE.sec;
    this.bgRenderer.addWave(this.hookX, this.hookY, strength);
  }

  private hintAtSilence(elapsedSec: number): void {
    const wasSilentSec = this.silentSec;
    this.silentSec += elapsedSec;
    const { silentHintSec } = BITE_DETECTION;
    if (wasSilentSec >= silentHintSec || this.silentSec < silentHintSec) return;

    const rigType = this.hookConfig?.rigType;
    const takesBait = (speciesId: string) => {
      const species = FISH_SPECIES[speciesId];
      if (!species) return false;
      return rigType === 'spinning'
        ? getLureMultiplier(species, this.activeBait) > 0
        : species.preferredBaits.includes(this.activeBait);
    };
    const sector = this.sectorSystem.getSectorAt(
      this.hookX / this.app.screen.width,
      this.hookY / this.app.screen.height,
    );

    let hint: SceneHintType = 'place';
    if (!this.config.fishSpawns.species?.some((s) => takesBait(s.speciesId))) {
      hint = 'bait';
    } else if (
      rigType !== 'feeder' &&
      sector?.availabilityList.some(([speciesId]) => takesBait(speciesId))
    ) {
      hint = rigType === 'spinning' ? 'lureDepth' : 'depth';
    }
    this.callbacks.onHint?.(hint);
  }

  private getGroundDepthAt(x: number, y: number): number {
    const { width, height } = this.app.screen;
    return getDepthInArea(
      this.depthSystem,
      this.waterArea,
      x / width,
      y / height,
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
    const depth =
      (isTablet(W) ? STRIKE_DEPTH.tablet : STRIKE_DEPTH.desktop) *
      getRenderScale(W) ** 2;
    const scale = depth / FRAME_CORNER;

    this.strikeHint.scale.set(scale);
    this.strikeHint.setSize(W / scale, H / scale);
    this.strikeHint.visible = false;
    this.strikeHint.alpha = 0;
  }

  private updateStrikeHint(): void {
    const isSpinning = this.hookConfig?.rigType === 'spinning';

    const isOverpulled = this.phase === 'reeling' && this.isOverpulled;
    const strain = isOverpulled ? this.tension.strain : 0;
    if (isOverpulled) this.strikeHint.tint = 0xff3b30;
    else if (this.phase !== 'reeling') this.strikeHint.tint = 0xffffff;

    // On a spinning rod the strike is felt by the rod, not shown by a frame.
    const isBite = this.phase === 'bite' && !isSpinning;

    let dimMultiplier = 1.0;
    if (this.timeOfDay === 'night') dimMultiplier = 0.5;
    if (this.weather === 'rain') dimMultiplier *= 0.75;
    else if (this.weather === 'cloudy') dimMultiplier *= 0.85;

    const timeSinceBite = Date.now() - this.lastBiteTimestamp;
    const biteFlash = isSpinning ? 0 : Math.exp(-timeSinceBite / 200) * 0.6;

    const dt = this.updateCtx.deltaTime ?? 0.016;
    const pulseSpeed = 2.0 - this.smoothedInterest * 1.65;
    const freq = (2 * Math.PI) / pulseSpeed;
    this.strikePulsePhase += freq * dt;

    let syncPulse = (Math.sin(this.strikePulsePhase) + 1) / 2;
    syncPulse = syncPulse * syncPulse * (3 - 2 * syncPulse);

    const targetAlpha =
      (isBite ? (0.2 + syncPulse * 0.4) * dimMultiplier : 0) +
      biteFlash * dimMultiplier +
      (strain > 0 ? 0.25 + strain * 0.6 : 0);

    if (targetAlpha < 0.01 && this.strikeHint.alpha < 0.01) {
      this.strikeHint.visible = false;
      return;
    }

    this.strikeHint.visible = true;
    this.strikeHint.alpha +=
      (targetAlpha - this.strikeHint.alpha) * (1 - Math.pow(0.95, dt * 60));
  }
}
