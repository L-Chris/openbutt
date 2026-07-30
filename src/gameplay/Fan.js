// ============================================================
// Fan.js — Procedural folding fan (扇骨 + 扇面) that follows the
// pointer and performs a slap swing on impact.
// ============================================================

import * as THREE from 'three';
import { FAN_CONFIG, COLORS } from '../core/Constants.js';

export class Fan {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();

    this._slapAngle = 0;        // current slap swing offset
    this._slapTarget = 0;       // where the swing is heading
    this._slapping = false;
    this._tiltX = 0;
    this._tiltY = 0;

    this._buildFan();
    scene.add(this.group);
  }

  _buildFan() {
    const { FAN_RADIUS, FAN_ANGLE, FAN_SEGMENTS, HANDLE_LENGTH, HANDLE_RADIUS } = FAN_CONFIG;

    // --- Fan paper (扇面): a circular sector, double-sided ---
    const fanGeo = new THREE.CircleGeometry(FAN_RADIUS, FAN_SEGMENTS, -FAN_ANGLE / 2 + Math.PI / 2, FAN_ANGLE);
    // Punch a small hole at the pivot for a realistic folded look
    const fanMat = new THREE.MeshStandardMaterial({
      color: COLORS.FAN_MAIN,
      roughness: 0.7,
      metalness: 0.0,
      side: THREE.DoubleSide,
    });
    this._fanMesh = new THREE.Mesh(fanGeo, fanMat);
    this.group.add(this._fanMesh);

    // Decorative inner pattern ring
    const ringGeo = new THREE.RingGeometry(FAN_RADIUS * 0.55, FAN_RADIUS * 0.62, FAN_SEGMENTS, 1, -FAN_ANGLE / 2 + Math.PI / 2, FAN_ANGLE);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xffd166, side: THREE.DoubleSide });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.z = 0.005;
    this.group.add(ring);

    // --- Ribs (扇骨): thin boxes radiating from the pivot ---
    const ribGeo = new THREE.BoxGeometry(0.018, FAN_RADIUS * 0.98, 0.012);
    const ribMat = new THREE.MeshStandardMaterial({ color: COLORS.FAN_RIB, roughness: 0.6 });
    const ribCount = 9;
    for (let i = 0; i < ribCount; i++) {
      const t = i / (ribCount - 1);
      const angle = -FAN_ANGLE / 2 + FAN_ANGLE * t + Math.PI / 2;
      const rib = new THREE.Mesh(ribGeo, ribMat);
      rib.position.set(
        Math.cos(angle) * FAN_RADIUS * 0.49,
        Math.sin(angle) * FAN_RADIUS * 0.49,
        0.008,
      );
      rib.rotation.z = angle - Math.PI / 2;
      this.group.add(rib);
    }

    // --- Handle (扇柄) ---
    const handleGeo = new THREE.CylinderGeometry(HANDLE_RADIUS, HANDLE_RADIUS * 1.2, HANDLE_LENGTH, 12);
    const handleMat = new THREE.MeshStandardMaterial({ color: COLORS.FAN_RIB, roughness: 0.5 });
    this._handle = new THREE.Mesh(handleGeo, handleMat);
    this._handle.position.y = -HANDLE_LENGTH / 2 - 0.02;
    this.group.add(this._handle);

    // Pivot pin
    const pin = new THREE.Mesh(
      new THREE.SphereGeometry(0.045, 12, 12),
      new THREE.MeshStandardMaterial({ color: 0xffd166, roughness: 0.3, metalness: 0.6 }),
    );
    pin.position.z = 0.01;
    this.group.add(pin);

    // Tassel (流苏) — a little dangling cord for charm
    const tasselGroup = new THREE.Group();
    const cord = new THREE.Mesh(
      new THREE.CylinderGeometry(0.008, 0.008, 0.22, 6),
      new THREE.MeshStandardMaterial({ color: 0xd62828 }),
    );
    cord.position.y = -0.11;
    tasselGroup.add(cord);
    const knot = new THREE.Mesh(
      new THREE.SphereGeometry(0.035, 10, 10),
      new THREE.MeshStandardMaterial({ color: 0xd62828, roughness: 0.6 }),
    );
    knot.position.y = -0.24;
    tasselGroup.add(knot);
    tasselGroup.position.y = -HANDLE_LENGTH - 0.02;
    this._tassel = tasselGroup;
    this.group.add(tasselGroup);
  }

  /** World position used for collision (the fan paper center). */
  getHitPosition() {
    return this.group.position;
  }

  getVelocity() {
    return this._velocity || new THREE.Vector3();
  }

  getSpeed() {
    return this._velocity ? this._velocity.length() : 0;
  }

  triggerSlap() {
    this._slapping = true;
    this._slapTarget = -FAN_CONFIG.SLAP_ROTATION;
  }

  update(dt, input) {
    // --- Follow pointer ---
    this.group.position.copy(input.position);
    this._velocity = input.velocity;

    // Tilt the fan based on movement direction (banking like a hand)
    const speed = this.getSpeed();
    const targetTiltY = THREE.MathUtils.clamp(input.velocity.x * 0.04, -0.5, 0.5);
    const targetTiltX = THREE.MathUtils.clamp(-input.velocity.y * 0.03, -0.4, 0.4);
    this._tiltY += (targetTiltY - this._tiltY) * Math.min(1, dt * 10);
    this._tiltX += (targetTiltX - this._tiltX) * Math.min(1, dt * 10);

    // --- Slap swing animation ---
    if (this._slapping) {
      // Fast swing forward
      this._slapAngle += (this._slapTarget - this._slapAngle) * Math.min(1, dt * FAN_CONFIG.SLAP_ROTATION_SPEED);
      if (Math.abs(this._slapAngle - this._slapTarget) < 0.05) {
        this._slapping = false; // begin return
      }
    } else {
      // Ease back to rest
      this._slapAngle += (0 - this._slapAngle) * Math.min(1, dt * FAN_CONFIG.SLAP_RETURN_SPEED);
    }

    // Compose rotation: base orientation faces camera, plus tilt + slap
    this.group.rotation.set(this._tiltX, this._tiltY, this._slapAngle);

    // Tassel swings opposite to motion (pendulum feel)
    this._tassel.rotation.z = THREE.MathUtils.clamp(-input.velocity.x * 0.05, -0.6, 0.6)
      + Math.sin(performance.now() * 0.003) * 0.05;
    this._tassel.rotation.x = THREE.MathUtils.clamp(input.velocity.y * 0.04, -0.5, 0.5);
  }

  dispose() {
    this.scene.remove(this.group);
    this.group.traverse((obj) => {
      if (obj.isMesh) {
        obj.geometry.dispose();
        if (obj.material.dispose) obj.material.dispose();
      }
    });
  }
}
