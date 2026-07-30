// ============================================================
// FireParticleSystem.js — Pooled flame particles for the charge
// (蓄力) effect. Additive-blended, rise upward, shrink & fade.
// ============================================================

import * as THREE from 'three';
import { CHARGE_CONFIG } from '../core/Constants.js';

const MAX_POOL = 400;

// Flame gradient: white-hot core → yellow → orange → red → smoke
const FIRE_COLORS = [0xfff3b0, 0xffd23f, 0xff8c1a, 0xff4d1a, 0xd62828];

export class FireParticleSystem {
  constructor(scene) {
    this.scene = scene;
    this._pool = [];
    this._active = [];
    this._emitAccumulator = 0;

    this._geo = new THREE.PlaneGeometry(CHARGE_CONFIG.FIRE_SIZE, CHARGE_CONFIG.FIRE_SIZE);

    for (let i = 0; i < MAX_POOL; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(this._geo, mat);
      mesh.visible = false;
      scene.add(mesh);
      this._pool.push({
        mesh,
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: CHARGE_CONFIG.FIRE_LIFETIME,
        baseScale: 1,
        spin: 0,
      });
    }
  }

  /**
   * Emit flames around a world position. `rate` = particles/sec,
   * `intensity` ∈ [0..1] scales size & brightness.
   */
  emitAt(position, rate, intensity, dt) {
    this._emitAccumulator += rate * dt;
    let count = Math.floor(this._emitAccumulator);
    this._emitAccumulator -= count;

    while (count-- > 0) {
      const p = this._pool.pop();
      if (!p) break;

      p.mesh.visible = true;
      // Spawn in a small disc around the fan
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * (0.18 + intensity * 0.22);
      p.mesh.position.set(
        position.x + Math.cos(a) * r,
        position.y + (Math.random() - 0.5) * 0.2,
        position.z + Math.sin(a) * r * 0.6 + 0.05,
      );

      p.vel.set(
        (Math.random() - 0.5) * 0.5,
        CHARGE_CONFIG.FIRE_RISE * (0.7 + Math.random() * 0.6) * (0.6 + intensity * 0.8),
        (Math.random() - 0.5) * 0.3,
      );

      p.life = 0;
      p.maxLife = CHARGE_CONFIG.FIRE_LIFETIME * (0.6 + Math.random() * 0.7);
      p.baseScale = (0.6 + Math.random() * 0.8) * (0.7 + intensity * 0.9);
      p.spin = (Math.random() - 0.5) * 6;

      // Hotter (brighter/whiter) with higher intensity
      const idx = Math.min(FIRE_COLORS.length - 1,
        Math.floor((1 - intensity) * (FIRE_COLORS.length - 1) + Math.random() * 1.5));
      p.mesh.material.color.setHex(FIRE_COLORS[idx]);
      p.mesh.material.opacity = 0.9;
      p.mesh.scale.setScalar(p.baseScale);

      this._active.push(p);
    }
  }

  update(dt, camera) {
    for (let i = this._active.length - 1; i >= 0; i--) {
      const p = this._active[i];
      p.life += dt;

      if (p.life >= p.maxLife) {
        p.mesh.visible = false;
        this._active.splice(i, 1);
        this._pool.push(p);
        continue;
      }

      const t = p.life / p.maxLife;
      p.vel.multiplyScalar(1 - 0.8 * dt);
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.z += p.spin * dt;

      // Billboard toward camera so flames always face the viewer
      if (camera) p.mesh.quaternion.copy(camera.quaternion);

      // Grow then shrink, fade out
      const scale = p.baseScale * (0.5 + Math.sin(t * Math.PI) * 0.9);
      p.mesh.scale.setScalar(Math.max(0.01, scale));
      p.mesh.material.opacity = (1 - t) * 0.9;
    }
  }

  /** Immediately clear all burning flames (used when a slap spends charge). */
  clear() {
    for (let i = this._active.length - 1; i >= 0; i--) {
      const p = this._active[i];
      p.mesh.visible = false;
      this._pool.push(p);
    }
    this._active.length = 0;
    this._emitAccumulator = 0;
  }

  dispose() {
    for (const p of [...this._active, ...this._pool]) {
      this.scene.remove(p.mesh);
      p.mesh.material.dispose();
    }
    this._geo.dispose();
    this._pool = [];
    this._active = [];
  }
}
