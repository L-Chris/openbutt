// ============================================================
// Fan.js — Procedural folding fan (扇骨 + 扇面) that follows the
// pointer, aims toward the butt, and lunges to slap it.
// ============================================================

import * as THREE from 'three';
import { FAN_CONFIG, COLORS, BUTT_CONFIG } from '../core/Constants.js';

export class Fan {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();

    // Slap lunge state
    this._lunge = 0;          // current lunge amount (world units toward butt)
    this._lungeTarget = 0;
    this._slapping = false;
    this._flick = 0;          // wrist-flick rotation during slap
    this._aimDir = new THREE.Vector3(0, 0, -1); // direction fan→butt (normalized)

    this._buttCenter = new THREE.Vector3(
      BUTT_CONFIG.POSITION.x, BUTT_CONFIG.POSITION.y, BUTT_CONFIG.POSITION.z,
    );
    this._tmpAim = new THREE.Vector3();
    this._n = new THREE.Vector3();       // surface outer normal at the fan
    this._up = new THREE.Vector3(0, 1, 0);
    this._xAxis = new THREE.Vector3();
    this._yAxis = new THREE.Vector3();   // handle-down axis in the tangent plane
    this._zAxis = new THREE.Vector3();   // face normal = -n
    this._mat = new THREE.Matrix4();
    this._targetQuat = new THREE.Quaternion();

    this._buildFan();
    scene.add(this.group);
  }

  _buildFan() {
    const { FAN_RADIUS, FAN_ANGLE, FAN_SEGMENTS, HANDLE_LENGTH, HANDLE_RADIUS } = FAN_CONFIG;

    // Inner pivot: the slap lunge + flick animate THIS, keeping the outer
    // group free to aim/tilt independently.
    this._pivot = new THREE.Group();
    this.group.add(this._pivot);

    // --- Fan paper (扇面): a circular sector, double-sided ---
    const fanGeo = new THREE.CircleGeometry(FAN_RADIUS, FAN_SEGMENTS, -FAN_ANGLE / 2 + Math.PI / 2, FAN_ANGLE);
    const fanMat = new THREE.MeshStandardMaterial({
      color: COLORS.FAN_MAIN,
      roughness: 0.7,
      metalness: 0.0,
      side: THREE.DoubleSide,
    });
    this._fanMesh = new THREE.Mesh(fanGeo, fanMat);
    this._pivot.add(this._fanMesh);

    // Decorative inner pattern ring
    const ringGeo = new THREE.RingGeometry(FAN_RADIUS * 0.55, FAN_RADIUS * 0.62, FAN_SEGMENTS, 1, -FAN_ANGLE / 2 + Math.PI / 2, FAN_ANGLE);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xffd166, side: THREE.DoubleSide });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.z = 0.005;
    this._pivot.add(ring);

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
      this._pivot.add(rib);
    }

    // --- Handle (扇柄) ---
    const handleGeo = new THREE.CylinderGeometry(HANDLE_RADIUS, HANDLE_RADIUS * 1.2, HANDLE_LENGTH, 12);
    const handleMat = new THREE.MeshStandardMaterial({ color: COLORS.FAN_RIB, roughness: 0.5 });
    this._handle = new THREE.Mesh(handleGeo, handleMat);
    this._handle.position.y = -HANDLE_LENGTH / 2 - 0.02;
    this._pivot.add(this._handle);

    // Pivot pin
    const pin = new THREE.Mesh(
      new THREE.SphereGeometry(0.045, 12, 12),
      new THREE.MeshStandardMaterial({ color: 0xffd166, roughness: 0.3, metalness: 0.6 }),
    );
    pin.position.z = 0.01;
    this._pivot.add(pin);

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
    this._pivot.add(tasselGroup);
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

  /**
   * Trigger a slap lunge.
   *  dir: normalized direction from fan toward the butt (the lunge axis).
   *  chargeMult: force multiplier from the charge system (>=1).
   *  maxLunge: how far the fan may travel before it would clip the surface.
   */
  triggerSlap(dir, chargeMult = 1, maxLunge = FAN_CONFIG.SLAP_LUNGE) {
    this._slapping = true;
    if (dir && dir.lengthSq() > 0.0001) this._aimDir.copy(dir).normalize();
    // Bigger charge = bigger lunge, but never past the surface clamp.
    const desired = FAN_CONFIG.SLAP_LUNGE * (0.6 + Math.min(chargeMult, 3.2) * 0.28);
    this._lungeTarget = Math.min(desired, maxLunge);
    this._flick = 1;
  }

  update(dt, input) {
    // --- Follow pointer ---
    this.group.position.copy(input.position);
    this._velocity = input.velocity;

    // --- Aim: make the fan face the tangent plane of the butt at the fan's
    // position, with the handle hanging naturally downward in that plane.
    //   outer normal  n  ≈ normalize(fan - butt)   (matches the collision)
    //   local +Z (face normal) = -n                (anti-aligned with n)
    //   local +Y (handle-down) = world up projected onto the tangent plane
    //   local +X               = +Y × +Z  (right-handed)
    this._n.subVectors(this.group.position, this._buttCenter).normalize();
    this._zAxis.copy(this._n).negate();

    // Project world up onto the tangent plane (remove the component along n).
    this._yAxis.copy(this._up).addScaledVector(this._n, -this._up.dot(this._n));
    if (this._yAxis.lengthSq() < FAN_CONFIG.AIM_DEGENERATE) {
      // Fan directly above/below the butt: fall back to a horizontal axis so
      // the orientation stays well-defined.
      this._yAxis.set(0, 0, 1).addScaledVector(this._n, -this._n.z);
      if (this._yAxis.lengthSq() < FAN_CONFIG.AIM_DEGENERATE) this._yAxis.set(1, 0, 0);
    }
    this._yAxis.normalize();
    this._xAxis.crossVectors(this._yAxis, this._zAxis).normalize();

    this._mat.makeBasis(this._xAxis, this._yAxis, this._zAxis);
    this._targetQuat.setFromRotationMatrix(this._mat);
    this.group.quaternion.slerp(this._targetQuat, Math.min(1, dt * FAN_CONFIG.AIM_LERP));

    // --- Slap lunge animation on the inner pivot ---
    if (this._slapping) {
      this._lunge += (this._lungeTarget - this._lunge) * Math.min(1, dt * FAN_CONFIG.SLAP_ROTATION_SPEED);
      if (Math.abs(this._lunge - this._lungeTarget) < 0.02) {
        this._slapping = false; // begin return
      }
    } else {
      this._lunge += (0 - this._lunge) * Math.min(1, dt * FAN_CONFIG.SLAP_RETURN_SPEED);
    }

    // Lunge the fan toward the butt along its face normal. The face normal is
    // the group's local +Z (set by the aim basis), so a local +Z translation
    // pushes straight into the surface regardless of how the group is aimed.
    // maxLunge (from physics) keeps it from penetrating.
    this._pivot.position.set(0, 0, this._lunge);
    this._flick *= Math.exp(-8 * dt);
    // Wrist-flick in the tangent plane: pitch (local X) + a touch of in-plane
    // twist (local Z) whose sign follows the lateral approach.
    this._pivot.rotation.x = this._flick * FAN_CONFIG.SLAP_ROTATION;
    this._pivot.rotation.z = this._flick * FAN_CONFIG.SLAP_ROTATION * 0.5 * Math.sign(this._aimDir.x || 1);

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
