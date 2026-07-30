// ============================================================
// LevelBuilder.js — Lights, ground, and ambient set dressing
// ============================================================

import * as THREE from 'three';
import { WORLD, COLORS } from '../core/Constants.js';

export class LevelBuilder {
  constructor(scene) {
    this.scene = scene;
    this._floaters = [];
    this._build();
  }

  _build() {
    // --- Lighting: soft & flattering (studio-style 3-point) ---
    const ambient = new THREE.AmbientLight(0xffeef2, 0.75);
    this.scene.add(ambient);

    const key = new THREE.DirectionalLight(0xffffff, 1.6);
    key.position.set(3, 5, 4);
    this.scene.add(key);

    const fill = new THREE.DirectionalLight(0xffd6e0, 0.6);
    fill.position.set(-4, 2, 3);
    this.scene.add(fill);

    const rim = new THREE.DirectionalLight(0xfff0d0, 0.9);
    rim.position.set(0, 3, -4);
    this.scene.add(rim);

    // --- Ground: soft circular platform ---
    const ground = new THREE.Mesh(
      new THREE.CircleGeometry(WORLD.GROUND_SIZE * 0.5, 48),
      new THREE.MeshStandardMaterial({ color: COLORS.GROUND, roughness: 0.95 }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.85;
    this.scene.add(ground);

    // Concentric pastel rings on the floor for depth
    const ringColors = [0xffadc6, 0xffc7d8, 0xffdce8];
    ringColors.forEach((c, i) => {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(2.2 + i * 1.6, 2.5 + i * 1.6, 48),
        new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = -0.84 + i * 0.001;
      this.scene.add(ring);
    });

    // --- Floating ambient hearts & stars (living background) ---
    this._addFloaters();
  }

  _addFloaters() {
    const heartShape = new THREE.Shape();
    const x = 0, y = 0;
    heartShape.moveTo(x + 0.25, y + 0.25);
    heartShape.bezierCurveTo(x + 0.25, y + 0.25, x + 0.2, y, x, y);
    heartShape.bezierCurveTo(x - 0.3, y, x - 0.3, y + 0.35, x - 0.3, y + 0.35);
    heartShape.bezierCurveTo(x - 0.3, y + 0.55, x - 0.1, y + 0.77, x + 0.25, y + 0.95);
    heartShape.bezierCurveTo(x + 0.6, y + 0.77, x + 0.8, y + 0.55, x + 0.8, y + 0.35);
    heartShape.bezierCurveTo(x + 0.8, y + 0.35, x + 0.8, y, x + 0.5, y);
    heartShape.bezierCurveTo(x + 0.35, y, x + 0.25, y + 0.25, x + 0.25, y + 0.25);

    const heartGeo = new THREE.ShapeGeometry(heartShape);
    const starGeo = new THREE.CircleGeometry(0.12, 5);

    const palette = [0xff8fab, 0xffc2d1, 0xffd166, 0xffb3c6];

    for (let i = 0; i < 18; i++) {
      const isHeart = i % 2 === 0;
      const mat = new THREE.MeshBasicMaterial({
        color: palette[i % palette.length],
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.5,
      });
      const mesh = new THREE.Mesh(isHeart ? heartGeo : starGeo, mat);

      const angle = (i / 18) * Math.PI * 2;
      const radius = 4 + Math.random() * 6;
      mesh.position.set(
        Math.cos(angle) * radius,
        -0.5 + Math.random() * 5,
        -3 - Math.random() * 6,
      );
      const s = 0.5 + Math.random() * 1.2;
      mesh.scale.setScalar(s);

      this.scene.add(mesh);
      this._floaters.push({
        mesh,
        baseY: mesh.position.y,
        speed: 0.4 + Math.random() * 0.8,
        phase: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 0.6,
      });
    }
  }

  update(dt, time) {
    for (const f of this._floaters) {
      f.mesh.position.y = f.baseY + Math.sin(time * f.speed + f.phase) * 0.35;
      f.mesh.rotation.z += f.spin * dt;
    }
  }
}
