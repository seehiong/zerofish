import * as THREE from 'three';
import { BossNameKey, FishKind } from '../game/types';

export interface ProceduralCoreRig {
  group: THREE.Group;
  crystal: THREE.Mesh;
  innerHeart: THREE.Mesh;
  ringA: THREE.Mesh;
  ringB: THREE.Mesh;
  shieldDome: THREE.Mesh;
  coreLight: THREE.PointLight;
  setLivesVisual(lives: number): void;
  setDefenseVisual(defense: number): void;
  setTier?(tier: 1 | 2 | 3): void;
  pulseImpact(isShielded: boolean): void;
  update(dt: number, elapsed: number, defense: number, stunActive: boolean): void;
  dispose(): void;
}

export interface ProceduralFishRig {
  group: THREE.Group;
  tailPivot: THREE.Group;
  leftFin: THREE.Mesh;
  rightFin: THREE.Mesh;
  stunHalo: THREE.Mesh;
  bodyMat: THREE.MeshStandardMaterial;
  setStunned(stunned: boolean): void;
  setDancing?(dancing: boolean): void;
  pulseHit?: () => void;
  pulseAttack?: () => void;
  setScrambleCharge?: (ratio: number) => void;
  updateSwim(dt: number, elapsed: number, speed: number, stunned: boolean, phaseOffset: number): void;
  dispose(): void;
}

export interface TileTextureSet {
  defaultMap: THREE.CanvasTexture;
  selectedMap: THREE.CanvasTexture;
  reachableMap: THREE.CanvasTexture;
  hintMap: THREE.CanvasTexture;
  mismatchMap: THREE.CanvasTexture;
  matchedMap: THREE.CanvasTexture;
}

export type TileVisualState = 'default' | 'selected' | 'reachable' | 'hint' | 'mismatch' | 'matched';

/**
 * Generates crisp procedural underwater sand & caustics canvas texture.
 */
export function createSeabedTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#092231';
  ctx.fillRect(0, 0, size, size);

  // Subtle sand ripples
  for (let y = 0; y < size; y += 16) {
    const grad = ctx.createLinearGradient(0, y, 0, y + 16);
    grad.addColorStop(0, 'rgba(30, 86, 112, 0.14)');
    grad.addColorStop(0.5, 'rgba(8, 28, 41, 0.08)');
    grad.addColorStop(1, 'rgba(45, 212, 191, 0.06)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, y, size, 16);
  }

  // Caustic web hints
  ctx.strokeStyle = 'rgba(103, 232, 249, 0.10)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 36; i++) {
    const cx = ((i * 137) % size);
    const cy = ((i * 211) % size);
    const r = 24 + (i % 5) * 14;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Fine mineral grain
  for (let i = 0; i < 1800; i++) {
    const x = (i * 73) % size;
    const y = (i * 197) % size;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(148, 210, 226, 0.05)' : 'rgba(2, 10, 16, 0.14)';
    ctx.fillRect(x, y, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Generates high-contrast, crisp 512x512 CanvasTexture for a number tile state.
 */
function renderTileFaceCanvas(value: number, state: TileVisualState, maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const palette: Record<TileVisualState, { bgTop: string; bgBot: string; border: string; innerGlow: string; text: string; sub: string }> = {
    default: {
      bgTop: '#16374b',
      bgBot: '#0d2433',
      border: '#3b7d97',
      innerGlow: 'rgba(125, 211, 252, 0.10)',
      text: '#f4f9fc',
      sub: 'rgba(148, 210, 226, 0.32)',
    },
    reachable: {
      bgTop: '#164b54',
      bgBot: '#0d323a',
      border: '#2dd4bf',
      innerGlow: 'rgba(45, 212, 191, 0.22)',
      text: '#e6fffb',
      sub: 'rgba(45, 212, 191, 0.65)',
    },
    selected: {
      bgTop: '#78480a',
      bgBot: '#472806',
      border: '#fbbf24',
      innerGlow: 'rgba(251, 191, 36, 0.28)',
      text: '#fffbeb',
      sub: 'rgba(253, 224, 71, 0.75)',
    },
    hint: {
      bgTop: '#13534e',
      bgBot: '#0c3536',
      border: '#5eead4',
      innerGlow: 'rgba(94, 234, 212, 0.35)',
      text: '#ffffff',
      sub: 'rgba(94, 234, 212, 0.9)',
    },
    mismatch: {
      bgTop: '#dc2626',
      bgBot: '#7f1d1d',
      border: '#ff4d6d',
      innerGlow: 'rgba(255, 77, 109, 0.52)',
      text: '#ffffff',
      sub: 'rgba(254, 202, 202, 0.92)',
    },
    matched: {
      bgTop: '#0f766e',
      bgBot: '#115e59',
      border: '#99f6e4',
      innerGlow: 'rgba(153, 246, 228, 0.45)',
      text: '#ffffff',
      sub: 'rgba(153, 246, 228, 0.9)',
    },
  };

  const p = palette[state];
  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, p.bgTop);
  grad.addColorStop(1, p.bgBot);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Radial inner highlight
  const rad = ctx.createRadialGradient(size * 0.5, size * 0.35, 8, size * 0.5, size * 0.5, size * 0.58);
  rad.addColorStop(0, p.innerGlow);
  rad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, size, size);

  // Subtle corner ticks
  ctx.strokeStyle = p.sub;
  ctx.lineWidth = 4;
  const m = 22;
  const t = 16;
  ctx.beginPath();
  ctx.moveTo(m, m + t);
  ctx.lineTo(m, m);
  ctx.lineTo(m + t, m);
  ctx.moveTo(size - m - t, m);
  ctx.lineTo(size - m, m);
  ctx.lineTo(size - m, m + t);
  ctx.moveTo(m, size - m - t);
  ctx.lineTo(m, size - m);
  ctx.lineTo(m + t, size - m);
  ctx.moveTo(size - m - t, size - m);
  ctx.lineTo(size - m, size - m);
  ctx.lineTo(size - m, size - m - t);
  ctx.stroke();

  // Crisp outer border
  ctx.strokeStyle = p.border;
  ctx.lineWidth = state === 'default' ? 8 : 14;
  ctx.strokeRect(8, 8, size - 16, size - 16);

  // Bold numeral
  ctx.fillStyle = p.text;
  ctx.font = '700 132px "Outfit", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 4;
  ctx.fillText(String(value), size / 2, size / 2 + 4);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Caches tile face textures for values 1..9 across all visual states so tiles reuse GPU memory.
 */
export class TileTextureAtlas {
  private readonly cache = new Map<number, TileTextureSet>();
  private readonly maxAnisotropy: number;

  constructor(maxAnisotropy: number) {
    this.maxAnisotropy = maxAnisotropy;
  }

  public get(value: number, state: TileVisualState): THREE.CanvasTexture {
    let set = this.cache.get(value);
    if (!set) {
      set = {
        defaultMap: renderTileFaceCanvas(value, 'default', this.maxAnisotropy),
        selectedMap: renderTileFaceCanvas(value, 'selected', this.maxAnisotropy),
        reachableMap: renderTileFaceCanvas(value, 'reachable', this.maxAnisotropy),
        hintMap: renderTileFaceCanvas(value, 'hint', this.maxAnisotropy),
        mismatchMap: renderTileFaceCanvas(value, 'mismatch', this.maxAnisotropy),
        matchedMap: renderTileFaceCanvas(value, 'matched', this.maxAnisotropy),
      };
      this.cache.set(value, set);
    }
    switch (state) {
      case 'selected':
        return set.selectedMap;
      case 'reachable':
        return set.reachableMap;
      case 'hint':
        return set.hintMap;
      case 'mismatch':
        return set.mismatchMap;
      case 'matched':
        return set.matchedMap;
      default:
        return set.defaultMap;
    }
  }

  public dispose(): void {
    this.cache.forEach((set) => {
      set.defaultMap.dispose();
      set.selectedMap.dispose();
      set.reachableMap.dispose();
      set.hintMap.dispose();
      set.mismatchMap.dispose();
      set.matchedMap.dispose();
    });
    this.cache.clear();
  }
}

/**
 * Builds the composite 8-part Oceanic Sanctuary Core anchored on a seabed basalt pedestal.
 */
export function createOceanicCore(isSoftwareGl: boolean): ProceduralCoreRig {
  const group = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  // 1. Stepped basalt pedestal (matte stone, grounded at y = 0)
  const baseGeo = new THREE.CylinderGeometry(1.18, 1.48, 0.55, 8);
  const baseMat = new THREE.MeshStandardMaterial({
    color: 0x162632,
    roughness: 0.88,
    metalness: 0.08,
  });
  const baseMesh = new THREE.Mesh(baseGeo, baseMat);
  baseMesh.position.y = 0.275;
  baseMesh.receiveShadow = true;
  baseMesh.castShadow = true;
  group.add(baseMesh);
  geometries.push(baseGeo);
  materials.push(baseMat);

  // 2. Brushed bronze/titanium containment collar (high metalness, low roughness contrast)
  const collarGeo = new THREE.CylinderGeometry(0.95, 1.12, 0.26, 16);
  const collarMat = new THREE.MeshStandardMaterial({
    color: 0xb08b57,
    roughness: 0.24,
    metalness: 0.88,
  });
  const collar = new THREE.Mesh(collarGeo, collarMat);
  collar.position.y = 0.65;
  collar.castShadow = true;
  group.add(collar);
  geometries.push(collarGeo);
  materials.push(collarMat);

  // 3. Four structural stabilizer pylons around the collar
  const pylonGeo = new THREE.BoxGeometry(0.16, 0.62, 0.26);
  const pylonMat = new THREE.MeshStandardMaterial({
    color: 0x2a4558,
    roughness: 0.45,
    metalness: 0.65,
  });
  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 2 + Math.PI / 4;
    const pylon = new THREE.Mesh(pylonGeo, pylonMat);
    pylon.position.set(Math.cos(angle) * 0.92, 0.96, Math.sin(angle) * 0.92);
    pylon.rotation.y = -angle;
    pylon.rotation.z = 0.22;
    pylon.castShadow = true;
    group.add(pylon);
  }
  geometries.push(pylonGeo);
  materials.push(pylonMat);

  // 4. Outer faceted Sanctuary Crystal
  const crystalGeo = new THREE.OctahedronGeometry(0.68, 0);
  const crystalMat = new THREE.MeshPhysicalMaterial({
    color: 0x2dd4bf,
    emissive: 0x0f766e,
    emissiveIntensity: 0.85,
    roughness: 0.14,
    metalness: 0.1,
    clearcoat: 1.0,
    clearcoatRoughness: 0.1,
    transparent: true,
    opacity: isSoftwareGl ? 0.88 : 0.92,
  });
  const crystal = new THREE.Mesh(crystalGeo, crystalMat);
  crystal.position.y = 1.55;
  crystal.scale.set(0.86, 1.32, 0.86);
  crystal.castShadow = true;
  group.add(crystal);
  geometries.push(crystalGeo);
  materials.push(crystalMat);

  // 5. Inner glowing heart
  const heartGeo = new THREE.IcosahedronGeometry(0.32, 0);
  const heartMat = new THREE.MeshStandardMaterial({
    color: 0xccfbf1,
    emissive: 0x5eead4,
    emissiveIntensity: 1.8,
    roughness: 0.2,
    metalness: 0.0,
  });
  const innerHeart = new THREE.Mesh(heartGeo, heartMat);
  innerHeart.position.y = 1.55;
  group.add(innerHeart);
  geometries.push(heartGeo);
  materials.push(heartMat);

  // 6 & 7. Dual gyroscopic defense rings
  const ringAGeo = new THREE.TorusGeometry(1.06, 0.048, 12, 40);
  const ringAMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.6,
    roughness: 0.22,
    metalness: 0.85,
  });
  const ringA = new THREE.Mesh(ringAGeo, ringAMat);
  ringA.position.y = 1.55;
  group.add(ringA);

  const ringBGeo = new THREE.TorusGeometry(1.24, 0.036, 12, 40);
  const ringBMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xd97706,
    emissiveIntensity: 0.4,
    roughness: 0.26,
    metalness: 0.82,
  });
  const ringB = new THREE.Mesh(ringBGeo, ringBMat);
  ringB.position.y = 1.55;
  ringB.rotation.x = Math.PI / 3;
  group.add(ringB);
  geometries.push(ringAGeo, ringBGeo);
  materials.push(ringAMat, ringBMat);

  // 8. Translucent Defense Energy Dome (visible when DEF > 0)
  const domeGeo = new THREE.SphereGeometry(1.52, 24, 18);
  const domeMat = new THREE.MeshStandardMaterial({
    color: 0x2dd4bf,
    emissive: 0x14b8a6,
    emissiveIntensity: 0.5,
    roughness: 0.15,
    metalness: 0.1,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    wireframe: false,
  });
  const shieldDome = new THREE.Mesh(domeGeo, domeMat);
  shieldDome.position.y = 1.45;
  shieldDome.renderOrder = 5;
  group.add(shieldDome);
  geometries.push(domeGeo);
  materials.push(domeMat);

  // Local point light emitting from the Core
  const coreLight = new THREE.PointLight(0x2dd4bf, 2.2, 12, 1.5);
  coreLight.position.set(0, 1.65, 0);
  group.add(coreLight);

  let impactFlash = 0;
  let impactColor = 0xf43f5e;
  let targetShieldOpacity = 0;

  return {
    group,
    crystal,
    innerHeart,
    ringA,
    ringB,
    shieldDome,
    coreLight,
    setLivesVisual(lives: number) {
      if (lives >= 3) {
        crystalMat.color.setHex(0x2dd4bf);
        crystalMat.emissive.setHex(0x0f766e);
        heartMat.emissive.setHex(0x5eead4);
        coreLight.color.setHex(0x2dd4bf);
      } else if (lives === 2) {
        crystalMat.color.setHex(0xf59e0b);
        crystalMat.emissive.setHex(0xb45309);
        heartMat.emissive.setHex(0xfcd34d);
        coreLight.color.setHex(0xf59e0b);
      } else {
        crystalMat.color.setHex(0xf43f5e);
        crystalMat.emissive.setHex(0x9f1239);
        heartMat.emissive.setHex(0xfda4af);
        coreLight.color.setHex(0xf43f5e);
      }
    },
    setDefenseVisual(defense: number) {
      targetShieldOpacity = defense > 0 ? Math.min(0.28, 0.11 + defense * 0.025) : 0;
      ringAMat.emissiveIntensity = defense > 0 ? Math.min(1.4, 0.65 + defense * 0.1) : 0.25;
    },
    pulseImpact(isShielded: boolean) {
      impactFlash = 1.0;
      impactColor = isShielded ? 0x38bdf8 : 0xf43f5e;
    },
    update(dt: number, elapsed: number, defense: number, stunActive: boolean) {
      const bob = Math.sin(elapsed * 2.2) * 0.08;
      crystal.position.y = 1.55 + bob;
      innerHeart.position.y = 1.55 + bob;
      crystal.rotation.y += dt * (stunActive ? 1.6 : 0.75);
      innerHeart.rotation.y -= dt * 1.4;

      const spinBoost = 1 + Math.min(defense, 12) * 0.18 + (stunActive ? 1.2 : 0);
      ringA.rotation.x = Math.sin(elapsed * 0.8) * 0.55;
      ringA.rotation.y += dt * 1.1 * spinBoost;
      ringB.rotation.z += dt * 0.85 * spinBoost;
      ringB.rotation.y -= dt * 0.65 * spinBoost;

      const domeMatRef = shieldDome.material as THREE.MeshStandardMaterial;
      let desiredOpacity = targetShieldOpacity;
      if (impactFlash > 0.01) {
        impactFlash = THREE.MathUtils.damp(impactFlash, 0, 6.5, dt);
        domeMatRef.color.setHex(impactColor);
        domeMatRef.emissive.setHex(impactColor);
        desiredOpacity = Math.max(desiredOpacity, impactFlash * 0.45);
      } else {
        domeMatRef.color.setHex(stunActive ? 0x5eead4 : 0x2dd4bf);
        domeMatRef.emissive.setHex(stunActive ? 0x2dd4bf : 0x14b8a6);
      }
      domeMatRef.opacity = THREE.MathUtils.damp(domeMatRef.opacity, desiredOpacity, 8, dt);
      shieldDome.visible = domeMatRef.opacity > 0.01;
      shieldDome.scale.setScalar(1 + Math.sin(elapsed * 3.5) * 0.018 + impactFlash * 0.08);
    },
    dispose() {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}

// Shared fish geometries so spawning waves creates zero geometry churn
let sharedFishGeos: {
  body: THREE.LatheGeometry;
  dorsal: THREE.ExtrudeGeometry;
  tail: THREE.ExtrudeGeometry;
  pectoral: THREE.ExtrudeGeometry;
  eye: THREE.SphereGeometry;
  pupil: THREE.SphereGeometry;
  stripe: THREE.TorusGeometry;
  halo: THREE.TorusGeometry;
} | null = null;

function getSharedFishGeometries() {
  if (sharedFishGeos) return sharedFishGeos;

  // Hydrodynamic tapered fish hull via LatheGeometry (aligned along +Z nose -> -Z tail)
  const hullProfile = [
    new THREE.Vector2(0.01, -0.58),
    new THREE.Vector2(0.11, -0.44),
    new THREE.Vector2(0.24, -0.22),
    new THREE.Vector2(0.32, 0.05),
    new THREE.Vector2(0.28, 0.30),
    new THREE.Vector2(0.16, 0.48),
    new THREE.Vector2(0.01, 0.58),
  ];
  const body = new THREE.LatheGeometry(hullProfile, 16);
  body.rotateX(Math.PI / 2);
  body.scale(0.68, 1.0, 1.12);

  // Swept dorsal fin
  const dorsalShape = new THREE.Shape();
  dorsalShape.moveTo(0, 0);
  dorsalShape.lineTo(-0.34, 0.34);
  dorsalShape.lineTo(-0.52, 0.08);
  dorsalShape.lineTo(-0.18, -0.04);
  dorsalShape.closePath();
  const dorsal = new THREE.ExtrudeGeometry(dorsalShape, {
    depth: 0.04,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.015,
    bevelSegments: 2,
  });
  dorsal.translate(0, 0, -0.02);
  dorsal.rotateY(-Math.PI / 2);

  // Forked caudal tail fin
  const tailShape = new THREE.Shape();
  tailShape.moveTo(0, 0);
  tailShape.lineTo(-0.42, 0.34);
  tailShape.lineTo(-0.26, 0.0);
  tailShape.lineTo(-0.42, -0.34);
  tailShape.closePath();
  const tail = new THREE.ExtrudeGeometry(tailShape, {
    depth: 0.035,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.012,
    bevelSegments: 2,
  });
  tail.translate(0, 0, -0.0175);
  tail.rotateY(-Math.PI / 2);

  // Pectoral side fin
  const pecShape = new THREE.Shape();
  pecShape.moveTo(0, 0);
  pecShape.lineTo(-0.22, -0.18);
  pecShape.lineTo(-0.28, -0.04);
  pecShape.closePath();
  const pectoral = new THREE.ExtrudeGeometry(pecShape, {
    depth: 0.025,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 1,
  });

  const eye = new THREE.SphereGeometry(0.072, 10, 10);
  const pupil = new THREE.SphereGeometry(0.042, 8, 8);
  const stripe = new THREE.TorusGeometry(0.24, 0.028, 8, 18);
  const halo = new THREE.TorusGeometry(0.46, 0.035, 8, 28);
  halo.rotateX(Math.PI / 2);

  sharedFishGeos = { body, dorsal, tail, pectoral, eye, pupil, stripe, halo };
  return sharedFishGeos;
}

const FISH_PALETTES = [
  { body: 0xf97316, fin: 0xfb923c, accent: 0xfef08a, eye: 0xfef08a }, // Amber Reef Striker
  { body: 0xe11d48, fin: 0xfb7185, accent: 0xfde047, eye: 0xffedd5 }, // Crimson Barracuda
  { body: 0x0284c7, fin: 0x38bdf8, accent: 0x99f6e4, eye: 0xfef08a }, // Cobalt Fangfish
  { body: 0xd97706, fin: 0xfbbf24, accent: 0xfecdd3, eye: 0xf8fafc }, // Golden Predator
];

/**
 * Builds an articulated 9-part procedural 3D fish with swimming kinematics and stun halo.
 */
export function createProceduralFish(variantIndex: number, scale = 1.0): ProceduralFishRig {
  const geos = getSharedFishGeometries();
  const pal = FISH_PALETTES[variantIndex % FISH_PALETTES.length];
  const group = new THREE.Group();
  group.scale.setScalar(scale);

  const bodyMat = new THREE.MeshStandardMaterial({
    color: pal.body,
    roughness: 0.28,
    metalness: 0.35,
    emissive: 0x000000,
    emissiveIntensity: 0,
  });

  const finMat = new THREE.MeshStandardMaterial({
    color: pal.fin,
    roughness: 0.62,
    metalness: 0.08,
  });

  const accentMat = new THREE.MeshStandardMaterial({
    color: pal.accent,
    roughness: 0.32,
    metalness: 0.72,
  });

  const eyeMat = new THREE.MeshStandardMaterial({
    color: pal.eye,
    emissive: pal.eye,
    emissiveIntensity: 0.65,
    roughness: 0.15,
    metalness: 0.1,
  });

  const pupilMat = new THREE.MeshStandardMaterial({
    color: 0x090d16,
    roughness: 0.1,
    metalness: 0.2,
  });

  const haloMat = new THREE.MeshStandardMaterial({
    color: 0x5eead4,
    emissive: 0x2dd4bf,
    emissiveIntensity: 1.5,
    roughness: 0.2,
    metalness: 0.3,
    transparent: true,
    opacity: 0.92,
  });

  // 1. Primary body hull
  const bodyMesh = new THREE.Mesh(geos.body, bodyMat);
  bodyMesh.castShadow = true;
  group.add(bodyMesh);

  // 2. Metallic gill collar stripe
  const stripeMesh = new THREE.Mesh(geos.stripe, accentMat);
  stripeMesh.position.set(0, 0, 0.16);
  stripeMesh.scale.set(0.82, 1.18, 1);
  group.add(stripeMesh);

  // 3. Dorsal fin
  const dorsalMesh = new THREE.Mesh(geos.dorsal, finMat);
  dorsalMesh.position.set(0, 0.22, 0.16);
  dorsalMesh.castShadow = true;
  group.add(dorsalMesh);

  // 4. Articulated tail pivot + caudal fin
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0, -0.52);
  const tailMesh = new THREE.Mesh(geos.tail, finMat);
  tailMesh.castShadow = true;
  tailPivot.add(tailMesh);
  group.add(tailPivot);

  // 5 & 6. Left & right pectoral fins
  const leftFin = new THREE.Mesh(geos.pectoral, finMat);
  leftFin.position.set(0.18, -0.06, 0.12);
  leftFin.rotation.set(0.2, 0.55, -0.3);
  group.add(leftFin);

  const rightFin = new THREE.Mesh(geos.pectoral, finMat);
  rightFin.position.set(-0.18, -0.06, 0.12);
  rightFin.rotation.set(0.2, Math.PI - 0.55, 0.3);
  group.add(rightFin);

  // 7 & 8. Glowing eyes + pupils
  const leftEye = new THREE.Mesh(geos.eye, eyeMat);
  leftEye.position.set(0.145, 0.08, 0.36);
  group.add(leftEye);

  const rightEye = new THREE.Mesh(geos.eye, eyeMat);
  rightEye.position.set(-0.145, 0.08, 0.36);
  group.add(rightEye);

  const leftPupil = new THREE.Mesh(geos.pupil, pupilMat);
  leftPupil.position.set(0.182, 0.085, 0.39);
  group.add(leftPupil);

  const rightPupil = new THREE.Mesh(geos.pupil, pupilMat);
  rightPupil.position.set(-0.182, 0.085, 0.39);
  group.add(rightPupil);

  // 9. Stun halo ring above fish
  const stunHalo = new THREE.Mesh(geos.halo, haloMat);
  stunHalo.position.set(0, 0.52, 0.12);
  stunHalo.visible = false;
  group.add(stunHalo);

  const ownedMaterials = [bodyMat, finMat, accentMat, eyeMat, pupilMat, haloMat];

  return {
    group,
    tailPivot,
    leftFin,
    rightFin,
    stunHalo,
    bodyMat,
    setStunned(stunned: boolean) {
      stunHalo.visible = stunned;
      if (stunned) {
        bodyMat.emissive.setHex(0x14b8a6);
        bodyMat.emissiveIntensity = 0.55;
      } else {
        bodyMat.emissive.setHex(0x000000);
        bodyMat.emissiveIntensity = 0;
      }
    },
    updateSwim(_dt: number, elapsed: number, speed: number, stunned: boolean, phaseOffset: number) {
      if (stunned) {
        // Stunned shiver + rotating halo
        tailPivot.rotation.y = Math.sin(elapsed * 26 + phaseOffset) * 0.09;
        stunHalo.rotation.z = elapsed * 4.5;
        stunHalo.position.y = 0.52 + Math.sin(elapsed * 8 + phaseOffset) * 0.04;
      } else {
        const freq = 7.5 + speed * 3.8;
        const wag = Math.sin(elapsed * freq + phaseOffset);
        tailPivot.rotation.y = wag * 0.48;
        leftFin.rotation.z = -0.3 + wag * 0.25;
        rightFin.rotation.z = 0.3 - wag * 0.25;
      }
    },
    dispose() {
      ownedMaterials.forEach((m) => m.dispose());
    },
  };
}

let sharedSpecialGeos: {
  pufferBody: THREE.SphereGeometry;
  pufferSpike: THREE.ConeGeometry;
  dartBody: THREE.LatheGeometry;
  dartDorsal: THREE.ExtrudeGeometry;
  jellyBell: THREE.SphereGeometry;
  jellyCore: THREE.IcosahedronGeometry;
  jellyFrill: THREE.TorusGeometry;
  jellyTentacle: THREE.CylinderGeometry;
  koiTail: THREE.ExtrudeGeometry;
  koiAura: THREE.TorusGeometry;
  bossBody: THREE.LatheGeometry;
  bossJaw: THREE.BoxGeometry;
  bossFang: THREE.ConeGeometry;
  bossSpine: THREE.ConeGeometry;
  bossLureStalk: THREE.TubeGeometry;
  bossLureOrb: THREE.OctahedronGeometry;
  bossTail: THREE.ExtrudeGeometry;
  bossWing: THREE.ExtrudeGeometry;
  bossHalo: THREE.TorusGeometry;
} | null = null;

function getSharedSpecialGeometries() {
  if (sharedSpecialGeos) return sharedSpecialGeos;

  // Spiky Puffer (armored heavy tank)
  const pufferBody = new THREE.SphereGeometry(0.42, 16, 14);
  pufferBody.scale(0.95, 0.92, 1.06);
  const pufferSpike = new THREE.ConeGeometry(0.068, 0.24, 6);
  pufferSpike.translate(0, 0.11, 0);

  // Neon Dartfish (sleek high-speed sprinter)
  const dartProfile = [
    new THREE.Vector2(0.01, -0.76),
    new THREE.Vector2(0.07, -0.52),
    new THREE.Vector2(0.15, -0.18),
    new THREE.Vector2(0.18, 0.14),
    new THREE.Vector2(0.11, 0.48),
    new THREE.Vector2(0.01, 0.78),
  ];
  const dartBody = new THREE.LatheGeometry(dartProfile, 14);
  dartBody.rotateX(Math.PI / 2);
  dartBody.scale(0.62, 0.95, 1.0);

  const dartDorsalShape = new THREE.Shape();
  dartDorsalShape.moveTo(0, 0);
  dartDorsalShape.lineTo(-0.56, 0.28);
  dartDorsalShape.lineTo(-0.74, 0.04);
  dartDorsalShape.lineTo(-0.14, -0.02);
  dartDorsalShape.closePath();
  const dartDorsal = new THREE.ExtrudeGeometry(dartDorsalShape, {
    depth: 0.024,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 1,
  });
  dartDorsal.translate(0, 0, -0.012);
  dartDorsal.rotateY(-Math.PI / 2);

  // Moon Jellyfish (translucent stun-resistant medusa)
  const jellyBell = new THREE.SphereGeometry(0.42, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.62);
  const jellyCore = new THREE.IcosahedronGeometry(0.17, 0);
  const jellyFrill = new THREE.TorusGeometry(0.36, 0.045, 8, 22);
  jellyFrill.rotateX(Math.PI / 2);
  const jellyTentacle = new THREE.CylinderGeometry(0.028, 0.007, 0.74, 6);
  jellyTentacle.translate(0, -0.37, 0); // pivot at top attachment

  // Golden Koi (flowing ribbon tail + bonus aura)
  const koiTailShape = new THREE.Shape();
  koiTailShape.moveTo(0, 0);
  koiTailShape.lineTo(-0.62, 0.44);
  koiTailShape.lineTo(-0.34, 0.06);
  koiTailShape.lineTo(-0.68, 0.0);
  koiTailShape.lineTo(-0.34, -0.06);
  koiTailShape.lineTo(-0.62, -0.44);
  koiTailShape.closePath();
  const koiTail = new THREE.ExtrudeGeometry(koiTailShape, {
    depth: 0.024,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 1,
  });
  koiTail.translate(0, 0, -0.012);
  koiTail.rotateY(-Math.PI / 2);

  const koiAura = new THREE.TorusGeometry(0.56, 0.026, 8, 28);
  koiAura.rotateX(Math.PI / 2);

  // Giant Reef Boss (Abyssal Angler Leviathan)
  const bossProfile = [
    new THREE.Vector2(0.02, -0.92),
    new THREE.Vector2(0.16, -0.68),
    new THREE.Vector2(0.38, -0.32),
    new THREE.Vector2(0.56, 0.08),
    new THREE.Vector2(0.58, 0.42),
    new THREE.Vector2(0.42, 0.72),
    new THREE.Vector2(0.06, 0.86),
  ];
  const bossBody = new THREE.LatheGeometry(bossProfile, 18);
  bossBody.rotateX(Math.PI / 2);
  bossBody.scale(0.84, 1.0, 1.08);

  const bossJaw = new THREE.BoxGeometry(0.52, 0.16, 0.52);
  const bossFang = new THREE.ConeGeometry(0.042, 0.17, 5);
  const bossSpine = new THREE.ConeGeometry(0.09, 0.36, 5);

  const lureCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.44, 0.34),
    new THREE.Vector3(0, 0.92, 0.56),
    new THREE.Vector3(0, 0.86, 0.96),
    new THREE.Vector3(0, 0.54, 1.12),
  ]);
  const bossLureStalk = new THREE.TubeGeometry(lureCurve, 14, 0.032, 6, false);
  const bossLureOrb = new THREE.OctahedronGeometry(0.16, 1);

  const bossTailShape = new THREE.Shape();
  bossTailShape.moveTo(0, 0);
  bossTailShape.lineTo(-0.72, 0.62);
  bossTailShape.lineTo(-0.42, 0.0);
  bossTailShape.lineTo(-0.72, -0.62);
  bossTailShape.closePath();
  const bossTail = new THREE.ExtrudeGeometry(bossTailShape, {
    depth: 0.06,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.02,
    bevelSegments: 2,
  });
  bossTail.translate(0, 0, -0.03);
  bossTail.rotateY(-Math.PI / 2);

  const bossWingShape = new THREE.Shape();
  bossWingShape.moveTo(0, 0);
  bossWingShape.lineTo(-0.48, -0.34);
  bossWingShape.lineTo(-0.58, -0.06);
  bossWingShape.closePath();
  const bossWing = new THREE.ExtrudeGeometry(bossWingShape, {
    depth: 0.045,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.015,
    bevelSegments: 1,
  });

  const bossHalo = new THREE.TorusGeometry(0.88, 0.052, 10, 32);
  bossHalo.rotateX(Math.PI / 2);

  sharedSpecialGeos = {
    pufferBody,
    pufferSpike,
    dartBody,
    dartDorsal,
    jellyBell,
    jellyCore,
    jellyFrill,
    jellyTentacle,
    koiTail,
    koiAura,
    bossBody,
    bossJaw,
    bossFang,
    bossSpine,
    bossLureStalk,
    bossLureOrb,
    bossTail,
    bossWing,
    bossHalo,
  };
  return sharedSpecialGeos;
}

/**
 * Builds distinct multi-part 3D special fish variants:
 * - 'puffer': Heavy armored spiky puffer (2 damage, slow)
 * - 'dartfish': Sleek electric-cyan sprinter (1.5x speed)
 * - 'jellyfish': Bioluminescent violet medusa (2s stun resistance)
 * - 'koi': Shimmering Golden Koi (bonus +2 DEF & +25% Sonar Charge on stun)
 */
export function createSpecialFish(
  kind: Exclude<FishKind, 'boss'>,
  variantIndex: number,
  scale = 1.0,
): ProceduralFishRig {
  if (kind === 'standard') {
    return createProceduralFish(variantIndex, scale);
  }

  const baseGeos = getSharedFishGeometries();
  const specGeos = getSharedSpecialGeometries();
  const group = new THREE.Group();
  group.scale.setScalar(scale);

  const haloMat = new THREE.MeshStandardMaterial({
    color: 0x5eead4,
    emissive: 0x2dd4bf,
    emissiveIntensity: 1.5,
    roughness: 0.2,
    metalness: 0.3,
    transparent: true,
    opacity: 0.92,
  });

  const pupilMat = new THREE.MeshStandardMaterial({
    color: 0x090d16,
    roughness: 0.1,
    metalness: 0.2,
  });

  if (kind === 'puffer') {
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0xb45309,
      roughness: 0.45,
      metalness: 0.42,
      emissive: 0x000000,
      emissiveIntensity: 0,
    });
    const spikeMat = new THREE.MeshStandardMaterial({
      color: 0xfde68a,
      roughness: 0.24,
      metalness: 0.78,
    });
    const finMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      roughness: 0.65,
      metalness: 0.1,
    });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.7,
      roughness: 0.15,
    });

    const bodyMesh = new THREE.Mesh(specGeos.pufferBody, bodyMat);
    bodyMesh.castShadow = true;
    group.add(bodyMesh);

    // 10 armored spikes arranged radially around the inflated hull
    const spikeDirs: [number, number, number][] = [
      [0, 1, 0.1],
      [0, 0.7, -0.7],
      [0.85, 0.45, 0.1],
      [-0.85, 0.45, 0.1],
      [0.92, -0.1, -0.2],
      [-0.92, -0.1, -0.2],
      [0.65, 0.55, -0.45],
      [-0.65, 0.55, -0.45],
      [0.55, -0.65, 0.2],
      [-0.55, -0.65, 0.2],
    ];
    const upVec = new THREE.Vector3(0, 1, 0);
    const dirVec = new THREE.Vector3();
    for (const [dx, dy, dz] of spikeDirs) {
      dirVec.set(dx, dy, dz).normalize();
      const spike = new THREE.Mesh(specGeos.pufferSpike, spikeMat);
      spike.position.copy(dirVec).multiplyScalar(0.36);
      spike.quaternion.setFromUnitVectors(upVec, dirVec);
      group.add(spike);
    }

    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0, -0.44);
    const tailMesh = new THREE.Mesh(baseGeos.tail, finMat);
    tailMesh.scale.setScalar(0.85);
    tailPivot.add(tailMesh);
    group.add(tailPivot);

    const leftFin = new THREE.Mesh(baseGeos.pectoral, finMat);
    leftFin.position.set(0.38, -0.05, 0.1);
    leftFin.rotation.set(0.2, 0.6, -0.25);
    group.add(leftFin);

    const rightFin = new THREE.Mesh(baseGeos.pectoral, finMat);
    rightFin.position.set(-0.38, -0.05, 0.1);
    rightFin.rotation.set(0.2, Math.PI - 0.6, 0.25);
    group.add(rightFin);

    const leftEye = new THREE.Mesh(baseGeos.eye, eyeMat);
    leftEye.position.set(0.2, 0.12, 0.36);
    group.add(leftEye);
    const rightEye = new THREE.Mesh(baseGeos.eye, eyeMat);
    rightEye.position.set(-0.2, 0.12, 0.36);
    group.add(rightEye);
    const leftPupil = new THREE.Mesh(baseGeos.pupil, pupilMat);
    leftPupil.position.set(0.23, 0.125, 0.41);
    group.add(leftPupil);
    const rightPupil = new THREE.Mesh(baseGeos.pupil, pupilMat);
    rightPupil.position.set(-0.23, 0.125, 0.41);
    group.add(rightPupil);

    const stunHalo = new THREE.Mesh(baseGeos.halo, haloMat);
    stunHalo.position.set(0, 0.68, 0.08);
    stunHalo.scale.setScalar(1.22);
    stunHalo.visible = false;
    group.add(stunHalo);

    const owned = [bodyMat, spikeMat, finMat, eyeMat, pupilMat, haloMat];
    return {
      group,
      tailPivot,
      leftFin,
      rightFin,
      stunHalo,
      bodyMat,
      setStunned(stunned) {
        stunHalo.visible = stunned;
        bodyMat.emissive.setHex(stunned ? 0x14b8a6 : 0x000000);
        bodyMat.emissiveIntensity = stunned ? 0.55 : 0;
      },
      updateSwim(_dt, elapsed, speed, stunned, phaseOffset) {
        const puff = stunned ? 1 : 1 + Math.sin(elapsed * 4.2 + phaseOffset) * 0.055;
        bodyMesh.scale.setScalar(puff);
        if (stunned) {
          tailPivot.rotation.y = Math.sin(elapsed * 24 + phaseOffset) * 0.08;
          stunHalo.rotation.z = elapsed * 4.5;
        } else {
          const wag = Math.sin(elapsed * (6.2 + speed * 3.0) + phaseOffset);
          tailPivot.rotation.y = wag * 0.45;
          leftFin.rotation.z = -0.25 + wag * 0.32;
          rightFin.rotation.z = 0.25 - wag * 0.32;
        }
      },
      dispose() {
        owned.forEach((m) => m.dispose());
      },
    };
  }

  if (kind === 'dartfish') {
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x0e7490,
      roughness: 0.18,
      metalness: 0.65,
      emissive: 0x0891b2,
      emissiveIntensity: 0.45,
    });
    const finMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x06b6d4,
      emissiveIntensity: 0.9,
      roughness: 0.25,
      metalness: 0.35,
    });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: 0x67e8f9,
      emissiveIntensity: 1.2,
      roughness: 0.1,
    });

    const bodyMesh = new THREE.Mesh(specGeos.dartBody, bodyMat);
    bodyMesh.castShadow = true;
    group.add(bodyMesh);

    const dorsalMesh = new THREE.Mesh(specGeos.dartDorsal, finMat);
    dorsalMesh.position.set(0, 0.14, 0.28);
    group.add(dorsalMesh);

    const stripeMesh = new THREE.Mesh(baseGeos.stripe, finMat);
    stripeMesh.position.set(0, 0, 0.2);
    stripeMesh.scale.set(0.55, 0.78, 1);
    group.add(stripeMesh);

    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0, -0.72);
    const tailMesh = new THREE.Mesh(baseGeos.tail, finMat);
    tailMesh.scale.set(1.0, 0.9, 1.25);
    tailPivot.add(tailMesh);
    group.add(tailPivot);

    const leftFin = new THREE.Mesh(baseGeos.pectoral, finMat);
    leftFin.position.set(0.12, -0.04, 0.16);
    leftFin.rotation.set(0.15, 0.45, -0.2);
    group.add(leftFin);

    const rightFin = new THREE.Mesh(baseGeos.pectoral, finMat);
    rightFin.position.set(-0.12, -0.04, 0.16);
    rightFin.rotation.set(0.15, Math.PI - 0.45, 0.2);
    group.add(rightFin);

    const leftEye = new THREE.Mesh(baseGeos.eye, eyeMat);
    leftEye.scale.setScalar(0.8);
    leftEye.position.set(0.095, 0.05, 0.44);
    group.add(leftEye);
    const rightEye = new THREE.Mesh(baseGeos.eye, eyeMat);
    rightEye.scale.setScalar(0.8);
    rightEye.position.set(-0.095, 0.05, 0.44);
    group.add(rightEye);

    const stunHalo = new THREE.Mesh(baseGeos.halo, haloMat);
    stunHalo.position.set(0, 0.46, 0.12);
    stunHalo.visible = false;
    group.add(stunHalo);

    const owned = [bodyMat, finMat, eyeMat, pupilMat, haloMat];
    return {
      group,
      tailPivot,
      leftFin,
      rightFin,
      stunHalo,
      bodyMat,
      setStunned(stunned) {
        stunHalo.visible = stunned;
        bodyMat.emissive.setHex(stunned ? 0x14b8a6 : 0x0891b2);
        bodyMat.emissiveIntensity = stunned ? 0.65 : 0.45;
      },
      updateSwim(_dt, elapsed, speed, stunned, phaseOffset) {
        if (stunned) {
          tailPivot.rotation.y = Math.sin(elapsed * 28 + phaseOffset) * 0.09;
          stunHalo.rotation.z = elapsed * 4.5;
        } else {
          const wag = Math.sin(elapsed * (12.0 + speed * 5.2) + phaseOffset);
          tailPivot.rotation.y = wag * 0.58;
          leftFin.rotation.z = -0.2 + wag * 0.24;
          rightFin.rotation.z = 0.2 - wag * 0.24;
        }
      },
      dispose() {
        owned.forEach((m) => m.dispose());
      },
    };
  }

  if (kind === 'jellyfish') {
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0xc084fc,
      emissive: 0x9333ea,
      emissiveIntensity: 0.65,
      roughness: 0.16,
      metalness: 0.12,
      transparent: true,
      opacity: 0.82,
      side: THREE.DoubleSide,
    });
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0xf5d0fe,
      emissive: 0xe879f9,
      emissiveIntensity: 1.4,
      roughness: 0.2,
    });
    const tentacleMat = new THREE.MeshStandardMaterial({
      color: 0xd8b4fe,
      emissive: 0xa855f7,
      emissiveIntensity: 0.75,
      roughness: 0.35,
      transparent: true,
      opacity: 0.86,
    });

    const bellMesh = new THREE.Mesh(specGeos.jellyBell, bodyMat);
    bellMesh.position.y = 0.05;
    bellMesh.castShadow = true;
    group.add(bellMesh);

    const coreMesh = new THREE.Mesh(specGeos.jellyCore, coreMat);
    coreMesh.position.y = 0.14;
    group.add(coreMesh);

    const frillMesh = new THREE.Mesh(specGeos.jellyFrill, tentacleMat);
    frillMesh.position.y = -0.05;
    group.add(frillMesh);

    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, -0.06, 0);
    const tentacles: THREE.Mesh[] = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const r = i % 2 === 0 ? 0.24 : 0.13;
      const tMesh = new THREE.Mesh(specGeos.jellyTentacle, tentacleMat);
      tMesh.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
      tailPivot.add(tMesh);
      tentacles.push(tMesh);
    }
    group.add(tailPivot);

    // Dummy fins to satisfy ProceduralFishRig interface cleanly
    const leftFin = tentacles[0];
    const rightFin = tentacles[1];

    const stunHalo = new THREE.Mesh(baseGeos.halo, haloMat);
    stunHalo.position.set(0, 0.58, 0);
    stunHalo.visible = false;
    group.add(stunHalo);

    const owned = [bodyMat, coreMat, tentacleMat, pupilMat, haloMat];
    return {
      group,
      tailPivot,
      leftFin,
      rightFin,
      stunHalo,
      bodyMat,
      setStunned(stunned) {
        stunHalo.visible = stunned;
        bodyMat.emissive.setHex(stunned ? 0x14b8a6 : 0x9333ea);
        bodyMat.emissiveIntensity = stunned ? 0.85 : 0.65;
      },
      updateSwim(_dt, elapsed, speed, stunned, phaseOffset) {
        if (stunned) {
          stunHalo.rotation.z = elapsed * 5.0;
          bellMesh.scale.set(1, 1, 1);
        } else {
          const pulse = Math.sin(elapsed * (3.8 + speed * 1.4) + phaseOffset);
          bellMesh.scale.set(1 + pulse * 0.12, 1 - pulse * 0.1, 1 + pulse * 0.12);
          coreMesh.rotation.y = elapsed * 1.4;
          for (let i = 0; i < tentacles.length; i++) {
            tentacles[i].rotation.x = -0.35 + Math.sin(elapsed * 4.5 + phaseOffset + i * 0.9) * 0.28;
            tentacles[i].rotation.z = Math.cos(elapsed * 3.8 + phaseOffset + i) * 0.22;
          }
        }
      },
      dispose() {
        owned.forEach((m) => m.dispose());
      },
    };
  }

  // Golden Koi (shimmering bonus fish)
  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    roughness: 0.18,
    metalness: 0.82,
    emissive: 0xd97706,
    emissiveIntensity: 0.45,
  });
  const finMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.35,
    roughness: 0.32,
    metalness: 0.35,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0xf43f5e,
    roughness: 0.3,
    metalness: 0.4,
  });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfde047,
    emissiveIntensity: 0.8,
    roughness: 0.1,
  });
  const auraMat = new THREE.MeshStandardMaterial({
    color: 0xfde047,
    emissive: 0xfbbf24,
    emissiveIntensity: 1.25,
    roughness: 0.2,
    transparent: true,
    opacity: 0.78,
  });

  const bodyMesh = new THREE.Mesh(baseGeos.body, bodyMat);
  bodyMesh.castShadow = true;
  group.add(bodyMesh);

  const stripeMesh = new THREE.Mesh(baseGeos.stripe, accentMat);
  stripeMesh.position.set(0, 0, 0.18);
  stripeMesh.scale.set(0.84, 1.18, 1);
  group.add(stripeMesh);

  const dorsalMesh = new THREE.Mesh(baseGeos.dorsal, finMat);
  dorsalMesh.position.set(0, 0.24, 0.16);
  dorsalMesh.scale.set(1.1, 1.2, 1.15);
  group.add(dorsalMesh);

  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0, -0.52);
  const tailMesh = new THREE.Mesh(specGeos.koiTail, finMat);
  tailPivot.add(tailMesh);
  group.add(tailPivot);

  const leftFin = new THREE.Mesh(baseGeos.pectoral, finMat);
  leftFin.position.set(0.18, -0.06, 0.12);
  leftFin.rotation.set(0.2, 0.55, -0.3);
  leftFin.scale.setScalar(1.25);
  group.add(leftFin);

  const rightFin = new THREE.Mesh(baseGeos.pectoral, finMat);
  rightFin.position.set(-0.18, -0.06, 0.12);
  rightFin.rotation.set(0.2, Math.PI - 0.55, 0.3);
  rightFin.scale.setScalar(1.25);
  group.add(rightFin);

  const leftEye = new THREE.Mesh(baseGeos.eye, eyeMat);
  leftEye.position.set(0.145, 0.08, 0.36);
  group.add(leftEye);
  const rightEye = new THREE.Mesh(baseGeos.eye, eyeMat);
  rightEye.position.set(-0.145, 0.08, 0.36);
  group.add(rightEye);
  const leftPupil = new THREE.Mesh(baseGeos.pupil, pupilMat);
  leftPupil.position.set(0.182, 0.085, 0.39);
  group.add(leftPupil);
  const rightPupil = new THREE.Mesh(baseGeos.pupil, pupilMat);
  rightPupil.position.set(-0.182, 0.085, 0.39);
  group.add(rightPupil);

  const auraRing = new THREE.Mesh(specGeos.koiAura, auraMat);
  auraRing.position.set(0, 0, 0.05);
  group.add(auraRing);

  const stunHalo = new THREE.Mesh(baseGeos.halo, haloMat);
  stunHalo.position.set(0, 0.55, 0.12);
  stunHalo.visible = false;
  group.add(stunHalo);

  const owned = [bodyMat, finMat, accentMat, eyeMat, auraMat, pupilMat, haloMat];
  return {
    group,
    tailPivot,
    leftFin,
    rightFin,
    stunHalo,
    bodyMat,
    setStunned(stunned) {
      stunHalo.visible = stunned;
    },
    updateSwim(_dt, elapsed, speed, stunned, phaseOffset) {
      auraRing.rotation.z = elapsed * 2.2;
      auraRing.rotation.x = Math.PI / 2 + Math.sin(elapsed * 2.6 + phaseOffset) * 0.25;
      if (stunned) {
        tailPivot.rotation.y = Math.sin(elapsed * 22 + phaseOffset) * 0.1;
      } else {
        const wag = Math.sin(elapsed * (6.8 + speed * 3.0) + phaseOffset);
        tailPivot.rotation.y = wag * 0.55;
        leftFin.rotation.z = -0.3 + wag * 0.25;
        rightFin.rotation.z = 0.3 - wag * 0.25;
      }
    },
    dispose() {
      owned.forEach((m) => m.dispose());
    },
  };
}

const BOSS_PALETTES: Record<
  BossNameKey,
  { body: number; armor: number; fin: number; lure: number; eye: number }
> = {
  angler: {
    body: 0x3b0764,
    armor: 0x7e22ce,
    fin: 0xf43f5e,
    lure: 0xfbbf24,
    eye: 0xfef08a,
  },
  leviathan: {
    body: 0x450a0a,
    armor: 0x991b1b,
    fin: 0xf97316,
    lure: 0x38bdf8,
    eye: 0xfde047,
  },
  kraken: {
    body: 0x083344,
    armor: 0x0e7490,
    fin: 0xe879f9,
    lure: 0x2dd4bf,
    eye: 0xfef08a,
  },
  megalodon: {
    body: 0x1e293b,
    armor: 0x475569,
    fin: 0x94a3b8,
    lure: 0xf59e0b,
    eye: 0xfef08a,
  },
  hydra: {
    body: 0x064e3b,
    armor: 0x047857,
    fin: 0x34d399,
    lure: 0xe879f9,
    eye: 0xfde047,
  },
  nautilus: {
    body: 0x7c2d12,
    armor: 0x1e293b,
    fin: 0x38bdf8,
    lure: 0x2dd4bf,
    eye: 0xfef08a,
  },
};

/**
 * Builds an imposing 15-part Giant 3D Reef Boss (Abyssal Angler / Leviathan / Kraken)
 * with snapping jaws, curved glowing angler lure, dorsal spines, hit flash, and scramble charge glow.
 */
export function createProceduralBoss(nameKey: BossNameKey, scale = 1.65): ProceduralFishRig {
  const baseGeos = getSharedFishGeometries();
  const specGeos = getSharedSpecialGeometries();
  const pal = BOSS_PALETTES[nameKey];

  const group = new THREE.Group();
  group.scale.setScalar(scale);

  const bodyMat = new THREE.MeshStandardMaterial({
    color: pal.body,
    roughness: 0.42,
    metalness: 0.48,
    emissive: 0x000000,
    emissiveIntensity: 0,
  });
  const armorMat = new THREE.MeshStandardMaterial({
    color: pal.armor,
    roughness: 0.24,
    metalness: 0.82,
  });
  const finMat = new THREE.MeshStandardMaterial({
    color: pal.fin,
    emissive: pal.fin,
    emissiveIntensity: 0.3,
    roughness: 0.48,
    metalness: 0.15,
  });
  const fangMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.18,
    metalness: 0.72,
  });
  const lureMat = new THREE.MeshStandardMaterial({
    color: pal.lure,
    emissive: pal.lure,
    emissiveIntensity: 1.9,
    roughness: 0.1,
  });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: pal.eye,
    emissive: pal.eye,
    emissiveIntensity: 1.3,
    roughness: 0.1,
  });
  const haloMat = new THREE.MeshStandardMaterial({
    color: 0x5eead4,
    emissive: 0x2dd4bf,
    emissiveIntensity: 1.65,
    roughness: 0.18,
    transparent: true,
    opacity: 0.92,
  });

  // 1. Primary armored body
  const bodyMesh = new THREE.Mesh(specGeos.bossBody, bodyMat);
  bodyMesh.castShadow = true;
  group.add(bodyMesh);

  // 2. Armored dorsal ridge spines (4)
  for (let i = 0; i < 4; i++) {
    const spine = new THREE.Mesh(specGeos.bossSpine, armorMat);
    const z = 0.22 - i * 0.28;
    const s = 1.0 - i * 0.14;
    spine.position.set(0, 0.48 - i * 0.05, z);
    spine.rotation.x = -0.35;
    spine.scale.setScalar(s);
    group.add(spine);
  }

  // 3. Articulated lower jaw with 4 metallic fangs
  const jawPivot = new THREE.Group();
  jawPivot.position.set(0, -0.24, 0.42);
  const jawMesh = new THREE.Mesh(specGeos.bossJaw, armorMat);
  jawMesh.position.set(0, -0.04, 0.18);
  jawPivot.add(jawMesh);
  for (let i = 0; i < 4; i++) {
    const fang = new THREE.Mesh(specGeos.bossFang, fangMat);
    const fx = -0.18 + i * 0.12;
    fang.position.set(fx, 0.09, 0.38);
    jawPivot.add(fang);
  }
  group.add(jawPivot);

  // 4. Curved bioluminescent angler lure stalk + glowing lantern orb
  const stalkMesh = new THREE.Mesh(specGeos.bossLureStalk, armorMat);
  group.add(stalkMesh);

  const lureOrb = new THREE.Mesh(specGeos.bossLureOrb, lureMat);
  lureOrb.position.set(0, 0.52, 1.12);
  group.add(lureOrb);

  // 5. Articulated massive tail fluke
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0, -0.88);
  const tailMesh = new THREE.Mesh(specGeos.bossTail, finMat);
  tailMesh.castShadow = true;
  tailPivot.add(tailMesh);
  group.add(tailPivot);

  // 6 & 7. Wide armored pectoral wings
  const leftFin = new THREE.Mesh(specGeos.bossWing, finMat);
  leftFin.position.set(0.42, -0.1, 0.14);
  leftFin.rotation.set(0.2, 0.55, -0.28);
  group.add(leftFin);

  const rightFin = new THREE.Mesh(specGeos.bossWing, finMat);
  rightFin.position.set(-0.42, -0.1, 0.14);
  rightFin.rotation.set(0.2, Math.PI - 0.55, 0.28);
  group.add(rightFin);

  // 8 & 9. Glowing predator eyes
  const leftEye = new THREE.Mesh(baseGeos.eye, eyeMat);
  leftEye.scale.setScalar(1.45);
  leftEye.position.set(0.32, 0.16, 0.56);
  group.add(leftEye);

  const rightEye = new THREE.Mesh(baseGeos.eye, eyeMat);
  rightEye.scale.setScalar(1.45);
  rightEye.position.set(-0.32, 0.16, 0.56);
  group.add(rightEye);

  // 10. Giant stun halo
  const stunHalo = new THREE.Mesh(specGeos.bossHalo, haloMat);
  stunHalo.position.set(0, 1.02, 0.15);
  stunHalo.visible = false;
  group.add(stunHalo);

  let hitFlash = 0;
  let scrambleCharge = 0;
  let isStunnedState = false;

  const owned = [bodyMat, armorMat, finMat, fangMat, lureMat, eyeMat, haloMat];

  return {
    group,
    tailPivot,
    leftFin,
    rightFin,
    stunHalo,
    bodyMat,
    setStunned(stunned) {
      isStunnedState = stunned;
      stunHalo.visible = stunned;
      if (hitFlash <= 0.05) {
        bodyMat.emissive.setHex(stunned ? 0x14b8a6 : 0x000000);
        bodyMat.emissiveIntensity = stunned ? 0.5 : 0;
      }
    },
    pulseHit() {
      hitFlash = 1.0;
    },
    setScrambleCharge(ratio: number) {
      scrambleCharge = Math.max(0, Math.min(1, ratio));
    },
    updateSwim(dt, elapsed, speed, stunned, phaseOffset) {
      // Hit impact flash decays smoothly back to base/stun emissive
      if (hitFlash > 0.01) {
        hitFlash = THREE.MathUtils.damp(hitFlash, 0, 8.5, dt);
        bodyMat.emissive.setHex(0xffffff);
        bodyMat.emissiveIntensity = hitFlash * 1.35;
      } else if (isStunnedState) {
        bodyMat.emissive.setHex(0x14b8a6);
        bodyMat.emissiveIntensity = 0.5;
      } else {
        bodyMat.emissive.setHex(0x000000);
        bodyMat.emissiveIntensity = 0;
      }

      // Lure lantern glows brighter & shifts rose-gold right before Piece Scramble!
      const lurePulse = 1 + Math.sin(elapsed * (4 + scrambleCharge * 14)) * (0.12 + scrambleCharge * 0.25);
      lureOrb.scale.setScalar(lurePulse);
      lureOrb.rotation.y += dt * (1.8 + scrambleCharge * 6);
      lureMat.emissive.setHex(scrambleCharge > 0.72 ? 0xf43f5e : pal.lure);
      lureMat.emissiveIntensity = 1.6 + scrambleCharge * 1.8;

      if (stunned) {
        tailPivot.rotation.y = Math.sin(elapsed * 22 + phaseOffset) * 0.08;
        jawPivot.rotation.x = 0.12;
        stunHalo.rotation.z = elapsed * 3.8;
        stunHalo.position.y = 1.02 + Math.sin(elapsed * 7) * 0.05;
      } else {
        const wag = Math.sin(elapsed * (5.2 + speed * 2.5) + phaseOffset);
        tailPivot.rotation.y = wag * 0.42;
        leftFin.rotation.z = -0.28 + wag * 0.24;
        rightFin.rotation.z = 0.28 - wag * 0.24;
        // Menacing jaw chomp rhythm
        jawPivot.rotation.x = 0.1 + Math.max(0, Math.sin(elapsed * 3.8 + phaseOffset)) * 0.34;
      }
    },
    dispose() {
      owned.forEach((m) => m.dispose());
    },
  };
}

export interface OceanEnvironmentRig {
  group: THREE.Group;
  setBiome?(biome: 0 | 1 | 2 | 3, seed: number): { bg: number; fog: number };
  update(dt: number, elapsed: number): void;
  dispose(): void;
}

/**
 * Builds an expansive natural ocean floor with volcanic rock perimeters,
 * swaying instanced kelp fronds, and rising underwater bubbles.
 */
export function createOceanEnvironment(maxAnisotropy: number): OceanEnvironmentRig {
  const group = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  // 1. Undulating sandy seabed fading into horizon fog
  const seabedGeo = new THREE.PlaneGeometry(90, 90, 40, 40);
  seabedGeo.rotateX(-Math.PI / 2);
  const posAttr = seabedGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    // Keep central play arena gently level; raise natural perimeter reef ridges beyond radius 11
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

  // 2. Natural perimeter reef rock outcrops (InstancedMesh with scale/color variation)
  const rockGeo = new THREE.DodecahedronGeometry(1.0, 1);
  const rockMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.88,
    metalness: 0.06,
    flatShading: true,
  });
  const rockCount = 46;
  const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
  rocks.receiveShadow = true;
  rocks.castShadow = false;
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  for (let i = 0; i < rockCount; i++) {
    const angle = (i / rockCount) * Math.PI * 2 + (i % 3) * 0.08;
    const radius = 12.2 + (i % 5) * 2.1;
    const x = Math.cos(angle) * radius * 1.15;
    const z = Math.sin(angle) * radius - 1.5;
    const sx = 0.85 + ((i * 19) % 10) * 0.12;
    const sy = 0.65 + ((i * 29) % 10) * 0.15;
    const sz = 0.85 + ((i * 13) % 10) * 0.12;
    dummy.position.set(x, -0.6 + sy * 0.35, z);
    dummy.rotation.set((i % 7) * 0.3, (i % 11) * 0.5, 0);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    rocks.setMatrixAt(i, dummy.matrix);

    // Subtle cool basalt/coral variation
    color.setHSL(0.55 + ((i % 4) - 1.5) * 0.02, 0.28, 0.14 + (i % 3) * 0.03);
    rocks.setColorAt(i, color);
  }
  rocks.instanceMatrix.needsUpdate = true;
  if (rocks.instanceColor) rocks.instanceColor.needsUpdate = true;
  rocks.computeBoundingSphere();
  group.add(rocks);
  geometries.push(rockGeo);
  materials.push(rockMat);

  // 3. Swaying perimeter kelp blades (InstancedMesh)
  const kelpGeo = new THREE.ConeGeometry(0.16, 2.8, 5);
  kelpGeo.translate(0, 1.4, 0); // bottom-center pivot
  const kelpMat = new THREE.MeshStandardMaterial({
    color: 0x0f766e,
    roughness: 0.72,
    metalness: 0.05,
  });
  const kelpCount = 34;
  const kelpMesh = new THREE.InstancedMesh(kelpGeo, kelpMat, kelpCount);
  kelpMesh.frustumCulled = false;
  const kelpSeeds: { x: number; z: number; scale: number; phase: number }[] = [];

  for (let i = 0; i < kelpCount; i++) {
    const angle = (i / kelpCount) * Math.PI * 2;
    const r = 10.6 + (i % 4) * 1.4;
    const x = Math.cos(angle) * r * 1.15;
    const z = Math.sin(angle) * r - 1.5;
    const scale = 0.75 + (i % 5) * 0.16;
    kelpSeeds.push({ x, z, scale, phase: i * 0.9 });
    color.setHSL(0.47 + (i % 3) * 0.02, 0.55, 0.22 + (i % 3) * 0.04);
    kelpMesh.setColorAt(i, color);
  }
  if (kelpMesh.instanceColor) kelpMesh.instanceColor.needsUpdate = true;
  group.add(kelpMesh);
  geometries.push(kelpGeo);
  materials.push(kelpMat);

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
    update(dt: number, elapsed: number) {
      for (let i = 0; i < kelpCount; i++) {
        const k = kelpSeeds[i];
        dummy.position.set(k.x, -0.78, k.z);
        dummy.rotation.set(
          Math.sin(elapsed * 1.3 + k.phase) * 0.18,
          k.phase,
          Math.cos(elapsed * 1.1 + k.phase) * 0.16,
        );
        dummy.scale.set(k.scale, k.scale, k.scale);
        dummy.updateMatrix();
        kelpMesh.setMatrixAt(i, dummy.matrix);
      }
      kelpMesh.instanceMatrix.needsUpdate = true;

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
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}
