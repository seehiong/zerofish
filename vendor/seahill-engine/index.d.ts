import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { LocalStore } from './persistence.js';
import { GameTimer, type GameTimerOptions, type GameTimerPersistence } from './timer.js';
export { LocalStore, GameTimer };
export type { GameTimerOptions, GameTimerPersistence };
export type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
/** Load a glTF URL or parse a self-contained GLB from memory. */
export declare function loadGltf(source: string | URL | Blob | ArrayBuffer, resourcePath?: string): Promise<import('three/addons/loaders/GLTFLoader.js').GLTF>;
export type ViewportLayout = 'auto' | 'split' | 'stacked';
/** Set the layout mode of a viewport/panel shell styled by layout.css. */
export declare function setViewportLayout(container: HTMLElement, mode: ViewportLayout): void;
export declare const INTERACTIVE_LAYER = 1;
export interface EngineEntity {
    id: string;
    group: THREE.Object3D;
    update?(dt: number, elapsed: number): void;
    dispose?(): void;
}
export interface PointerHit {
    object: THREE.Object3D;
    point: THREE.Vector3;
    distance: number;
}
export interface DirectionalShadow {
    mapSize: number;
    extent: number;
    near: number;
    far: number;
    bias?: number;
    normalBias?: number;
}
type PointerPosition = Pick<PointerEvent, 'clientX' | 'clientY'>;
export interface SeahillEngineOptions {
    container: HTMLElement;
    /** An existing canvas, whose layout and lifetime are managed by the caller. */
    canvas?: HTMLCanvasElement;
    /** A camera driven by the caller instead of the built-in camera rig. */
    camera?: THREE.PerspectiveCamera;
    /** Enable orbit controls and configure their input and camera limits. */
    orbitControls?: (controls: OrbitControls) => void;
    /** Update camera targets before orbit controls run for the frame. */
    onBeforeUpdate?: (dt: number) => void;
    softwareGlFallback?: boolean;
    /** Optional drawing-buffer pixel-ratio cap when the primary pointer is coarse. */
    mobileMaxPixelRatio?: number;
    /** A touch tap; moving or adding a second finger cancels the gesture. */
    onTouchTap?: (hit: PointerHit | null, event: PointerEvent) => void;
    backgroundColor?: number;
    defaultLighting?: boolean;
    studioEnvironment?: boolean;
    fogColor?: number;
    fogDensity?: number;
    /** Optional namespace prefix for engine.storage keys (defaults to ''). */
    storageNamespace?: string;
    /** Elapsed simulation time uses capped deltas; realElapsed uses uncapped deltas. */
    onUpdate?: (dt: number, elapsed: number, realElapsed: number) => void;
    onPointerDown?: (hit: PointerHit | null) => void;
    onPointerHover?: (hit: PointerHit | null) => void;
    onResize?: (width: number, height: number, aspect: number) => void;
    onContextLost?: () => void;
    onContextRestored?: () => void;
}
/**
 * Reusable lightweight Three.js Game Engine.
 * Encapsulates WebGL2 rendering, studio RoomEnvironment IBL, software-GL pacing,
 * entity lifecycle, layer-isolated raycasting, and damped camera rig.
 */
export declare class SeahillEngine {
    readonly container: HTMLElement;
    readonly scene: THREE.Scene;
    readonly camera: THREE.PerspectiveCamera;
    readonly renderer: THREE.WebGLRenderer;
    readonly orbitControls: OrbitControls | null;
    readonly isSoftwareGl: boolean;
    readonly maxAnisotropy: number;
    readonly storage: LocalStore;
    private readonly timer;
    private readonly timers;
    private readonly raycaster;
    private readonly pointer;
    private readonly directionalLights;
    private readonly entities;
    private readonly interactiveObjects;
    private readonly options;
    private environmentTarget;
    private frameId;
    private running;
    private disposed;
    private elapsed;
    private pendingFence;
    private contextLost;
    private resumeAfterContextLoss;
    private lastHoverTime;
    private touchStart;
    readonly cameraTargetPos: THREE.Vector3;
    readonly cameraTargetLook: THREE.Vector3;
    private readonly currentLook;
    private shakeIntensity;
    private keptFrame;
    private resizeObserver;
    private boundPointerDown;
    private readonly boundTouchEnd;
    private boundPointerMove;
    private boundContextLost;
    private boundContextRestored;
    constructor(options: SeahillEngineOptions);
    private renderStudioEnvironment;
    /** A lost context empties render targets, and three.js cannot refill them, so render the environment again. */
    private restoreStudioEnvironment;
    private setupLighting;
    addHemisphereLight(sky: THREE.ColorRepresentation, ground: THREE.ColorRepresentation, intensity: number): THREE.HemisphereLight;
    addDirectionalLight(color: THREE.ColorRepresentation, intensity: number, position: THREE.Vector3, shadow?: DirectionalShadow): THREE.DirectionalLight;
    addEntity(entity: EngineEntity): void;
    removeEntity(id: string): void;
    createTimer(options: GameTimerOptions): GameTimer;
    removeTimer(timer: GameTimer): void;
    registerInteractive(obj: THREE.Object3D): void;
    unregisterInteractive(obj: THREE.Object3D): void;
    clearInteractive(): void;
    addCameraShake(intensity: number): void;
    snapCamera(pos: THREE.Vector3, look: THREE.Vector3): void;
    /** Frame a world-space box in the current viewport without clipping on narrow screens. */
    frameBounds(bounds: THREE.Box3, direction?: THREE.Vector3, padding?: number): boolean;
    /**
     * Frame a box now, or as soon as the viewport has a size, and frame it again whenever the viewport is resized.
     * Ends when anything else moves the camera, including the user. Returns whether the box is framed already.
     */
    keepFramed(bounds: THREE.Box3, direction?: THREE.Vector3, padding?: number): boolean;
    private applyFrame;
    private refreshFrame;
    /** The built-in rig eases toward its target; every other setup moves the camera itself. */
    private steeredPosition;
    warmShaders(): void;
    start(): void;
    stop(): void;
    private afterDraw;
    private tick;
    private updateCamera;
    /** Draw immediately, for example before capturing a canvas image. */
    render(): void;
    /** Find the nearest hit within the supplied roots, including their descendants by default. */
    pick(event: PointerPosition, roots: THREE.Object3D[], recursive?: boolean): THREE.Intersection | null;
    intersectPlane(event: PointerPosition, plane: THREE.Plane, target?: THREE.Vector3): THREE.Vector3 | null;
    private aim;
    private pickInteractive;
    private handlePointerDown;
    private handlePointerMove;
    private handleResize;
    dispose(): void;
}
export { Announcer, type Announcement } from './announcer.js';
export { BusyDialog } from './busy.js';
export { GameAudio, type GameAudioOptions, type LoopOptions, type PlayOptions } from './audio.js';
export { mountWorkflow, type WorkflowOptions, type WorkflowStep } from './workflow.js';
