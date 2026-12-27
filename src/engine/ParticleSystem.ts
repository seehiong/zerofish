import * as THREE from 'three';

interface Particle {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  age: number;
  maxAge: number;
  size: number;
  color: THREE.Color;
  gravity: number;
}

interface Shockwave {
  mesh: THREE.Mesh;
  age: number;
  maxAge: number;
  maxRadius: number;
}

interface EnergyBolt {
  mesh: THREE.Mesh;
  start: THREE.Vector3;
  control: THREE.Vector3;
  end: THREE.Vector3;
  t: number;
  duration: number;
}

const MAX_PARTICLES = 180;
const _dummy = new THREE.Object3D();
const _p0 = new THREE.Vector3();
const _p1 = new THREE.Vector3();

/**
 * Pooled zero-GC particle burst, shockwave ring, and arcing energy-bolt VFX manager.
 */
export class ParticleSystem {
  public readonly group = new THREE.Group();
  private readonly instanced: THREE.InstancedMesh;
  private readonly particles: Particle[] = [];
  private readonly shockwaves: Shockwave[] = [];
  private readonly bolts: EnergyBolt[] = [];

  private readonly particleGeo: THREE.OctahedronGeometry;
  private readonly particleMat: THREE.MeshStandardMaterial;
  private readonly ringGeo: THREE.RingGeometry;
  private readonly boltGeo: THREE.SphereGeometry;

  constructor() {
    this.particleGeo = new THREE.OctahedronGeometry(0.12, 0);
    this.particleMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.25,
      metalness: 0.2,
      emissive: 0x164e63,
      emissiveIntensity: 0.7,
    });

    this.instanced = new THREE.InstancedMesh(this.particleGeo, this.particleMat, MAX_PARTICLES);
    this.instanced.frustumCulled = false;
    this.instanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    const colors = new Float32Array(MAX_PARTICLES * 3);
    this.instanced.instanceColor = new THREE.InstancedBufferAttribute(colors, 3);

    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        pos: new THREE.Vector3(0, -100, 0),
        vel: new THREE.Vector3(),
        age: 0,
        maxAge: 1,
        size: 1,
        color: new THREE.Color(0x2dd4bf),
        gravity: 0,
      });
      _dummy.position.set(0, -100, 0);
      _dummy.scale.setScalar(0.001);
      _dummy.updateMatrix();
      this.instanced.setMatrixAt(i, _dummy.matrix);
    }
    this.instanced.instanceMatrix.needsUpdate = true;
    this.group.add(this.instanced);

    this.ringGeo = new THREE.RingGeometry(0.75, 1.0, 48);
    this.ringGeo.rotateX(-Math.PI / 2);

    this.boltGeo = new THREE.SphereGeometry(0.18, 12, 12);
  }

  public burst(origin: THREE.Vector3, colorHex: number, count = 16, speed = 4.2, gravity = -3.0): void {
    let spawned = 0;
    for (let i = 0; i < MAX_PARTICLES && spawned < count; i++) {
      const p = this.particles[i];
      if (!p.active) {
        p.active = true;
        p.pos.copy(origin);
        const angle = Math.random() * Math.PI * 2;
        const elev = (Math.random() - 0.15) * Math.PI * 0.7;
        const spd = speed * (0.45 + Math.random() * 0.75);
        p.vel.set(
          Math.cos(angle) * Math.cos(elev) * spd,
          Math.abs(Math.sin(elev)) * spd + 1.2,
          Math.sin(angle) * Math.cos(elev) * spd,
        );
        p.age = 0;
        p.maxAge = 0.45 + Math.random() * 0.45;
        p.size = 0.65 + Math.random() * 0.9;
        p.color.setHex(colorHex);
        p.gravity = gravity;
        this.instanced.setColorAt(i, p.color);
        spawned++;
      }
    }
    if (this.instanced.instanceColor) {
      this.instanced.instanceColor.needsUpdate = true;
    }
  }

  public spawnShockwave(origin: THREE.Vector3, colorHex: number, maxRadius = 11, duration = 0.75): void {
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.ringGeo, mat);
    mesh.position.set(origin.x, origin.y + 0.15, origin.z);
    mesh.scale.setScalar(0.3);
    this.group.add(mesh);
    this.shockwaves.push({
      mesh,
      age: 0,
      maxAge: duration,
      maxRadius,
    });
  }

  public spawnEnergyBolt(from: THREE.Vector3, to: THREE.Vector3, colorHex = 0x2dd4bf, duration = 0.42): void {
    const mat = new THREE.MeshStandardMaterial({
      color: colorHex,
      emissive: colorHex,
      emissiveIntensity: 1.6,
      roughness: 0.1,
      metalness: 0.1,
    });
    const mesh = new THREE.Mesh(this.boltGeo, mat);
    mesh.position.copy(from);
    this.group.add(mesh);

    const mid = new THREE.Vector3().addVectors(from, to).multiplyScalar(0.5);
    mid.y += 2.6;

    this.bolts.push({
      mesh,
      start: from.clone(),
      control: mid,
      end: to.clone(),
      t: 0,
      duration,
    });
  }

  public update(dt: number): void {
    let anyParticleDirty = false;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      anyParticleDirty = true;
      p.age += dt;
      if (p.age >= p.maxAge) {
        p.active = false;
        _dummy.position.set(0, -100, 0);
        _dummy.scale.setScalar(0.001);
        _dummy.updateMatrix();
        this.instanced.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      p.vel.y += p.gravity * dt;
      p.pos.addScaledVector(p.vel, dt);
      const lifeRatio = 1 - p.age / p.maxAge;
      _dummy.position.copy(p.pos);
      _dummy.rotation.set(p.age * 5, p.age * 7, 0);
      _dummy.scale.setScalar(p.size * lifeRatio);
      _dummy.updateMatrix();
      this.instanced.setMatrixAt(i, _dummy.matrix);
    }
    if (anyParticleDirty) {
      this.instanced.instanceMatrix.needsUpdate = true;
    }

    // Update shockwaves
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.age += dt;
      const ratio = sw.age / sw.maxAge;
      if (ratio >= 1) {
        this.group.remove(sw.mesh);
        (sw.mesh.material as THREE.Material).dispose();
        this.shockwaves.splice(i, 1);
      } else {
        const eased = 1 - Math.pow(1 - ratio, 3);
        sw.mesh.scale.setScalar(0.3 + eased * sw.maxRadius);
        (sw.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - ratio) * 0.85;
      }
    }

    // Update arcing energy bolts
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i];
      b.t += dt / b.duration;
      if (b.t >= 1) {
        this.burst(b.end, 0x2dd4bf, 10, 3.0, -1.0);
        this.group.remove(b.mesh);
        (b.mesh.material as THREE.Material).dispose();
        this.bolts.splice(i, 1);
      } else {
        const u = 1 - b.t;
        _p0.copy(b.start).multiplyScalar(u * u);
        _p1.copy(b.control).multiplyScalar(2 * u * b.t);
        b.mesh.position.copy(_p0).add(_p1).addScaledVector(b.end, b.t * b.t);
        b.mesh.scale.setScalar(1 + Math.sin(b.t * Math.PI) * 0.45);
      }
    }
  }

  public dispose(): void {
    this.particleGeo.dispose();
    this.particleMat.dispose();
    this.ringGeo.dispose();
    this.boltGeo.dispose();
    this.shockwaves.forEach((sw) => (sw.mesh.material as THREE.Material).dispose());
    this.bolts.forEach((b) => (b.mesh.material as THREE.Material).dispose());
    this.shockwaves.length = 0;
    this.bolts.length = 0;
  }
}
