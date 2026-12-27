import * as THREE from 'three';
import { GLTF, GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { BossNameKey, FishKind } from '../game/types';
import {
  createSeabedTexture,
  OceanEnvironmentRig,
  ProceduralCoreRig,
  ProceduralFishRig,
} from './ProceduralAssets';

const MODEL_PATHS = {
  sanctuary_core: 'models/base/sanctuary_core.glb',
  sanctuary_core_t2: 'models/base/sanctuary_core_t2.glb',
  sanctuary_core_t3: 'models/base/sanctuary_core_t3.glb',
  fish_striker: 'models/fish/fish_striker.glb',
  fish_barracuda: 'models/fish/fish_barracuda.glb',
  fish_fangfish: 'models/fish/fish_fangfish.glb',
  fish_predator: 'models/fish/fish_predator.glb',
  fish_manta: 'models/fish/fish_manta.glb',
  fish_eel: 'models/fish/fish_eel.glb',
  fish_lionfish: 'models/fish/fish_lionfish.glb',
  fish_lantern: 'models/fish/fish_lantern.glb',
  fish_puffer: 'models/fish/fish_puffer.glb',
  fish_dartfish: 'models/fish/fish_dartfish.glb',
  fish_jellyfish: 'models/fish/fish_jellyfish.glb',
  fish_koi: 'models/fish/fish_koi.glb',
  boss_angler: 'models/bosses/boss_angler.glb',
  boss_leviathan: 'models/bosses/boss_leviathan.glb',
  boss_kraken: 'models/bosses/boss_kraken.glb',
  boss_megalodon: 'models/bosses/boss_megalodon.glb',
  boss_hydra: 'models/bosses/boss_hydra.glb',
  boss_nautilus: 'models/bosses/boss_nautilus.glb',
  reef_rock_small: 'models/props/reef_rock_small.glb',
  reef_rock_large: 'models/props/reef_rock_large.glb',
  kelp_frond: 'models/props/kelp_frond.glb',
  kelp_cluster: 'models/props/kelp_cluster.glb',
  coral_branch: 'models/props/coral_branch.glb',
  coral_fan: 'models/props/coral_fan.glb',
  coral_brain: 'models/props/coral_brain.glb',
  sea_anemone: 'models/props/sea_anemone.glb',
  giant_clam: 'models/props/giant_clam.glb',
  sunken_pillar: 'models/props/sunken_pillar.glb',
  sunken_arch: 'models/props/sunken_arch.glb',
  glow_crystal_cluster: 'models/props/glow_crystal_cluster.glb',
  hydrothermal_vent: 'models/props/hydrothermal_vent.glb',
  abyssal_tube_worm: 'models/props/abyssal_tube_worm.glb',
} as const;

type ModelKey = keyof typeof MODEL_PATHS;

const CORE_TIER_KEYS: Record<1 | 2 | 3, ModelKey> = {
  1: 'sanctuary_core',
  2: 'sanctuary_core_t2',
  3: 'sanctuary_core_t3',
};

const BIOME_PALETTES: Record<0 | 1 | 2 | 3, { bg: number; fog: number; rocks: ModelKey[]; flora: ModelKey[] }> = {
  0: {
    bg: 0x062030,
    fog: 0x062030,
    rocks: ['reef_rock_small', 'reef_rock_large', 'coral_brain', 'giant_clam'],
    flora: ['kelp_frond', 'coral_branch', 'coral_fan', 'sea_anemone'],
  },
  1: {
    bg: 0x051a24,
    fog: 0x051a24,
    rocks: ['reef_rock_small', 'reef_rock_large', 'sunken_pillar', 'sunken_arch', 'coral_brain', 'giant_clam'],
    flora: ['kelp_frond', 'kelp_cluster'],
  },
  2: {
    bg: 0x051020,
    fog: 0x051020,
    rocks: ['reef_rock_small', 'reef_rock_large', 'sunken_pillar', 'sunken_arch', 'glow_crystal_cluster'],
    flora: ['kelp_cluster', 'sea_anemone'],
  },
  3: {
    bg: 0x040b16,
    fog: 0x040b16,
    rocks: ['reef_rock_small', 'reef_rock_large', 'glow_crystal_cluster', 'hydrothermal_vent'],
    flora: ['abyssal_tube_worm'],
  },
};

const STANDARD_FISH_BASE_KEYS: ModelKey[] = [
  'fish_striker',
  'fish_barracuda',
  'fish_fangfish',
  'fish_predator',
];

function getStandardFishPool(tierLevel: number): ModelKey[] {
  const pool = [...STANDARD_FISH_BASE_KEYS];
  if (tierLevel >= 15) pool.push('fish_manta');
  if (tierLevel >= 35) pool.push('fish_eel');
  if (tierLevel >= 65) pool.push('fish_lionfish');
  if (tierLevel >= 121) pool.push('fish_lantern');
  return pool;
}

const loader = new GLTFLoader();
const gltfCache = new Map<ModelKey, Promise<GLTF>>();

function resolveUrl(rel: string): string {
  const base = import.meta.env.BASE_URL || './';
  return `${base.endsWith('/') ? base : `${base}/`}${rel}`;
}

const RETRY_DELAYS_MS = [800, 2500];

async function fetchModel(key: ModelKey): Promise<GLTF> {
  for (const delay of RETRY_DELAYS_MS) {
    try {
      return await loader.loadAsync(resolveUrl(MODEL_PATHS[key]));
    } catch {
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
  return loader.loadAsync(resolveUrl(MODEL_PATHS[key]));
}

function loadModel(key: ModelKey): Promise<GLTF> {
  let p = gltfCache.get(key);
  if (!p) {
    p = fetchModel(key);
    gltfCache.set(key, p);
    // Forget a failure, so that the next request for this model tries again.
    p.catch((err) => {
      gltfCache.delete(key);
      console.warn(`Could not load the model ${key}:`, err);
    });
  }
  return p;
}

/**
 * Starts loading all 35 seahill_underwater GLBs immediately so models pop in seamlessly.
 */
export function preloadUnderwaterKit(): void {
  (Object.keys(MODEL_PATHS) as ModelKey[]).forEach((key) => {
    loadModel(key).catch(() => {}); // Reported in loadModel.
  });
}

function cloneWithOwnMaterials(
  scene: THREE.Group,
  castShadow: boolean,
  receiveShadow = false,
): { root: THREE.Group; materials: THREE.Material[]; byName: Map<string, THREE.Mesh> } {
  const root = scene.clone(true);
  const materials: THREE.Material[] = [];
  const byName = new Map<string, THREE.Mesh>();

  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.castShadow = castShadow;
      obj.receiveShadow = receiveShadow;
      if (Array.isArray(obj.material)) {
        obj.material = obj.material.map((m) => {
          const c = m.clone();
          materials.push(c);
          return c;
        });
      } else if (obj.material) {
        const c = obj.material.clone();
        materials.push(c);
        obj.material = c;
      }
      if (obj.name) {
        byName.set(obj.name, obj);
      }
    }
  });

  return { root, materials, byName };
}

function findClip(clips: THREE.AnimationClip[], name: string): THREE.AnimationClip | undefined {
  return clips.find((c) => c.name === name);
}

/**
 * Loads `base/sanctuary_core.glb` and drives its baked `idle`, `shield`, and `impact` clips.
 */
export function createKitOceanicCore(_isSoftwareGl: boolean): ProceduralCoreRig {
  const group = new THREE.Group();
  const placeholder = new THREE.Mesh(new THREE.OctahedronGeometry(0.1), new THREE.MeshBasicMaterial({ visible: false }));
  const coreLight = new THREE.PointLight(0x2dd4bf, 2.2, 12, 1.5);
  coreLight.position.set(0, 1.65, 0);
  group.add(coreLight);

  let disposed = false;
  let currentTier: 1 | 2 | 3 | null = null; // Null after a failed load, so the next setTier tries again.
  let loadToken = 0;
  let currentRoot: THREE.Group | null = null;
  let mixer: THREE.AnimationMixer | null = null;
  let actions: {
    idle?: THREE.AnimationAction;
    shield?: THREE.AnimationAction;
    impact?: THREE.AnimationAction;
  } = {};
  let activeBase: 'idle' | 'shield' = 'idle';
  let ownedMaterials: THREE.Material[] = [];
  let crystalMesh: THREE.Mesh = placeholder;
  let innerHeartMesh: THREE.Mesh = placeholder;
  let ringAMesh: THREE.Mesh = placeholder;
  let ringBMesh: THREE.Mesh = placeholder;
  let domeMesh: THREE.Mesh = placeholder;
  let livesState = 3;
  let defenseState = 0;
  let impactFlash = 0;
  let impactColor = 0xf43f5e;

  const applyLivesTint = () => {
    const cMat = crystalMesh.material as THREE.MeshStandardMaterial | undefined;
    const hMat = innerHeartMesh.material as THREE.MeshStandardMaterial | undefined;
    if (livesState >= 3) {
      cMat?.color?.setHex(0x2dd4bf);
      cMat?.emissive?.setHex(0x0f766e);
      hMat?.emissive?.setHex(0x5eead4);
      coreLight.color.setHex(0x2dd4bf);
    } else if (livesState === 2) {
      cMat?.color?.setHex(0xf59e0b);
      cMat?.emissive?.setHex(0xb45309);
      hMat?.emissive?.setHex(0xfcd34d);
      coreLight.color.setHex(0xf59e0b);
    } else {
      cMat?.color?.setHex(0xf43f5e);
      cMat?.emissive?.setHex(0x9f1239);
      hMat?.emissive?.setHex(0xfda4af);
      coreLight.color.setHex(0xf43f5e);
    }
  };

  const syncBaseAction = () => {
    if (!mixer) return;
    const next: 'idle' | 'shield' = defenseState > 0 ? 'shield' : 'idle';
    if (next === activeBase) return;
    const prevAct = actions[activeBase];
    const nextAct = actions[next];
    if (nextAct) {
      nextAct.reset().setLoop(THREE.LoopRepeat, Infinity).fadeIn(0.25).play();
      prevAct?.fadeOut(0.25);
    }
    activeBase = next;
  };

  const loadTierModel = (tier: 1 | 2 | 3) => {
    const token = ++loadToken;
    currentTier = tier;
    loadModel(CORE_TIER_KEYS[tier]).then((gltf) => {
      if (disposed || token !== loadToken) return;
      if (currentRoot) {
        group.remove(currentRoot);
      }
      mixer?.stopAllAction();
      ownedMaterials.forEach((m) => m.dispose());

      const cloned = cloneWithOwnMaterials(gltf.scene, true, true);
      currentRoot = cloned.root;
      ownedMaterials = cloned.materials;
      group.add(cloned.root);

      crystalMesh = cloned.byName.get('Crystal') ?? placeholder;
      innerHeartMesh = cloned.byName.get('InnerHeart') ?? placeholder;
      ringAMesh = cloned.byName.get('RingA') ?? placeholder;
      ringBMesh = cloned.byName.get('RingB') ?? placeholder;
      domeMesh = cloned.byName.get('ShieldDome') ?? placeholder;

      if (domeMesh !== placeholder) {
        const dm = domeMesh.material as THREE.MeshStandardMaterial;
        dm.transparent = true;
        dm.opacity = 0.24;
        dm.depthWrite = false;
        domeMesh.renderOrder = 5;
      }

      mixer = new THREE.AnimationMixer(cloned.root);
      actions = {};
      const idleClip = findClip(gltf.animations, 'idle');
      const shieldClip = findClip(gltf.animations, 'shield');
      const impactClip = findClip(gltf.animations, 'impact');
      if (idleClip) actions.idle = mixer.clipAction(idleClip);
      if (shieldClip) actions.shield = mixer.clipAction(shieldClip);
      if (impactClip) {
        const ia = mixer.clipAction(impactClip);
        ia.setLoop(THREE.LoopOnce, 1);
        ia.clampWhenFinished = false;
        actions.impact = ia;
      }

      activeBase = defenseState > 0 ? 'shield' : 'idle';
      actions[activeBase]?.reset().setLoop(THREE.LoopRepeat, Infinity).play();
      applyLivesTint();
    }).catch(() => {
      if (token === loadToken) currentTier = null;
    });
  };

  loadTierModel(1);

  return {
    group,
    get crystal() { return crystalMesh; },
    get innerHeart() { return innerHeartMesh; },
    get ringA() { return ringAMesh; },
    get ringB() { return ringBMesh; },
    get shieldDome() { return domeMesh; },
    coreLight,
    setLivesVisual(lives: number) {
      livesState = lives;
      applyLivesTint();
    },
    setDefenseVisual(defense: number) {
      defenseState = defense;
      syncBaseAction();
      const rm = ringAMesh.material as THREE.MeshStandardMaterial | undefined;
      if (rm?.emissiveIntensity !== undefined) {
        rm.emissiveIntensity = defense > 0 ? Math.min(1.6, 0.8 + defense * 0.1) : 0.45;
      }
    },
    setTier(tier: 1 | 2 | 3) {
      if (tier !== currentTier) loadTierModel(tier);
    },
    pulseImpact(isShielded: boolean) {
      impactFlash = 1.0;
      impactColor = isShielded ? 0x38bdf8 : 0xf43f5e;
      actions.impact?.reset().play();
    },
    update(dt: number, _elapsed: number, defense: number, stunActive: boolean) {
      defenseState = defense;
      syncBaseAction();
      if (mixer) {
        mixer.timeScale = stunActive ? 1.55 : 1.0;
        mixer.update(dt);
      }
      if (domeMesh !== placeholder) {
        const dm = domeMesh.material as THREE.MeshStandardMaterial;
        if (impactFlash > 0.01) {
          impactFlash = THREE.MathUtils.damp(impactFlash, 0, 6.5, dt);
          dm.color.setHex(impactColor);
          dm.emissive.setHex(impactColor);
          dm.opacity = 0.22 + impactFlash * 0.35;
        } else {
          dm.color.setHex(stunActive ? 0x5eead4 : 0x2dd4bf);
          dm.emissive.setHex(stunActive ? 0x2dd4bf : 0x14b8a6);
          dm.opacity = defense > 0 ? Math.min(0.28, 0.14 + defense * 0.02) : 0.22;
        }
      }
    },
    dispose() {
      disposed = true;
      mixer?.stopAllAction();
      ownedMaterials.forEach((m) => m.dispose());
      placeholder.geometry.dispose();
      (placeholder.material as THREE.Material).dispose();
    },
  };
}

function createAnimatedCreatureRig(
  key: ModelKey,
  scale: number,
  opts: { isBoss?: boolean; stunEmissive?: number } = {},
): ProceduralFishRig {
  const group = new THREE.Group();
  group.scale.setScalar(scale);
  const placeholder = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.01, 0.01), new THREE.MeshBasicMaterial({ visible: false }));
  const fallbackMat = new THREE.MeshStandardMaterial({ color: opts.isBoss ? 0xb4475f : 0x5fa8b8, roughness: 0.6 });
  // A plain fish shape until the model arrives, so that a creature is never invisible.
  const standInBody = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 8), fallbackMat);
  standInBody.scale.set(0.6, 0.8, 1.3);
  const standInTail = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.32, 4), fallbackMat);
  standInTail.rotation.x = Math.PI / 2;
  standInTail.scale.x = 0.3;
  standInTail.position.z = -0.52;
  const standIn = new THREE.Group();
  standIn.add(standInBody, standInTail);
  group.add(standIn);

  let disposed = false;
  let mixer: THREE.AnimationMixer | null = null;
  let actions: {
    swim?: THREE.AnimationAction;
    stunned?: THREE.AnimationAction;
    dance?: THREE.AnimationAction;
    scramble?: THREE.AnimationAction;
    attack?: THREE.AnimationAction;
  } = {};
  let currentMode: 'swim' | 'stunned' | 'dance' | 'scramble' = 'swim';
  let ownedMaterials: THREE.Material[] = [];
  let bodyMat: THREE.MeshStandardMaterial = fallbackMat;
  let lureMat: THREE.MeshStandardMaterial | null = null;
  let baseEmissiveHex = 0x000000;
  let baseEmissiveIntensity = 0;
  let baseLureHex = 0xfbbf24;
  let isStunnedState = false;
  let isDancingState = false;
  let hitFlash = 0;
  let scrambleCharge = 0;

  const pickClipMode = (): 'swim' | 'stunned' | 'dance' | 'scramble' => {
    if (isStunnedState) return 'stunned';
    if (isDancingState) return 'dance';
    if (opts.isBoss && scrambleCharge > 0.72) return 'scramble';
    return 'swim';
  };

  const syncMode = () => {
    if (!mixer) return;
    const desired = pickClipMode();
    if (desired === currentMode) return;
    const prev = actions[currentMode];
    const next = actions[desired] ?? actions.swim;
    if (next && next !== prev) {
      next.reset().setLoop(THREE.LoopRepeat, Infinity).fadeIn(0.14).play();
      prev?.fadeOut(0.14);
    }
    currentMode = desired;
  };

  loadModel(key).then((gltf) => {
    if (disposed) return;
    group.remove(standIn);
    const cloned = cloneWithOwnMaterials(gltf.scene, true, false);
    ownedMaterials = cloned.materials;
    group.add(cloned.root);

    const bodyObj = cloned.byName.get('Body') ?? cloned.byName.get('Bell');
    if (bodyObj && bodyObj.material instanceof THREE.MeshStandardMaterial) {
      bodyMat = bodyObj.material;
      baseEmissiveHex = bodyMat.emissive.getHex();
      baseEmissiveIntensity = bodyMat.emissiveIntensity;
    }
    const lureObj = cloned.byName.get('LureOrb');
    if (lureObj && lureObj.material instanceof THREE.MeshStandardMaterial) {
      lureMat = lureObj.material;
      baseLureHex = lureMat.emissive.getHex();
    }

    mixer = new THREE.AnimationMixer(cloned.root);
    for (const name of ['swim', 'stunned', 'dance', 'scramble'] as const) {
      const clip = findClip(gltf.animations, name);
      if (clip) {
        const a = mixer.clipAction(clip);
        a.setLoop(THREE.LoopRepeat, Infinity);
        actions[name] = a;
      }
    }
    const atkClip = findClip(gltf.animations, 'attack');
    if (atkClip) {
      const aa = mixer.clipAction(atkClip);
      aa.setLoop(THREE.LoopOnce, 1);
      aa.clampWhenFinished = false;
      actions.attack = aa;
    }

    currentMode = pickClipMode();
    (actions[currentMode] ?? actions.swim)?.reset().play();
  }).catch(() => {}); // Reported in loadModel. The stand-in stays.

  return {
    group,
    tailPivot: new THREE.Group(),
    leftFin: placeholder,
    rightFin: placeholder,
    stunHalo: placeholder,
    get bodyMat() { return bodyMat; },
    setStunned(stunned: boolean) {
      isStunnedState = stunned;
      syncMode();
      if (hitFlash <= 0.05) {
        if (stunned) {
          bodyMat.emissive.setHex(opts.stunEmissive ?? 0x14b8a6);
          bodyMat.emissiveIntensity = 0.55;
        } else {
          bodyMat.emissive.setHex(baseEmissiveHex);
          bodyMat.emissiveIntensity = baseEmissiveIntensity;
        }
      }
    },
    setDancing(dancing: boolean) {
      isDancingState = dancing;
      syncMode();
    },
    pulseHit() {
      hitFlash = 1.0;
    },
    pulseAttack() {
      actions.attack?.reset().play();
    },
    setScrambleCharge(ratio: number) {
      scrambleCharge = Math.max(0, Math.min(1, ratio));
      syncMode();
    },
    updateSwim(dt: number, _elapsed: number, speed: number, stunned: boolean, _phaseOffset: number) {
      if (isStunnedState !== stunned) {
        isStunnedState = stunned;
        syncMode();
      }
      if (hitFlash > 0.01) {
        hitFlash = THREE.MathUtils.damp(hitFlash, 0, 8.5, dt);
        bodyMat.emissive.setHex(0xffffff);
        bodyMat.emissiveIntensity = hitFlash * 1.35;
      } else if (isStunnedState) {
        bodyMat.emissive.setHex(opts.stunEmissive ?? 0x14b8a6);
        bodyMat.emissiveIntensity = 0.55;
      } else {
        bodyMat.emissive.setHex(baseEmissiveHex);
        bodyMat.emissiveIntensity = baseEmissiveIntensity;
      }
      if (lureMat) {
        lureMat.emissive.setHex(scrambleCharge > 0.72 ? 0xf43f5e : baseLureHex);
        lureMat.emissiveIntensity = 1.8 + scrambleCharge * 1.8;
      }
      if (mixer) {
        mixer.timeScale = stunned ? 1.0 : Math.max(0.75, Math.min(1.65, 0.85 + speed * 0.25));
        mixer.update(dt);
      }
    },
    dispose() {
      disposed = true;
      mixer?.stopAllAction();
      ownedMaterials.forEach((m) => m.dispose());
      fallbackMat.dispose();
      standInBody.geometry.dispose();
      standInTail.geometry.dispose();
      placeholder.geometry.dispose();
      (placeholder.material as THREE.Material).dispose();
    },
  };
}

/**
 * Drop-in GLB-backed fish factory matching `createSpecialFish` / `createProceduralFish`.
 */
export function createKitFish(
  kind: Exclude<FishKind, 'boss'>,
  variantIndex: number,
  scale = 1.0,
  tierLevel = 1,
): ProceduralFishRig {
  const pool = getStandardFishPool(tierLevel);
  const key: ModelKey =
    kind === 'standard'
      ? pool[Math.abs(variantIndex) % pool.length]
      : (`fish_${kind}` as ModelKey);
  return createAnimatedCreatureRig(key, scale, {
    stunEmissive: kind === 'jellyfish' ? 0x14b8a6 : 0x14b8a6,
  });
}

/**
 * Drop-in GLB-backed giant reef boss factory matching `createProceduralBoss`.
 */
export function createKitBoss(nameKey: BossNameKey, scale = 1.65): ProceduralFishRig {
  return createAnimatedCreatureRig(`boss_${nameKey}` as ModelKey, scale, {
    isBoss: true,
    stunEmissive: 0x14b8a6,
  });
}

/**
 * Natural sandy ocean seabed + rising bubbles paired with `seahill_underwater` GLB rocks & swaying kelp.
 */
export function createKitOceanEnvironment(maxAnisotropy: number): OceanEnvironmentRig {
  const group = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];
  const mixers: THREE.AnimationMixer[] = [];
  let disposed = false;

  // 1. Undulating sandy seabed
  const seabedGeo = new THREE.PlaneGeometry(90, 90, 40, 40);
  seabedGeo.rotateX(-Math.PI / 2);
  const posAttr = seabedGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const dist = Math.hypot(x, z + 1);
    const outerRise = Math.max(0, dist - 11.5) * 0.16;
    const ripple = Math.sin(x * 0.35) * Math.cos(z * 0.32) * 0.22;
    posAttr.setY(i, -0.78 + ripple + outerRise);
  }
  seabedGeo.computeVertexNormals();

  const seabedTex = createSeabedTexture(maxAnisotropy);
  textures.push(seabedTex);
  const seabedMat = new THREE.MeshStandardMaterial({
    map: seabedTex,
    roughness: 0.92,
    metalness: 0.04,
  });
  const seabed = new THREE.Mesh(seabedGeo, seabedMat);
  seabed.receiveShadow = true;
  group.add(seabed);
  geometries.push(seabedGeo);
  materials.push(seabedMat);

  // 2 & 3. Dynamic biome-specific perimeter props
  const propGroup = new THREE.Group();
  group.add(propGroup);
  let propMaterials: THREE.Material[] = [];
  let biomeToken = 0;

  const clearProps = () => {
    mixers.forEach((m) => m.stopAllAction());
    mixers.length = 0;
    while (propGroup.children.length > 0) {
      propGroup.remove(propGroup.children[0]);
    }
    propMaterials.forEach((m) => m.dispose());
    propMaterials = [];
  };

  const makeRng = (seed: number) => {
    let s = (seed >>> 0) || 1;
    return () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  };

  const populateBiome = (biome: 0 | 1 | 2 | 3, seed: number): { bg: number; fog: number } => {
    const pal = BIOME_PALETTES[biome];
    const token = ++biomeToken;
    clearProps();
    const rng = makeRng(seed + biome * 977);
    const rockKeys = pal.rocks;
    const floraKeys = pal.flora;

    // Leave out scenery that does not load, instead of showing none.
    const loadAvailable = async (keys: ModelKey[]) =>
      (await Promise.allSettled(keys.map(loadModel))).flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []));

    void Promise.all([loadAvailable(rockKeys), loadAvailable(floraKeys)]).then(([rockGltfs, floraGltfs]) => {
      if (disposed || token !== biomeToken) return;

      const rockCount = rockGltfs.length > 0 ? 26 : 0;
      for (let i = 0; i < rockCount; i++) {
        const src = rockGltfs[Math.floor(rng() * rockGltfs.length)];
        const cloned = cloneWithOwnMaterials(src.scene, false, true);
        propMaterials.push(...cloned.materials);
        const angle = (i / rockCount) * Math.PI * 2 + (rng() - 0.5) * 0.16;
        const radius = 12.2 + rng() * 8.2;
        const x = Math.cos(angle) * radius * 1.15;
        const z = Math.sin(angle) * radius - 1.5;
        const sc = 0.8 + rng() * 1.05;
        cloned.root.position.set(x, -0.75, z);
        cloned.root.rotation.y = rng() * Math.PI * 2;
        cloned.root.scale.setScalar(sc);
        propGroup.add(cloned.root);

        const idleClip = findClip(src.animations, 'idle') ?? findClip(src.animations, 'sway');
        if (idleClip) {
          const m = new THREE.AnimationMixer(cloned.root);
          const a = m.clipAction(idleClip);
          a.setLoop(THREE.LoopRepeat, Infinity).play();
          a.time = rng() * idleClip.duration;
          mixers.push(m);
        }
      }

      const floraCount = floraGltfs.length > 0 ? 22 : 0;
      for (let i = 0; i < floraCount; i++) {
        const src = floraGltfs[Math.floor(rng() * floraGltfs.length)];
        const cloned = cloneWithOwnMaterials(src.scene, false, false);
        propMaterials.push(...cloned.materials);
        const angle = (i / floraCount) * Math.PI * 2 + 0.12 + (rng() - 0.5) * 0.15;
        const r = 10.6 + rng() * 4.8;
        const x = Math.cos(angle) * r * 1.15;
        const z = Math.sin(angle) * r - 1.5;
        const sc = 0.8 + rng() * 0.72;
        cloned.root.position.set(x, -0.78, z);
        cloned.root.rotation.y = rng() * Math.PI * 2;
        cloned.root.scale.setScalar(sc);
        propGroup.add(cloned.root);

        const swayClip = findClip(src.animations, 'sway') ?? findClip(src.animations, 'idle');
        if (swayClip) {
          const m = new THREE.AnimationMixer(cloned.root);
          const a = m.clipAction(swayClip);
          a.setLoop(THREE.LoopRepeat, Infinity).play();
          a.time = rng() * swayClip.duration;
          mixers.push(m);
        }
      }
    });

    return { bg: pal.bg, fog: pal.fog };
  };

  populateBiome(0, 1);

  // 4. Rising ambient underwater bubbles
  const bubbleGeo = new THREE.SphereGeometry(0.065, 8, 8);
  const bubbleMat = new THREE.MeshStandardMaterial({
    color: 0xa5f3fc,
    emissive: 0x22d3ee,
    emissiveIntensity: 0.4,
    roughness: 0.1,
    metalness: 0.1,
    transparent: true,
    opacity: 0.55,
  });
  const bubbleCount = 44;
  const bubbles = new THREE.InstancedMesh(bubbleGeo, bubbleMat, bubbleCount);
  bubbles.frustumCulled = false;
  const dummy = new THREE.Object3D();
  const bubbleData = Array.from({ length: bubbleCount }, (_, i) => ({
    x: ((i * 73) % 24) - 12,
    y: (i * 0.47) % 10,
    z: ((i * 41) % 20) - 11,
    speed: 0.5 + (i % 5) * 0.18,
    size: 0.55 + (i % 4) * 0.25,
    phase: i * 1.3,
  }));
  group.add(bubbles);
  geometries.push(bubbleGeo);
  materials.push(bubbleMat);

  return {
    group,
    setBiome(biome: 0 | 1 | 2 | 3, seed: number) {
      return populateBiome(biome, seed);
    },
    update(dt: number, elapsed: number) {
      for (const m of mixers) {
        m.update(dt);
      }
      for (let i = 0; i < bubbleCount; i++) {
        const b = bubbleData[i];
        b.y += b.speed * dt;
        if (b.y > 10.5) b.y = -0.6;
        dummy.position.set(
          b.x + Math.sin(elapsed * 1.6 + b.phase) * 0.25,
          b.y,
          b.z + Math.cos(elapsed * 1.2 + b.phase) * 0.2,
        );
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(b.size);
        dummy.updateMatrix();
        bubbles.setMatrixAt(i, dummy.matrix);
      }
      bubbles.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      disposed = true;
      clearProps();
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}
