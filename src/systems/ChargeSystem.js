// ============================================================
// ChargeSystem.js — Hold-to-charge (蓄力) controller.
// Hold the left button to build charge (fire + audio). One press
// powers exactly ONE slap: the moment a slap spends the charge,
// the value, the fire effect and the loop sound are all cleared,
// and re-charging is locked until the button is released.
// ============================================================

import { CHARGE_CONFIG } from '../core/Constants.js';
import { eventBus, Events } from '../core/EventBus.js';

export class ChargeSystem {
  constructor(audio, fire) {
    this.audio = audio;
    this.fire = fire;
    this.level = 0;          // 0..1 charge while actively holding
    this.charging = false;
    this._time = 0;
    this._storedLevel = 0;   // power banked for the upcoming slap
    // After a slap spends the charge, _spent blocks any re-charge while the
    // button is still held — so a held-and-swung slap can't instantly refill.
    this._spent = false;
  }

  /** Call every frame with pointer state + fan position + camera. */
  update(dt, pointerDown, fanPos, camera) {
    if (pointerDown) {
      // Charge already spent on a slap this press — stay empty, no fire, no
      // audio, until the player releases and presses again.
      if (this._spent) return;

      if (!this.charging) {
        this.charging = true;
        this._time = 0;
        this.audio.startCharge();
        eventBus.emit(Events.CHARGE_START);
      }
      this._time += dt;
      this.level = Math.min(1, this._time / CHARGE_CONFIG.MAX_TIME);
      this._storedLevel = this.level; // holding keeps the bank topped up

      // Fire effect grows with charge
      const rate = CHARGE_CONFIG.FIRE_RATE_MIN
        + (CHARGE_CONFIG.FIRE_RATE_MAX - CHARGE_CONFIG.FIRE_RATE_MIN) * this.level;
      this.fire.emitAt(fanPos, rate, this.level, dt);

      this.audio.updateCharge(this.level);
      eventBus.emit(Events.CHARGE_UPDATE, { level: this.level });
    } else {
      // Button released — a fresh press may charge again.
      this._spent = false;
      if (this.charging) {
        this.charging = false;
        this.audio.stopCharge();
        eventBus.emit(Events.CHARGE_RELEASE, { level: this._storedLevel });
        this.level = 0;
        this._time = 0;
        // _storedLevel is kept until the upcoming slap's consume() spends it.
      }
    }
  }

  /**
   * Spend the banked charge on a slap. Clears the charge value, the fire
   * effect and the loop sound immediately, and locks out re-charging until
   * the button is released. Returns the force multiplier for this hit.
   */
  consume() {
    const lvl = this._storedLevel;
    const mult = lvl < CHARGE_CONFIG.WINDUP_THRESHOLD
      ? CHARGE_CONFIG.MIN_FORCE_MULT
      : CHARGE_CONFIG.MIN_FORCE_MULT
        + (CHARGE_CONFIG.MAX_FORCE_MULT - CHARGE_CONFIG.MIN_FORCE_MULT) * lvl;

    // Fully empty everything — value, particles, audio, HUD meter.
    this._storedLevel = 0;
    this.level = 0;
    this._time = 0;
    this.charging = false;
    this._spent = true;
    this.audio.stopCharge();
    this.fire.clear();
    eventBus.emit(Events.CHARGE_RELEASE, { level: 0 });

    return mult;
  }
}
