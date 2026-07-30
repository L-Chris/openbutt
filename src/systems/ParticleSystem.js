// ============================================================
// ParticleSystem.js — Pooled impact particles (stars & sparks)
// ============================================================

import * as THREE from 'three';
import { PARTICLES } from '../core/Constants.js';

const MAX_POOL = 200;

export class ParticleSystem {
  constructor(scene) {
    this.scene = scene;
    this._pool = [];
    this._active = [];

    // Shared geometries (star + sphere), disposed on cleanup
    this._starGeo = new THREE.CircleGeometry(PARTICLES.SIZE, 5);
    this._sphereGeo = new THREE.SphereGeometry(PARTICLES.SIZE * 0.6, 6, 6);

    for (let i = 0; i < MAX_POOL; i++) {
      const isStar = i % 2 === 0;
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(isStar ? this._starGeo : this._sphereGeo, mat);
      mesh.visible = false;
      scene.add(mesh);
      this._pool.push({
        mesh,
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: PARTICLES.LIFETIME,
        spin: 0,
      });
    }
  }

  /**
   * Burst particles outward from the hit point.
   * force ∈ [0..1] scales count and speed.
   */
  emitBurst(point, force = 0.5, chargeMult = 1) {
    const cm = Math.min(3.2, Math.max(1, chargeMult));
    const count = Math.floor(PARTICLES.COUNT_PER_HIT * (0.5 + force * 0.8) * (0.7 + cm * 0.5));

    for (let i = 0; i < count; i++) {
      const p = this._pool.pop();
      if (!p) break;

      p.mesh.visible = true;
      p.mesh.position.copy(point);
      p.mesh.position.x += (Math.random() - 0.5) * 0.15;
      p.mesh.position.y += (Math.random() - 0.5) * 0.15;
      p.mesh.position.z += 0.1;

      // Outward hemisphere away from butt center (roughly +z and lateral)
      const angle = Math.random() * Math.PI * 2;
      const up = 0.4 + Math.random() * 0.9;
      const speed = PARTICLES.SPEED * (0.4 + force * 0.8) * (0.6 + Math.random() * 0.6)
        * (0.7 + cm * 0.4);
      p.vel.set(
        Math.cos(angle) * speed * 0.7,
        up * speed,
        Math.abs(Math.sin(angle)) * speed * 0.5 + speed * 0.3,
      );

      p.life = 0;
      p.maxLife = PARTICLES.LIFETIME * (0.7 + Math.random() * 0.6);
      p.spin = (Math.random() - 0.5) * 10;

      const color = PARTICLES.COLORS[Math.floor(Math.random() * PARTICLES.COLORS.length)];
      p.mesh.material.color.setHex(color);
      p.mesh.material.opacity = 1;
      p.mesh.scale.setScalar((0.6 + Math.random() * 0.8) * (0.8 + cm * 0.3));

      this._active.push(p);
    }
  }

  update(dt) {
    for (let i = this._active.length - 1; i >= 0; i--) {
      const p = this._active[i];
      p.life += dt;

      if (p.life >= p.maxLife) {
        p.mesh.visible = false;
        this._active.splice(i, 1);
        this._pool.push(p);
        continue;
      }

      // Gravity + drag
      p.vel.y += PARTICLES.GRAVITY * dt;
      p.vel.multiplyScalar(1 - 1.5 * dt);

      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.z += p.spin * dt;

      const t = p.life / p.maxLife;
      p.mesh.material.opacity = 1 - t * t;
      p.mesh.scale.multiplyScalar(1 - 0.6 * dt);
    }
  }

  dispose() {
    for (const p of [...this._active, ...this._pool]) {
      this.scene.remove(p.mesh);
      p.mesh.material.dispose();
    }
    this._starGeo.dispose();
    this._sphereGeo.dispose();
    this._pool = [];
    this._active = [];
  }
}
