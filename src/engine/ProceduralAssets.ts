import * as THREE from 'three';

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
      bgTop: '#a21caf',
      bgBot: '#6b1280',
      border: '#f5d0fe',
      innerGlow: 'rgba(240, 171, 252, 0.45)',
      text: '#ffffff',
      sub: 'rgba(245, 208, 254, 0.9)',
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

export interface OceanEnvironmentRig {
  group: THREE.Group;
  setBiome?(biome: 0 | 1 | 2 | 3, seed: number): { bg: number; fog: number };
  update(dt: number, elapsed: number): void;
  dispose(): void;
}
