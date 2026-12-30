import { Container, type Application } from 'pixi.js';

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
  WeatherType,
  RetrieveSpeedType,
  SceneHintType,
  IDebugPlace,
  IDebugReadings,
  IScreenPoint,
  ITacklePlace,
} from '@/common/types';
import { isTackleReady } from '@/common/utils/gear.util';
import { clamp01 } from '@/common/utils/math.util';
import { roundTo } from '@/common/utils/round.util';

import { SectorSystem } from '../systems/SectorSystem';
import { DepthSystem } from '../systems/DepthSystem';
import { RodEntity } from '../entities/RodEntity';
import { RodMotion } from '../entities/RodMotion';
import { FloatEntity } from '../entities/FloatEntity';
import { HookEntity } from '../entities/HookEntity';
import { FishShadow } from '../entities/FishShadow';
import { DebugLayer } from '../debug/DebugLayer';
import { BackgroundRenderer } from '../rendering/BackgroundRenderer';
import {
  loadBackground,
  releaseBackgrounds,
  retainBackgrounds,
} from '../rendering/background-textures';
import { GroundbaitEffect } from '../effects/GroundbaitEffect';
import { BubbleEffect } from '../effects/BubbleEffect';
import { SplashEffect } from '../effects/SplashEffect';
import { StrikeHint } from '../effects/StrikeHint';
import { CastAim } from '../input/CastAim';
import { InputHandler } from '../input/InputHandler';
import { validateCast } from '@/game/domain/mechanics/CastingSystem';
import { detectSectorBite } from '@/game/domain/mechanics/SectorBiteDetection';
import { explainSilence } from '@/game/domain/mechanics/silence';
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
import { LakeWildlife } from '../effects/LakeWildlife';
import { LensDrops } from '../effects/LensDrops';
import { GameEvents } from '../GameEvents';
import { SnagMechanic } from '@/game/domain/mechanics/SnagMechanic';
import { getBubbleScale, getRenderScale } from '@/game/utils/ScreenUtils';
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

const BUBBLES_OFF_RIG = 130;
/** Such fish dig in the bottom, and bubbles come up from it. */
const BOTTOM_FEEDERS = new Set([
  'carp',
  'crucian',
  'bream',
  'tench',
  'catfish',
  'american_catfish',
  'weatherfish',
  'crayfish',
  'gudgeon',
]);
const DIGGING_BUBBLES_PER_SEC = 1.5;
const STRAY_BUBBLES_PER_SEC = { rain: 5, dry: 0.3 };

/** The longest cast, in metres: from the near shore to the far one. */
const WATER_LENGTH_M = 100;

const CAST_WAVES = [
  [0, 1],
  [0.42, 0.5],
];

/** The other picture is unpacked when nobody looks at how the lake opens. */
const OTHER_PICTURES_AFTER_SEC = 6;

const WAKE = { sec: 0.16, retrieve: 0.12 };

const SECTOR_PX = 50;
const ANY_DEPTH = { min: 0, max: 100 };
const SETTLE_AFTER_CAST_SEC = 1.2;
/** The waves of the rod and the float are drawn by sines of the time. */
const TIME_LOOP_SEC = 2000 * Math.PI;

export class LakeScene implements IScene {
  private stage!: Container;
  private app!: Application;
  private fishLayer!: Container;
  private uiLayer!: Container;
  private huntLayer!: Container;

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
  private readonly rodMotion = new RodMotion();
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
  private fishShadow!: FishShadow;
  private wildlife!: LakeWildlife;
  private strikeHint!: StrikeHint;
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
    await this.loadPictures();

    const bgLayer = this.createLayers();
    this.createTackle();
    this.createNature(bgLayer);

    const { width: W, height: H } = app.screen;
    this.hookX = W / 2;
    this.hookY = H / 2;
    this.lastW = W;
    this.lastH = H;

    this.bgRenderer.drawBackground(W, H, this.timeOfDay, this.weather);
    this.bgRenderer.drawObstacles(W, H);
    this.nature.resize(W, H);

    this.inputHandler = this.createInput();
    this.callbacks.onTimeOfDayChange?.(this.timeOfDay);
  }

  private async loadPictures(): Promise<void> {
    const { timeOfDayConfig, fishSpawns } = this.config;
    const urls = [
      ...new Set(
        Object.values(timeOfDayConfig).map(({ bgImageUrl }) => bgImageUrl),
      ),
    ];

    retainBackgrounds(urls);
    try {
      await loadBackground(timeOfDayConfig[this.timeOfDay].bgImageUrl);
    } catch (error) {
      releaseBackgrounds(urls);
      throw error;
    }
    this.backgroundUrls = urls;

    for (const { speciesId } of fishSpawns.species || []) {
      const imageUrl = FISH_SPECIES[speciesId]?.imageUrl;
      if (imageUrl) new Image().src = imageUrl;
    }
  }

  /** The order of all that is drawn is the order in which it is created. */
  private createLayers(): Container {
    const { width: W, height: H } = this.app.screen;
    const bgLayer = new Container();
    this.fishLayer = new Container();
    this.uiLayer = new Container();
    this.strikeHint = new StrikeHint(this.uiLayer);
    this.strikeHint.resize(W, H);
    this.castAim = new CastAim(this.uiLayer, this.config);
    this.stage.addChild(bgLayer, this.fishLayer, this.uiLayer);

    this.bgRenderer = new BackgroundRenderer(bgLayer, this.config);
    this.bgRenderer.setPicture(this.timeOfDay);

    this.fishShadow = new FishShadow(this.bgRenderer.underwater);
    this.splashEffect = new SplashEffect(
      this.fishLayer,
      this.bgRenderer.reflections,
      (x, y, strength) => this.bgRenderer.addWave(x, y, strength),
    );
    this.huntLayer = this.fishLayer.addChild(new Container());

    this.depthSystem = new DepthSystem(this.config.depthMap);
    this.sectorSystem = this.createSectorSystem(W, H);
    this.debugLayer = new DebugLayer(
      this.uiLayer,
      this.app,
      this.depthSystem,
      this.sectorSystem,
      this.config,
    );
    return bgLayer;
  }

  private createTackle(): void {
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
  }

  private createNature(bgLayer: Container): void {
    this.nature = new LakeNature(
      { far: bgLayer, near: this.fishLayer },
      this.bgRenderer,
      this.config,
      this.app.screen.width,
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
    this.wildlife = new LakeWildlife(
      { far: bgLayer, water: this.huntLayer, near: this.uiLayer },
      this.bgRenderer,
      this.splashEffect,
      this.config,
    );
  }

  private createInput(): InputHandler {
    return new InputHandler(this.app, this.castAim, {
      getPhase: () => this.phase,
      isSpinning: () => this.isSpinning,
      cast: (place) => this.cast(place),
      castAtAim: () => {
        const { width, height } = this.app.screen;
        this.cast(this.castAim.take(width, height));
      },
      hook: () => this.hookFishExternal(),
      reel: (isOn) => this.setPlayerReeling(isOn),
      relax: (isOn) => {
        this.playerRelaxing = isOn;
      },
      setSpeed: (speed) => {
        this.currentRetrieveSpeed = speed;
        GameEvents.emit('retrieveSpeed', speed);
      },
      toggleDebug: () => this.toggleDebug(),
    });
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

    this.isGearReady = isTackleReady({ rod, reel, line, hook });
    if (this.rod) {
      this.rod.setVisible(this.isGearReady);
      if (rod) this.rod.setModel(rod.id);
    }

    if (this.hookConfig?.rigType === 'float') {
      this.callbacks.onDepthChange(this.hookDepthM);
    }
  }

  private get isSpinning(): boolean {
    return this.hookConfig?.rigType === 'spinning';
  }

  private get isCast(): boolean {
    return this.phase !== 'idle';
  }

  private get isLineLost(): boolean {
    return this.phase === 'caught' || this.phase === 'broken';
  }

  private get isFloatOut(): boolean {
    return (
      this.hookConfig?.rigType === 'float' &&
      this.isCast &&
      this.phase !== 'reeling' &&
      !this.isLineLost
    );
  }

  /** Where the rig is now, while it is in the water. */
  private get rigPlace(): IScreenPoint | null {
    return this.isCast ? { x: this.hookX, y: this.hookY } : null;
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

  private getWaterHeight(H: number): number {
    return Math.max(1, H - H * this.config.environment.waterBoundaryY);
  }

  /** 0 at the near shore, 1 at the far one. */
  private getShoreDistance(y: number): number {
    const H = this.app.screen.height;
    return clamp01((H - y) / this.getWaterHeight(H));
  }

  private cast(pixel: IScreenPoint): void {
    const error = this.getCastError();
    if (error) {
      this.callbacks.onCastError?.(error);
      return;
    }
    if (this.availableLineM < WATER_LENGTH_M) {
      this.callbacks.onCastError?.('error.low_line');
    }
    if (!this.takeOutRig()) return;

    const landing = this.getLanding(pixel);
    if (!landing) {
      this.callbacks.onPhaseChange('idle');
      return;
    }

    this.castX = landing.x;
    this.castY = landing.y;
    this.hookX = this.castX;
    this.hookY = this.castY;

    this.groundDepthM = this.getGroundDepthAt(this.hookX, this.hookY);

    if (this.hookConfig?.rigType === 'feeder') {
      this.hookDepthM = this.groundDepthM;
      this.callbacks.onDepthChange(this.hookDepthM);
    }

    this.phase = 'waiting';
    this.timeSinceCast = 0;
    if (!this.isSpinning) this.silentSec = 0;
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
      getRenderScale(this.app.screen.width),
    );

    this.callbacks.onCast?.();
    this.callbacks.onPhaseChange(this.phase);
  }

  /** Before a new cast. False, when there will be none. */
  private takeOutRig(): boolean {
    if (this.phase === 'idle') {
      this.resetCast(true);
      return true;
    }

    this.flushGearWear();
    const shouldAbort = this.callbacks.onResetCast?.(this.phase);
    const isSnagged = this.resetCast(true);
    if (isSnagged) return false;
    // The bait is gone and the rod is out of the water: the HUD must know, or
    // it would not let another bait be picked.
    if (shouldAbort) this.callbacks.onPhaseChange(this.phase);
    return !shouldAbort;
  }

  /** Not farther than the line lets. */
  private getLanding(pixel: IScreenPoint): IScreenPoint | null {
    const { width: W, height: H } = this.app.screen;
    const target = validateCast(
      pixel,
      W,
      H,
      this.config.allowedCastArea,
      this.config.environment.waterBoundaryY,
    );
    if (!target) return null;

    const wantedM = this.getShoreDistance(target.pixelY) * WATER_LENGTH_M;
    this.castDistanceM = Math.min(wantedM, this.availableLineM);
    if (wantedM <= this.availableLineM) {
      return { x: target.pixelX, y: target.pixelY };
    }
    const share = this.availableLineM / WATER_LENGTH_M;
    return { x: target.pixelX, y: H - share * this.getWaterHeight(H) };
  }

  private getCastError(): string | null {
    if (!this.isGearReady) return this.getGearError();
    return this.isSpinning || this.baitAvailable ? null : 'error.no_bait';
  }

  private getGearError(): string {
    if (!this.rodConfig || this.hookConfig) return 'error.gear_incomplete';
    return this.rodConfig.rodCategory === 'spinning'
      ? 'error.no_lure'
      : 'error.no_hook';
  }

  private getHookChance({ isTrash, stateTimer, biteTimeout }: Fish): number {
    const quality = this.hookConfig?.quality ?? 0.5;
    if (!this.isSpinning) return quality;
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
      if (this.isSpinning) {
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
  }

  setThrownGroundbait(thrown: IThrownGroundbait | null): void {
    this.thrownGroundbait = thrown?.lakeId === this.config.id ? thrown : null;
  }

  playGroundbaitThrow(kind: GroundbaitTypeType): void {
    const { width: W, height: H } = this.app.screen;
    this.groundbaitEffect.spawn(W, H, kind);
  }

  setBaseDepth(depth: number): void {
    // A feeder that is out lies on the bottom, whatever the float is set to.
    if (this.phase !== 'idle' && this.hookConfig?.rigType === 'feeder') return;
    this.hookDepthM = depth / 100;
    if (this.hookConfig?.rigType === 'float') {
      this.callbacks.onDepthChange(this.hookDepthM);
    }
  }

  setWeather(type: WeatherType): void {
    this.weather = type;
    if (this.bgRenderer && this.app) {
      const { width: W, height: H } = this.app.screen;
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
      if (this.isSpinning) this.pressToStrike();
      else this.hookFish();
    } else if (this.phase === 'waiting' && !this.isSpinning) {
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
      this.snagMechanic.checkStaticSnag(
        this.hookConfig?.rigType,
        this.isBaitOnBottom(),
      )
    ) {
      this.startSnag();
      return true;
    }

    this.phase = 'idle';

    const { width: W, height: H } = this.app.screen;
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
    this.callbacks.onTensionChange(this.tension, false);
    if (!suppressPhaseEvent) {
      this.callbacks.onPhaseChange(this.phase);
    }
    this.smoothedInterest = 0;
    this.targetInterest = 0;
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
    return this.isSpinning
      ? this.currentLureDepthM
      : Math.min(this.hookDepthM, this.groundDepthM);
  }

  private isBaitOnBottom(): boolean {
    return (
      this.getBaitDepth() >=
      this.groundDepthM - SCENE_TIMING.bottomDetectionTolerance
    );
  }

  private startSnag(): void {
    this.phase = 'snagged';
    this.callbacks.onPhaseChange(this.phase);
    this.callbacks.onSnagStart?.();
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
    const { width: W, height: H } = this.app.screen;

    this.expireGroundbait();
    this.askOtherPictures();

    this.timeSinceCast += deltaTime;

    if (this.updateTimeOfDay()) {
      this.bgRenderer.setPicture(this.timeOfDay);
      this.bgRenderer.drawBackground(W, H, this.timeOfDay, this.weather);
    }

    this.debugLayer.update(deltaTime);
    this.updateStrikeHint(deltaTime);
    this.castAim.update(deltaTime, W, H, !this.isCast);
    this.updateSurroundings(deltaTime, W, H);

    this.interest = this.updatePhase(deltaTime, W, H);

    this.totalTime += deltaTime;
    if (this.totalTime > TIME_LOOP_SEC) this.totalTime -= TIME_LOOP_SEC;

    const { rodTint } = this.bgRenderer;
    this.groundbaitEffect.update(deltaTime, rodTint);
    this.bubbleEffect.update(deltaTime, getBubbleScale(W), rodTint);
    this.updateWildlife(deltaTime, W, H);
    this.spawnBubbles(deltaTime, W, H);

    const scale = getRenderScale(W);
    this.updateRig(deltaTime, scale);
    this.updateHookedFish(deltaTime, scale);
    this.updateRod(deltaTime, H, scale);
  }

  private updateSurroundings(deltaTime: number, W: number, H: number): void {
    const { bgRenderer, weather, rigPlace } = this;
    const now = TimeManager.getTime(this.timeMode);
    const hour = now.getUTCHours() + now.getUTCMinutes() / 60;

    bgRenderer.update(deltaTime, hour);
    this.nature.update(deltaTime, hour, weather, rigPlace);
    this.lensDrops.update(
      deltaTime,
      { width: W, height: H },
      weather === 'rain',
      bgRenderer.shownPicture,
      bgRenderer.sceneTint,
      rigPlace,
    );
    this.splashEffect.update(deltaTime, bgRenderer.rodTint, bgRenderer.seaGlow);
  }

  /** Returns how much a fish is interested in the bait. */
  private updatePhase(deltaTime: number, W: number, H: number): number {
    if (this.phase === 'waiting') {
      const isSettled =
        this.isSpinning || this.timeSinceCast > SETTLE_AFTER_CAST_SEC;
      return isSettled ? this.updateWaitingPhase(W, H, deltaTime) : 0;
    }
    if (this.phase === 'bite') this.updateBitePhase(deltaTime);
    else if (this.phase === 'reeling')
      this.updateReelingPhaseVisuals(W, H, deltaTime);
    return 0;
  }

  /** Things look smaller at the far shore. */
  private getPerspective(y: number, from: number, growth: number): number {
    return from + growth * (1 - this.getShoreDistance(y));
  }

  private spawnBubbles(deltaTime: number, W: number, H: number): void {
    const digger = this.isCast ? this.potentialBiter?.config.id : undefined;
    if (
      digger &&
      BOTTOM_FEEDERS.has(digger) &&
      Math.random() < deltaTime * DIGGING_BUBBLES_PER_SEC
    ) {
      const scale = this.getPerspective(this.hookY, 0.55, 0.3);
      this.bubbleEffect.spawn(this.hookX, this.hookY, 1, scale);
    }

    const isRaining = this.weather === 'rain';
    const { rain, dry } = STRAY_BUBBLES_PER_SEC;
    if (Math.random() >= deltaTime * (isRaining ? rain : dry)) return;

    const place = this.findWaterPlace(W, H);
    if (!place) return;
    const isByRig =
      this.isCast &&
      Math.hypot(place.x - this.hookX, place.y - this.hookY) <
        BUBBLES_OFF_RIG * getRenderScale(W);
    if (isByRig) return;

    this.bubbleEffect.spawn(
      place.x,
      place.y,
      isRaining ? 1 : 1 + Math.floor(Math.random() * 3),
      this.getPerspective(place.y, 0.25, 0.5),
    );
  }

  private findWaterPlace(W: number, H: number): IScreenPoint | null {
    const place = this.sectorSystem.getRandomAllowedPosition();
    return place && { x: place.x * W, y: place.y * H };
  }

  private updateRig(deltaTime: number, renderScale: number): void {
    const { phase, hookX: x, hookY: y, bgRenderer, isFloatOut } = this;
    const perspective = this.getPerspective(y, 0.55, 0.3);

    this.hook.update(
      this.isCast && !isFloatOut && !this.isLineLost
        ? { x, y, scale: perspective * renderScale }
        : null,
      bgRenderer.rodTint,
    );
    this.float.update(
      isFloatOut
        ? {
            x,
            y,
            scale: perspective * Math.sqrt(renderScale),
            isBite: phase === 'bite',
            interest: phase === 'waiting' ? this.interest : 0,
            isLoose: this.hookDepthM > this.groundDepthM,
            timeSinceCast: this.timeSinceCast,
            time: this.totalTime,
          }
        : null,
      deltaTime,
      bgRenderer.rodTint,
      bgRenderer.nightShare,
    );
  }

  /** The one that is being pulled out; trash casts no shadow. */
  private get fishOnHook(): Fish | null {
    const hooked = this.phase === 'reeling' ? this.hookedFish : null;
    return hooked?.isTrash ? null : hooked;
  }

  private updateHookedFish(deltaTime: number, renderScale: number): void {
    const { phase, hookX: x, hookY: y, fishOnHook: fish } = this;

    this.fishShadow.update(
      fish && {
        x,
        y,
        weight: fish.weight,
        shoreDistance: this.getShoreDistance(y),
        runPower: fish.fight.drive,
        heading: getHeading(fish.fight),
        scale: this.getPerspective(y, 0.55, 0.3) * renderScale,
      },
      phase === 'escaped' || phase === 'broken',
      deltaTime,
      this.bgRenderer.sceneTint,
    );
  }

  private updateRod(deltaTime: number, H: number, renderScale: number): void {
    const { phase, isCast, fishOnHook } = this;
    const fight = phase === 'reeling' ? this.hookedFish?.fight : undefined;

    const goal = computeRodVisuals({
      phase,
      isCast,
      hookX: this.hookX,
      hookY: this.hookY,
      castX: this.castX,
      floatKnot: this.isFloatOut ? this.float.knot : null,
      canvasHeight: H,
      safeLeft: this.safeLeft,
      renderScale,
      tension: this.tension,
      playerReeling: this.playerReeling,
      groundDepthM: this.groundDepthM,
      currentLureDepthM: this.currentLureDepthM,
      rigType: this.hookConfig?.rigType,
      feel: RIG_FEEL[getRig(this.hookConfig, this.rodConfig)],
      maxInterest: this.interest,
      biteSec: this.hookedFish?.stateTimer ?? 0,
      time: this.totalTime,
      timeSinceCast: this.timeSinceCast,
      runPower: fight ? getRunPower(fight) : 0,
      slackPower: fight ? getSlackPower(fight) * (1 - fight.reelPower) : 0,
      fishStrength: fishOnHook ? getStrength(fishOnHook.weight) : 0,
    });
    this.rodMotion.update(deltaTime, goal, !!fight);

    const { baseX, tension, slack } = this.rodMotion;
    this.rod.setTint(this.bgRenderer.rodTint);
    this.rod.update(deltaTime, {
      baseX,
      baseY: H,
      aimX: isCast ? goal.aimX : baseX,
      hookX: goal.lineTargetX,
      hookY: goal.lineTargetY,
      tension,
      lineSlack: slack,
      isCast,
      scale: renderScale,
    });
  }

  beforeRender(): void {
    this.bgRenderer.beforeRender(this.app.renderer);
  }

  getTacklePlace(): ITacklePlace {
    return {
      base: { x: this.rodMotion.baseX, y: this.app.screen.height },
      tip: { x: this.rod.tipX, y: this.rod.tipY },
      rig: this.rigPlace,
    };
  }

  private updateWildlife(deltaTime: number, W: number, H: number): void {
    const { phase, rod } = this;
    const isQuiet =
      phase === 'idle' ||
      (phase === 'waiting' && this.interest < 0.2 && !this.playerReeling);

    this.wildlife.update(deltaTime, {
      width: W,
      height: H,
      phase,
      timeOfDay: this.timeOfDay,
      weather: this.weather,
      rig: this.rigPlace,
      rodTip: {
        x: rod.tipX || this.hookX + 20,
        y: rod.tipY || this.hookY - 100,
      },
      isRodCalm: isQuiet && !this.isSpinning,
      findPlace: () => this.findWaterPlace(W, H),
    });
  }

  resize(newW: number, newH: number): void {
    const oldW = this.lastW || newW;
    const oldH = this.lastH || newH;
    if (oldW === newW && oldH === newH) return;

    this.strikeHint.resize(newW, newH);

    const { waterBoundaryY } = this.config.environment;
    const move = ({ x, y }: IScreenPoint): IScreenPoint => {
      const share = (y - oldH * waterBoundaryY) / this.getWaterHeight(oldH);
      return {
        x: (x / oldW) * newW,
        y: newH * waterBoundaryY + share * this.getWaterHeight(newH),
      };
    };
    ({ x: this.hookX, y: this.hookY } = move({ x: this.hookX, y: this.hookY }));
    ({ x: this.castX, y: this.castY } = move({ x: this.castX, y: this.castY }));
    if (this.hookedFish) {
      this.hookedFish.position = move(this.hookedFish.position);
    }

    this.depthSystem = new DepthSystem(this.config.depthMap);
    this.sectorSystem = this.createSectorSystem(newW, newH);
    this.debugLayer.setSystems(this.depthSystem, this.sectorSystem);
    this.debugLayer.resize();
    this.lensDrops.clear();
    this.wildlife.clear();

    this.bgRenderer.drawBackground(newW, newH, this.timeOfDay, this.weather);
    this.bgRenderer.drawObstacles(newW, newH);
    this.nature.resize(newW, newH);

    this.lastW = newW;
    this.lastH = newH;
    this.rodMotion.forgetPlace();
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
    this.fishShadow.destroy();
    this.wildlife.destroy();
    this.strikeHint.destroy();
    this.castAim.destroy();
    this.bgRenderer.destroy();
    releaseBackgrounds(this.backgroundUrls);
  }

  private updateWaitingPhase(W: number, H: number, deltaTime: number): number {
    const { isSpinning, hookConfig } = this;
    let isLureDrifting = false;
    if (isSpinning && hookConfig) {
      const lure = this.leadLure(hookConfig, W, H, deltaTime);
      if (lure.isAshore) {
        this.resetCast();
        return this.smoothedInterest;
      }
      isLureDrifting = lure.isDrifting;
    }

    const biter = this.lookForBite(W, H, deltaTime, isLureDrifting);
    this.updateInterest(deltaTime);

    if (
      this.snagMechanic.updateSpinningSnag({
        rigType: hookConfig?.rigType,
        isOnBottom: this.isBaitOnBottom(),
        isMoving: this.playerReeling,
        deltaTime,
      })
    ) {
      this.startSnag();
      return this.smoothedInterest;
    }

    if (biter) {
      const spawn = this.sectorSystem.getConfigForSpecies(biter.config.id);
      biter.generateWeight(spawn?.maxWeight);
      this.hookedFish = biter;
      if (isSpinning) this.strikeLure(biter, W);
      else this.takeBait();
    }

    return this.smoothedInterest;
  }

  private leadLure(
    hookConfig: IHookConfig,
    W: number,
    H: number,
    deltaTime: number,
  ): { isDrifting: boolean; isAshore: boolean } {
    this.reelRhythm.pass(deltaTime);
    const lure = updateSpinningLure({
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
      hookConfig,
      retrieveSpeed: this.currentRetrieveSpeed,
      lakeMaxDepthM: this.config.depthMap.maxDepth,
      getDepthAt: (x, y) => this.getGroundDepthAt(x, y),
      isPositionAllowed: (x, y) =>
        !!this.sectorSystem.getSectorAt(x / W, y / H),
    });
    const isDrifting =
      !this.playerReeling && lure.currentLureDepthM !== this.currentLureDepthM;

    this.hookY = lure.hookY;
    this.castX = lure.castX;
    this.castY = lure.castY;
    this.currentLureDepthM = lure.currentLureDepthM;
    this.groundDepthM = lure.groundDepthM;

    GameEvents.emit('lureDepth', {
      depth: this.currentLureDepthM,
      groundDepth: this.groundDepthM,
      x: this.hookX,
      canvasWidth: W,
    });
    if (this.playerReeling) this.drawWake(WAKE.retrieve, deltaTime);

    return { isDrifting, isAshore: lure.reachedShore };
  }

  private lookForBite(
    W: number,
    H: number,
    deltaTime: number,
    isLureDrifting: boolean,
  ): Fish | null {
    const { isSpinning } = this;
    this.biteUpdateTimer += deltaTime;
    const pauseSec = isSpinning ? 0 : this.potentialBiter ? 1.2 : 1.0;
    if (this.biteUpdateTimer < pauseSec) return null;

    const elapsedSec = this.biteUpdateTimer;
    this.biteUpdateTimer = 0;
    const {
      isSilent,
      lostReason,
      newFollower,
      biteSpeciesId,
      progressSpeciesId,
      progress,
    } = detectSectorBite({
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
      getPreferredDepthRange: (speciesId) =>
        this.sectorSystem.getConfigForSpecies(speciesId)?.preferredDepthRange ??
        ANY_DEPTH,
      waitingSec: this.timeSinceCast,
      potentialBiterSpeciesId: this.potentialBiter?.config.id,
    });

    if (isSilent) this.hintAtSilence(elapsedSec);
    else if (isSpinning) this.silentSec = 0;
    if (lostReason) this.callbacks.onHint?.(lostReason);

    const wasFollowed = this.activeFollower !== null;
    this.activeFollower = newFollower;

    if (biteSpeciesId) {
      this.potentialBiter = null;
      const canBeTrash = !isSpinning || (this.playerReeling && !wasFollowed);
      return this.createFish(biteSpeciesId, canBeTrash);
    }

    let biter: Fish | null = null;
    if (progressSpeciesId && !isSpinning) {
      biter = this.nibble(progressSpeciesId);
    } else if (
      this.potentialBiter &&
      !isSpinning &&
      Math.random() < BITE_DETECTION.loseInterestChance
    ) {
      this.potentialBiter = null;
    }
    this.targetInterest = Math.max(this.targetInterest, progress);
    return biter;
  }

  private createFish(speciesId: string, canBeTrash: boolean): Fish {
    const fish = new Fish(FISH_SPECIES[speciesId], this.hookX, this.hookY);
    if (canBeTrash && Math.random() < this.config.trashChance) {
      fish.isTrash = true;
    }
    return fish;
  }

  /** A fish touches a still bait a few times before it takes it. */
  private nibble(speciesId: string): Fish | null {
    if (this.potentialBiter?.config.id !== speciesId) {
      this.potentialBiter = this.createFish(speciesId, true);
    }
    const fish = this.potentialBiter;
    fish.nibblesDone++;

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
      return null;
    }

    const isTiredOfWaiting = fish.nibblesDone > 3 && Math.random() < 0.5;
    if (isTiredOfWaiting || fish.nibblesDone >= fish.targetNibbles) {
      this.potentialBiter = null;
      return fish;
    }
    this.targetInterest = 0.5;
    return null;
  }

  private updateInterest(deltaTime: number): void {
    const { isSpinning } = this;
    if (isSpinning) this.targetInterest = this.activeFollower?.interest ?? 0;

    const share = 1 - Math.pow(0.0001, deltaTime);
    this.smoothedInterest +=
      (this.targetInterest - this.smoothedInterest) * Math.min(1, share);

    if (!isSpinning) {
      const decayRate = this.potentialBiter ? 0.08 : 0.5;
      this.targetInterest = Math.max(
        0,
        this.targetInterest - decayRate * deltaTime,
      );
    }
    if (this.targetInterest === 0 && this.smoothedInterest < 0.01) {
      this.smoothedInterest = 0;
    }
  }

  private takeBait(): void {
    this.phase = 'bite';
    this.strikeHint.flash();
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

  private strikeLure(fish: Fish, W: number): void {
    const { min, range } = LURE_STRIKE.windowSec;
    fish.biteTimeout = min + Math.random() * range;
    fish.depth = this.currentLureDepthM;
    this.strikePressSec = null;
    this.wasPressTooShort = false;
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

  private syncEnvironmentDepth(fish: Fish): void {
    this.groundDepthM = this.getGroundDepthAt(this.hookX, this.hookY);
    this.currentLureDepthM = fish.depth;
  }

  private updateBitePhase(deltaTime: number): void {
    const fish = this.hookedFish;
    if (!fish) return;

    fish.stateTimer += deltaTime;
    const { x, y } = fish.dragBait(deltaTime);
    const { width, height } = this.app.screen;
    if (this.sectorSystem.getSectorAt(x / width, y / height)) {
      fish.position = { x, y };
    }

    this.hookX = fish.position.x;
    this.hookY = fish.position.y;

    this.syncEnvironmentDepth(fish);

    if (this.isSpinning) {
      this.reelRhythm.pass(deltaTime);
      if (this.holdToStrike(fish)) return;
    }
    if (fish.stateTimer > fish.biteTimeout) this.endBite(fish);
  }

  /** The player has not struck in time. */
  private endBite(fish: Fish): void {
    if (!this.isSpinning) {
      this.hookedFish = null;
      this.phase = 'escaped';
      this.callbacks.onPhaseChange(this.phase, false, 'late');
      this.scheduleReset(SCENE_TIMING.escapedResetDelay);
    } else if (
      this.playerReeling &&
      Math.random() < LURE_STRIKE.selfHookChance
    ) {
      this.startFight(fish);
      this.callbacks.onPlayerReeling?.(true);
    } else {
      this.missStrike(
        fish,
        this.wasPressTooShort ? 'strikeShort' : 'strikeLate',
      );
    }
  }

  private updateReelingPhaseVisuals(
    W: number,
    H: number,
    deltaTime: number,
  ): void {
    const fish = this.hookedFish;
    if (!fish) return;

    const reelingResult = updateReelingPhase(
      {
        hookedFish: fish,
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

    this.syncEnvironmentDepth(fish);
    this.showRun(fish, W, deltaTime);

    if (reelingResult.newPhase) {
      this.endFight(fish, reelingResult.newPhase, W);
      if (reelingResult.catchResult) {
        this.callbacks.onCatch(reelingResult.catchResult);
      }
    }
  }

  private endFight(fish: Fish, outcome: GamePhaseType, W: number): void {
    this.phase = outcome;
    this.flushGearWear();
    this.callbacks.onPhaseChange(
      outcome,
      outcome === 'escaped',
      this.tension.escapeReason,
    );

    if (outcome === 'broken') {
      // updateReelingPhase has already reported what broke. A second report
      // here would take the hook, the bait and the line twice.
      this.scheduleReset(SCENE_TIMING.brokenResetDelay);
      return;
    }

    const power = Math.min(1, 0.3 + fish.weight / 15);
    this.splashEffect.spawn(this.hookX, this.hookY, power, getRenderScale(W));
    if (outcome === 'escaped') {
      this.scheduleReset(SCENE_TIMING.escapedResetDelay);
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

    const { width, height } = this.app.screen;
    const sector = this.sectorSystem.getSectorAt(
      this.hookX / width,
      this.hookY / height,
    );
    this.callbacks.onHint?.(
      explainSilence({
        bait: this.activeBait,
        rigType: this.hookConfig?.rigType,
        residents: (this.config.fishSpawns.species ?? []).map(
          ({ speciesId }) => speciesId,
        ),
        nearby: (sector?.availabilityList ?? []).map(
          ([speciesId]) => speciesId,
        ),
      }),
    );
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

  private updateStrikeHint(deltaTime: number): void {
    const isFight = this.phase === 'reeling';
    this.strikeHint.update(deltaTime, {
      // On a spinning rod the strike is felt by the rod, not shown by a frame.
      isBite: this.phase === 'bite' && !this.isSpinning,
      isFight,
      strain: isFight && this.isOverpulled ? this.tension.strain : 0,
      interest: this.smoothedInterest,
      timeOfDay: this.timeOfDay,
      weather: this.weather,
    });
  }
}
