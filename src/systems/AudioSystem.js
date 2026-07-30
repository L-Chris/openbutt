// ============================================================
// AudioSystem.js — Procedural sound synthesis via Web Audio API
// No external audio files needed.
// ============================================================

import { AUDIO_CONFIG } from '../core/Constants.js';
import { eventBus, Events } from '../core/EventBus.js';
import { gameState } from '../core/GameState.js';

export class AudioSystem {
  constructor() {
    this._ctx = null;
    this._master = null;
    this._noiseBuffer = null;
    this._initialized = false;

    // AudioContext must be created/resumed after a user gesture
    const unlock = () => {
      this._ensureContext();
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
  }

  _ensureContext() {
    if (this._initialized) {
      if (this._ctx.state === 'suspended') this._ctx.resume();
      return;
    }
    this._ctx = new (window.AudioContext || window.webkitAudioContext)();
    this._master = this._ctx.createGain();
    this._master.gain.value = AUDIO_CONFIG.MASTER_VOLUME;
    this._master.connect(this._ctx.destination);

    // Pre-render a white-noise buffer (used for slap transients)
    const len = this._ctx.sampleRate * 0.5;
    this._noiseBuffer = this._ctx.createBuffer(1, len, this._ctx.sampleRate);
    const data = this._noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

    this._initialized = true;
  }

  setMuted(muted) {
    if (!this._master) return;
    this._master.gain.setTargetAtTime(muted ? 0 : AUDIO_CONFIG.MASTER_VOLUME, this._ctx.currentTime, 0.02);
  }

  /**
   * Slap = noise burst (skin impact) + low thump (body resonance).
   * force ∈ [0..1] scales volume, pitch and thump weight.
   * chargeMult >= 1 makes a charged slap LOUDER, DEEPER and adds a sub-bass
   * boom + a sharper crack so it feels dramatically heavier.
   */
  playSlap(force = 0.5, chargeMult = 1) {
    if (!this._initialized || gameState.isMuted) return;
    // Duck the charge loop so the slap transient always cuts through.
    this.duckCharge();
    const ctx = this._ctx;
    const now = ctx.currentTime;
    const f = Math.min(1, Math.max(0, force));
    const cm = Math.min(3.2, Math.max(1, chargeMult));
    const boost = (cm - 1) / 2.2; // 0..1 charge intensity
    const pitch = 1 + (Math.random() * 2 - 1) * AUDIO_CONFIG.SLAP_PITCH_VARIANCE;

    // --- Noise transient (the "smack") — louder & brighter when charged ---
    const noise = ctx.createBufferSource();
    noise.buffer = this._noiseBuffer;
    noise.playbackRate.value = (0.9 + f * 0.8) * pitch * (1 + boost * 0.3);

    const noiseFilter = ctx.createBiquadFilter();
    noiseFilter.type = 'bandpass';
    noiseFilter.frequency.value = 1800 + f * 2200 + boost * 1500;
    noiseFilter.Q.value = 0.8;

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(
      AUDIO_CONFIG.SLAP_VOLUME * (0.5 + f * 0.5) * (1 + boost * 0.7), now,
    );
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09 + f * 0.05 + boost * 0.06);

    noise.connect(noiseFilter).connect(noiseGain).connect(this._master);
    noise.start(now);
    noise.stop(now + 0.25);

    // --- Sharp crack on top (only when charged) — a high transient pop ---
    if (boost > 0.08) {
      const crack = ctx.createBufferSource();
      crack.buffer = this._noiseBuffer;
      crack.playbackRate.value = 2.4 * pitch;
      const crackF = ctx.createBiquadFilter();
      crackF.type = 'highpass';
      crackF.frequency.value = 3000;
      const crackG = ctx.createGain();
      crackG.gain.setValueAtTime(0.5 * boost, now);
      crackG.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
      crack.connect(crackF).connect(crackG).connect(this._master);
      crack.start(now);
      crack.stop(now + 0.06);
    }

    // --- Low thump (body resonance) — deeper & longer when charged ---
    const thump = ctx.createOscillator();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(160 + f * 60 - boost * 60, now);
    thump.frequency.exponentialRampToValueAtTime(55 - boost * 20, now + 0.12 + boost * 0.1);

    const thumpGain = ctx.createGain();
    thumpGain.gain.setValueAtTime(0.55 * (0.4 + f * 0.6) * (1 + boost * 0.8), now);
    thumpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14 + boost * 0.12);

    thump.connect(thumpGain).connect(this._master);
    thump.start(now);
    thump.stop(now + 0.3);

    // --- Sub-bass boom (only when charged) — the "WHAM" weight ---
    if (boost > 0.1) {
      const sub = ctx.createOscillator();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(80, now);
      sub.frequency.exponentialRampToValueAtTime(28, now + 0.22);
      const subG = ctx.createGain();
      subG.gain.setValueAtTime(0.6 * boost, now);
      subG.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      sub.connect(subG).connect(this._master);
      sub.start(now);
      sub.stop(now + 0.3);
    }
  }

  /** Soft wobble tone after a big jiggle. */
  playJiggle() {
    if (!this._initialized || gameState.isMuted) return;
    const ctx = this._ctx;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.linearRampToValueAtTime(160, now + 0.25);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(AUDIO_CONFIG.JIGGLE_VOLUME * 0.3, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

    osc.connect(gain).connect(this._master);
    osc.start(now);
    osc.stop(now + 0.32);
  }

  /** Rising arpeggio on combo milestones — pitch climbs with stage. */
  playCombo(stage = 1) {
    if (!this._initialized || gameState.isMuted) return;
    const ctx = this._ctx;
    const now = ctx.currentTime;
    const base = 440 * Math.pow(1.12, Math.min(stage, 6));
    const notes = [0, 4, 7, 12]; // major arpeggio

    notes.forEach((semitone, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = base * Math.pow(2, semitone / 12);

      const gain = ctx.createGain();
      const t = now + i * 0.07;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.COMBO_VOLUME * 0.4, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);

      osc.connect(gain).connect(this._master);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  // ------------------------------------------------------------
  // Charge (蓄力) — a rising, shimmering loop while holding.
  // ------------------------------------------------------------
  startCharge() {
    if (!this._initialized || gameState.isMuted) return;
    if (this._chargeNodes) return; // already running
    const ctx = this._ctx;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = 90;

    const osc2 = ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.value = 140;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 400;
    filter.Q.value = 1.5;

    const gain = ctx.createGain();
    gain.gain.value = 0;

    osc.connect(filter);
    osc2.connect(filter);
    filter.connect(gain).connect(this._master);
    osc.start();
    osc2.start();

    this._chargeNodes = { osc, osc2, filter, gain };
  }

  updateCharge(level = 0) {
    if (!this._chargeNodes || !this._initialized) return;
    const ctx = this._ctx;
    const now = ctx.currentTime;
    const { osc, osc2, filter, gain } = this._chargeNodes;
    const l = Math.min(1, Math.max(0, level));

    // While a slap is sounding, duck the charge loop so the impact always
    // cuts through. The gain target drops, then eases back once the window
    // passes (the 0.04 time constant smooths both the dip and the recovery).
    const duck = now < (this._duckUntil || 0) ? 0.12 : 1;

    // Gentle pitch/brightness rise — kept low & mellow so it stays a
    // background bed, never competing with the slap transient.
    osc.frequency.setTargetAtTime(90 + l * 220, now, 0.05);
    osc2.frequency.setTargetAtTime(140 + l * 300, now, 0.05);
    filter.frequency.setTargetAtTime(350 + l * 900, now, 0.05);
    gain.gain.setTargetAtTime(AUDIO_CONFIG.CHARGE_VOLUME * (0.12 + l * 0.22) * duck, now, 0.04);
  }

  /** Momentarily dip the charge loop so a slap transient isn't masked. */
  duckCharge() {
    if (!this._chargeNodes || !this._initialized) return;
    this._duckUntil = this._ctx.currentTime + 0.2;
  }

  stopCharge() {
    if (!this._chargeNodes) return;
    const ctx = this._ctx;
    const now = ctx.currentTime;
    const { osc, osc2, gain } = this._chargeNodes;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setTargetAtTime(0, now, 0.04);
    osc.stop(now + 0.2);
    osc2.stop(now + 0.2);
    this._chargeNodes = null;
  }
}