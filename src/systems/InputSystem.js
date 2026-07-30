// ============================================================
// InputSystem.js — Mouse + touch → 3D position on play plane
// ============================================================

import * as THREE from 'three';
import { FAN_CONFIG } from '../core/Constants.js';

export class InputSystem {
  constructor(domElement, camera) {
    this.domElement = domElement;
    this.camera = camera;

    // Current pointer NDC
    this._ndc = new THREE.Vector2(0, 0);
    this._hasInput = false;
    this.pointerDown = false;   // left button held (drives charge)

    // World-space target & smoothed position (start on the play plane)
    this.targetPos = new THREE.Vector3(0, 1.0, FAN_CONFIG.POSITION_Z);
    this.position = new THREE.Vector3(0, 1.0, FAN_CONFIG.POSITION_Z);
    this.velocity = new THREE.Vector3();

    this._raycaster = new THREE.Raycaster();
    this._plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -FAN_CONFIG.POSITION_Z);
    this._hitPoint = new THREE.Vector3();
    this._prevPos = new THREE.Vector3();

    this._bind();
  }

  _bind() {
    const el = this.domElement;
    el.style.touchAction = 'none';

    el.addEventListener('pointermove', (e) => this._onPointer(e));
    el.addEventListener('pointerdown', (e) => {
      this._onPointer(e);
      if (e.button === 0 || e.pointerType === 'touch') this.pointerDown = true;
    });
    // Release anywhere (window) so the charge ends even if the pointer
    // leaves the canvas while held.
    window.addEventListener('pointerup', (e) => {
      if (e.button === 0 || e.pointerType === 'touch') this.pointerDown = false;
    });
    window.addEventListener('pointercancel', () => { this.pointerDown = false; });
  }

  _onPointer(e) {
    this._ndc.x = (e.clientX / window.innerWidth) * 2 - 1;
    this._ndc.y = -(e.clientY / window.innerHeight) * 2 + 1;
    this._hasInput = true;
  }

  update(dt) {
    if (!this._hasInput || dt <= 0) return;

    // Raycast pointer onto the vertical play plane at z = FAN_CONFIG.POSITION_Z
    this._raycaster.setFromCamera(this._ndc, this.camera);
    if (this._raycaster.ray.intersectPlane(this._plane, this._hitPoint)) {
      this.targetPos.copy(this._hitPoint);
    }

    // Smooth follow
    this._prevPos.copy(this.position);
    this.position.lerp(this.targetPos, 1 - Math.exp(-FAN_CONFIG.LERP_SPEED * dt));

    // Velocity (world units / sec) — drives slap detection
    this.velocity.subVectors(this.position, this._prevPos).divideScalar(dt);
  }
}
