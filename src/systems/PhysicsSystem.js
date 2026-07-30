// ============================================================
// PhysicsSystem.js — Fan ↔ Butt collision detection
// ============================================================

import * as THREE from 'three';
import { BUTT_CONFIG, COLLISION, FAN_CONFIG } from '../core/Constants.js';
import { eventBus, Events } from '../core/EventBus.js';
import { gameState } from '../core/GameState.js';

export class PhysicsSystem {
  constructor() {
    this._slapCooldown = 0;
    this._buttCenter = new THREE.Vector3(
      BUTT_CONFIG.POSITION.x,
      BUTT_CONFIG.POSITION.y,
      BUTT_CONFIG.POSITION.z,
    );
    this._toFan = new THREE.Vector3();
    this._hitPoint = new THREE.Vector3();
    this._normal = new THREE.Vector3();
  }

  /**
   * Called every frame. Detects when the moving fan strikes the butt.
   * A slap registers only when the fan is moving fast enough toward
   * the butt (velocity-based, feels physical) and cooldown has elapsed.
   */
  checkFanButt(fan, butt) {
    if (this._slapCooldown > 0) return;

    const fanPos = fan.getHitPosition();

    // Direction from butt center to fan
    this._toFan.subVectors(fanPos, this._buttCenter);
    const dist = this._toFan.length();

    // Must be within striking distance
    if (dist > COLLISION.DISTANCE_THRESHOLD) return;

    // Must be moving toward the butt with enough speed
    this._normal.copy(this._toFan).divideScalar(dist || 1);
    const approachSpeed = -fan.getVelocity().dot(this._normal);
    if (approachSpeed < FAN_CONFIG.SLAP_THRESHOLD * 60) return;

    // Contact point: on the butt surface, facing the fan
    this._hitPoint.copy(this._buttCenter).addScaledVector(this._normal, BUTT_CONFIG.CHEEK_RADIUS * 0.95);

    // Force scales with approach speed, normalized to ~0..1
    const force = Math.min(1, approachSpeed / 14);

    // Trigger the slap animation on the fan itself
    fan.triggerSlap();

    this._slapCooldown = FAN_CONFIG.SLAP_COOLDOWN;

    eventBus.emit(Events.BUTT_HIT, {
      point: this._hitPoint.clone(),
      normal: this._normal.clone(),
      force,
    });
  }

  update(dt) {
    if (this._slapCooldown > 0) this._slapCooldown -= dt;
  }
}
