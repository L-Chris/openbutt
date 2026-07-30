// ============================================================
// PhysicsSystem.js — Fan ↔ Butt collision detection
// ============================================================

import * as THREE from 'three';
import { BUTT_CONFIG, COLLISION, FAN_CONFIG } from '../core/Constants.js';
import { eventBus, Events } from '../core/EventBus.js';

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
   * charge: ChargeSystem — its multiplier is consumed only on a real hit.
   */
  checkFanButt(fan, butt, charge = null) {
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
    const surfaceDist = BUTT_CONFIG.CHEEK_RADIUS * 0.95;
    this._hitPoint.copy(this._buttCenter).addScaledVector(this._normal, surfaceDist);

    // Consume the stored charge on this hit — one slap spends it, then it's
    // cleared back to 1x (the player must charge again for the next bonus).
    const chargeMult = charge ? charge.consume() : 1;

    // Base force from approach speed, boosted by charge
    const baseForce = Math.min(1, approachSpeed / 14);
    const force = Math.min(1, baseForce * (0.5 + chargeMult * 0.5));

    // --- Anti-clipping: clamp the lunge so the fan stops at the surface ---
    // The fan may travel at most (current distance to surface - gap).
    const distToSurface = Math.max(0, dist - surfaceDist);
    const maxLunge = Math.max(0.05, distToSurface - FAN_CONFIG.SLAP_SURFACE_GAP);

    // Lunge direction: from fan toward the butt (opposite of _normal)
    const lungeDir = this._normal.clone().negate();
    fan.triggerSlap(lungeDir, chargeMult, maxLunge);

    this._slapCooldown = FAN_CONFIG.SLAP_COOLDOWN;

    eventBus.emit(Events.BUTT_HIT, {
      point: this._hitPoint.clone(),
      normal: this._normal.clone(),
      force,
      chargeMult,
    });
  }

  update(dt) {
    if (this._slapCooldown > 0) this._slapCooldown -= dt;
  }
}
