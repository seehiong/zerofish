import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { LocalStore } from './persistence.js';
import { GameTimer } from './timer.js';
export { LocalStore, GameTimer };
export const INTERACTIVE_LAYER = 1;
const _shakeOffset = new THREE.Vector3();
function detectSoftwareWebGL() {
    try {
        const canvas = document.createElement('canvas');
        const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
        if (!gl)
            return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param) || '');
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    }
    catch {
        return true;
    }
}
/**
 * Reusable lightweight Three.js Game Engine.
 * Encapsulates WebGL2 rendering, studio RoomEnvironment IBL, software-GL pacing,
 * entity lifecycle, layer-isolated raycasting, and damped camera rig.
 */
export class SeahillEngine {
    container;
    scene;
    camera;
    renderer;
    orbitControls;
    isSoftwareGl;
    maxAnisotropy;
    storage;
    timer = new THREE.Timer();
    timers = new Set();
    raycaster = new THREE.Raycaster();
    pointer = new THREE.Vector2();
    directionalLights = new Set();
    entities = new Map();
    interactiveObjects = new Set();
    options;
    environmentTarget = null;
    frameId = 0;
    running = false;
    disposed = false;
    elapsed = 0;
    pendingFence = null;
    resumeAfterContextLoss = false;
    lastHoverTime = 0;
    // Damped camera rig targets
    cameraTargetPos = new THREE.Vector3(0, 14.5, 11.5);
    cameraTargetLook = new THREE.Vector3(0, 0, 1.2);
    currentLook = new THREE.Vector3(0, 0, 1.2);
    shakeIntensity = 0;
    resizeObserver = null;
    boundPointerDown;
    boundPointerMove;
    boundContextLost;
    boundContextRestored;
    constructor(options) {
        this.options = options;
        this.container = options.container;
        this.storage = new LocalStore(options.storageNamespace ?? '');
        this.isSoftwareGl = options.softwareGlFallback !== false && detectSoftwareWebGL();
        const width = Math.max(this.container.clientWidth, 1);
        const height = Math.max(this.container.clientHeight, 1);
        this.scene = new THREE.Scene();
        const bgHex = options.backgroundColor ?? 0x071824;
        this.scene.background = new THREE.Color(bgHex);
        this.scene.fog = options.fogDensity === 0 ? null : new THREE.FogExp2(options.fogColor ?? bgHex, options.fogDensity ?? 0.017);
        this.camera = options.camera ?? new THREE.PerspectiveCamera(42, width / height, 0.1, 160);
        if (!options.camera) {
            this.camera.position.copy(this.cameraTargetPos);
            this.camera.lookAt(this.cameraTargetLook);
        }
        this.camera.layers.enable(INTERACTIVE_LAYER);
        this.renderer = new THREE.WebGLRenderer({
            canvas: options.canvas,
            antialias: !this.isSoftwareGl,
            powerPreference: 'high-performance',
            alpha: false,
        });
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.12;
        this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
        this.renderer.setSize(width, height, false);
        this.renderer.shadowMap.enabled = !this.isSoftwareGl;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        const canvas = this.renderer.domElement;
        if (!options.canvas) {
            canvas.style.width = '100%';
            canvas.style.height = '100%';
            canvas.style.display = 'block';
            canvas.style.touchAction = 'none';
            this.container.appendChild(canvas);
        }
        this.orbitControls = options.orbitControls ? new OrbitControls(this.camera, canvas) : null;
        if (this.orbitControls) {
            if (!options.camera)
                this.orbitControls.target.copy(this.cameraTargetLook);
            options.orbitControls?.(this.orbitControls);
            this.orbitControls.update();
        }
        this.maxAnisotropy = Math.min(this.renderer.capabilities.getMaxAnisotropy(), 8);
        if (options.studioEnvironment !== false) {
            this.environmentTarget = this.renderStudioEnvironment();
            this.scene.environment = this.environmentTarget.texture;
            this.scene.environmentIntensity = 0.72;
        }
        if (options.defaultLighting !== false) {
            this.setupLighting();
        }
        // Bind events
        this.boundPointerDown = this.handlePointerDown.bind(this);
        this.boundPointerMove = this.handlePointerMove.bind(this);
        this.boundContextLost = (e) => {
            e.preventDefault();
            this.resumeAfterContextLoss = this.running;
            this.stop();
            this.options.onContextLost?.();
        };
        this.boundContextRestored = () => {
            this.restoreStudioEnvironment();
            this.options.onContextRestored?.();
            if (this.resumeAfterContextLoss)
                this.start();
        };
        canvas.addEventListener('pointerdown', this.boundPointerDown);
        if (options.onPointerHover)
            canvas.addEventListener('pointermove', this.boundPointerMove);
        canvas.addEventListener('webglcontextlost', this.boundContextLost, false);
        canvas.addEventListener('webglcontextrestored', this.boundContextRestored, false);
        this.resizeObserver = new ResizeObserver(() => this.handleResize(true));
        this.resizeObserver.observe(options.canvas ?? this.container);
        this.handleResize(false);
    }
    renderStudioEnvironment() {
        const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
        const roomEnv = new RoomEnvironment();
        const target = pmremGenerator.fromScene(roomEnv, 0.04);
        roomEnv.dispose();
        pmremGenerator.dispose();
        return target;
    }
    /** A lost context empties render targets, and three.js cannot refill them, so render the environment again. */
    restoreStudioEnvironment() {
        const lost = this.environmentTarget;
        if (!lost)
            return;
        this.environmentTarget = this.renderStudioEnvironment();
        // Leave an environment that the caller has set since.
        if (this.scene.environment === lost.texture)
            this.scene.environment = this.environmentTarget.texture;
        lost.dispose();
    }
    setupLighting() {
        const fill = this.addHemisphereLight(0x7be0ef, 0x0b2030, 0.85);
        fill.position.set(0, 30, 0);
        this.addDirectionalLight(0xfff1d6, 1.55, new THREE.Vector3(10, 22, 12), this.isSoftwareGl ? undefined : {
            mapSize: 1024,
            extent: 15,
            near: 2,
            far: 55,
            bias: -0.0005,
            normalBias: 0.02,
        });
        this.addDirectionalLight(0x38bdf8, 0.9, new THREE.Vector3(-12, 10, -14));
    }
    addHemisphereLight(sky, ground, intensity) {
        const light = new THREE.HemisphereLight(sky, ground, intensity);
        this.scene.add(light);
        return light;
    }
    addDirectionalLight(color, intensity, position, shadow) {
        const light = new THREE.DirectionalLight(color, intensity);
        light.position.copy(position);
        if (shadow) {
            const { mapSize, extent, near, far, bias = 0, normalBias = 0 } = shadow;
            light.castShadow = true;
            light.shadow.mapSize.set(mapSize, mapSize);
            light.shadow.bias = bias;
            light.shadow.normalBias = normalBias;
            Object.assign(light.shadow.camera, { left: -extent, right: extent, top: extent, bottom: -extent, near, far });
            light.shadow.camera.updateProjectionMatrix();
        }
        this.directionalLights.add(light);
        this.scene.add(light);
        return light;
    }
    addEntity(entity) {
        if (this.entities.has(entity.id)) {
            this.removeEntity(entity.id);
        }
        this.entities.set(entity.id, entity);
        this.scene.add(entity.group);
    }
    removeEntity(id) {
        const existing = this.entities.get(id);
        if (!existing)
            return;
        this.scene.remove(existing.group);
        existing.dispose?.();
        this.entities.delete(id);
    }
    createTimer(options) {
        const timer = new GameTimer(options);
        this.timers.add(timer);
        return timer;
    }
    removeTimer(timer) {
        if (!this.timers.delete(timer))
            return;
        timer.dispose();
    }
    registerInteractive(obj) {
        obj.layers.enable(INTERACTIVE_LAYER);
        this.interactiveObjects.add(obj);
    }
    unregisterInteractive(obj) {
        obj.layers.disable(INTERACTIVE_LAYER);
        this.interactiveObjects.delete(obj);
    }
    clearInteractive() {
        this.interactiveObjects.forEach((obj) => obj.layers.disable(INTERACTIVE_LAYER));
        this.interactiveObjects.clear();
    }
    addCameraShake(intensity) {
        this.shakeIntensity = Math.min(1.0, Math.max(this.shakeIntensity, intensity));
    }
    snapCamera(pos, look) {
        this.cameraTargetPos.copy(pos);
        this.cameraTargetLook.copy(look);
        this.camera.position.copy(pos);
        this.currentLook.copy(look);
        if (this.orbitControls) {
            this.orbitControls.target.copy(look);
            this.orbitControls.update();
        }
        else {
            this.camera.lookAt(this.currentLook);
        }
    }
    warmShaders() {
        if (!this.isSoftwareGl) {
            this.renderer.compile(this.scene, this.camera);
        }
    }
    start() {
        if (this.running || this.disposed)
            return;
        this.running = true;
        this.timer.reset();
        this.frameId = requestAnimationFrame(this.tick);
    }
    stop() {
        this.running = false;
        cancelAnimationFrame(this.frameId);
        window.clearTimeout(this.frameId);
        if (this.pendingFence) {
            const gl = this.renderer.getContext();
            gl.deleteSync(this.pendingFence);
            this.pendingFence = null;
        }
    }
    afterDraw(cb) {
        const gl = this.renderer.getContext();
        if (!gl || typeof gl.fenceSync !== 'function') {
            this.frameId = window.setTimeout(cb, 80);
            return;
        }
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        this.pendingFence = sync;
        gl.flush();
        const poll = () => {
            if (!this.running || this.disposed)
                return;
            const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
            if (state === gl.UNSIGNALED) {
                this.frameId = window.setTimeout(poll, 5);
            }
            else {
                if (sync)
                    gl.deleteSync(sync);
                this.pendingFence = null;
                this.frameId = window.setTimeout(cb, 80);
            }
        };
        this.frameId = window.setTimeout(poll, 5);
    }
    tick = (now) => {
        if (!this.running || this.disposed)
            return;
        this.timer.update(now);
        const rawDt = this.timer.getDelta();
        // Clamp delta to prevent physics spikes on tab switch
        const dt = Math.min(Math.max(rawDt, 0), 0.1);
        this.elapsed += dt;
        this.options.onBeforeUpdate?.(dt);
        if (!this.running || this.disposed)
            return;
        if (this.orbitControls) {
            this.orbitControls.update();
        }
        else if (!this.options.camera) {
            this.updateCamera(dt);
        }
        // Update entities, engine timers, and game callback
        this.entities.forEach((entity) => {
            entity.update?.(dt, this.elapsed);
        });
        Array.from(this.timers).forEach((timer) => {
            timer.tick(dt);
        });
        this.options.onUpdate?.(dt, this.elapsed, this.timer.getElapsed());
        if (!this.running || this.disposed)
            return;
        this.render();
        if (this.isSoftwareGl) {
            this.afterDraw(this.tick);
        }
        else {
            this.frameId = requestAnimationFrame(this.tick);
        }
    };
    updateCamera(dt) {
        // Smoothly damp camera position & look target
        const dampLambda = 6.5;
        this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, this.cameraTargetPos.x, dampLambda, dt);
        this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, this.cameraTargetPos.y, dampLambda, dt);
        this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, this.cameraTargetPos.z, dampLambda, dt);
        this.currentLook.x = THREE.MathUtils.damp(this.currentLook.x, this.cameraTargetLook.x, dampLambda, dt);
        this.currentLook.y = THREE.MathUtils.damp(this.currentLook.y, this.cameraTargetLook.y, dampLambda, dt);
        this.currentLook.z = THREE.MathUtils.damp(this.currentLook.z, this.cameraTargetLook.z, dampLambda, dt);
        // Subtle idle water float + impact shake
        if (this.shakeIntensity > 0.002) {
            _shakeOffset.set((Math.random() - 0.5) * this.shakeIntensity * 0.65, (Math.random() - 0.5) * this.shakeIntensity * 0.45, (Math.random() - 0.5) * this.shakeIntensity * 0.45);
            this.camera.position.add(_shakeOffset);
            this.shakeIntensity = THREE.MathUtils.damp(this.shakeIntensity, 0, 9, dt);
        }
        else {
            this.shakeIntensity = 0;
        }
        this.camera.lookAt(this.currentLook);
    }
    /** Draw immediately, for example before capturing a canvas image. */
    render() {
        if (!this.disposed)
            this.renderer.render(this.scene, this.camera);
    }
    /** Find the nearest hit within the supplied roots, including their descendants by default. */
    pick(event, roots, recursive = true) {
        if (!this.aim(event))
            return null;
        this.raycaster.layers.mask = this.camera.layers.mask;
        return this.raycaster.intersectObjects(roots, recursive)[0] ?? null;
    }
    intersectPlane(event, plane, target = new THREE.Vector3()) {
        return this.aim(event) ? this.raycaster.ray.intersectPlane(plane, target) : null;
    }
    aim(event) {
        if (this.disposed)
            return false;
        const rect = this.renderer.domElement.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0)
            return false;
        this.pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
        this.camera.updateWorldMatrix(true, false);
        this.raycaster.setFromCamera(this.pointer, this.camera);
        return true;
    }
    pickInteractive(event) {
        if (this.interactiveObjects.size === 0 || !this.aim(event))
            return null;
        this.raycaster.layers.set(INTERACTIVE_LAYER);
        const hit = this.raycaster.intersectObjects(Array.from(this.interactiveObjects), false)[0];
        return hit ? { object: hit.object, point: hit.point, distance: hit.distance } : null;
    }
    handlePointerDown(e) {
        if (e.button !== 0 && e.pointerType === 'mouse')
            return;
        const hit = this.pickInteractive(e);
        this.options.onPointerDown?.(hit);
    }
    handlePointerMove(e) {
        if (e.pointerType !== 'mouse')
            return;
        const now = performance.now();
        if (now - this.lastHoverTime < 45)
            return;
        this.lastHoverTime = now;
        const hit = this.pickInteractive(e);
        this.renderer.domElement.style.cursor = hit ? 'pointer' : 'default';
        this.options.onPointerHover?.(hit);
    }
    handleResize(notify = true) {
        if (this.disposed)
            return;
        const viewport = this.options.canvas ?? this.container;
        const width = Math.max(viewport.clientWidth, 1);
        const height = Math.max(viewport.clientHeight, 1);
        const aspect = width / height;
        this.camera.aspect = aspect;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(width, height, false);
        if (notify) {
            this.options.onResize?.(width, height, aspect);
        }
    }
    dispose() {
        if (this.disposed)
            return;
        this.disposed = true;
        this.stop();
        this.resizeObserver?.disconnect();
        this.resizeObserver = null;
        const canvas = this.renderer.domElement;
        canvas.removeEventListener('pointerdown', this.boundPointerDown);
        canvas.removeEventListener('pointermove', this.boundPointerMove);
        canvas.removeEventListener('webglcontextlost', this.boundContextLost);
        canvas.removeEventListener('webglcontextrestored', this.boundContextRestored);
        this.entities.forEach((entity) => {
            this.scene.remove(entity.group);
            entity.dispose?.();
        });
        this.entities.clear();
        this.timers.forEach((timer) => timer.dispose());
        this.timers.clear();
        this.interactiveObjects.clear();
        this.orbitControls?.dispose();
        for (const light of this.directionalLights) {
            light.removeFromParent();
            light.dispose();
        }
        this.directionalLights.clear();
        this.environmentTarget?.dispose();
        this.timer.dispose();
        this.renderer.dispose();
        if (!this.options.canvas && canvas.parentElement === this.container) {
            this.container.removeChild(canvas);
        }
    }
}
