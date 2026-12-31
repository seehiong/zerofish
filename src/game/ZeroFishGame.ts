import * as THREE from 'three';
import { Haptics } from '../engine/Haptics';
import { ParticleSystem } from '../engine/ParticleSystem';
import {
  OceanEnvironmentRig,
  ProceduralCoreRig,
  ProceduralFishRig,
  TileTextureAtlas,
  TileVisualState,
} from '../engine/ProceduralAssets';
import {
  createKitBoss,
  createKitFish,
  createKitOceanEnvironment,
  createKitOceanicCore,
  preloadUnderwaterKit,
} from '../engine/UnderwaterKit';
import { GameTimer, SeahillEngine, type PointerHit } from '../../vendor/seahill-engine/index.js';
import { ReefSounds } from './ReefSounds';
import {
  createSeededRng,
  getDailyChallengeConfig,
  getEndlessWaveConfig,
  getLevelConfig,
  getNextPiece,
  getTodayDateKey,
  getBiomeForLevel,
  getCoreTierForLevel,
  JELLYFISH_STUN_SECONDS,
  NORMAL_START_GRACE_SECONDS,
  pickRandomPiece,
  RELAXED_JELLYFISH_STUN_SECONDS,
  RELAXED_POST_HIT_STUN_SECONDS,
  RELAXED_SPAWN_INTERVAL_MULT,
  RELAXED_SPEED_MULT,
  RELAXED_START_GRACE_SECONDS,
  RELAXED_STARTING_DEFENSE,
  RELAXED_STUN_SECONDS,
  STARTING_LIVES,
  STUN_DURATION_SECONDS,
} from './levels';
import {
  buildOccupancyGrid,
  findValidMoves,
  generateLevelBoard,
  getReachableTileIds,
  isValidChessMove,
  isValidNumberMatch,
  reshuffleBoardForValidMoves,
} from './puzzleLogic';
import {
  addTotalScore,
  saveDailyChallengeCleared,
  saveEndlessRun,
  saveLastPlayedLevel,
  saveLevelCleared,
} from './storage';
import {
  BossHudState,
  BossNameKey,
  CameraMode,
  ChessPiece,
  FishKind,
  GameMode,
  GamePhase,
  HudBanner,
  HudBannerKind,
  HudSnapshot,
  LevelConfig,
  MovementMode,
  PaceMode,
  StretchDanceStyle,
  TileModel,
} from './types';

const STRETCH_INTERVAL_SECONDS = 15 * 60; // 15 minutes continuous play
const STRETCH_PROMPT_COUNT = 5;
const COMBO_WINDOW_SECONDS = 6.0;
const BOSS_SCRAMBLE_INTERVAL = 7.5;
const DANCE_STYLES: StretchDanceStyle[] = ['conga', 'leaps', 'chorus'];

interface TileVisual {
  model: TileModel;
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  topMesh: THREE.Mesh;
  baseMat: THREE.MeshStandardMaterial;
  topMat: THREE.MeshStandardMaterial;
  state: TileVisualState;
  targetPos: THREE.Vector3;
  baseY: number;
  shakeTimer: number;
  clearing: boolean;
  clearProgress: number;
}

interface ActiveFish {
  id: number;
  kind: FishKind;
  rig: ProceduralFishRig;
  pos: THREE.Vector3;
  speed: number;
  phase: number;
  swayAmp: number;
  damage: number;
  stunRemaining: number;
  hp: number;
  maxHp: number;
  baseScale: number;
  attacked: boolean;
  retreatTimer: number;
  recoilTimer: number;
  recoilDir: THREE.Vector3;
  scrambleTimer: number;
}

interface MatchBeam {
  mesh: THREE.Mesh;
  age: number;
  maxAge: number;
}

const CORE_POS = new THREE.Vector3(0, -0.55, -4.65);
const CORE_HIT_TARGET = new THREE.Vector3(0, 0.9, -4.65);
const BOARD_CENTER_Z = 1.65;
// Browsers differ in which of these count as a touch that allows sound.
const _tmpDir = new THREE.Vector3();
const _tmpPos = new THREE.Vector3();

/**
 * ZeroFish gameplay controller built on Seahill Engine.
 */
export class ZeroFishGame {
  private readonly engine: SeahillEngine;
  private readonly audio: ReefSounds;
  private readonly haptics: Haptics;
  private readonly particles: ParticleSystem;
  private readonly tileAtlas: TileTextureAtlas;
  private readonly ocean: OceanEnvironmentRig;
  private readonly core: ProceduralCoreRig;
  private readonly onHudChange: (snapshot: HudSnapshot) => void;

  private readonly boardGroup = new THREE.Group();
  private readonly fishGroup = new THREE.Group();
  private readonly beamGroup = new THREE.Group();

  private readonly tiles = new Map<string, TileVisual>();
  private readonly fishes: ActiveFish[] = [];
  private readonly beams: MatchBeam[] = [];

  private slabMeshes: THREE.Object3D[] = [];
  private slabDisposables: { geo?: THREE.BufferGeometry; mat?: THREE.Material }[] = [];

  private phase: GamePhase = 'menu';
  private gameMode: GameMode = 'campaign';
  private config: LevelConfig = getLevelConfig(1);
  private dailyDateKey = getTodayDateKey();
  private endlessWave = 1;
  private score = 0;
  private bankedRunScore = 0;
  private activePiece: ChessPiece = 'rook';
  private movementMode: MovementMode = 'fixed';
  private paceMode: PaceMode = 'relaxed';
  private lives = STARTING_LIVES;
  private defense = 0;
  private stunRemaining = 0;
  private startGraceTimer = 0;
  private combo = 0;
  private comboTimer = 0;
  private sonarCharge = 0;
  private matchesCleared = 0;
  private reshuffleCount = 0;
  private elapsedSeconds = 0;
  private phaseBeforeStretch: GamePhase = 'playing';
  private readonly playTimer: GameTimer;
  private stretchDanceIndex = 0;
  private stretchPromptIndex = 0;
  private stretchElapsed = 0;
  private stretchConfettiTimer = 0;

  private selectedTileId: string | null = null;
  private hoveredTileId: string | null = null;
  private reachableIds = new Set<string>();
  private hintIds = new Set<string>();
  private hintTimer = 0;

  private spawnTimer = 0;
  private fishIdCounter = 1;
  // Everything random that affects play comes from sessionSeed, which the Daily Challenge sets from the date.
  private sessionSeed = 1;
  private pieceRng: () => number = Math.random;
  private fishSpawned = 0;
  private bossDefeatedThisWave = false;
  private bannerCounter = 1;
  private banner: HudBanner | null = null;
  private bannerTimer = 0;

  private cameraMode: CameraMode = 'tactical';
  private controlsOpen = false;
  private viewportAspect = 1.6;
  private hudSyncAccumulator = 0;
  private tileUnitSize = 1.0;
  private tileGap = 0.1;

  // Demo fish circling in menu backdrop & dancing fish during stretch break
  private menuDemoFish: ActiveFish[] = [];
  private partyFish: ActiveFish[] = [];

  constructor(
    container: HTMLElement,
    onHudChange: (snapshot: HudSnapshot) => void,
    onWebGLFallback?: (lost: boolean) => void,
  ) {
    this.onHudChange = onHudChange;
    this.audio = new ReefSounds();
    this.haptics = new Haptics();

    this.engine = new SeahillEngine({
      container,
      backgroundColor: 0x061621,
      fogColor: 0x061621,
      fogDensity: 0.017,
      onUpdate: (dt, elapsed) => this.update(dt, elapsed),
      onPointerDown: (hit) => this.handlePointerDown(hit),
      onPointerHover: (hit) => this.handlePointerHover(hit),
      onResize: (_w, _h, aspect) => {
        this.viewportAspect = aspect;
        this.updateCameraFraming(false);
      },
      onContextLost: () => onWebGLFallback?.(true),
      onContextRestored: () => onWebGLFallback?.(false),
    });

    this.tileAtlas = new TileTextureAtlas(this.engine.maxAnisotropy);
    preloadUnderwaterKit();
    this.ocean = createKitOceanEnvironment(this.engine.maxAnisotropy);
    this.core = createKitOceanicCore(this.engine.isSoftwareGl);
    this.core.group.position.copy(CORE_POS);

    this.particles = new ParticleSystem();

    this.engine.scene.add(this.ocean.group);
    this.engine.scene.add(this.core.group);
    this.engine.scene.add(this.boardGroup);
    this.engine.scene.add(this.fishGroup);
    this.engine.scene.add(this.beamGroup);
    this.engine.scene.add(this.particles.group);

    this.viewportAspect = Math.max(container.clientWidth, 1) / Math.max(container.clientHeight, 1);
    this.spawnMenuAmbientFish();
    this.audio.playBgm('menu');
    this.updateCameraFraming(true);
    this.engine.warmShaders();
    this.playTimer = this.engine.createTimer({
      durationSeconds: STRETCH_INTERVAL_SECONDS,
      autoStart: true,
      repeat: false,
      onTimeUp: () => this.handlePlayTimerUp(),
      persistence: {
        store: this.engine.storage,
        key: 'zerofish_play_timer_v1',
        saveIntervalSeconds: 5,
      },
    });
    this.syncPauseState();
    this.engine.start();
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    this.emitHud();
  }

  private spawnMenuAmbientFish(): void {
    this.clearMenuAmbientFish();
    for (let i = 0; i < 6; i++) {
      const rig = createKitFish('standard', i, 0.85 + (i % 3) * 0.15);
      const angle = (i / 6) * Math.PI * 2;
      const r = 4.2 + (i % 2) * 1.4;
      const pos = new THREE.Vector3(Math.cos(angle) * r, 0.65 + (i % 3) * 0.35, -4.4 + Math.sin(angle) * r);
      rig.group.position.copy(pos);
      this.fishGroup.add(rig.group);
      this.menuDemoFish.push({
        id: -i - 1,
        kind: 'standard',
        rig,
        pos,
        speed: 0.75 + (i % 3) * 0.2,
        phase: i * 1.1,
        swayAmp: r,
        damage: 1,
        stunRemaining: 0,
        hp: 1,
        maxHp: 1,
        baseScale: 0.85 + (i % 3) * 0.15,
        attacked: false,
        retreatTimer: 0,
        recoilTimer: 0,
        recoilDir: new THREE.Vector3(),
        scrambleTimer: 0,
      });
    }
  }

  private clearMenuAmbientFish(): void {
    for (const f of this.menuDemoFish) {
      this.fishGroup.remove(f.rig.group);
      f.rig.dispose();
    }
    this.menuDemoFish.length = 0;
  }

  private getStunDuration(isJellyfish = false): number {
    if (this.paceMode === 'relaxed') {
      return isJellyfish ? RELAXED_JELLYFISH_STUN_SECONDS : RELAXED_STUN_SECONDS;
    }
    return isJellyfish ? JELLYFISH_STUN_SECONDS : STUN_DURATION_SECONDS;
  }

  private getSpeedMult(): number {
    return this.paceMode === 'relaxed' ? RELAXED_SPEED_MULT : 1.0;
  }

  private getSpawnInterval(): number {
    return this.config.spawnInterval * (this.paceMode === 'relaxed' ? RELAXED_SPAWN_INTERVAL_MULT : 1.0);
  }

  public startLevel(levelNum: number, mode?: MovementMode, pace?: PaceMode): void {
    this.gameMode = 'campaign';
    if (mode) this.movementMode = mode;
    if (pace) this.paceMode = pace;
    const cfg = getLevelConfig(levelNum);
    saveLastPlayedLevel(cfg.level);
    this.beginSession(cfg, cfg.level * 9973 + 42);
  }

  public startDailyChallenge(mode?: MovementMode, pace?: PaceMode): void {
    this.gameMode = 'daily';
    if (mode) this.movementMode = mode;
    if (pace) this.paceMode = pace;
    const daily = getDailyChallengeConfig();
    this.dailyDateKey = daily.dateKey;
    this.beginSession(daily.config, daily.seed);
  }

  public startEndlessMode(mode?: MovementMode, pace?: PaceMode): void {
    this.gameMode = 'endless';
    if (mode) this.movementMode = mode;
    if (pace) this.paceMode = pace;
    this.endlessWave = 1;
    const cfg = getEndlessWaveConfig(1);
    const seed = Math.floor(Date.now() % 1000000) + 17;
    this.beginSession(cfg, seed);
  }

  private beginSession(cfg: LevelConfig, boardSeed: number): void {
    this.audio.stopDanceMusic();
    this.clearPartyFish();
    this.clearMenuAmbientFish();
    this.clearActiveFish();
    this.clearBeams();

    this.config = cfg;
    this.sessionSeed = this.gameMode === 'daily' ? boardSeed : Math.floor(Math.random() * 0x100000000);
    this.pieceRng = createSeededRng(this.sessionSeed ^ 0x51ec3);
    this.fishSpawned = 0;
    this.activePiece =
      this.movementMode === 'random'
        ? pickRandomPiece(this.config.initialPiece, this.pieceRng)
        : this.config.initialPiece;
    this.lives = STARTING_LIVES;
    this.defense = this.paceMode === 'relaxed' ? RELAXED_STARTING_DEFENSE : 0;
    this.stunRemaining = 0;
    this.startGraceTimer =
      this.paceMode === 'relaxed' ? RELAXED_START_GRACE_SECONDS : NORMAL_START_GRACE_SECONDS;
    this.combo = 0;
    this.comboTimer = 0;
    this.sonarCharge = 0;
    this.score = 0;
    this.bankedRunScore = 0;
    this.matchesCleared = 0;
    this.reshuffleCount = 0;
    this.elapsedSeconds = 0;
    this.selectedTileId = null;
    this.hoveredTileId = null;
    this.reachableIds.clear();
    this.hintIds.clear();
    this.hintTimer = 0;
    this.banner = null;
    this.bannerTimer = 0;

    this.core.setLivesVisual(this.lives);
    this.core.setDefenseVisual(this.defense);
    const effectiveTier =
      this.gameMode === 'daily'
        ? 12
        : this.gameMode === 'endless'
          ? this.endlessWave * 2
          : this.config.level;
    this.applyEnvironmentForTier(effectiveTier, boardSeed);

    const rng = createSeededRng(boardSeed);
    const boardConfig = { ...this.config, initialPiece: this.activePiece };
    const tileModels = generateLevelBoard(boardConfig, rng);
    this.buildBoard3D(tileModels);

    this.phase = 'playing';
    this.syncPauseState();
    this.controlsOpen = false;
    this.bossDefeatedThisWave = false;

    if (this.config.isBossLevel) {
      this.spawnBoss();
      this.audio.playBgm('boss');
      this.spawnTimer = 2.6;
    } else {
      this.audio.playBgm('reef', this.gameMode === 'endless' ? this.endlessWave % 2 : this.config.level % 2);
      this.spawnTimer = 0.2;
    }

    this.updateCameraFraming(false);
    this.emitHud();
  }

  public returnToMenu(): void {
    this.bankCurrentScore();
    this.audio.stopDanceMusic();
    this.clearPartyFish();
    this.phase = 'menu';
    this.syncPauseState();
    this.controlsOpen = false;
    this.selectedTileId = null;
    this.hoveredTileId = null;
    this.reachableIds.clear();
    this.hintIds.clear();
    this.clearActiveFish();
    this.clearBeams();
    this.clearBoard3D();
    this.core.setLivesVisual(3);
    this.core.setDefenseVisual(2);
    this.applyEnvironmentForTier(1, 1);
    this.spawnMenuAmbientFish();
    this.audio.playBgm('menu');
    this.updateCameraFraming(false);
    this.emitHud();
  }

  public setControlsOpen(open: boolean): void {
    if (this.controlsOpen === open) return;
    this.controlsOpen = open;
    if (open) {
      this.hoveredTileId = null;
    }
    this.syncPauseState();
    this.updateCameraFraming(false);
  }

  public setPaused(paused: boolean): void {
    if (this.phase === 'stretch' && !paused) {
      this.resumeFromStretch();
      return;
    }
    if (this.phase !== 'playing' && this.phase !== 'paused') return;
    this.controlsOpen = false;
    this.phase = paused ? 'paused' : 'playing';
    this.syncPauseState();
    this.updateCameraFraming(false);
    this.emitHud();
  }

  private syncPauseState(): void {
    const isPaused = document.hidden || this.phase === 'paused';
    this.audio.paused = isPaused;
    if (isPaused || this.controlsOpen || this.phase === 'stretch') {
      this.playTimer.pause();
    } else {
      this.playTimer.resume();
    }
  }

  private handlePlayTimerUp(): void {
    if (this.phase !== 'stretch' && this.phase !== 'paused') {
      this.triggerStretchBreak();
    }
  }

  private readonly handleVisibilityChange = (): void => {
    if (document.hidden && this.phase === 'playing') this.setPaused(true);
    else this.syncPauseState();
  };

  public triggerStretchBreak(): void {
    if (this.phase === 'stretch') return;
    this.phaseBeforeStretch = this.phase === 'paused' ? 'playing' : this.phase;
    this.controlsOpen = false;
    this.phase = 'stretch';
    this.syncPauseState();
    this.stretchElapsed = 0;
    this.stretchConfettiTimer = 0.25;
    this.stretchDanceIndex = Math.floor(Math.random() * DANCE_STYLES.length);
    this.stretchPromptIndex = Math.floor(Math.random() * STRETCH_PROMPT_COUNT);

    // Hide active combat wave fish and menu demo fish in place so positions are preserved on resume
    this.fishes.forEach((f) => {
      f.rig.group.visible = false;
    });
    this.menuDemoFish.forEach((f) => {
      f.rig.group.visible = false;
    });

    this.spawnPartyFish();
    this.audio.startDanceMusic(this.stretchDanceIndex);
    this.particles.spawnShockwave(CORE_POS, 0xfbbf24, 10, 0.85);
    this.particles.burst(CORE_HIT_TARGET, 0x2dd4bf, 22, 5.2, -1.6);
    this.updateCameraFraming(false);
    this.emitHud();
  }

  public cycleStretchDance(): void {
    if (this.phase !== 'stretch') return;
    this.stretchDanceIndex = (this.stretchDanceIndex + 1) % DANCE_STYLES.length;
    this.stretchPromptIndex = (this.stretchPromptIndex + 1) % STRETCH_PROMPT_COUNT;
    this.audio.startDanceMusic(this.stretchDanceIndex);
    this.particles.spawnShockwave(CORE_POS, 0x2dd4bf, 9, 0.7);
    this.emitHud();
  }

  public resumeFromStretch(): void {
    if (this.phase !== 'stretch') return;
    this.audio.stopDanceMusic();
    this.clearPartyFish();
    this.fishes.forEach((f) => {
      f.rig.group.visible = true;
    });
    this.menuDemoFish.forEach((f) => {
      f.rig.group.visible = true;
    });
    this.phase = this.phaseBeforeStretch;
    this.playTimer.reset();
    this.playTimer.start();
    this.syncPauseState();
    this.updateCameraFraming(false);
    this.emitHud();
  }

  private spawnPartyFish(): void {
    this.clearPartyFish();
    const count = 7;
    for (let i = 0; i < count; i++) {
      const rig = createKitFish('standard', i, 0.92 + (i % 3) * 0.14);
      rig.setDancing?.(true);
      const angle = (i / count) * Math.PI * 2;
      const pos = new THREE.Vector3(Math.cos(angle) * 3.4, 1.3, CORE_POS.z + Math.sin(angle) * 3.4);
      rig.group.position.copy(pos);
      this.fishGroup.add(rig.group);
      this.partyFish.push({
        id: -100 - i,
        kind: 'standard',
        rig,
        pos,
        speed: 1.8,
        phase: (i / count) * Math.PI * 2,
        swayAmp: 3.1 + (i % 2) * 0.55,
        damage: 0,
        stunRemaining: 0,
        hp: 1,
        maxHp: 1,
        baseScale: 0.92 + (i % 3) * 0.14,
        attacked: false,
        retreatTimer: 0,
        recoilTimer: 0,
        recoilDir: new THREE.Vector3(),
        scrambleTimer: 0,
      });
    }
  }

  private clearPartyFish(): void {
    for (const f of this.partyFish) {
      this.fishGroup.remove(f.rig.group);
      f.rig.dispose();
    }
    this.partyFish.length = 0;
  }

  /** Feedback for pressing an interface button. Skipped while the game is paused. */
  public playUiTap(): void {
    if (this.phase === 'paused') return;
    this.audio.play('select');
    this.haptics.tap();
  }

  public setMuted(muted: boolean): void {
    this.audio.muted = muted;
    this.emitHud();
  }

  public setHapticsEnabled(enabled: boolean): void {
    this.haptics.setEnabled(enabled);
    this.emitHud();
  }

  public setCameraMode(mode: CameraMode): void {
    this.cameraMode = mode;
    this.updateCameraFraming(false);
    this.emitHud();
  }

  public triggerSonarBlast(): void {
    if (this.phase !== 'playing' || this.sonarCharge < 100) return;

    let activeModels = this.getActiveTileModels();
    if (activeModels.length < 2) return;

    let moves = findValidMoves(
      activeModels,
      this.config.rows,
      this.config.cols,
      this.activePiece,
      this.config.matchRule,
    );
    if (moves.length === 0) {
      this.performAutoReshuffle();
      activeModels = this.getActiveTileModels();
      moves = findValidMoves(
        activeModels,
        this.config.rows,
        this.config.cols,
        this.activePiece,
        this.config.matchRule,
      );
      if (moves.length === 0) return;
    }

    const pick = moves[0];
    const tvA = this.tiles.get(pick.a.id);
    const tvB = this.tiles.get(pick.b.id);
    if (!tvA || !tvB) return;

    this.sonarCharge = 0;

    // Push all active wave fish (and Boss!) far back from the Oceanic Core
    for (const f of this.fishes) {
      if (f.attacked) continue;
      _tmpDir.subVectors(f.pos, CORE_HIT_TARGET);
      if (_tmpDir.lengthSq() < 0.01) {
        _tmpDir.set(0, 0.2, -1);
      } else {
        _tmpDir.normalize();
      }
      const pushDist = f.kind === 'boss' ? 3.8 : 4.5;
      f.pos.addScaledVector(_tmpDir, pushDist);
      f.pos.y = f.kind === 'boss' ? 1.4 : Math.max(0.55, Math.min(2.0, f.pos.y));
      f.pos.z = Math.max(CORE_POS.z - 8.2, f.pos.z);
      f.rig.group.position.copy(f.pos);
      f.stunRemaining = this.getStunDuration(f.kind === 'jellyfish');
      f.rig.setStunned(true);
    }

    this.particles.spawnShockwave(CORE_POS, 0xfbbf24, 15.5, 0.85);
    this.particles.spawnShockwave(CORE_POS, 0x2dd4bf, 12.5, 0.72);
    this.particles.burst(CORE_HIT_TARGET, 0xfbbf24, 24, 6.2, -1.8);
    this.engine.addCameraShake(0.35);
    this.audio.play('sonar_blast');
    this.haptics.sonarBlast();

    this.executeMatch(tvA, tvB, true);
  }

  public triggerHint(): void {
    if (this.phase !== 'playing') return;
    const activeModels = this.getActiveTileModels();
    const moves = findValidMoves(activeModels, this.config.rows, this.config.cols, this.activePiece, this.config.matchRule);
    if (moves.length === 0) {
      this.performAutoReshuffle();
      return;
    }
    // Show where the selected tile can go. If it matches nothing, let go of it and show another pair.
    const fromSelected = moves.find(({ a, b }) => a.id === this.selectedTileId || b.id === this.selectedTileId);
    if (!fromSelected) {
      this.selectedTileId = null;
      this.reachableIds.clear();
    }
    const pick = fromSelected ?? moves[0];
    this.hintIds.clear();
    this.hintIds.add(pick.a.id);
    this.hintIds.add(pick.b.id);
    this.hintTimer = 4;
    this.audio.play('select');
    this.haptics.tap();
    this.refreshAllTileStates();
  }

  private updateCameraFraming(snap: boolean): void {
    if (!this.engine) return;
    const aspect = Math.max(0.42, Math.min(2.4, this.viewportAspect));

    if (this.phase === 'menu' || this.phase === 'stretch') {
      const pos = this.phase === 'stretch'
        ? new THREE.Vector3(0, 5.4, 4.2)
        : new THREE.Vector3(0, 7.6, 5.2);
      const look = new THREE.Vector3(0, 1.25, -4.45);
      if (snap) this.engine.snapCamera(pos, look);
      else {
        this.engine.cameraTargetPos.copy(pos);
        this.engine.cameraTargetLook.copy(look);
      }
      return;
    }

    // Compute board bounding extents
    const boardW = this.config.cols * (this.tileUnitSize + this.tileGap) + 0.7;
    const boardD = this.config.rows * (this.tileUnitSize + this.tileGap) + 0.7;

    // Fit both horizontal board width AND vertical span (core + fish lane + board)
    const fovRad = THREE.MathUtils.degToRad(this.engine.camera.fov);
    const tanHalfV = Math.tan(fovRad / 2);
    const tanHalfH = tanHalfV * aspect;

    // Require boardW to occupy at most ~86% of horizontal frustum
    const distForWidth = (boardW * 0.58) / tanHalfH;
    // Require vertical arena (core at z=-4.65 + board ending at z=BOARD_CENTER_Z+boardD/2) to fit cleanly
    // with comfortable bottom breathing room above Controls / Sonar buttons
    const totalDepthSpan = 6.5 + boardD * 0.58;
    const distForDepth = (totalDepthSpan * 0.65) / tanHalfV;

    const extraDist = this.controlsOpen ? 1.45 : 0;
    const baseDist = Math.max(12.6, distForWidth, distForDepth) + extraDist;

    const isCinematic = this.cameraMode === 'cinematic';
    const elevAngle = isCinematic ? THREE.MathUtils.degToRad(44) : THREE.MathUtils.degToRad(58);
    const baseLookZ = aspect < 0.85 ? 0.15 : 0.25;
    const lookZ = baseLookZ + (this.controlsOpen ? 0.95 : 0);

    const camY = Math.sin(elevAngle) * baseDist;
    const camZ = lookZ + Math.cos(elevAngle) * baseDist;

    const pos = new THREE.Vector3(0, camY, camZ);
    const look = new THREE.Vector3(0, -0.15, lookZ);

    if (snap) this.engine.snapCamera(pos, look);
    else {
      this.engine.cameraTargetPos.copy(pos);
      this.engine.cameraTargetLook.copy(look);
    }
  }

  private gridToWorld(row: number, col: number): THREE.Vector3 {
    const step = this.tileUnitSize + this.tileGap;
    const totalW = (this.config.cols - 1) * step;
    const totalD = (this.config.rows - 1) * step;
    const x = col * step - totalW / 2;
    const z = BOARD_CENTER_Z + (row * step - totalD / 2);
    return new THREE.Vector3(x, 0, z);
  }

  private clearBoard3D(): void {
    this.engine.clearInteractive();
    this.tiles.forEach((tv) => {
      this.boardGroup.remove(tv.group);
      tv.baseMat.dispose();
      tv.topMat.dispose();
      tv.hitMesh.geometry.dispose();
      tv.topMesh.geometry.dispose();
    });
    this.tiles.clear();

    this.slabMeshes.forEach((obj) => this.boardGroup.remove(obj));
    this.slabMeshes = [];
    this.slabDisposables.forEach((d) => {
      d.geo?.dispose();
      d.mat?.dispose();
    });
    this.slabDisposables = [];
  }

  private buildBoard3D(models: TileModel[]): void {
    this.clearBoard3D();

    // Scale tile unit size so every grid 4x3..7x8 fits harmoniously in the reef frame
    const maxDim = Math.max(this.config.cols, this.config.rows);
    if (maxDim <= 4) {
      this.tileUnitSize = 1.24;
      this.tileGap = 0.14;
    } else if (maxDim === 5) {
      this.tileUnitSize = 1.1;
      this.tileGap = 0.12;
    } else if (maxDim === 6) {
      this.tileUnitSize = 0.96;
      this.tileGap = 0.1;
    } else if (maxDim === 7) {
      this.tileUnitSize = 0.85;
      this.tileGap = 0.09;
    } else {
      this.tileUnitSize = 0.78;
      this.tileGap = 0.08;
    }

    const step = this.tileUnitSize + this.tileGap;
    const boardW = this.config.cols * step + 0.42;
    const boardD = this.config.rows * step + 0.42;

    // Carved obsidian reef stone slab beneath the grid
    const slabGeo = new THREE.BoxGeometry(boardW, 0.34, boardD);
    const slabMat = new THREE.MeshStandardMaterial({
      color: 0x0a1c28,
      roughness: 0.78,
      metalness: 0.22,
    });
    const slab = new THREE.Mesh(slabGeo, slabMat);
    slab.position.set(0, -0.22, BOARD_CENTER_Z);
    slab.receiveShadow = true;
    this.boardGroup.add(slab);
    this.slabMeshes.push(slab);
    this.slabDisposables.push({ geo: slabGeo, mat: slabMat });

    // Metallic rim frame around slab
    const rimThickness = 0.09;
    const rimMat = new THREE.MeshStandardMaterial({
      color: 0x2b6279,
      roughness: 0.32,
      metalness: 0.78,
    });
    const hBarGeo = new THREE.BoxGeometry(boardW + rimThickness * 2, 0.14, rimThickness);
    const vBarGeo = new THREE.BoxGeometry(rimThickness, 0.14, boardD);

    const topRim = new THREE.Mesh(hBarGeo, rimMat);
    topRim.position.set(0, -0.02, BOARD_CENTER_Z - boardD / 2 - rimThickness / 2);
    const botRim = new THREE.Mesh(hBarGeo, rimMat);
    botRim.position.set(0, -0.02, BOARD_CENTER_Z + boardD / 2 + rimThickness / 2);
    const leftRim = new THREE.Mesh(vBarGeo, rimMat);
    leftRim.position.set(-boardW / 2 - rimThickness / 2, -0.02, BOARD_CENTER_Z);
    const rightRim = new THREE.Mesh(vBarGeo, rimMat);
    rightRim.position.set(boardW / 2 + rimThickness / 2, -0.02, BOARD_CENTER_Z);

    [topRim, botRim, leftRim, rightRim].forEach((r) => {
      this.boardGroup.add(r);
      this.slabMeshes.push(r);
    });
    this.slabDisposables.push({ geo: hBarGeo, mat: rimMat }, { geo: vBarGeo });

    // Recessed cell sockets so cleared squares read cleanly as chess lanes
    const socketGeo = new THREE.PlaneGeometry(this.tileUnitSize * 0.88, this.tileUnitSize * 0.88);
    socketGeo.rotateX(-Math.PI / 2);
    const socketMat = new THREE.MeshStandardMaterial({
      color: 0x0f2b3c,
      roughness: 0.85,
      metalness: 0.1,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const centerR = Math.floor(this.config.rows / 2);
    const centerC = Math.floor(this.config.cols / 2);

    for (let r = 0; r < this.config.rows; r++) {
      for (let c = 0; c < this.config.cols; c++) {
        const p = this.gridToWorld(r, c);
        if (this.config.hasCenterHole && r === centerR && c === centerC) {
          // Bronze compass emblem in center empty square
          const medGeo = new THREE.CylinderGeometry(this.tileUnitSize * 0.34, this.tileUnitSize * 0.38, 0.08, 12);
          const medMat = new THREE.MeshStandardMaterial({
            color: 0xb08b57,
            roughness: 0.3,
            metalness: 0.85,
          });
          const med = new THREE.Mesh(medGeo, medMat);
          med.position.set(p.x, -0.02, p.z);
          this.boardGroup.add(med);
          this.slabMeshes.push(med);
          this.slabDisposables.push({ geo: medGeo, mat: medMat });
        } else {
          const socket = new THREE.Mesh(socketGeo, socketMat);
          socket.position.set(p.x, -0.03, p.z);
          this.boardGroup.add(socket);
          this.slabMeshes.push(socket);
        }
      }
    }
    this.slabDisposables.push({ geo: socketGeo, mat: socketMat });

    // Build interactive 3D number tiles
    for (const model of models) {
      const tv = this.createTileVisual(model);
      this.tiles.set(model.id, tv);
      this.boardGroup.add(tv.group);
      this.engine.registerInteractive(tv.hitMesh);
    }
  }

  private createTileVisual(model: TileModel): TileVisual {
    const group = new THREE.Group();
    const pos = this.gridToWorld(model.row, model.col);
    const baseY = 0.1;
    group.position.set(pos.x, baseY + 0.65, pos.z); // Drop in smoothly on spawn

    // Beveled tile body
    const bodyGeo = new THREE.BoxGeometry(this.tileUnitSize * 0.94, 0.22, this.tileUnitSize * 0.94);
    const baseMat = new THREE.MeshStandardMaterial({
      color: 0x16394e,
      roughness: 0.42,
      metalness: 0.45,
      emissive: 0x000000,
      emissiveIntensity: 0,
    });
    const hitMesh = new THREE.Mesh(bodyGeo, baseMat);
    hitMesh.castShadow = true;
    hitMesh.receiveShadow = true;
    hitMesh.userData.tileId = model.id;
    group.add(hitMesh);

    // Crisp top numeral plate
    const topGeo = new THREE.PlaneGeometry(this.tileUnitSize * 0.9, this.tileUnitSize * 0.9);
    topGeo.rotateX(-Math.PI / 2);
    const topMat = new THREE.MeshStandardMaterial({
      map: this.tileAtlas.get(model.value, 'default'),
      roughness: 0.3,
      metalness: 0.12,
      emissive: 0x082032,
      emissiveIntensity: 0.15,
    });
    const topMesh = new THREE.Mesh(topGeo, topMat);
    topMesh.position.y = 0.115;
    group.add(topMesh);

    return {
      model: { ...model },
      group,
      hitMesh,
      topMesh,
      baseMat,
      topMat,
      state: 'default',
      targetPos: new THREE.Vector3(pos.x, baseY, pos.z),
      baseY,
      shakeTimer: 0,
      clearing: false,
      clearProgress: 0,
    };
  }

  private setTileState(tv: TileVisual, state: TileVisualState): void {
    if (tv.state === state && tv.topMat.map === this.tileAtlas.get(tv.model.value, state)) return;
    tv.state = state;
    tv.topMat.map = this.tileAtlas.get(tv.model.value, state);
    tv.topMat.needsUpdate = true;

    if (state === 'selected') {
      tv.baseMat.color.setHex(0xb45309);
      tv.baseMat.emissive.setHex(0xf59e0b);
      tv.baseMat.emissiveIntensity = 0.45;
    } else if (state === 'reachable') {
      tv.baseMat.color.setHex(0x115e59);
      tv.baseMat.emissive.setHex(0x2dd4bf);
      tv.baseMat.emissiveIntensity = 0.28;
    } else if (state === 'hint') {
      tv.baseMat.color.setHex(0x86198f);
      tv.baseMat.emissive.setHex(0xe879f9);
      tv.baseMat.emissiveIntensity = 0.55;
    } else if (state === 'mismatch') {
      tv.baseMat.color.setHex(0xdc2626);
      tv.baseMat.emissive.setHex(0xff2d55);
      tv.baseMat.emissiveIntensity = 0.85;
    } else if (state === 'matched') {
      tv.baseMat.color.setHex(0x0d9488);
      tv.baseMat.emissive.setHex(0x5eead4);
      tv.baseMat.emissiveIntensity = 0.85;
    } else {
      tv.baseMat.color.setHex(0x16394e);
      tv.baseMat.emissive.setHex(0x000000);
      tv.baseMat.emissiveIntensity = 0;
    }
  }

  /** Tiles in reach of the selected one. A hint hides them, so that it stands alone. */
  private showsReachable(id: string): boolean {
    return this.hintTimer <= 0 && this.reachableIds.has(id);
  }

  private refreshAllTileStates(): void {
    this.tiles.forEach((tv) => {
      if (tv.model.cleared || tv.clearing) return;
      if (tv.shakeTimer > 0) {
        this.setTileState(tv, 'mismatch');
      } else if (tv.model.id === this.selectedTileId) {
        this.setTileState(tv, 'selected');
      } else if (this.hintTimer > 0 && this.hintIds.has(tv.model.id)) {
        this.setTileState(tv, 'hint');
      } else if (this.showsReachable(tv.model.id)) {
        this.setTileState(tv, 'reachable');
      } else {
        this.setTileState(tv, 'default');
      }
    });
  }

  private getActiveTileModels(): TileModel[] {
    const list: TileModel[] = [];
    this.tiles.forEach((tv) => {
      if (!tv.model.cleared && !tv.clearing) {
        list.push(tv.model);
      }
    });
    return list;
  }

  private handlePointerHover(hit: PointerHit | null): void {
    if (this.phase !== 'playing' || this.controlsOpen) {
      this.hoveredTileId = null;
      return;
    }
    const id = (hit?.object.userData.tileId as string | undefined) ?? null;
    this.hoveredTileId = id;
  }

  private handlePointerDown(hit: PointerHit | null): void {
    if (this.phase !== 'playing' || this.controlsOpen) return;
    if (!hit) {
      if (this.selectedTileId) {
        this.selectedTileId = null;
        this.reachableIds.clear();
        this.refreshAllTileStates();
      }
      return;
    }

    const tileId = hit.object.userData.tileId as string | undefined;
    if (!tileId) return;
    const tapped = this.tiles.get(tileId);
    if (!tapped || tapped.model.cleared || tapped.clearing) return;

    // Tapping same tile deselects
    if (this.selectedTileId === tileId) {
      this.selectedTileId = null;
      this.reachableIds.clear();
      this.refreshAllTileStates();
      return;
    }

    // First selection
    if (!this.selectedTileId) {
      this.selectTile(tapped);
      return;
    }

    const first = this.tiles.get(this.selectedTileId);
    if (!first || first.model.cleared || first.clearing) {
      this.selectTile(tapped);
      return;
    }

    const activeModels = this.getActiveTileModels();
    const occupied = buildOccupancyGrid(activeModels, this.config.rows, this.config.cols);
    const canMove = isValidChessMove(
      first.model.row,
      first.model.col,
      tapped.model.row,
      tapped.model.col,
      this.activePiece,
      occupied,
    );

    if (!canMove) {
      // Invalid chess move: flash red, play buzzer sound, and let player pick cleanly
      this.triggerWrongFeedback(first, tapped, 'wrongMove');
      return;
    }

    const matchesRule = isValidNumberMatch(first.model.value, tapped.model.value, this.config.matchRule);
    if (matchesRule) {
      this.executeMatch(first, tapped);
    } else {
      // Valid chess move, wrong number combination
      this.triggerWrongFeedback(first, tapped, 'wrongMatch');
    }
  }

  private triggerWrongFeedback(
    first: TileVisual,
    tapped: TileVisual,
    reason: 'wrongMove' | 'wrongMatch',
  ): void {
    this.combo = 0;
    this.comboTimer = 0;
    first.shakeTimer = 0.52;
    tapped.shakeTimer = 0.52;
    this.selectedTileId = null;
    this.reachableIds.clear();
    this.particles.burst(tapped.targetPos, 0xf43f5e, 10, 3.2, -2.5);
    this.engine.addCameraShake(0.12);
    this.audio.play('mismatch');
    this.haptics.mismatch();
    this.showBanner(reason, 'damage', 1.15, {
      piece: this.activePiece,
      matchRule: this.config.matchRule,
    });
    this.refreshAllTileStates();
    this.emitHud();
  }

  private selectTile(tv: TileVisual): void {
    this.selectedTileId = tv.model.id;
    // Choosing another tile ends the hint, so its own moves show.
    if (!this.hintIds.has(tv.model.id)) {
      this.hintIds.clear();
      this.hintTimer = 0;
    }
    const activeModels = this.getActiveTileModels();
    this.reachableIds = getReachableTileIds(
      tv.model,
      activeModels,
      this.config.rows,
      this.config.cols,
      this.activePiece,
    );
    this.audio.play('select');
    this.haptics.tap();
    this.refreshAllTileStates();
  }

  private executeMatch(a: TileVisual, b: TileVisual, fromSonar = false): void {
    a.model.cleared = true;
    b.model.cleared = true;
    a.clearing = true;
    b.clearing = true;
    a.clearProgress = 0;
    b.clearProgress = 0;
    this.setTileState(a, 'matched');
    this.setTileState(b, 'matched');
    this.engine.unregisterInteractive(a.hitMesh);
    this.engine.unregisterInteractive(b.hitMesh);

    this.selectedTileId = null;
    this.reachableIds.clear();
    this.hintIds.clear();
    this.hintTimer = 0;

    this.combo += 1;
    this.comboTimer = COMBO_WINDOW_SECONDS;
    this.matchesCleared += 1;
    this.score += 100 * this.combo;

    if (!fromSonar) {
      const chargeGain = this.combo >= 3 ? 35 : 25;
      this.sonarCharge = Math.min(100, this.sonarCharge + chargeGain);
    }

    // Unlimited +1 DEF per match & stun on all fish!
    this.defense += 1;
    this.stunRemaining = this.getStunDuration(false);
    this.core.setDefenseVisual(this.defense);
    this.core.pulseImpact(true);

    // Visual beam between matched tiles + burst particles + energy bolt to core + stun shockwave
    this.spawnMatchBeam(a.group.position, b.group.position);
    this.particles.burst(a.group.position, 0x2dd4bf, 14, 3.8, -2.5);
    this.particles.burst(b.group.position, 0xfbbf24, 14, 3.8, -2.5);

    const midPoint = new THREE.Vector3().addVectors(a.group.position, b.group.position).multiplyScalar(0.5);
    this.particles.spawnEnergyBolt(midPoint, CORE_HIT_TARGET, 0x5eead4, 0.38);
    if (!fromSonar) {
      this.particles.spawnShockwave(CORE_POS, 0x2dd4bf, 11.5, 0.72);
    }

    // Pop any active Golden Koi on screen for +2 DEF & +25% Sonar Charge!
    let koiPopped = false;
    for (const f of this.fishes) {
      if (f.attacked || f.kind !== 'koi') continue;
      f.attacked = true;
      f.retreatTimer = 0.35;
      koiPopped = true;
      this.defense += 2;
      this.sonarCharge = Math.min(100, this.sonarCharge + 25);
      this.score += 200;
      this.particles.burst(f.pos, 0xfde047, 22, 5.2, -1.6);
      this.particles.spawnEnergyBolt(f.pos, CORE_HIT_TARGET, 0xfbbf24, 0.32);
    }
    if (koiPopped) {
      this.core.setDefenseVisual(this.defense);
      this.audio.play('koi_bonus');
      this.haptics.koiBonus();
    }

    // Apply per-fish stun (Moon Jellyfish resists down to reduced stun)
    for (const f of this.fishes) {
      if (f.attacked) continue;
      f.stunRemaining = this.getStunDuration(f.kind === 'jellyfish');
      f.rig.setStunned(true);
    }

    // Fire an energy bolt from the Oceanic Core into the active Reef Boss!
    let bossDefeatedNow = false;
    const boss = this.getActiveBoss();
    if (boss) {
      const bossDmg = fromSonar ? 2 : 1;
      boss.hp = Math.max(0, boss.hp - bossDmg);
      boss.rig.pulseHit?.();
      this.particles.spawnEnergyBolt(CORE_HIT_TARGET, boss.pos, fromSonar ? 0xfbbf24 : 0x5eead4, 0.32);
      this.particles.burst(boss.pos, fromSonar ? 0xfbbf24 : 0x5eead4, 20, 5.2, -1.8);
      if (boss.hp <= 0) {
        this.handleBossDefeated(boss);
        bossDefeatedNow = true;
      } else {
        this.audio.play('boss_hit');
        this.haptics.bossHit();
        this.engine.addCameraShake(0.24);
      }
    }

    if (!fromSonar && !bossDefeatedNow) {
      this.audio.playMatch(this.combo);
      this.haptics.match(this.combo);
    }

    const remaining = this.getActiveTileModels();
    if (remaining.length === 0) {
      if (this.gameMode === 'endless') {
        this.advanceEndlessWave();
      } else {
        this.handleVictory();
      }
      return;
    }

    if (bossDefeatedNow) {
      if (this.movementMode === 'random') {
        this.activePiece = pickRandomPiece(this.activePiece, this.pieceRng);
      }
      // Keep the Boss Defeated banner set inside handleBossDefeated
    } else if (koiPopped) {
      if (this.movementMode === 'random') {
        this.activePiece = pickRandomPiece(this.activePiece, this.pieceRng);
      }
      this.showBanner('koiBonus', 'shift', 1.85);
    } else if (fromSonar) {
      if (this.movementMode === 'random') {
        this.activePiece = pickRandomPiece(this.activePiece, this.pieceRng);
      }
      this.showBanner('sonar', 'stun', 1.85);
    } else if (this.movementMode === 'random') {
      const nextPiece = pickRandomPiece(this.activePiece, this.pieceRng);
      const changed = nextPiece !== this.activePiece;
      this.activePiece = nextPiece;
      if (changed) {
        this.showBanner('matchShift', 'shift', 1.65, { piece: this.activePiece });
      } else {
        this.showBanner('match', 'match', 1.45);
      }
    } else if (this.config.shiftPieceEvery > 0 && this.matchesCleared % this.config.shiftPieceEvery === 0) {
      this.activePiece = getNextPiece(this.activePiece);
      this.showBanner('pieceShift', 'shift', 1.9, { piece: this.activePiece });
    } else {
      this.showBanner('match', 'match', 1.45);
    }

    // Deadlock check: if no valid moves remain, auto-reshuffle positions so legal moves exist!
    const validMoves = findValidMoves(
      remaining,
      this.config.rows,
      this.config.cols,
      this.activePiece,
      this.config.matchRule,
    );
    if (validMoves.length === 0) {
      this.performAutoReshuffle();
    } else {
      this.refreshAllTileStates();
    }

    this.emitHud();
  }

  private advanceEndlessWave(): void {
    const clearedWave = this.endlessWave;
    this.score += 250 * clearedWave;
    this.defense += 1;
    let healed = false;
    if (clearedWave % 3 === 0 && this.lives < STARTING_LIVES) {
      this.lives += 1;
      healed = true;
    }
    this.core.setDefenseVisual(this.defense);
    this.core.setLivesVisual(this.lives);

    // Dismiss any leftover boss cleanly, and push escort fish back gently while next wave drops in
    for (const f of this.fishes) {
      if (f.attacked) continue;
      if (f.kind === 'boss') {
        f.attacked = true;
        f.retreatTimer = 0.45;
        continue;
      }
      _tmpDir.subVectors(f.pos, CORE_HIT_TARGET);
      if (_tmpDir.lengthSq() > 0.01) {
        _tmpDir.normalize();
        f.pos.addScaledVector(_tmpDir, 3.5);
        f.rig.group.position.copy(f.pos);
      }
      f.stunRemaining = this.getStunDuration(f.kind === 'jellyfish');
      f.rig.setStunned(true);
    }
    this.stunRemaining = this.getStunDuration(false);

    this.endlessWave += 1;
    this.config = getEndlessWaveConfig(this.endlessWave);
    this.bossDefeatedThisWave = false;
    this.activePiece =
      this.movementMode === 'random'
        ? pickRandomPiece(this.config.initialPiece, this.pieceRng)
        : this.config.initialPiece;

    const rng = createSeededRng(this.endlessWave * 7919 + Math.floor(this.score) + 31);
    const boardConfig = { ...this.config, initialPiece: this.activePiece };
    const tileModels = generateLevelBoard(boardConfig, rng);
    this.buildBoard3D(tileModels);
    this.applyEnvironmentForTier(this.endlessWave * 2, this.endlessWave * 7919 + 31);
    this.updateCameraFraming(false);

    saveEndlessRun(clearedWave, this.score, this.defense);
    this.bankCurrentScore();
    this.particles.spawnShockwave(CORE_POS, 0xfbbf24, 14, 0.85);
    this.particles.burst(CORE_HIT_TARGET, 0x5eead4, 24, 5.5, -1.8);
    this.audio.stopBgm();
    this.audio.play('victory');
    this.haptics.waveClear();

    if (this.config.isBossLevel) {
      this.spawnBoss();
      this.audio.playBgm('boss');
      this.spawnTimer = 2.8;
    } else {
      this.audio.playBgm('reef', this.endlessWave % 2);
      this.showBanner('waveClear', 'shift', 2.2, { wave: this.endlessWave, healed });
    }
    this.emitHud();
  }

  private performAutoReshuffle(): void {
    const activeModels = this.getActiveTileModels();
    if (activeModels.length < 2) return;

    const updated = reshuffleBoardForValidMoves(
      activeModels,
      this.config.rows,
      this.config.cols,
      this.config.hasCenterHole,
      this.activePiece,
      this.config.matchRule,
      createSeededRng(this.sessionSeed + (this.reshuffleCount + 1) * 6007),
    );

    this.reshuffleCount += 1;
    this.selectedTileId = null;
    this.reachableIds.clear();
    this.hintIds.clear();
    this.hintTimer = 0;

    for (const nextModel of updated) {
      const tv = this.tiles.get(nextModel.id);
      if (!tv) continue;
      tv.model.row = nextModel.row;
      tv.model.col = nextModel.col;
      tv.model.value = nextModel.value;
      const worldPos = this.gridToWorld(nextModel.row, nextModel.col);
      tv.targetPos.set(worldPos.x, tv.baseY, worldPos.z);
      // Hop upward briefly so the player clearly sees the reposition
      tv.shakeTimer = 0;
      tv.group.position.y = tv.baseY + 0.75;
    }

    this.audio.play('reshuffle');
    this.haptics.reshuffle();
    // Force texture + base material reset via setTileState for every reshuffled tile
    this.tiles.forEach((tv) => {
      if (!tv.model.cleared && !tv.clearing) {
        this.setTileState(tv, 'default');
      }
    });
    this.refreshAllTileStates();
    this.emitHud();
  }

  private spawnMatchBeam(p1: THREE.Vector3, p2: THREE.Vector3): void {
    const dist = p1.distanceTo(p2);
    const geo = new THREE.CylinderGeometry(0.06, 0.06, dist, 8);
    geo.rotateX(Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color: 0x5eead4,
      transparent: true,
      opacity: 0.95,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.addVectors(p1, p2).multiplyScalar(0.5);
    mesh.position.y += 0.22;
    mesh.lookAt(p2.x, p2.y + 0.22, p2.z);
    this.beamGroup.add(mesh);
    this.beams.push({ mesh, age: 0, maxAge: 0.36 });
  }

  private clearBeams(): void {
    for (const b of this.beams) {
      this.beamGroup.remove(b.mesh);
      b.mesh.geometry.dispose();
      (b.mesh.material as THREE.Material).dispose();
    }
    this.beams.length = 0;
  }

  private getActiveBoss(): ActiveFish | null {
    for (const f of this.fishes) {
      if (f.kind === 'boss' && !f.attacked && f.hp > 0) {
        return f;
      }
    }
    return null;
  }

  private buildBossHudState(): BossHudState | null {
    if (!this.config.isBossLevel || this.bossDefeatedThisWave) return null;
    const boss = this.getActiveBoss();
    if (!boss) return null;
    const scrambleProgress = Math.max(
      0,
      Math.min(1, 1 - boss.scrambleTimer / BOSS_SCRAMBLE_INTERVAL),
    );
    return {
      nameKey: this.config.bossNameKey,
      hp: boss.hp,
      maxHp: boss.maxHp,
      defeated: false,
      scrambleProgress,
    };
  }

  private spawnBoss(): void {
    const scale = 1.62;
    const rig = createKitBoss(this.config.bossNameKey, scale);
    const pos = new THREE.Vector3(0, 1.4, CORE_POS.z - 6.8);
    rig.group.position.copy(pos);
    rig.group.lookAt(CORE_HIT_TARGET.x, pos.y, CORE_HIT_TARGET.z);
    this.fishGroup.add(rig.group);

    this.fishes.push({
      id: this.fishIdCounter++,
      kind: 'boss',
      rig,
      pos,
      speed: Math.max(0.42, this.config.fishSpeed * 0.44) * this.getSpeedMult(),
      phase: 0,
      swayAmp: 0.45,
      damage: 2,
      stunRemaining: 0,
      hp: this.config.bossMaxHp,
      maxHp: this.config.bossMaxHp,
      baseScale: scale,
      attacked: false,
      retreatTimer: 0,
      recoilTimer: 0,
      recoilDir: new THREE.Vector3(0, 0, -1),
      scrambleTimer: BOSS_SCRAMBLE_INTERVAL,
    });

    this.particles.spawnShockwave(pos, 0xf43f5e, 10.5, 0.85);
    this.audio.play('boss_intro');
    this.showBanner('bossIntro', 'damage', 2.4, { bossNameKey: this.config.bossNameKey });
  }

  private handleBossDefeated(boss: ActiveFish): void {
    this.bossDefeatedThisWave = true;
    boss.attacked = true;
    boss.retreatTimer = 0.65;

    // Reward: +2 Bonus DEF, +500 Score, and +1 Life in Endless if below max!
    this.defense += 2;
    this.score += 500;
    let healed = false;
    if (this.gameMode === 'endless' && this.lives < STARTING_LIVES) {
      this.lives += 1;
      healed = true;
    }
    this.core.setDefenseVisual(this.defense);
    this.core.setLivesVisual(this.lives);

    // Clear all escort fish in celebratory bursts
    for (const f of this.fishes) {
      if (f === boss || f.attacked) continue;
      f.attacked = true;
      f.retreatTimer = 0.4;
      this.particles.burst(f.pos, 0x2dd4bf, 12, 3.8, -1.6);
    }

    this.particles.spawnShockwave(boss.pos, 0xfbbf24, 15, 0.9);
    this.particles.burst(boss.pos, 0xf43f5e, 30, 6.2, -1.5);
    this.particles.burst(boss.pos, 0xfde047, 26, 5.6, -1.4);
    this.engine.addCameraShake(0.5);
    this.audio.play('boss_defeat');
    this.audio.playBgm('reef', this.config.level % 2);
    this.haptics.bossDefeat();
    this.showBanner('bossDefeated', 'shift', 2.6, {
      bossNameKey: this.config.bossNameKey,
      healed,
    });
  }

  private triggerBossPieceScramble(boss: ActiveFish): void {
    const nextPiece = getNextPiece(this.activePiece);
    this.activePiece = nextPiece;
    this.selectedTileId = null;
    this.reachableIds.clear();
    this.hintIds.clear();
    this.hintTimer = 0;

    this.particles.spawnShockwave(boss.pos, 0xe879f9, 8.5, 0.65);
    this.audio.play('boss_scramble');
    this.showBanner('bossScramble', 'damage', 2.0, { piece: this.activePiece });

    // Ensure legal moves exist under the scrambled piece
    const remaining = this.getActiveTileModels();
    if (remaining.length >= 2) {
      const validMoves = findValidMoves(
        remaining,
        this.config.rows,
        this.config.cols,
        this.activePiece,
        this.config.matchRule,
      );
      if (validMoves.length === 0) {
        this.performAutoReshuffle();
      } else {
        this.refreshAllTileStates();
      }
    }
    this.emitHud();
  }

  private pickFishKind(rng: () => number): Exclude<FishKind, 'boss'> {
    const effectiveTier =
      this.gameMode === 'daily'
        ? 12
        : this.gameMode === 'endless'
          ? this.endlessWave * 2
          : this.config.level;

    if (effectiveTier <= 2) return 'standard';

    const hasKoi = this.fishes.some((f) => !f.attacked && f.kind === 'koi');
    const r = rng();

    if (effectiveTier <= 5) {
      if (!hasKoi && r < 0.12) return 'koi';
      if (r < 0.34) return 'dartfish';
      return 'standard';
    }
    if (effectiveTier <= 9) {
      if (!hasKoi && r < 0.11) return 'koi';
      if (r < 0.29) return 'puffer';
      if (r < 0.51) return 'dartfish';
      return 'standard';
    }
    if (!hasKoi && r < 0.10) return 'koi';
    if (r < 0.26) return 'jellyfish';
    if (r < 0.44) return 'puffer';
    if (r < 0.64) return 'dartfish';
    return 'standard';
  }

  private spawnFishWaveMember(): void {
    // Once a Boss is defeated, stop spawning escorts so the player enjoys a victory lap
    if (this.config.isBossLevel && this.bossDefeatedThisWave) return;

    const livingEscorts = this.fishes.filter((f) => !f.attacked && f.kind !== 'boss').length;
    const escortCap = this.config.isBossLevel
      ? Math.min(3, this.config.maxActiveFish)
      : this.config.maxActiveFish;
    if (livingEscorts >= escortCap) return;

    // Spawn along a wide upper ocean arc so approaching fish are visible on both portrait & desktop screens
    // Each fish has its own generator, so what the player does cannot change the fish that follow.
    const spawnIndex = this.fishSpawned++;
    const rng = createSeededRng(this.sessionSeed + (spawnIndex + 1) * 7331);
    const angle = THREE.MathUtils.lerp(Math.PI * 0.12, Math.PI * 0.88, rng());
    const radiusX = this.viewportAspect < 0.85 ? 5.8 : 9.4;
    const radiusZ = 5.4;
    const startX = Math.cos(angle) * radiusX;
    const startZ = CORE_POS.z - Math.sin(angle) * radiusZ;
    const startY = 0.6 + rng() * 0.55;

    const kind = this.pickFishKind(rng);
    const variant = (spawnIndex + this.config.level) % 4;
    let scale = 0.78 + rng() * 0.24;
    let speedMult = 0.9 + rng() * 0.22;
    let damage = 1;

    if (kind === 'puffer') {
      scale = 1.16;
      speedMult = 0.68;
      damage = 2;
    } else if (kind === 'dartfish') {
      scale = 0.94;
      speedMult = this.paceMode === 'relaxed' ? 1.2 : 1.5;
      damage = 1;
    } else if (kind === 'jellyfish') {
      scale = 1.02;
      speedMult = 0.86;
      damage = 1;
    } else if (kind === 'koi') {
      scale = 1.05;
      speedMult = 0.92;
      damage = 0;
    }

    const effectiveTier =
      this.gameMode === 'daily'
        ? 12
        : this.gameMode === 'endless'
          ? this.endlessWave * 2
          : this.config.level;
    const rig = createKitFish(kind, variant, scale, effectiveTier);
    const pos = new THREE.Vector3(startX, startY, startZ);
    rig.group.position.copy(pos);
    rig.group.lookAt(CORE_HIT_TARGET);

    const initialStun =
      this.stunRemaining > 0
        ? kind === 'jellyfish'
          ? Math.min(this.stunRemaining, this.getStunDuration(true))
          : this.stunRemaining
        : 0;
    if (initialStun > 0) {
      rig.setStunned(true);
    }

    this.fishGroup.add(rig.group);
    this.fishes.push({
      id: this.fishIdCounter++,
      kind,
      rig,
      pos,
      speed: this.config.fishSpeed * speedMult * this.getSpeedMult(),
      phase: rng() * Math.PI * 2,
      swayAmp: kind === 'dartfish' ? 0.16 : 0.28 + rng() * 0.22,
      damage,
      stunRemaining: initialStun,
      hp: 1,
      maxHp: 1,
      baseScale: scale,
      attacked: false,
      retreatTimer: 0,
      recoilTimer: 0,
      recoilDir: new THREE.Vector3(),
      scrambleTimer: 0,
    });
  }

  private clearActiveFish(): void {
    for (const f of this.fishes) {
      this.fishGroup.remove(f.rig.group);
      f.rig.dispose();
    }
    this.fishes.length = 0;
  }

  private handleFishAttackCore(fish: ActiveFish): void {
    // Golden Koi is a pure bonus fish: if it reaches the core unstunned, it simply darts away harmlessly
    if (fish.kind === 'koi') {
      fish.attacked = true;
      fish.retreatTimer = 0.35;
      this.particles.burst(fish.pos, 0xfde047, 12, 3.0, -1.5);
      return;
    }

    // Boss Heavy Ram: recoils backward to charge again instead of vanishing
    if (fish.kind === 'boss') {
      fish.rig.pulseAttack?.();
      fish.recoilTimer = 0.85;
      fish.recoilDir.subVectors(fish.pos, CORE_HIT_TARGET);
      if (fish.recoilDir.lengthSq() < 0.01) {
        fish.recoilDir.set(0, 0.1, -1);
      } else {
        fish.recoilDir.normalize();
      }

      if (this.defense > 0) {
        const drained = Math.min(this.defense, fish.damage);
        this.defense -= drained;
        this.core.setDefenseVisual(this.defense);
        this.core.pulseImpact(true);
        this.particles.burst(CORE_HIT_TARGET, 0x38bdf8, 22, 5.2, -2.0);
        this.particles.spawnShockwave(CORE_POS, 0x38bdf8, 5.8, 0.48);
        this.engine.addCameraShake(0.45);
        this.audio.play('shield_block');
        this.haptics.shieldBlock();
        this.showBanner('bossRam', 'shield', 1.6, { damage: drained });
      } else {
        this.lives = Math.max(0, this.lives - 1);
        this.combo = 0;
        this.comboTimer = 0;
        this.core.setLivesVisual(this.lives);
        this.core.pulseImpact(false);
        this.particles.burst(CORE_HIT_TARGET, 0xf43f5e, 28, 5.8, -2.4);
        this.particles.spawnShockwave(CORE_POS, 0xf43f5e, 7.2, 0.55);
        this.engine.addCameraShake(0.85);
        this.audio.play('life_lost');
        this.haptics.lifeLost();
        this.showBanner('damage', 'damage', 1.7, { lives: this.lives });
        if (this.lives <= 0) {
          this.handleGameOver();
        } else if (this.paceMode === 'relaxed') {
          this.applyRelaxedPostHitBreathingRoom(fish);
        }
      }
      this.emitHud();
      return;
    }

    fish.attacked = true;
    fish.retreatTimer = 0.45;

    if (this.defense > 0) {
      const drained = Math.min(this.defense, fish.damage);
      this.defense -= drained;
      this.core.setDefenseVisual(this.defense);
      this.core.pulseImpact(true);
      this.particles.burst(CORE_HIT_TARGET, 0x38bdf8, 18, 4.5, -2.0);
      this.particles.spawnShockwave(CORE_POS, 0x38bdf8, 4.8, 0.42);
      this.engine.addCameraShake(drained > 1 ? 0.42 : 0.28);
      this.audio.play('shield_block');
      this.haptics.shieldBlock();
      this.showBanner('shield', 'shield', 1.35, { damage: drained });
    } else {
      this.lives = Math.max(0, this.lives - 1);
      this.combo = 0;
      this.comboTimer = 0;
      this.core.setLivesVisual(this.lives);
      this.core.pulseImpact(false);
      this.particles.burst(CORE_HIT_TARGET, 0xf43f5e, 24, 5.2, -2.5);
      this.particles.spawnShockwave(CORE_POS, 0xf43f5e, 6.0, 0.5);
      this.engine.addCameraShake(0.75);
      this.audio.play('life_lost');
      this.haptics.lifeLost();
      this.showBanner('damage', 'damage', 1.6, { lives: this.lives });

      if (this.lives <= 0) {
        this.handleGameOver();
      } else if (this.paceMode === 'relaxed') {
        this.applyRelaxedPostHitBreathingRoom(fish);
      }
    }

    this.emitHud();
  }

  private applyRelaxedPostHitBreathingRoom(attacker: ActiveFish): void {
    this.stunRemaining = Math.max(this.stunRemaining, RELAXED_POST_HIT_STUN_SECONDS);
    for (const f of this.fishes) {
      if (f === attacker || f.attacked) continue;
      _tmpDir.subVectors(f.pos, CORE_HIT_TARGET);
      if (_tmpDir.lengthSq() < 0.01) {
        _tmpDir.set(0, 0.1, -1);
      } else {
        _tmpDir.normalize();
      }
      f.pos.addScaledVector(_tmpDir, 2.2);
      f.pos.z = Math.max(CORE_POS.z - 8.2, f.pos.z);
      f.rig.group.position.copy(f.pos);
      f.stunRemaining = Math.max(f.stunRemaining, RELAXED_POST_HIT_STUN_SECONDS);
      f.rig.setStunned(true);
    }
  }

  private bankCurrentScore(): void {
    const current = Math.floor(this.score);
    const delta = Math.max(0, current - this.bankedRunScore);
    if (delta > 0) {
      this.bankedRunScore += delta;
      addTotalScore(delta, current);
    }
  }

  private handleVictory(): void {
    this.controlsOpen = false;
    this.phase = 'victory';
    // Clear bonus: reward remaining defense and lives
    this.score += this.defense * 50 + this.lives * 100;
    this.bankCurrentScore();
    if (this.gameMode === 'daily') {
      saveDailyChallengeCleared(this.dailyDateKey, Math.max(1, Math.floor(this.elapsedSeconds)), this.defense);
    } else {
      saveLevelCleared(this.config.level, this.defense);
    }
    this.particles.spawnShockwave(CORE_POS, 0xfbbf24, 14, 0.9);
    this.particles.burst(CORE_HIT_TARGET, 0x5eead4, 28, 6.0, -1.8);
    this.audio.stopBgm();
    this.audio.play('victory');
    this.haptics.victory();
    this.emitHud();
  }

  private handleGameOver(): void {
    this.controlsOpen = false;
    this.phase = 'gameover';
    this.bankCurrentScore();
    if (this.gameMode === 'endless') {
      saveEndlessRun(Math.max(0, this.endlessWave - 1), this.score, this.defense);
    }
    this.audio.stopBgm();
    this.audio.play('game_over');
    this.emitHud();
  }

  private showBanner(
    kind: HudBannerKind,
    tone: HudBanner['tone'],
    duration: number,
    payload?: {
      piece?: ChessPiece;
      matchRule?: LevelConfig['matchRule'];
      lives?: number;
      wave?: number;
      healed?: boolean;
      bossNameKey?: BossNameKey;
      damage?: number;
    },
  ): void {
    this.banner = {
      id: this.bannerCounter++,
      kind,
      tone,
      piece: payload?.piece,
      matchRule: payload?.matchRule,
      lives: payload?.lives,
      wave: payload?.wave,
      healed: payload?.healed,
      bossNameKey: payload?.bossNameKey,
      damage: payload?.damage,
    };
    this.bannerTimer = duration;
  }

  private update(dt: number, elapsed: number): void {
    // Always animate ocean backdrop & core
    this.ocean.update(dt, elapsed);
    this.particles.update(dt);
    this.core.update(dt, elapsed, this.defense, this.stunRemaining > 0);

    // Menu circling showcase fish
    if (this.phase === 'menu') {
      for (const f of this.menuDemoFish) {
        const angle = elapsed * 0.42 * f.speed + f.phase;
        const r = f.swayAmp;
        const nx = Math.cos(angle) * r;
        const nz = -4.4 + Math.sin(angle) * r;
        const ny = 0.7 + Math.sin(elapsed * 1.4 + f.phase) * 0.22;
        _tmpPos.set(nx, ny, nz);
        f.rig.group.lookAt(_tmpPos);
        f.rig.group.position.copy(_tmpPos);
        f.rig.updateSwim(dt, elapsed, f.speed, false, f.phase);
      }
      return;
    }

    // Update match beams
    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i];
      b.age += dt;
      if (b.age >= b.maxAge) {
        this.beamGroup.remove(b.mesh);
        b.mesh.geometry.dispose();
        (b.mesh.material as THREE.Material).dispose();
        this.beams.splice(i, 1);
      } else {
        const ratio = 1 - b.age / b.maxAge;
        (b.mesh.material as THREE.MeshBasicMaterial).opacity = ratio;
        b.mesh.scale.set(ratio, ratio, 1);
      }
    }

    // Animate tiles (smooth settle, hover lift, selection float, mismatch shake, clear dissolve)
    this.tiles.forEach((tv) => {
      if (tv.clearing) {
        tv.clearProgress += dt * 4.5;
        const s = Math.max(0.001, 1 - tv.clearProgress);
        tv.group.scale.setScalar(s);
        tv.group.position.y += dt * 2.2;
        if (tv.clearProgress >= 1) {
          tv.group.visible = false;
        }
        return;
      }
      if (tv.model.cleared) return;

      let targetY = tv.baseY;
      if (tv.model.id === this.selectedTileId) {
        targetY += 0.24 + Math.sin(elapsed * 6) * 0.03;
      } else if (this.hintTimer > 0 && this.hintIds.has(tv.model.id)) {
        targetY += 0.2 + Math.sin(elapsed * 8) * 0.09;
      } else if (this.showsReachable(tv.model.id)) {
        targetY += 0.08;
      } else if (tv.model.id === this.hoveredTileId) {
        targetY += 0.06;
      }

      tv.group.position.x = THREE.MathUtils.damp(tv.group.position.x, tv.targetPos.x, 11, dt);
      tv.group.position.z = THREE.MathUtils.damp(tv.group.position.z, tv.targetPos.z, 11, dt);
      tv.group.position.y = THREE.MathUtils.damp(tv.group.position.y, targetY, 12, dt);

      if (tv.shakeTimer > 0) {
        tv.shakeTimer = Math.max(0, tv.shakeTimer - dt);
        tv.group.position.x += Math.sin(tv.shakeTimer * 52) * 0.11;
        if (tv.shakeTimer === 0) {
          this.refreshAllTileStates();
        }
      }
    });

    if (this.phase !== 'playing') {
      // Stretch break: joyous 3D dancing fish routines!
      if (this.phase === 'stretch') {
        this.stretchElapsed += dt;
        this.updateStretchDance(dt, elapsed);
        this.hudSyncAccumulator += dt;
        if (this.hudSyncAccumulator >= 0.25) {
          this.hudSyncAccumulator = 0;
          this.emitHud();
        }
        return;
      }

      // On victory, scatter remaining fish gently away
      if (this.phase === 'victory') {
        for (let i = this.fishes.length - 1; i >= 0; i--) {
          const f = this.fishes[i];
          _tmpDir.subVectors(f.pos, CORE_HIT_TARGET).normalize();
          f.pos.addScaledVector(_tmpDir, 4.5 * dt);
          f.rig.group.position.copy(f.pos);
          f.rig.group.lookAt(f.pos.x + _tmpDir.x, f.pos.y, f.pos.z + _tmpDir.z);
          f.rig.setStunned(false);
          f.rig.updateSwim(dt, elapsed, 2.5, false, f.phase);
          if (f.pos.distanceTo(CORE_HIT_TARGET) > 16) {
            this.fishGroup.remove(f.rig.group);
            f.rig.dispose();
            this.fishes.splice(i, 1);
          }
        }
      }
      return;
    }

    // Soft-pause active gameplay while the Controls bar is open so fish never ambush the player
    if (this.controlsOpen) {
      return;
    }

    this.elapsedSeconds += dt;

    // Hint timer
    if (this.hintTimer > 0) {
      this.hintTimer = Math.max(0, this.hintTimer - dt);
      if (this.hintTimer === 0) {
        this.hintIds.clear();
        this.refreshAllTileStates();
      }
    }

    // Banner timer
    if (this.bannerTimer > 0) {
      this.bannerTimer = Math.max(0, this.bannerTimer - dt);
      if (this.bannerTimer === 0) {
        this.banner = null;
        this.emitHud();
      }
    }

    // Combo decay timer
    if (this.comboTimer > 0) {
      this.comboTimer = Math.max(0, this.comboTimer - dt);
      if (this.comboTimer === 0) {
        this.combo = 0;
      }
    }

    // Global stun HUD countdown
    if (this.stunRemaining > 0) {
      this.stunRemaining = Math.max(0, this.stunRemaining - dt);
    }

    // Initial start grace period: let the player inspect the board before fish approach
    if (this.startGraceTimer > 0) {
      this.startGraceTimer = Math.max(0, this.startGraceTimer - dt);
      for (const f of this.fishes) {
        if (!f.attacked) {
          f.rig.updateSwim(dt, elapsed, f.speed * 0.5, false, f.phase);
        }
      }
      this.hudSyncAccumulator += dt;
      if (this.hudSyncAccumulator >= 0.1) {
        this.hudSyncAccumulator = 0;
        this.emitHud();
      }
      return;
    }

    // Fish wave spawning (reduced cadence on boss waves, halted once boss is defeated)
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnFishWaveMember();
      const baseInterval = this.getSpawnInterval();
      this.spawnTimer = this.config.isBossLevel ? baseInterval * 1.45 : baseInterval;
    }

    // Fish & Boss swimming, per-fish stun, Piece Scramble, recoil, and Core collision
    for (let i = this.fishes.length - 1; i >= 0; i--) {
      const f = this.fishes[i];

      if (f.attacked) {
        f.retreatTimer -= dt;
        const maxRetreat = f.kind === 'boss' ? 0.65 : 0.45;
        const s = Math.max(0.001, (f.retreatTimer / maxRetreat) * f.baseScale);
        f.rig.group.scale.setScalar(s);
        f.pos.y += dt * 1.6;
        f.rig.group.position.copy(f.pos);
        if (f.retreatTimer <= 0) {
          this.fishGroup.remove(f.rig.group);
          f.rig.dispose();
          this.fishes.splice(i, 1);
        }
        continue;
      }

      // Per-fish stun countdown (allows Moon Jellyfish 2s stun while others stay stunned 4s)
      if (f.stunRemaining > 0) {
        f.stunRemaining = Math.max(0, f.stunRemaining - dt);
        if (f.stunRemaining === 0) {
          f.rig.setStunned(false);
        }
      }
      const fishStunned = f.stunRemaining > 0;

      // Boss recoil after ramming the Oceanic Core
      if (f.recoilTimer > 0) {
        f.recoilTimer = Math.max(0, f.recoilTimer - dt);
        f.pos.addScaledVector(f.recoilDir, 6.2 * dt);
        f.pos.y = 1.4;
        f.pos.z = Math.max(CORE_POS.z - 8.2, f.pos.z);
        f.rig.group.position.copy(f.pos);
        f.rig.group.lookAt(CORE_HIT_TARGET.x, f.pos.y, CORE_HIT_TARGET.z);
        f.rig.updateSwim(dt, elapsed, f.speed * 1.6, false, f.phase);
        continue;
      }

      if (!fishStunned) {
        // Boss Piece Scramble ability countdown while unstunned
        if (f.kind === 'boss') {
          f.scrambleTimer -= dt;
          f.rig.setScrambleCharge?.(1 - Math.max(0, f.scrambleTimer / BOSS_SCRAMBLE_INTERVAL));
          if (f.scrambleTimer <= 0) {
            f.scrambleTimer = BOSS_SCRAMBLE_INTERVAL;
            f.rig.setScrambleCharge?.(0);
            this.triggerBossPieceScramble(f);
          }
        }

        _tmpDir.subVectors(CORE_HIT_TARGET, f.pos);
        const dist = _tmpDir.length();
        const hitRadius = f.kind === 'boss' ? 1.85 : 1.28;
        if (dist <= hitRadius) {
          this.handleFishAttackCore(f);
          continue;
        }
        _tmpDir.divideScalar(dist);
        // Subtle perpendicular sinusoidal weave as fish approach
        const perpX = -_tmpDir.z;
        const perpZ = _tmpDir.x;
        const weave = Math.sin(elapsed * 2.6 + f.phase) * f.swayAmp * dt;
        f.pos.x += _tmpDir.x * f.speed * dt + perpX * weave;
        f.pos.y += (_tmpDir.y * f.speed * 0.55) * dt + Math.sin(elapsed * 3.1 + f.phase) * 0.08 * dt;
        f.pos.z += _tmpDir.z * f.speed * dt + perpZ * weave;
        if (f.kind === 'boss') {
          f.pos.y = 1.38 + Math.sin(elapsed * 1.9) * 0.12;
        }

        f.rig.group.position.copy(f.pos);
        f.rig.group.lookAt(CORE_HIT_TARGET.x, f.pos.y, CORE_HIT_TARGET.z);
      } else {
        // Stunned: stays frozen in place, slight shiver
        f.rig.group.position.set(
          f.pos.x + Math.sin(elapsed * 34 + f.phase) * 0.025,
          f.pos.y,
          f.pos.z,
        );
      }

      f.rig.updateSwim(dt, elapsed, f.speed, fishStunned, f.phase);
    }

    // Periodic HUD sync (10 Hz) for smooth stun timer & elapsed clock
    this.hudSyncAccumulator += dt;
    if (this.hudSyncAccumulator >= 0.1) {
      this.hudSyncAccumulator = 0;
      this.emitHud();
    }
  }

  private updateStretchDance(dt: number, elapsed: number): void {
    const style = DANCE_STYLES[this.stretchDanceIndex % DANCE_STYLES.length];
    const t = this.stretchElapsed;

    // Periodic celebratory underwater confetti bursts on the beat
    this.stretchConfettiTimer -= dt;
    if (this.stretchConfettiTimer <= 0) {
      this.stretchConfettiTimer = 0.9;
      const colors = [0x2dd4bf, 0xfbbf24, 0x38bdf8, 0xfb7185];
      const pickColor = colors[Math.floor(Math.random() * colors.length)];
      _tmpPos.set(
        (Math.random() - 0.5) * 4.5,
        1.4 + Math.random() * 1.4,
        CORE_POS.z + (Math.random() - 0.5) * 3.0,
      );
      this.particles.burst(_tmpPos, pickColor, 12, 3.6, -1.2);
    }

    for (let i = 0; i < this.partyFish.length; i++) {
      const f = this.partyFish[i];
      const count = this.partyFish.length;

      if (style === 'conga') {
        // Synchronized Reef Conga Circle with joyful beat hops & barrel rolls!
        const angle = t * 1.35 + f.phase;
        const r = 3.1 + Math.sin(t * 2.5 + i) * 0.35;
        const nx = Math.cos(angle) * r;
        const nz = CORE_POS.z + Math.sin(angle) * r;
        const hop = Math.abs(Math.sin(t * 4.2 + f.phase)) * 0.95;
        const ny = 1.05 + hop;
        _tmpPos.set(nx, ny, nz);
        f.rig.group.lookAt(_tmpPos);
        f.rig.group.position.copy(_tmpPos);
        // Playful barrel roll every 2 beats
        f.rig.group.rotation.z = Math.sin(t * 2.1 + f.phase) * Math.PI;
      } else if (style === 'leaps') {
        // Jumping Dolphin Arcs over the Oceanic Core with mid-air flips!
        const laneAngle = (i / count) * Math.PI * 2 + t * 0.25;
        const cycle = (t * 0.65 + i / count) % 1;
        const span = (cycle * 2 - 1) * 4.2; // -4.2 to +4.2 across core
        const nx = Math.cos(laneAngle) * span;
        const nz = CORE_POS.z + Math.sin(laneAngle) * span;
        const arc = Math.sin(cycle * Math.PI);
        const ny = 0.65 + arc * 3.0;
        _tmpPos.set(nx, ny, nz);
        f.rig.group.lookAt(_tmpPos);
        f.rig.group.position.copy(_tmpPos);
        // Mid-air celebratory spin at the top of the jump
        f.rig.group.rotation.z = arc * Math.PI * 2;
      } else {
        // Coral Chorus Line: side-by-side synchronized Mexican-wave dance facing the camera!
        const norm = (i - (count - 1) / 2);
        const nx = norm * 1.18 + Math.sin(t * 3.2) * 0.45;
        const nz = CORE_POS.z + 2.1 + Math.abs(norm) * 0.25;
        const wave = Math.sin(t * 4.8 - i * 0.75);
        const ny = 1.35 + Math.max(0, wave) * 1.15;
        f.rig.group.position.set(nx, ny, nz);
        f.rig.group.rotation.set(
          Math.sin(t * 4.8 - i * 0.75) * 0.35,
          Math.sin(t * 3.2 + i * 0.4) * 0.55,
          Math.cos(t * 4.8 - i * 0.75) * 0.4,
        );
      }

      f.rig.setDancing?.(true);
      f.rig.updateSwim(dt, elapsed, 3.0, false, f.phase);
    }
  }

  private applyEnvironmentForTier(tierLevel: number, seed: number): void {
    this.core.setTier?.(getCoreTierForLevel(tierLevel));
    const palette = this.ocean.setBiome?.(getBiomeForLevel(tierLevel), seed);
    if (palette) {
      if (this.engine.scene.background instanceof THREE.Color) {
        this.engine.scene.background.setHex(palette.bg);
      } else {
        this.engine.scene.background = new THREE.Color(palette.bg);
      }
      if (this.engine.scene.fog instanceof THREE.FogExp2 || this.engine.scene.fog instanceof THREE.Fog) {
        this.engine.scene.fog.color.setHex(palette.fog);
      }
    }
  }

  private emitHud(): void {
    const remainingCount = this.getActiveTileModels().length;
    const danceStyle = DANCE_STYLES[this.stretchDanceIndex % DANCE_STYLES.length];
    this.onHudChange({
      phase: this.phase,
      gameMode: this.gameMode,
      level: this.config.level,
      dailyDateKey: this.dailyDateKey,
      endlessWave: this.endlessWave,
      score: this.score,
      cols: this.config.cols,
      rows: this.config.rows,
      matchRule: this.config.matchRule,
      activePiece: this.activePiece,
      movementMode: this.movementMode,
      paceMode: this.paceMode,
      lives: this.lives,
      maxLives: STARTING_LIVES,
      defense: this.defense,
      stunRemaining: Number(this.stunRemaining.toFixed(1)),
      stunDuration: this.getStunDuration(false),
      startGraceRemaining: Number(this.startGraceTimer.toFixed(1)),
      tilesRemaining: remainingCount,
      totalTiles: this.config.tileCount,
      fishSpeed: this.config.fishSpeed,
      activeFishCount: this.fishes.length,
      combo: this.combo,
      comboTimer: Number(this.comboTimer.toFixed(1)),
      comboMaxWindow: COMBO_WINDOW_SECONDS,
      sonarCharge: Math.round(this.sonarCharge),
      boss: this.buildBossHudState(),
      matchesCleared: this.matchesCleared,
      reshuffleCount: this.reshuffleCount,
      elapsedSeconds: Math.floor(this.elapsedSeconds),
      continuousPlaySeconds: Math.floor(this.playTimer.elapsedSeconds),
      stretchPromptIndex: this.stretchPromptIndex,
      stretchDanceStyle: danceStyle,
      stretchElapsed: Math.floor(this.stretchElapsed),
      banner: this.banner,
      cameraMode: this.cameraMode,
      muted: this.audio.muted,
      hapticsEnabled: this.haptics.isEnabled(),
    });
  }

  public dispose(): void {
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    this.audio.dispose();
    this.clearPartyFish();
    this.clearMenuAmbientFish();
    this.clearActiveFish();
    this.clearBeams();
    this.clearBoard3D();
    this.ocean.dispose();
    this.core.dispose();
    this.particles.dispose();
    this.tileAtlas.dispose();
    this.engine.dispose();
  }
}
